import Dexie, { liveQuery } from 'dexie'
import { beforeEach, describe, expect, it } from 'vitest'
import { erstelleBackup, importiere, pruefeBackup, vorschau } from '../src/db/backup'
import { db, GymDb, letzteSicherung, MIGRATIONEN, oeffneDb, schreibeKatalog } from '../src/db/db'
import * as ern from '../src/db/ernaehrung'
import { beobachtbar } from '../src/db/live'
import { leseProdukt } from '../src/db/off'
import * as repo from '../src/db/repo'
import type { ErnaehrungDaten, LebensmittelDaten } from '../src/domain/ernaehrung'
import { MUSKELN, type ProfilDaten } from '../src/domain/types'

const PROFIL: ProfilDaten = {
  name: 'Leo', alter: 25, geschlecht: 'maennlich', groesseCm: 180, gewichtKg: 80, koerperfett: null, trainingsMonate: 12, regelmaessigkeit: 'meist', pauseMonate: 0, level: 'fortgeschritten', erfahrungMaschinen: 'viel', erfahrungFrei: 'etwas',
  tageProWoche: 4, minutenProEinheit: 70, wochentage: [], deload: true, prioritaeten: Object.fromEntries(MUSKELN.map((m) => [m, 'normal'])) as ProfilDaten['prioritaeten'], verletzungen: [], verletzungText: '', gemieden: [], bevorzugt: [],
}
const ANGABEN: ErnaehrungDaten = { beruf: 'sitzend', alltag: 'wenig', schritte: 8000, ziel: 'halten', zielKg: null, form: 'alles', allergien: [], unvertraeglich: [], ungemocht: [], eigeneZiele: null }
const REIS: LebensmittelDaten = { name: 'Reis gekocht', marke: '', einheit: 'g', pro100: { kcal: 130, protein: 2.7, kh: 28, fett: 0.3, zucker: null, gesaettigt: null, ballaststoffe: null, salz: null }, portionen: [], zutaten: '', allergene: [], spuren: [], angabenVorhanden: false, vegetarisch: null, vegan: null }
const FUND = leseProdukt({ code: '123', product_name: 'Skyr', nutriments: { 'energy-kcal_100g': 64, fat_100g: 0.2, carbohydrates_100g: 4, proteins_100g: 11 } })!
const HEUTE = '2026-12-16', GESTERN = '2026-12-15'

beforeEach(async () => {
  await oeffneDb()
  await repo.loescheAlles()
  await schreibeKatalog()
  await repo.speichereProfil(PROFIL, ['muskelaufbau'])
  await ern.speichereErnaehrung(ANGABEN)
})

describe('Ernährung speichern', () => {
  it('trägt ein, summiert, ändert und löscht', async () => {
    const reis = await ern.speichereEigenes(REIS), skyr = await ern.merkeProdukt(FUND)
    const a = await ern.trageEin(HEUTE, 'mittag', reis, 200)
    await ern.trageEin(HEUTE, 'mittag', skyr, 250)
    let t = (await ern.ladeTag(HEUTE, HEUTE))!
    expect(t.summe.kcal).toBeCloseTo(420)
    expect(t.summe.protein).toBeCloseTo(32.9)
    expect(t.ziele).toEqual({ kcal: 2870, protein: 128, fett: 80, kh: 410 })
    await ern.aendereMenge(a, 100)
    await expect(ern.aendereMenge(a, 0)).rejects.toThrow('Menge')
    expect((await ern.ladeTag(HEUTE, HEUTE))!.summe.kcal).toBeCloseTo(290)
    for (const e of (await ern.ladeTag(HEUTE, HEUTE))!.mahlzeiten[1].eintraege) await ern.loescheEintrag(e.id)
    t = (await ern.ladeTag(HEUTE, HEUTE))!
    expect(t.summe.kcal).toBe(0)
    expect(await db.meals.count()).toBe(0)
  })
  it('Anzeige zieht nach dem Eintragen nach', async () => {
    const id = await ern.speichereEigenes(REIS), werte: number[] = []
    const s = liveQuery(beobachtbar(() => ern.ladeTag(HEUTE, HEUTE))).subscribe((t) => werte.push(t!.summe.kcal))
    await new Promise((r) => setTimeout(r, 60))
    await ern.trageEin(HEUTE, 'mittag', id, 200)
    await new Promise((r) => setTimeout(r, 120))
    s.unsubscribe()
    expect([werte[0], werte.at(-1)]).toEqual([0, 260])
  })
  it('alte Einträge ändern sich nicht, wenn das Lebensmittel geändert oder gelöscht wird', async () => {
    const id = await ern.speichereEigenes(REIS)
    await ern.trageEin(HEUTE, 'abend', id, 100)
    await ern.speichereEigenes({ ...REIS, pro100: { ...REIS.pro100, kcal: 200 } }, id)
    expect((await ern.ladeTag(HEUTE, HEUTE))!.summe.kcal).toBe(130)
    expect((await ern.ladeLebensmittel(id))).toMatchObject({ anzahl: 1, pro100: { kcal: 200 } })
    await ern.loescheLebensmittel(id)
    expect((await ern.ladeTag(HEUTE, HEUTE))!.summe.kcal).toBe(130)
  })
  it('frühere Tage behalten ihr Ziel', async () => {
    const id = await ern.speichereEigenes(REIS)
    await ern.trageEin(GESTERN, 'abend', id, 100)
    await ern.speichereErnaehrung({ ...ANGABEN, eigeneZiele: { kcal: 2000, protein: 150, kh: 200, fett: 66 } })
    await ern.trageEin(GESTERN, 'abend', id, 100)
    expect((await ern.ladeTag(GESTERN, HEUTE))!.ziele.kcal).toBe(2870)
    expect((await ern.ladeTag(HEUTE, HEUTE))!.ziele.kcal).toBe(2000)
  })
  it('lehnt unvollständige Produkte und falsche Angaben ab', async () => {
    await expect(ern.merkeProdukt({ ...FUND, pro100: { ...FUND.pro100, protein: null } })).rejects.toThrow('fehlen')
    await expect(ern.speichereEigenes({ ...REIS, pro100: { ...REIS.pro100, kh: 90, protein: 60 } })).rejects.toThrow('100 g')
    await expect(ern.speichereEigenes({ ...REIS, name: ' ' })).rejects.toThrow('Name')
    await expect(ern.speichereErnaehrung({ ...ANGABEN, ziel: 'zielgewicht' })).rejects.toThrow('Zielgewicht')
    await expect(ern.speichereErnaehrung({ ...ANGABEN, schritte: -1 })).rejects.toThrow()
  })
  it('findet lokale Lebensmittel, Favoriten zuerst', async () => {
    const reis = await ern.speichereEigenes(REIS), skyr = await ern.merkeProdukt(FUND)
    await ern.trageEin(HEUTE, 'snack', skyr, 100)
    expect((await ern.lokaleLebensmittel()).map((x) => x.id)).toEqual([skyr, reis])
    await ern.setzeFavorit(reis, true)
    expect((await ern.lokaleLebensmittel()).map((x) => x.id)).toEqual([reis, skyr])
    expect((await ern.lokaleLebensmittel('sky')).map((x) => x.id)).toEqual([skyr])
    // erneutes Laden aus dem Netz behält die Nutzung
    await ern.merkeProdukt(FUND)
    expect((await ern.ladeLebensmittel(skyr))!.anzahl).toBe(1)
  })
  it('trägt eine häufige Mahlzeit komplett erneut ein', async () => {
    const reis = await ern.speichereEigenes(REIS), skyr = await ern.merkeProdukt(FUND)
    for (const t of ['2026-12-10', '2026-12-11']) { await ern.trageEin(t, 'fruehstueck', skyr, 250); await ern.trageEin(t, 'fruehstueck', reis, 50) }
    await ern.trageEin(GESTERN, 'fruehstueck', reis, 80)
    const h = await ern.haeufigeMahlzeiten('fruehstueck', HEUTE)
    expect(h.map((x) => x.anzahl)).toEqual([2, 1])
    await ern.trageMahlzeitEin(HEUTE, 'fruehstueck', h[0])
    const f = (await ern.ladeTag(HEUTE, HEUTE))!.mahlzeiten[0]
    expect(f.eintraege.map((e) => [e.name, e.menge])).toEqual([['Skyr', 250], ['Reis gekocht', 50]])
    expect(await ern.haeufigeMahlzeiten('abend', HEUTE)).toEqual([])
  })
})

describe('Backup und Migration mit Ernährung', () => {
  it('sichert alles und legt nichts doppelt an', async () => {
    await ern.trageEin(HEUTE, 'mittag', await ern.speichereEigenes(REIS), 200)
    await ern.trageEin(HEUTE, 'snack', await ern.merkeProdukt(FUND), 200)
    const b = await erstelleBackup(), text = JSON.stringify(b)
    await repo.loescheAlles()
    expect(await db.meal_items.count()).toBe(0)
    for (let i = 0; i < 2; i++) { const g = pruefeBackup(text); expect((await vorschau(g)).essenstage).toBe(1); await importiere(g); expect((await erstelleBackup()).daten).toEqual(b.daten) }
    const kaputt = structuredClone(b); kaputt.daten.meals = []
    expect(() => pruefeBackup(JSON.stringify(kaputt))).toThrow('unvollständig')
    const negativ = structuredClone(b) as any; negativ.daten.meal_items[0].pro100.kcal = -5
    expect(() => pruefeBackup(JSON.stringify(negativ))).toThrow('Ungültiger Eintrag')
  })
  it('importiert Backups aus v1 und v1.1 und lässt vorhandene Ernährung stehen', async () => {
    const b = (await erstelleBackup()) as any
    for (const t of ['nutrition_goals', 'food_products', 'custom_foods', 'daily_nutrition', 'meals', 'meal_items']) delete b.daten[t]
    await ern.trageEin(HEUTE, 'mittag', await ern.speichereEigenes(REIS), 200)
    for (const v of [2, 1]) {
      const alt = structuredClone(b); alt.schemaVersion = v
      if (v === 1) for (const p of alt.daten.profile) { delete p.wochentage; delete p.deload }
      await importiere(pruefeBackup(JSON.stringify(alt)))
      expect((await ern.ladeTag(HEUTE, HEUTE))!.summe.kcal).toBe(260)
    }
  })
  it.each([1, 2])('Datenbank-Version %i wird ohne Datenverlust erweitert', async (v) => {
    const name = `mig-ernaehrung-${v}`
    await Dexie.delete(name)
    const a = new GymDb(name, MIGRATIONEN.slice(0, v))
    await oeffneDb(a, v)
    const daten: Record<string, object[]> = {}
    for (const t of a.tables) { daten[t.name] = [{ id: 'x', wert: t.name, wochentage: [1], deload: false }]; await t.bulkPut(daten[t.name]) }
    a.close()
    const n = new GymDb(name)
    await oeffneDb(n)
    for (const t of Object.keys(daten)) expect(await n.table(t).toArray()).toEqual(daten[t])
    expect(await n.meal_items.count()).toBe(0)
    expect((await letzteSicherung(name))?.version).toBe(v)
    n.close()
  })
})
