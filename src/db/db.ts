import Dexie, { type Table, type Transaction } from 'dexie'
import { GERAETE } from '../data/geraete'
import { UEBUNGEN } from '../data/uebungen'
import type { EigeneMahlzeit, EigenesRow, ErnaehrungRow, Mahlzeit, MahlzeitEintrag, ProduktRow, TagesZiel } from '../domain/ernaehrung'
import type { BerichtRow, EmpfehlungRow, GewichtRow, KoerperfettRow } from '../domain/fortschritt'
import type { CoachRow } from '../domain/coach'
import type { MassRow } from '../domain/koerperwerte'
import type { PlanMahlzeit, RezeptRow, RezeptZutat } from '../domain/rezepte'
import type {
  Einstellungen, Geraet, Meta, NutzerGeraet, Plan, PlanTag, PlanUebung, Profil, Rekord, Session, SessionSatz, SessionUebung, UebungEinstellung, UebungRow, ZielRow,
} from '../domain/types'

export const DB_NAME = 'gym-app'
export interface Migration { stores: Record<string, string | null>; upgrade?: (tx: Transaction) => void | Promise<unknown> }

/** Ergänzt die neuen Felder; alles andere bleibt. Gilt für die Datenbank und für alte Backups. */
export const profilV2 = (p: Record<string, unknown>): void => { p.wochentage ??= []; p.deload ??= true }

/** Zeigt die neuen Karten aus v3 an. Wer sein Dashboard nie umgebaut hat, bekommt die neue Standardreihenfolge. */
export const dashboardV3 = (e: Record<string, unknown>): void => {
  if (!Array.isArray(e.dashboard)) return
  const alt = e.dashboard as string[]
  e.dashboard = alt.join() === 'training,ernaehrung,ziel,letztes' ? ['training', 'ernaehrung', 'gewicht', 'fortschritt', 'ziel', 'letztes'] : [...alt, ...['gewicht', 'fortschritt'].filter((w) => !alt.includes(w))]
}

/** v4: Nutzungsart „komplett“ für alle, die die App schon nutzen, und die Coach-Karte nach dem nächsten Training. */
export const einstellungenV4 = (e: Record<string, unknown>): void => {
  e.nutzung ??= 'komplett'
  if (!Array.isArray(e.dashboard) || e.dashboard.includes('coach')) return
  const d = [...(e.dashboard as string[])], i = d.indexOf('training')
  d.splice(i + 1, 0, 'coach')
  e.dashboard = d
}

/** Jede Schema-Version genau ein Eintrag. Bestehende Einträge nie ändern, nur neue anhängen. */
export const MIGRATIONEN: Migration[] = [
  {
    stores: {
      profile: 'id', settings: 'id', goals: 'id', equipment: 'id', user_equipment: 'id', exercises: 'id, muster', exercise_settings: 'id',
      plans: 'id, gruppeId, status', plan_days: 'id, planId', plan_exercises: 'id, planId, planTagId',
      sessions: 'id, status, startedAt', session_exercises: 'id, sessionId, uebungId', session_sets: 'id, sessionId, sessionUebungId, uebungId',
      personal_records: 'id, uebungId, sessionId', meta: 'id',
    },
  },
  // v1.1: feste Wochentage und Deload-Wahl im Profil
  { stores: {}, upgrade: (tx) => tx.table('profile').toCollection().modify(profilV2) },
  // v2: Ernährung
  { stores: { food_products: 'id', custom_foods: 'id', meals: 'id, tag', meal_items: 'id, mealId, tag', daily_nutrition: 'id, tag', nutrition_goals: 'id' } },
  // v2: eigene Mahlzeiten
  { stores: { custom_meals: 'id' } },
  // v3: Gewicht, Rezepte, Wochenberichte, Vorschläge
  {
    stores: { weight_entries: 'id, tag', body_fat_entries: 'id, tag', recipes: 'id', recipe_items: 'id, recipeId', meal_plans: 'id, tag', weekly_reports: 'id', recommendations: 'id' },
    upgrade: (tx) => tx.table('settings').toCollection().modify(dashboardV3),
  },
  // v4: Körpermaße, Coach-Hinweise, Nutzungsart
  { stores: { body_measurements: 'id, tag', coach_hints: 'id, schluessel, status' }, upgrade: (tx) => tx.table('settings').toCollection().modify(einstellungenV4) },
]
export const SCHEMA_VERSION = MIGRATIONEN.length

export class GymDb extends Dexie {
  profile!: Table<Profil, string>
  settings!: Table<Einstellungen, string>
  goals!: Table<ZielRow, string>
  equipment!: Table<Geraet, string>
  user_equipment!: Table<NutzerGeraet, string>
  exercises!: Table<UebungRow, string>
  exercise_settings!: Table<UebungEinstellung, string>
  plans!: Table<Plan, string>
  plan_days!: Table<PlanTag, string>
  plan_exercises!: Table<PlanUebung, string>
  sessions!: Table<Session, string>
  session_exercises!: Table<SessionUebung, string>
  session_sets!: Table<SessionSatz, string>
  personal_records!: Table<Rekord, string>
  meta!: Table<Meta, string>
  food_products!: Table<ProduktRow, string>
  custom_foods!: Table<EigenesRow, string>
  meals!: Table<Mahlzeit, string>
  custom_meals!: Table<EigeneMahlzeit, string>
  meal_items!: Table<MahlzeitEintrag, string>
  daily_nutrition!: Table<TagesZiel, string>
  nutrition_goals!: Table<ErnaehrungRow, string>
  weight_entries!: Table<GewichtRow, string>
  body_fat_entries!: Table<KoerperfettRow, string>
  recipes!: Table<RezeptRow, string>
  recipe_items!: Table<RezeptZutat, string>
  meal_plans!: Table<PlanMahlzeit, string>
  weekly_reports!: Table<BerichtRow, string>
  recommendations!: Table<EmpfehlungRow, string>
  body_measurements!: Table<MassRow, string>
  coach_hints!: Table<CoachRow, string>

  constructor(name = DB_NAME, migrationen = MIGRATIONEN) {
    super(name)
    migrationen.forEach((m, i) => {
      const v = this.version(i + 1).stores(m.stores)
      if (m.upgrade) v.upgrade(m.upgrade)
    })
  }
}

export const db = new GymDb()

export class NeuereDatenError extends Error {}

const warte = <T>(r: IDBRequest<T>) => new Promise<T>((ok, no) => { r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error) })

/** Öffnet die Datenbank ohne Dexie. Gibt null zurück, wenn es sie noch nicht gibt. */
async function rohOeffnen(name: string): Promise<IDBDatabase | null> {
  return new Promise((ok, no) => {
    let neu = false
    const r = indexedDB.open(name)
    r.onupgradeneeded = () => { neu = true; r.transaction!.abort() }
    r.onsuccess = () => ok(r.result)
    r.onerror = (e) => { if (neu) { e.preventDefault(); ok(null) } else no(r.error) }
  })
}

export interface RohKopie { id: string; version: number; daten: Record<string, unknown[]> }
/** Liest den kompletten Inhalt unabhängig vom erwarteten Schema. */
export async function rohKopie(name = DB_NAME): Promise<RohKopie | null> {
  const roh = await rohOeffnen(name)
  if (!roh) return null
  try {
    const daten: Record<string, unknown[]> = {}
    const namen = [...roh.objectStoreNames]
    if (namen.length) {
      const tx = roh.transaction(namen, 'readonly')
      await Promise.all(namen.map(async (n) => { daten[n] = await warte(tx.objectStore(n).getAll()) }))
    }
    return { id: new Date().toISOString(), version: Math.floor(roh.version / 10), daten }
  } finally { roh.close() }
}

const sicherungsDb = (name: string) => {
  const s = new Dexie(`${name}-sicherung`)
  s.version(1).stores({ kopien: 'id' })
  return s
}
export async function letzteSicherung(name = DB_NAME): Promise<RohKopie | undefined> {
  const s = sicherungsDb(name)
  try { return (await s.table('kopien').orderBy('id').last()) as RohKopie | undefined } finally { s.close() }
}

/**
 * Öffnet die Datenbank. Steht eine Migration an, wird vorher eine lokale Kopie angelegt.
 * Schlägt die Migration fehl, bricht IndexedDB sie ab und der alte Stand bleibt erhalten.
 */
export async function oeffneDb(d: GymDb = db, ziel = SCHEMA_VERSION): Promise<void> {
  if (d.isOpen()) return
  const roh = await rohOeffnen(d.name)
  const version = roh ? Math.floor(roh.version / 10) : 0
  roh?.close()
  if (version > ziel) throw new NeuereDatenError('Die gespeicherten Daten stammen aus einer neueren App-Version.')
  if (version > 0 && version < ziel) {
    const kopie = await rohKopie(d.name)
    const s = sicherungsDb(d.name)
    try {
      await s.table('kopien').put(kopie)
      const ids = await s.table('kopien').orderBy('id').primaryKeys()
      await s.table('kopien').bulkDelete(ids.slice(0, -3))
    } finally { s.close() }
  }
  await d.open()
}

/** Mitgelieferte Stammdaten in die Tabellen schreiben, damit der Export vollständig lesbar ist. */
const KATALOG_STAND = '2026-12-16T00:00:00.000Z'
export async function schreibeKatalog(d: GymDb = db): Promise<void> {
  const kennung = `${KATALOG_STAND}:${UEBUNGEN.length}:${GERAETE.length}`
  if ((await d.meta.get('katalog'))?.wert === kennung) return
  const b = { createdAt: KATALOG_STAND, updatedAt: KATALOG_STAND }
  await d.transaction('rw', d.equipment, d.exercises, d.meta, async () => {
    await d.equipment.bulkPut(GERAETE.map((g) => ({ ...g, ...b })))
    await d.exercises.bulkPut(UEBUNGEN.map((u) => ({ ...u, ...b })))
    await setzeMeta('katalog', kennung, d)
  })
}

export const jetzt = () => new Date().toISOString()
export const neueId = (): string => crypto.randomUUID()
export const basis = (id = neueId()) => { const t = jetzt(); return { id, createdAt: t, updatedAt: t } }
export async function setzeMeta(id: string, wert: unknown, d: GymDb = db): Promise<void> {
  const alt = await d.meta.get(id)
  await d.meta.put({ ...basis(id), ...(alt ? { createdAt: alt.createdAt } : {}), wert })
}
