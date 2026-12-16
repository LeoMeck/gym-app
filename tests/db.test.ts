import Dexie from 'dexie'
import { beforeEach, describe, expect, it } from 'vitest'
import { SPLITS } from '../src/data/splits'
import { backupStatus, erstelleBackup, importiere, pruefeBackup, vorschau } from '../src/db/backup'
import { db, GymDb, letzteSicherung, MIGRATIONEN, NeuereDatenError, oeffneDb, schreibeKatalog } from '../src/db/db'
import * as repo from '../src/db/repo'
import { erstellePlan } from '../src/domain/planer'
import { MUSKELN, type ProfilDaten } from '../src/domain/types'

export const PROFIL: ProfilDaten = {
  name: 'Leo', alter: 25, geschlecht: 'maennlich', groesseCm: 180, gewichtKg: 80, koerperfett: null, trainingsMonate: 12, regelmaessigkeit: 'meist', pauseMonate: 0,
  level: 'fortgeschritten', erfahrungMaschinen: 'viel', erfahrungFrei: 'etwas', tageProWoche: 4, minutenProEinheit: 75, wochentage: [], deload: true,
  prioritaeten: Object.fromEntries(MUSKELN.map((m) => [m, 'normal'])) as ProfilDaten['prioritaeten'], verletzungen: [], verletzungText: '', gemieden: [], bevorzugt: [],
}
async function einrichten() {
  await repo.speichereProfil(PROFIL, ['muskelaufbau'])
  const e = erstellePlan(SPLITS[4][0], repo.planEingabe((await repo.ladeProfil())!))
  await repo.speicherePlan({ name: e.name, splitId: e.splitId, tage: e.tage, level: 'fortgeschritten' })
  return (await repo.aktiverPlan())!
}
/** Führt ein Training durch, in dem die erste Übung die angegebenen Werte bekommt. */
async function trainiere(plan: repo.PlanVoll, tag: number, gewicht: number, wdh: number[], am: Date) {
  const id = await repo.starteTraining(plan, tag, am)
  const u = (await repo.ladeSession(id))!.uebungen[0]
  while ((await repo.ladeSession(id))!.uebungen[0].saetze.length < wdh.length) await repo.ergaenzeSatz(u.id)
  const saetze = (await repo.ladeSession(id))!.uebungen[0].saetze
  for (const [i, w] of wdh.entries()) { await repo.aendereSatz(saetze[i].id, { gewicht, wdh: w, rir: u.ziel.rir }); await repo.setzeFertig(saetze[i].id, true) }
  await repo.beendeTraining(id)
  return id
}

beforeEach(async () => {
  await oeffneDb()
  await Promise.all(db.tables.map((t) => t.clear()))
  await schreibeKatalog()
})

describe('v1.1: ohne RIR, 10RM, vorzeitig beenden', () => {
  it('neue Sätze haben keinen RIR, alte Werte bleiben gespeichert', async () => {
    const p = await einrichten()
    const alt = await trainiere(p, 0, 60, [10], new Date('2026-12-01T10:00:00Z'))
    const id = await repo.starteTraining(p, 0)
    expect((await repo.ladeSession(id))!.uebungen.flatMap((u) => u.saetze).every((s) => s.rir === null)).toBe(true)
    expect((await repo.ladeSession(alt))!.uebungen[0].saetze.find((s) => s.fertig)!.rir).not.toBeNull()
  })
  it('10RM kommt aus beendeten Trainings', async () => {
    const p = await einrichten()
    const uebungId = p.tage[0].uebungen[0].uebungId
    expect(await repo.ladeRm10(uebungId)).toBeNull()
    const id = await trainiere(p, 0, 60, [10], new Date())
    await repo.korrigiereSatz((await repo.ladeSession(id))!.uebungen[0].saetze[0].id, { gewicht: 70, wdh: 10, rir: null })
    expect(await repo.ladeRm10(uebungId)).toMatchObject({ kg: 70, sicher: false })
  })
  it('vorzeitig beendet: nur absolvierte Sätze zählen, der Rest ist als offen aufgelistet', async () => {
    const p = await einrichten()
    const id = await repo.starteTraining(p, 0)
    const ue = (await repo.ladeSession(id))!.uebungen
    await repo.aendereSatz(ue[0].saetze[0].id, { gewicht: 60, wdh: 8 })
    await repo.setzeFertig(ue[0].saetze[0].id, true)
    await repo.beendeTraining(id)
    const a = (await repo.werteAus(id))!
    expect(a).toMatchObject({ saetze: 1, wdh: 8, volumen: 480 })
    expect(a.uebungen).toHaveLength(1)
    expect(a.offen[0]).toMatchObject({ name: ue[0].name, erledigt: 1, geplant: ue[0].saetze.length })
    expect(a.offen.slice(1).every((x) => x.erledigt === 0)).toBe(true)
    expect(a.offen).toHaveLength(ue.length)
    expect(await repo.ladeVerlauf(ue[1].uebungId)).toEqual([])
  })
})

describe('Speicherung', () => {
  it('speichert Profil und Ziele und lehnt unmögliche Werte ab', async () => {
    await repo.speichereProfil(PROFIL, ['muskelaufbau', 'maximalkraft'])
    await repo.speichereProfil({ ...PROFIL, alter: 26 }, ['fettabbau'])
    const p = (await repo.ladeProfil())!
    expect(p.profil.alter).toBe(26)
    expect(p.ziele).toEqual(['fettabbau'])
    await expect(repo.speichereProfil({ ...PROFIL, gewichtKg: -5 }, [])).rejects.toThrow()
    expect((await repo.ladeProfil())!.profil.gewichtKg).toBe(80)
  })
  it('Pausentimer ist standardmäßig aus', async () => {
    expect((await repo.ladeEinstellungen()).pausentimer).toBe(false)
    await repo.aendereEinstellungen({ pausentimer: true })
    expect((await repo.ladeEinstellungen()).pausentimer).toBe(true)
    // Einstellungen aus der Zeit vor der Farbwahl bleiben gültig
    const { thema: _t, akzent: _a, ...alt } = await repo.ladeEinstellungen()
    await db.settings.put(alt as never)
    expect(await repo.ladeEinstellungen()).toMatchObject({ thema: 'dunkel', akzent: 'lavendel', pausentimer: true })
  })
  it('Planänderung legt eine neue Version an, altes Training behält seinen Stand', async () => {
    const p1 = await einrichten()
    const id = await trainiere(p1, 0, 60, [10], new Date())
    const vorher = await repo.ladeSession(id)
    const tage = p1.tage.map((t) => ({ name: t.name + ' neu', muskeln: t.muskeln, uebungen: t.uebungen.slice(1) }))
    await repo.speicherePlan({ name: 'Neu', splitId: p1.plan.splitId, tage, level: 'fortgeschritten' }, p1.plan)
    const p2 = (await repo.aktiverPlan())!
    expect(p2.plan).toMatchObject({ version: 2, gruppeId: p1.plan.gruppeId, blockStart: p1.plan.blockStart })
    expect(await repo.ladeSession(id)).toEqual(vorher)
    expect((await repo.ladePlan(p1.plan.id))!.tage).toEqual(p1.tage)
    expect(await repo.naechsterTagIndex(p2)).toBe(1)
  })
  it('lehnt leere Tage und ungültige Bereiche ab', async () => {
    const p = await einrichten()
    const tag = { ...p.tage[0], uebungen: [{ ...p.tage[0].uebungen[0], wdhMin: 12, wdhMax: 8 }] }
    await expect(repo.speicherePlan({ name: 'x', splitId: 'x', tage: [tag], level: 'anfaenger' })).rejects.toThrow('größer')
    await expect(repo.speicherePlan({ name: 'x', splitId: 'x', tage: [{ ...tag, uebungen: [] }], level: 'anfaenger' })).rejects.toThrow()
    expect((await repo.aktiverPlan())!.plan.id).toBe(p.plan.id)
  })
})

describe('Live-Training', () => {
  it('überlebt einen Neustart mitten im Satz', async () => {
    const p = await einrichten()
    const id = await repo.starteTraining(p, 0)
    const s = (await repo.ladeSession(id))!.uebungen[0].saetze
    await repo.aendereSatz(s[0].id, { gewicht: 62.5, wdh: 9, rir: 1 })
    await repo.setzeFertig(s[0].id, true)
    await repo.setzeAktuelleUebung(id, 2)
    const stand = await repo.ladeSession(id)
    db.close()
    await oeffneDb()
    expect((await repo.laufendeSession())?.id).toBe(id)
    expect(await repo.ladeSession(id)).toEqual(stand)
    expect(stand!.session.aktuelleUebung).toBe(2)
    await expect(repo.starteTraining(p, 1)).rejects.toThrow('läuft schon')
  })
  it('übernimmt ein neues Gewicht für offene Folgesätze, nicht für erledigte', async () => {
    const p = await einrichten()
    const id = await repo.starteTraining(p, 0)
    const s = (await repo.ladeSession(id))!.uebungen[0].saetze
    await repo.aendereSatz(s[0].id, { gewicht: 60 })
    await repo.setzeFertig(s[0].id, true)
    await repo.aendereSatz(s[1].id, { gewicht: 65 })
    await repo.aendereSatz(s[1].id, { wdh: 11 })
    const n = (await repo.ladeSession(id))!.uebungen[0].saetze
    expect(n.map((x) => x.gewicht)).toEqual([60, ...s.slice(1).map(() => 65)])
    expect(n.map((x) => x.wdh)).toEqual([s[0].wdh, ...s.slice(1).map(() => 11)])
    await expect(repo.aendereSatz(s[0].id, { gewicht: -1 })).rejects.toThrow()
  })
  it('belegt mit dem letzten Training vor und steigert nur nach Bestätigung', async () => {
    const p = await einrichten()
    const z = p.tage[0].uebungen[0]
    await trainiere(p, 0, 60, Array(z.saetze).fill(z.wdhMax), new Date(Date.now() - 3 * 864e5))
    const id = await repo.starteTraining(p, 0)
    let u = (await repo.ladeSession(id))!.uebungen[0]
    expect(u.saetze.every((s) => s.gewicht === 60)).toBe(true)
    expect(u.vorschlagKg).toBe(62.5)
    await repo.beantworteVorschlag(u.id, true)
    u = (await repo.ladeSession(id))!.uebungen[0]
    expect(u.vorschlagKg).toBeNull()
    expect(u.saetze.every((s) => s.gewicht === 62.5 && s.wdh === z.wdhMin)).toBe(true)
  })
  it('tauscht eine Übung und behält erledigte Sätze', async () => {
    const p = await einrichten()
    const id = await repo.starteTraining(p, 0)
    const v = (await repo.ladeSession(id))!
    await repo.setzeFertig(v.uebungen[0].saetze[0].id, true)
    await repo.tauscheUebung(v.uebungen[0].id, 'brustpresse')
    const n = (await repo.ladeSession(id))!
    expect(n.uebungen).toHaveLength(v.uebungen.length + 1)
    expect(n.uebungen[0].saetze).toHaveLength(1)
    expect(n.uebungen[1]).toMatchObject({ uebungId: 'brustpresse', ersetztName: v.uebungen[0].name })
    expect(n.uebungen[1].saetze).toHaveLength(v.uebungen[0].ziel.saetze - 1)
    expect(n.uebungen.map((u) => u.reihenfolge)).toEqual(n.uebungen.map((_, i) => i))
    await repo.tauscheUebung(n.uebungen[2].id, 'latzug_eng')
    expect((await repo.ladeSession(id))!.uebungen).toHaveLength(n.uebungen.length)
  })
  it('zählt Pausen nicht zur Dauer', () => {
    const s = { startedAt: '2026-01-01T10:00:00.000Z', finishedAt: '2026-01-01T11:00:00.000Z', pausiertMs: 6e5, pausiertSeit: null } as never
    expect(repo.dauerMs(s)).toBe(50 * 6e4)
  })
  it('beendet, vergleicht, erkennt Rekorde und rechnet nach einer Korrektur neu', async () => {
    const p = await einrichten()
    await trainiere(p, 0, 60, [10, 9, 8], new Date(Date.now() - 4 * 864e5))
    const id = await trainiere(p, 0, 60, [10, 10, 9], new Date())
    const a = (await repo.werteAus(id))!
    expect(a).toMatchObject({ saetze: 3, wdh: 29, volumen: 1740, volumenVorher: 1620, bewertet: 1, besser: 1 })
    expect(a.uebungen[0].vergleich?.text).toContain('+2 Wdh.')
    expect(a.rekorde.map((r) => r.typ)).toEqual(['volumen'])
    await repo.korrigiereSatz(a.uebungen[0].uebung.saetze[0].id, { gewicht: 70, wdh: 10, rir: 2 })
    expect((await repo.werteAus(id))!.rekorde.map((r) => r.typ).sort()).toEqual(['e1rm', 'gewicht', 'volumen'])
    await repo.loescheTraining(id)
    expect(await db.personal_records.where('sessionId').equals(id).count()).toBe(0)
    expect(await db.session_sets.where('sessionId').equals(id).count()).toBe(0)
  })
  it('beendet kein leeres Training', async () => {
    const id = await repo.starteTraining(await einrichten(), 0)
    await expect(repo.beendeTraining(id)).rejects.toThrow('Noch kein Satz')
    expect((await repo.laufendeSession())?.id).toBe(id)
  })
  it('Deload-Woche: weniger Sätze und Gewicht', async () => {
    const p = await einrichten()
    const start = new Date(p.plan.blockStart + 'T10:00:00')
    const tag = (n: number) => new Date(start.getTime() + n * 864e5)
    for (let w = 0; w < 6; w++) await trainiere(p, 0, 60, [8, 8, 8], tag(w * 7))
    expect((await repo.ladeBlock(p.plan, tag(42)))?.phase).toBe('deload')
    // Ohne Deload-Wochen bleibt es ein normales Training
    await repo.speichereProfil({ ...PROFIL, deload: false }, ['muskelaufbau'])
    expect(await repo.ladeBlock(p.plan, tag(42))).toBeNull()
    await repo.speichereProfil(PROFIL, ['muskelaufbau'])
    const v = (await repo.ladeSession(await repo.starteTraining(p, 0, tag(42))))!
    expect(v.session.deload).toBe(true)
    expect(v.uebungen[0].saetze).toHaveLength(Math.ceil(p.tage[0].uebungen[0].saetze / 2))
    expect(v.uebungen[0].saetze[0].gewicht).toBe(52.5)
  })
})

describe('Backup', () => {
  it('stellt alles wieder her und legt bei Wiederholung nichts doppelt an', async () => {
    const p = await einrichten()
    await trainiere(p, 0, 60, [10, 9, 8], new Date())
    await repo.starteTraining(p, 1)
    const b = await erstelleBackup()
    const text = JSON.stringify(b)
    await repo.loescheAlles()
    expect(await repo.ladeProfil()).toBeNull()
    for (let i = 0; i < 2; i++) {
      const g = pruefeBackup(text)
      const v = await vorschau(g)
      expect(v).toMatchObject(i ? { neu: 0, ersetzt: 0, trainings: 1 } : { behalten: 0, trainings: 1, saetze: 3 })
      await importiere(g)
      expect((await erstelleBackup()).daten).toEqual(b.daten)
    }
    expect(await repo.laufendeSession()).not.toBeNull()
  })
  it('liest Backups aus v1 ohne die neuen Felder und behält die Geräteliste', async () => {
    const p = await einrichten()
    await trainiere(p, 0, 60, [10], new Date())
    const b = (await erstelleBackup()) as any
    b.schemaVersion = 1
    for (const x of b.daten.profile) { delete x.wochentage; delete x.deload }
    b.daten.user_equipment = [{ id: 'geraet-bank', createdAt: b.exportedAt, updatedAt: b.exportedAt, geraetId: 'bank', vorhanden: false }]
    await repo.loescheAlles()
    await importiere(pruefeBackup(JSON.stringify(b)))
    expect((await repo.ladeProfil())!.profil).toMatchObject({ wochentage: [], deload: true, gewichtKg: 80 })
    expect(await repo.fertigeSessions()).toHaveLength(1)
    expect((await erstelleBackup()).daten.user_equipment).toHaveLength(1)
  })
  it('überschreibt neuere lokale Daten nicht', async () => {
    await einrichten()
    const g = pruefeBackup(JSON.stringify(await erstelleBackup()))
    await new Promise((r) => setTimeout(r, 5))
    await repo.speichereProfil({ ...PROFIL, gewichtKg: 85 }, ['muskelaufbau'])
    await importiere(g)
    expect((await repo.ladeProfil())!.profil.gewichtKg).toBe(85)
  })
  it('lehnt ungültige Dateien ab', async () => {
    const p = await einrichten()
    await trainiere(p, 0, 60, [10], new Date())
    const gut = await erstelleBackup()
    const kaputt = (f: (b: any) => void) => { const b = structuredClone(gut); f(b); return JSON.stringify(b) }
    for (const t of [
      'kein json', 'null', '{}', JSON.stringify(gut).slice(0, 500),
      kaputt((b) => { b.schemaVersion = 99 }), kaputt((b) => { delete b.daten.sessions }), kaputt((b) => { b.daten.session_sets[0].gewicht = -10 }),
      kaputt((b) => { delete b.daten.session_sets[0].wdh }), kaputt((b) => { b.daten.sessions = [] }), kaputt((b) => { b.daten.plans.push(b.daten.plans[0]) }),
    ]) expect(() => pruefeBackup(t)).toThrow(repo.AppFehler)
    expect((await erstelleBackup()).daten).toEqual(gut.daten)
  })
  it('schreibt alles oder nichts', async () => {
    await einrichten()
    const vorher = await erstelleBackup()
    const b = structuredClone(vorher)
    b.daten.goals.push({ ...b.daten.goals[0], id: 'neu-1' })
    b.daten.personal_records = [{ kein: 'schluessel' } as never]
    await expect(importiere(b)).rejects.toThrow()
    expect((await erstelleBackup()).daten).toEqual(vorher.daten)
  })
  it('erinnert nach 14 Tagen', async () => {
    await einrichten()
    const in_ = (n: number) => new Date(Date.now() + n * 864e5)
    expect((await backupStatus(in_(13))).faellig).toBe(false)
    expect((await backupStatus(in_(14))).faellig).toBe(true)
    await repo.merkeExport()
    expect((await backupStatus(in_(1))).faellig).toBe(false)
  })
})

describe('Migration', () => {
  it('v1 → v2 ergänzt das Profil und lässt alles andere unverändert', async () => {
    await Dexie.delete('mig-v2')
    const a = new GymDb('mig-v2', MIGRATIONEN.slice(0, 1))
    await oeffneDb(a, 1)
    const { wochentage: _, deload: __, ...alt } = PROFIL
    const b = { id: 'profil', createdAt: 'a', updatedAt: 'a' }
    await a.profile.put({ ...alt, ...b } as never)
    await a.session_sets.put({ id: 's', wdh: 9, rir: 2 } as never)
    a.close()
    const n = new GymDb('mig-v2')
    await oeffneDb(n)
    expect(await n.profile.toArray()).toEqual([{ ...alt, ...b, wochentage: [], deload: true }])
    expect(await n.session_sets.toArray()).toEqual([{ id: 's', wdh: 9, rir: 2 }])
    expect((await letzteSicherung('mig-v2'))?.version).toBe(1)
    n.close()
  })
  const neu = MIGRATIONEN.length + 1
  const v2 = (upgrade: () => void) => [...MIGRATIONEN, { stores: { zukunft: 'id' }, upgrade }]
  const alt = async (name: string) => {
    await Dexie.delete(name)
    const d = new GymDb(name)
    await oeffneDb(d)
    await d.meta.put({ id: 'x', createdAt: 'a', updatedAt: 'a', wert: 42 })
    d.close()
  }
  it('sichert vorher und behält alle Daten', async () => {
    await alt('mig-ok')
    const d = new GymDb('mig-ok', v2(() => {}))
    await oeffneDb(d, neu)
    expect((await d.meta.get('x'))?.wert).toBe(42)
    expect(d.tables.some((t) => t.name === 'zukunft')).toBe(true)
    expect((await letzteSicherung('mig-ok'))?.daten.meta).toHaveLength(1)
    d.close()
  })
  it('bei einem Fehler bleibt der alte Stand erhalten', async () => {
    await alt('mig-kaputt')
    const d = new GymDb('mig-kaputt', v2(() => { throw new Error('kaputt') }))
    await expect(oeffneDb(d, neu)).rejects.toThrow()
    d.close()
    const a = new GymDb('mig-kaputt')
    await oeffneDb(a)
    expect((await a.meta.get('x'))?.wert).toBe(42)
    a.close()
  })
  it('verweigert Daten einer neueren Version', async () => {
    await Dexie.delete('mig-neu')
    const n = new GymDb('mig-neu', v2(() => {}))
    await oeffneDb(n, neu)
    n.close()
    await expect(oeffneDb(new GymDb('mig-neu'))).rejects.toThrow(NeuereDatenError)
  })
})
