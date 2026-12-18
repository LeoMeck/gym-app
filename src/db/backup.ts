import { tageZwischen } from '../domain/datum'
import { basis, dashboardV3, db, einstellungenV4, jetzt, profilV2, SCHEMA_VERSION } from './db'
import { AppFehler } from './repo'
import { TABELLEN, TABELLEN_NAMEN, type TabellenName } from './schema'

type Row = { id: string; createdAt: string; updatedAt: string } & Record<string, unknown>
export interface Backup { app: 'gym-app'; schemaVersion: number; exportedAt: string; daten: Record<TabellenName, Row[]>; stammdaten?: unknown }

export async function erstelleBackup(): Promise<Backup> {
  return db.transaction('r', db.tables, async () => {
    const daten = {} as Backup['daten']
    for (const t of TABELLEN_NAMEN) daten[t] = (await db.table(t).toArray()) as Row[]
    return { app: 'gym-app' as const, schemaVersion: SCHEMA_VERSION, exportedAt: jetzt(), daten, stammdaten: { exercises: await db.exercises.toArray(), equipment: await db.equipment.toArray() } }
  })
}

/** Umwandlungen älterer Backup-Formate: Index 0 hebt Version 1 auf 2 usw. */
const BACKUP_MIGRATIONEN: ((b: Backup) => Backup)[] = [
  (b) => { if (Array.isArray(b.daten.profile)) b.daten.profile.forEach((p) => { if (p && typeof p === 'object') profilV2(p) }); return b },
  (b) => { for (const t of ['nutrition_goals', 'food_products', 'custom_foods', 'daily_nutrition', 'meals', 'meal_items'] as const) b.daten[t] ??= []; return b },
  (b) => { b.daten.custom_meals ??= []; return b },
  (b) => {
    for (const t of ['weight_entries', 'body_fat_entries', 'recipes', 'recipe_items', 'meal_plans', 'weekly_reports', 'recommendations'] as const) b.daten[t] ??= []
    if (Array.isArray(b.daten.settings)) b.daten.settings.forEach((e) => { if (e && typeof e === 'object') dashboardV3(e) })
    return b
  },
  (b) => {
    for (const t of ['body_measurements', 'coach_hints'] as const) b.daten[t] ??= []
    if (Array.isArray(b.daten.settings)) b.daten.settings.forEach((e) => { if (e && typeof e === 'object') einstellungenV4(e) })
    return b
  },
]

/** Prüft eine Datei vollständig, ohne etwas zu schreiben. */
export function pruefeBackup(text: string): Backup {
  let roh: unknown
  try { roh = JSON.parse(text) } catch { throw new AppFehler('Die Datei ist beschädigt oder kein Backup dieser App. Deine Daten wurden nicht verändert.') }
  const r = roh as Partial<Backup> | null
  if (!r || typeof r !== 'object' || r.app !== 'gym-app' || typeof r.daten !== 'object' || !r.daten) throw new AppFehler('Das ist kein Backup dieser App. Deine Daten wurden nicht verändert.')
  if (!Number.isInteger(r.schemaVersion) || r.schemaVersion! < 1) throw new AppFehler('Im Backup fehlt die Versionsangabe. Deine Daten wurden nicht verändert.')
  if (r.schemaVersion! > SCHEMA_VERSION) throw new AppFehler('Das Backup stammt aus einer neueren App-Version. Aktualisiere zuerst die App. Deine Daten wurden nicht verändert.')
  if (typeof r.exportedAt !== 'string' || Number.isNaN(Date.parse(r.exportedAt))) throw new AppFehler('Im Backup fehlt das Datum. Deine Daten wurden nicht verändert.')
  let b = r as Backup
  for (let v = b.schemaVersion; v < SCHEMA_VERSION; v++) b = BACKUP_MIGRATIONEN[v - 1](b)

  const daten = {} as Backup['daten']
  for (const t of TABELLEN_NAMEN) {
    const rows = b.daten[t]
    if (!Array.isArray(rows)) throw new AppFehler(`Im Backup fehlt der Bereich „${t}“. Deine Daten wurden nicht verändert.`)
    const ids = new Set<string>()
    daten[t] = rows.map((row, i) => {
      const ok = TABELLEN[t].safeParse(row)
      if (!ok.success) {
        const f = ok.error.issues[0]
        throw new AppFehler(`Ungültiger Eintrag im Backup (${t}, Nr. ${i + 1}, ${f.path.join('.') || 'Wert'}). Deine Daten wurden nicht verändert.`)
      }
      const x = ok.data as unknown as Row
      if (ids.has(x.id)) throw new AppFehler(`Doppelter Eintrag im Backup (${t}, Nr. ${i + 1}). Deine Daten wurden nicht verändert.`)
      ids.add(x.id)
      return x
    })
  }
  const verweis = (von: TabellenName, feld: string, auf: TabellenName) => {
    const ids = new Set(daten[auf].map((x) => x.id))
    if (daten[von].some((x) => !ids.has(x[feld] as string))) throw new AppFehler(`Das Backup ist unvollständig (${von} ohne passenden Eintrag in ${auf}). Deine Daten wurden nicht verändert.`)
  }
  verweis('plan_days', 'planId', 'plans')
  verweis('plan_exercises', 'planId', 'plans')
  verweis('plan_exercises', 'planTagId', 'plan_days')
  verweis('session_exercises', 'sessionId', 'sessions')
  verweis('session_sets', 'sessionId', 'sessions')
  verweis('session_sets', 'sessionUebungId', 'session_exercises')
  verweis('meal_items', 'mealId', 'meals')
  verweis('recipe_items', 'recipeId', 'recipes')
  return { app: 'gym-app', schemaVersion: SCHEMA_VERSION, exportedAt: b.exportedAt, daten }
}

export interface Vorschau { datum: string; trainings: number; plaene: number; saetze: number; essenstage: number; wiegetage: number; rezepte: number; messungen: number; hinweise: number; letztesTraining: string | null; neu: number; ersetzt: number; behalten: number }
export async function vorschau(b: Backup): Promise<Vorschau> {
  let neu = 0, ersetzt = 0, behalten = 0
  for (const t of TABELLEN_NAMEN) {
    const da = new Map(((await db.table(t).toArray()) as Row[]).map((x) => [x.id, x.updatedAt]))
    for (const x of b.daten[t]) {
      const alt = da.get(x.id)
      if (alt === undefined) neu++
      else if (x.updatedAt > alt) ersetzt++
      else behalten++
    }
  }
  const fertig = b.daten.sessions.filter((s) => s.status === 'fertig')
  return {
    datum: b.exportedAt, trainings: fertig.length, plaene: new Set(b.daten.plans.map((p) => p.gruppeId)).size, saetze: b.daten.session_sets.filter((s) => s.fertig).length,
    essenstage: new Set(b.daten.meal_items.map((x) => x.tag)).size, wiegetage: b.daten.weight_entries.length, rezepte: b.daten.recipes.length, messungen: b.daten.body_measurements.length, hinweise: b.daten.coach_hints.length,
    letztesTraining: fertig.map((s) => s.startedAt as string).sort().at(-1) ?? null, neu, ersetzt, behalten,
  }
}

/** Schreibt alles oder nichts. Gleiche IDs werden nicht doppelt angelegt; der neuere Stand gewinnt. */
export async function importiere(b: Backup): Promise<void> {
  await db.transaction('rw', db.tables, async () => {
    for (const t of TABELLEN_NAMEN) {
      const tab = db.table(t)
      const da = new Map(((await tab.toArray()) as Row[]).map((x) => [x.id, x.updatedAt]))
      await tab.bulkPut(b.daten[t].filter((x) => { const alt = da.get(x.id); return alt === undefined || x.updatedAt > alt }))
    }
    const aktiv = (await db.plans.where('status').equals('aktiv').toArray()).sort((x, y) => y.createdAt.localeCompare(x.createdAt))
    for (const p of aktiv.slice(1)) await db.plans.update(p.id, { status: 'archiviert', updatedAt: jetzt() })
    const alt = (await db.meta.get('letzter_export'))?.wert as string | undefined
    if (!alt || alt < b.exportedAt) await db.meta.put({ ...basis('letzter_export'), wert: b.exportedAt })
  })
}

const ERINNERUNG_TAGE = 14
/** Erinnerung 14 Tage nach dem letzten Export; ohne Export 14 Tage nach der Einrichtung. */
export async function backupStatus(heute = new Date()): Promise<{ letzter: string | null; faellig: boolean }> {
  const letzter = ((await db.meta.get('letzter_export'))?.wert as string | undefined) ?? null
  const ab = letzter ?? (await db.profile.toCollection().first())?.createdAt
  return { letzter, faellig: !!ab && tageZwischen(new Date(ab), heute) >= ERINNERUNG_TAGE }
}
