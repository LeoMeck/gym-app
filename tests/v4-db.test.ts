import Dexie from 'dexie'
import { beforeEach, describe, expect, it } from 'vitest'
import { erstelleBackup, importiere, pruefeBackup } from '../src/db/backup'
import { basis, db, GymDb, letzteSicherung, MIGRATIONEN, oeffneDb, schreibeKatalog } from '../src/db/db'
import * as kw from '../src/db/koerperwerte'
import * as repo from '../src/db/repo'
import type { CoachRow } from '../src/domain/coach'
import { plusTage, tagStr } from '../src/domain/datum'
import { leereUmfaenge } from '../src/domain/koerperwerte'
import { MUSKELN, type ProfilDaten } from '../src/domain/types'
import { WIDGETS, widgetErlaubt } from '../src/domain/widgets'
import { ladeAnpassung } from '../src/db/bericht'
import * as ern from '../src/db/ernaehrung'

export const PROFIL: ProfilDaten = {
  name: 'Leo', alter: 25, geschlecht: 'maennlich', groesseCm: 180, gewichtKg: 80, koerperfett: null, trainingsMonate: 12, regelmaessigkeit: 'meist', pauseMonate: 0,
  level: 'fortgeschritten', erfahrungMaschinen: 'viel', erfahrungFrei: 'etwas', tageProWoche: 4, minutenProEinheit: 75, wochentage: [], deload: true,
  prioritaeten: Object.fromEntries(MUSKELN.map((m) => [m, 'normal'])) as ProfilDaten['prioritaeten'], verletzungen: [], verletzungText: '', gemieden: [], bevorzugt: [],
}

const HEUTE = tagStr(new Date())
export const hinweisRow = (x: Partial<CoachRow> = {}): CoachRow => ({
  ...basis(), tag: HEUTE, schluessel: 'kraft:bankdruecken', regel: 'kraft', titel: 'Bankdrücken wird stärker', text: 'Gut so.', begruendung: ['+6 %'], daten: { e1rm: 80 },
  quelle: 'praxisregel', aktion: null, positiv: true, status: 'offen', beantwortetAt: null, ...x,
})

beforeEach(async () => {
  await oeffneDb()
  await repo.loescheAlles()
  await schreibeKatalog()
  await repo.speichereProfil(PROFIL, ['muskelaufbau'])
})

describe('Körpermaße speichern', () => {
  it('ein Eintrag pro Tag, leere Felder bleiben leer, ändern und löschen', async () => {
    await kw.speichereMasse(HEUTE, { ...leereUmfaenge(), bauch: 84.26, oberarm: 36 })
    await kw.speichereMasse(plusTage(HEUTE, -7), { ...leereUmfaenge(), bauch: 85 })
    expect((await kw.ladeMasse()).map((m) => [m.tag, m.bauch, m.taille])).toEqual([[plusTage(HEUTE, -7), 85, null], [HEUTE, 84.3, null]])
    await kw.speichereMasse(HEUTE, { ...leereUmfaenge(), bauch: 84 })
    expect(await kw.ladeMasse()).toHaveLength(2)
    expect((await kw.ladeMasse())[1]).toMatchObject({ bauch: 84, oberarm: null })
    await kw.loescheMasse(HEUTE)
    expect(await kw.ladeMasse()).toHaveLength(1)
  })
  it('prüft Eingaben vor dem Speichern', async () => {
    await expect(kw.speichereMasse(HEUTE, leereUmfaenge())).rejects.toThrow('mindestens einen')
    await expect(kw.speichereMasse(HEUTE, { ...leereUmfaenge(), brust: 400 })).rejects.toThrow('zwischen 10 und 250')
    await expect(kw.speichereMasse(HEUTE, { ...leereUmfaenge(), brust: -5 })).rejects.toThrow('zwischen')
    await expect(kw.speichereMasse(plusTage(HEUTE, 1), { ...leereUmfaenge(), brust: 100 })).rejects.toThrow('Zukunft')
    expect(await kw.ladeMasse()).toHaveLength(0)
  })
})

describe('Backup und Migration v4', () => {
  it('sichert Körpermaße, Coach-Hinweise und Nutzungsart und legt nichts doppelt an', async () => {
    await kw.speichereMasse(HEUTE, { ...leereUmfaenge(), taille: 80 })
    await db.coach_hints.put(hinweisRow({ aktion: { art: 'tausch', uebungId: 'bankdruecken', neuId: 'kh_bankdruecken' } }))
    await repo.aendereEinstellungen({ nutzung: 'training' })
    const b = await erstelleBackup()
    expect(b.schemaVersion).toBe(MIGRATIONEN.length)
    expect([b.daten.body_measurements.length, b.daten.coach_hints.length]).toEqual([1, 1])
    await repo.loescheAlles()
    for (let i = 0; i < 2; i++) { await importiere(pruefeBackup(JSON.stringify(b))); expect((await erstelleBackup()).daten).toEqual(b.daten) }
    expect((await repo.ladeEinstellungen()).nutzung).toBe('training')
    const kaputt = structuredClone(b) as any; kaputt.daten.body_measurements[0].taille = 900
    expect(() => pruefeBackup(JSON.stringify(kaputt))).toThrow('Ungültiger Eintrag')
    const falsch = structuredClone(b) as any; falsch.daten.coach_hints[0].aktion = { art: 'tausch', uebungId: 'gibtsnicht', neuId: 'x' }
    expect(() => pruefeBackup(JSON.stringify(falsch))).toThrow('Ungültiger Eintrag')
  })
  it('importiert Backups aus v3 und älter: Nutzung „komplett“, Coach-Karte nach dem Training', async () => {
    const b = (await erstelleBackup()) as any
    delete b.daten.body_measurements; delete b.daten.coach_hints
    b.daten.settings = [{ ...repo.STANDARD_EINSTELLUNGEN, id: 'einstellungen', createdAt: new Date().toISOString(), updatedAt: new Date(Date.now() + 1e6).toISOString(), dashboard: ['ziel', 'training', 'ernaehrung', 'gewicht', 'fortschritt', 'letztes'] }]
    delete b.daten.settings[0].nutzung
    await kw.speichereMasse(HEUTE, { ...leereUmfaenge(), huefte: 95 })
    for (const v of [5, 4, 1]) {
      const alt = structuredClone(b); alt.schemaVersion = v
      if (v < 5) for (const t of ['weight_entries', 'body_fat_entries', 'recipes', 'recipe_items', 'meal_plans', 'weekly_reports', 'recommendations']) delete alt.daten[t]
      if (v < 4) delete alt.daten.custom_meals
      if (v === 1) { for (const t of ['nutrition_goals', 'food_products', 'custom_foods', 'daily_nutrition', 'meals', 'meal_items']) delete alt.daten[t]; for (const p of alt.daten.profile) { delete p.wochentage; delete p.deload } }
      await importiere(pruefeBackup(JSON.stringify(alt)))
      expect(await kw.ladeMasse()).toHaveLength(1)
      const e = await repo.ladeEinstellungen()
      expect(e.nutzung).toBe('komplett')
      expect(e.dashboard.slice(0, 3)).toEqual(['ziel', 'training', 'coach'])
      expect([...e.dashboard].sort()).toEqual([...WIDGETS].sort())
    }
  })
  it('Datenbank v3 → v4: Daten bleiben, Sicherungskopie liegt vor', async () => {
    await Dexie.delete('mig-v4')
    const a = new GymDb('mig-v4', MIGRATIONEN.slice(0, 5))
    await oeffneDb(a, 5)
    await a.table('settings').put({ id: 'einstellungen', dashboard: ['gewicht', 'training', 'letztes'], thema: 'hell' })
    await a.table('weight_entries').put({ id: 'gewicht-2026-12-01', tag: '2026-12-01', kg: 80 })
    a.close()
    const n = new GymDb('mig-v4')
    await oeffneDb(n)
    expect(await n.settings.toArray()).toEqual([{ id: 'einstellungen', dashboard: ['gewicht', 'training', 'coach', 'letztes'], thema: 'hell', nutzung: 'komplett' }])
    expect(await n.weight_entries.count()).toBe(1)
    expect(await n.body_measurements.count()).toBe(0)
    expect((await letzteSicherung('mig-v4'))?.version).toBe(5)
    n.close()
  })
})

describe('Nutzungsarten', () => {
  it('blendet Karten aus, ohne sie zu vergessen', () => {
    expect(WIDGETS.filter((w) => !widgetErlaubt(w, 'komplett'))).toEqual([])
    expect(WIDGETS.filter((w) => !widgetErlaubt(w, 'training'))).toEqual(['ernaehrung'])
    expect(WIDGETS.filter((w) => !widgetErlaubt(w, 'begleiter'))).toEqual(['coach', 'ernaehrung'])
  })
  it('ohne Ernährung gibt es keine Kalorienanpassung, die Daten bleiben', async () => {
    await ern.speichereErnaehrung({ beruf: 'sitzend', alltag: 'wenig', schritte: 8000, ziel: 'aufbau', zielKg: null, form: 'alles', allergien: [], unvertraeglich: [], ungemocht: [], eigeneZiele: null })
    expect(await ladeAnpassung(HEUTE)).not.toBeNull()
    await repo.aendereEinstellungen({ nutzung: 'training' })
    expect(await ladeAnpassung(HEUTE)).toBeNull()
    expect(await db.nutrition_goals.count()).toBe(1)
    await repo.aendereEinstellungen({ nutzung: 'komplett' })
    expect(await ladeAnpassung(HEUTE)).not.toBeNull()
  })
})

// ---------- Coach ----------
import * as coach from '../src/db/coach'
import { SPLITS } from '../src/data/splits'
import { erstellePlan } from '../src/domain/planer'
import { ladeTrainingsdaten } from '../src/db/fortschritt'

async function mitPlan() {
  const e = erstellePlan(SPLITS[4][0], repo.planEingabe((await repo.ladeProfil())!))
  await repo.speicherePlan({ name: e.name, splitId: e.splitId, tage: e.tage, level: 'fortgeschritten' })
  return (await repo.aktiverPlan())!
}
/** Training an Tag 0 mit festen Werten für alle Sätze der ersten Übung */
async function trainiere(plan: repo.PlanVoll, am: Date, gewicht = 60, wdh = 8) {
  const id = await repo.starteTraining(plan, 0, am)
  const u = (await repo.ladeSession(id))!.uebungen[0]
  for (const s of u.saetze) { await repo.aendereSatz(s.id, { gewicht, wdh, rir: 0 }); await repo.setzeFertig(s.id, true) }
  await repo.beendeTraining(id)
  return id
}
const vorTagen = (n: number) => { const d = new Date(); d.setDate(d.getDate() - n); d.setHours(10, 0, 0, 0); return d }

describe('Coach: speichern, annehmen, ablehnen', () => {
  it('erkennt Stagnation aus echten Trainings, Ablehnen hält ihn 3 Wochen fern', async () => {
    const plan = await mitPlan()
    for (const t of [40, 33, 26, 19, 12, 5]) await trainiere(plan, vorTagen(t))
    await coach.pruefeCoach()
    const erste = plan.tage[0].uebungen[0].uebungId
    const h = (await coach.ladeOffeneHinweise()).find((x) => x.schluessel === `stagnation:${erste}`)!
    expect(h).toBeDefined()
    await coach.pruefeCoach()
    expect((await coach.ladeOffeneHinweise()).filter((x) => x.schluessel === h.schluessel)).toHaveLength(1)
    await coach.beantworteHinweis(h.id, false)
    expect((await repo.aktiverPlan())!.plan.id).toBe(plan.plan.id)
    await coach.pruefeCoach()
    expect((await coach.ladeOffeneHinweise()).some((x) => x.schluessel === h.schluessel)).toBe(false)
    // Nach 3 Wochen darf er wiederkommen, wenn er noch zutrifft
    await db.coach_hints.update(h.id, { beantwortetAt: vorTagen(22).toISOString() })
    await coach.pruefeCoach()
    expect((await db.coach_hints.where('schluessel').equals(h.schluessel).toArray()).map((x) => x.status).sort()).toEqual(['abgelehnt', 'offen'])
  })
  it('Annehmen eines Tauschs erzeugt eine neue Planversion, alte Trainings bleiben unverändert', async () => {
    const plan = await mitPlan()
    const sid = await trainiere(plan, vorTagen(3))
    const vorher = await db.session_exercises.where('sessionId').equals(sid).toArray()
    const alt = plan.tage[0].uebungen[0].uebungId
    await db.coach_hints.put(hinweisRow({ schluessel: `stagnation:${alt}`, regel: 'stagnation', positiv: false, aktion: { art: 'tausch', uebungId: alt, neuId: 'kh_bankdruecken' === alt ? 'bankdruecken' : 'kh_bankdruecken' } }))
    const h = (await coach.ladeOffeneHinweise())[0]
    // Ohne Annehmen ändert sich nichts
    expect((await repo.aktiverPlan())!.plan.id).toBe(plan.plan.id)
    await coach.beantworteHinweis(h.id, true)
    const neu = (await repo.aktiverPlan())!
    expect(neu.plan.version).toBe(plan.plan.version + 1)
    expect(neu.tage[0].uebungen.some((u) => u.uebungId === alt)).toBe(false)
    expect((await repo.ladePlan(plan.plan.id))!.tage[0].uebungen[0].uebungId).toBe(alt)
    expect(await db.session_exercises.where('sessionId').equals(sid).toArray()).toEqual(vorher)
    expect((await db.coach_hints.get(h.id))!.status).toBe('angenommen')
    await expect(coach.beantworteHinweis(h.id, true)).rejects.toThrow('nicht mehr aktuell')
  })
  it('Sätze ändern prüft den Planstand, Deload gilt sofort', async () => {
    const plan = await mitPlan()
    const u = plan.tage[0].uebungen[0]
    await db.coach_hints.put(hinweisRow({ schluessel: 'zu_wenig:x', regel: 'zu_wenig', aktion: { art: 'saetze', aenderungen: [{ uebungId: u.uebungId, tagName: plan.tage[0].name, von: u.saetze + 1, nach: u.saetze + 2 }] } }))
    const h = (await coach.ladeOffeneHinweise())[0]
    await expect(coach.beantworteHinweis(h.id, true)).rejects.toThrow('geändert')
    expect((await db.coach_hints.get(h.id))!.status).toBe('offen')
    await db.coach_hints.update(h.id, { aktion: { art: 'saetze', aenderungen: [{ uebungId: u.uebungId, tagName: plan.tage[0].name, von: u.saetze, nach: u.saetze + 1 }] } })
    await coach.beantworteHinweis(h.id, true)
    expect((await repo.aktiverPlan())!.tage[0].uebungen[0].saetze).toBe(u.saetze + 1)
    const d = await db.coach_hints.put(hinweisRow({ schluessel: 'deload', regel: 'deload', aktion: { art: 'deload' } }))
    expect((await repo.ladeBlock((await repo.aktiverPlan())!.plan))!.phase).toBe('aufbau')
    await coach.beantworteHinweis(d, true)
    expect((await repo.ladeBlock((await repo.aktiverPlan())!.plan))!.phase).toBe('deload')
  })
  it('Trainingsbegleiter: keine Hinweise; getauschte Übungen zählen als ausgelassen', async () => {
    const plan = await mitPlan()
    for (const t of [40, 33, 26, 19, 12, 5]) await trainiere(plan, vorTagen(t))
    await repo.aendereEinstellungen({ nutzung: 'begleiter' })
    await coach.pruefeCoach()
    expect(await db.coach_hints.count()).toBe(0)
    const id = await repo.starteTraining(plan, 0, vorTagen(1))
    const s = (await repo.ladeSession(id))!
    await repo.tauscheUebung(s.uebungen[1].id, 'kh_curl')
    await repo.aendereSessionUebung(s.uebungen[2].id, { status: 'uebersprungen' })
    const s2 = (await repo.ladeSession(id))!
    for (const x of s2.uebungen[0].saetze) await repo.setzeFertig(x.id, true)
    await repo.beendeTraining(id)
    expect((await ladeTrainingsdaten()).at(-1)!.ausgelassen).toEqual(expect.arrayContaining([s.uebungen[1].uebungId, s.uebungen[2].uebungId]))
  })
})
