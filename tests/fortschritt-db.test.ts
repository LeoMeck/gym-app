import Dexie from 'dexie'
import { beforeEach, describe, expect, it } from 'vitest'
import { GRUNDREZEPTE } from '../src/data/rezepte'
import { GRUNDZUTATEN, zutatId } from '../src/data/zutaten'
import { erstelleBackup, importiere, pruefeBackup, vorschau } from '../src/db/backup'
import * as ber from '../src/db/bericht'
import { db, GymDb, MIGRATIONEN, oeffneDb, schreibeKatalog } from '../src/db/db'
import * as ern from '../src/db/ernaehrung'
import * as fs from '../src/db/fortschritt'
import * as repo from '../src/db/repo'
import * as rez from '../src/db/rezepte'
import { montag, plusTage, tagStr } from '../src/domain/datum'
import type { ErnaehrungDaten } from '../src/domain/ernaehrung'
import { pruefeNaehrwerte, type Vorlieben } from '../src/domain/naehrwerte'
import { abweichung, alleKategorien, gesamt, jePortion, mal, naehrwertKategorien, schlageVor, zielFuerMahlzeit } from '../src/domain/rezepte'
import { MUSKELN, type ProfilDaten } from '../src/domain/types'
import { WIDGETS } from '../src/domain/widgets'

const PROFIL: ProfilDaten = {
  name: 'Leo', alter: 25, geschlecht: 'maennlich', groesseCm: 180, gewichtKg: 80, koerperfett: null, trainingsMonate: 12, regelmaessigkeit: 'meist', pauseMonate: 0, level: 'fortgeschritten', erfahrungMaschinen: 'viel', erfahrungFrei: 'etwas',
  tageProWoche: 4, minutenProEinheit: 70, wochentage: [], deload: true, prioritaeten: Object.fromEntries(MUSKELN.map((m) => [m, 'normal'])) as ProfilDaten['prioritaeten'], verletzungen: [], verletzungText: '', gemieden: [], bevorzugt: [],
}
const ANGABEN: ErnaehrungDaten = { beruf: 'sitzend', alltag: 'wenig', schritte: 8000, ziel: 'aufbau', zielKg: null, form: 'alles', allergien: [], unvertraeglich: [], ungemocht: [], eigeneZiele: null }
const FREI: Vorlieben = { form: 'alles', allergien: [], unvertraeglich: [], ungemocht: [] }
const HEUTE = tagStr(new Date())
const vor = (n: number) => plusTage(HEUTE, -n)

beforeEach(async () => {
  await oeffneDb()
  await repo.loescheAlles()
  await schreibeKatalog()
  await rez.schreibeGrundrezepte()
  await repo.speichereProfil(PROFIL, ['muskelaufbau'])
  await ern.speichereErnaehrung(ANGABEN)
})

describe('Gewicht und Körperfett speichern', () => {
  it('ein Eintrag pro Tag, ändern und löschen, Profil bleibt', async () => {
    await fs.speichereGewicht(vor(1), 80)
    await fs.speichereGewicht(HEUTE, 81)
    await fs.speichereGewicht(HEUTE, 80.4)
    expect((await fs.ladeGewichte()).map((x) => [x.tag, x.kg])).toEqual([[vor(1), 80], [HEUTE, 80.4]])
    expect((await repo.ladeProfil())!.profil.gewichtKg).toBe(80)
    await fs.loescheGewicht(HEUTE)
    expect(await fs.ladeGewichte()).toHaveLength(1)
    for (const [t, kg] of [[HEUTE, 8], [HEUTE, NaN], [vor(-1), 80], ['gestern', 80]] as const) await expect(fs.speichereGewicht(t, kg)).rejects.toThrow()
    expect(await fs.ladeGewichte()).toHaveLength(1)
  })
  it('die neueste Körperfett-Schätzung steht auch im Profil', async () => {
    await fs.speichereKoerperfett(HEUTE, 16)
    await fs.speichereKoerperfett(vor(30), 18)
    expect((await repo.ladeProfil())!.profil.koerperfett).toBe(16)
    await expect(fs.speichereKoerperfett(HEUTE, 90)).rejects.toThrow('Körperfett')
  })
})

/** Drei Wochen mit gleichbleibendem Gewicht und getroffenem Ziel */
async function dreiWochen() {
  const z = (await ern.ladeZiele())!.ziele
  for (let i = 0; i <= 21; i++) {
    await fs.speichereGewicht(vor(i), 80)
    await ern.fuegeHinzu(vor(i), 'mittag', [ern.zutatVonHand('Essen', z)])
    await ern.halteZielFest(vor(i), z, HEUTE)
  }
  return z
}
describe('Kalorienanpassung speichern', () => {
  it('ändert das Ziel nur nach Bestätigung, alte Ziele bleiben sichtbar', async () => {
    const alt = await dreiWochen()
    const a = (await ber.ladeAnpassung(HEUTE))!
    expect(a.pruefung).toMatchObject({ art: 'vorschlag', richtung: 'mehr' })
    expect((await ern.ladeZiele())!.ziele).toEqual(alt)
    await expect(ber.beantworteAnpassung(true, { ...a.pruefung.nachher!, kcal: 9999 }, HEUTE)).rejects.toThrow('geändert')
    expect((await ern.ladeZiele())!.ziele).toEqual(alt)
    await ber.beantworteAnpassung(true, a.pruefung.nachher!, HEUTE)
    expect((await ern.ladeZiele())!.ziele).toEqual(a.pruefung.nachher)
    const v = await ber.ladeZielverlauf()
    expect(v.map((x) => x.ziele.kcal)).toEqual([a.pruefung.nachher!.kcal, alt.kcal])
    expect(v[1]).toMatchObject({ von: vor(21), bis: vor(1) })
    expect((await ber.ladeEmpfehlungen())[0]).toMatchObject({ status: 'angenommen', vorher: alt, nachher: a.pruefung.nachher })
    expect((await ber.ladeAnpassung(HEUTE))!.pruefung.art).toBe('warten')
  })
  it('Ablehnen ändert nichts und fragt erst später wieder', async () => {
    const alt = await dreiWochen()
    await ber.beantworteAnpassung(false, (await ber.ladeAnpassung(HEUTE))!.pruefung.nachher!, HEUTE)
    expect((await ern.ladeZiele())!.ziele).toEqual(alt)
    expect((await ber.ladeAnpassung(HEUTE))!.pruefung.art).toBe('warten')
    expect((await ber.ladeEmpfehlungen())[0].status).toBe('abgelehnt')
  })
})

describe('Wochenberichte speichern', () => {
  it('legt fehlende Wochen einmal an, nur der neueste ist ungelesen', async () => {
    const jetzt = new Date(2026, 11, 16, 9)
    for (const t of ['2026-11-24', '2026-12-08', '2026-12-09', '2026-12-15']) await db.weight_entries.put({ id: `gewicht-${t}`, createdAt: 'a', updatedAt: 'a', tag: t, kg: 80 })
    expect(await ber.erstelleFaelligeBerichte(jetzt)).toEqual(['2026-11-23', '2026-12-07'])
    expect(await ber.erstelleFaelligeBerichte(jetzt)).toEqual([])
    expect((await ber.ladeBerichte()).map((b) => [b.montag, b.gelesen])).toEqual([['2026-12-07', false], ['2026-11-23', true]])
    await ber.markiereGelesen('2026-12-07')
    expect((await ber.ladeBericht('2026-12-07'))!.gelesen).toBe(true)
    await db.weight_entries.put({ id: 'gewicht-2026-12-10', createdAt: 'a', updatedAt: 'a', tag: '2026-12-10', kg: 82 })
    expect((await ber.ladeBericht('2026-12-07'))!.zahlen.wiegetage).toBe(2)
    await ber.erneuereBericht('2026-12-07', jetzt)
    expect((await ber.ladeBericht('2026-12-07'))!.zahlen).toMatchObject({ wiegetage: 3 })
  })
  it('ohne Daten gibt es keinen Bericht', async () => expect(await ber.erstelleFaelligeBerichte()).toEqual([]))
  it('nimmt beendete Trainings auf', async () => {
    const mo = plusTage(montag(new Date()), -7)
    const b = { createdAt: 'a', updatedAt: 'a' }
    await db.sessions.put({ ...b, id: 's', status: 'fertig', startedAt: `${mo}T10:00:00.000Z`, finishedAt: `${mo}T11:10:00.000Z`, tagName: 'A', deload: false, pausen: [], pausiertMs: 0 } as never)
    await db.session_exercises.put({ ...b, id: 'u', sessionId: 's', reihenfolge: 0, uebungId: 'bank', name: 'Bankdrücken', zeit: false } as never)
    for (const [i, fertig] of [true, true, false].entries()) await db.session_sets.put({ ...b, id: `x${i}`, sessionId: 's', sessionUebungId: 'u', reihenfolge: i, gewicht: 60, wdh: 10, rir: null, fertig } as never)
    expect((await fs.ladeTrainingsdaten())[0].uebungen[0].saetze).toHaveLength(2)
    await ber.erstelleFaelligeBerichte()
    expect((await ber.ladeBericht(mo))!.zahlen).toMatchObject({ trainings: 1, volumen: 1200, minuten: 70 })
  })
})

describe('Rezepte', () => {
  it('Grundzutaten sind plausibel und eindeutig, Grundrezepte vollständig', () => {
    for (const g of GRUNDZUTATEN) expect([g.name, pruefeNaehrwerte(g.pro100)]).toEqual([g.name, []])
    const ids = new Set(GRUNDZUTATEN.map((g) => g.id))
    expect(ids.size).toBe(GRUNDZUTATEN.length)
    for (const r of GRUNDREZEPTE) {
      expect(r.zubereitung.length).toBeGreaterThan(1)
      for (const [nr, g] of r.zutaten) { expect(ids.has(zutatId(nr))).toBe(true); expect(g).toBeGreaterThan(0) }
    }
  })
  it('Nährwerte kommen aus den Zutaten', async () => {
    const z = (kcal: number, menge: number) => ({ ...ern.zutatVonHand('x', { kcal, protein: 10, kh: 20, fett: 5 }), einheit: 'g' as const, menge })
    const r = { portionen: 2, zutaten: [z(100, 200), z(300, 100)] }
    expect(gesamt(r.zutaten)).toEqual({ kcal: 500, protein: 30, kh: 60, fett: 15 })
    expect(jePortion(r)).toEqual({ kcal: 250, protein: 15, kh: 30, fett: 7.5 })
    for (const x of await rez.ladeRezepte()) { const m = jePortion(x); expect(m.kcal).toBeGreaterThan(80); expect(m.kcal).toBeLessThan(1000); expect(alleKategorien(x).length).toBeGreaterThan(0) }
  })
  it('Kategorien aus den Nährwerten', () => {
    expect(naehrwertKategorien({ kcal: 350, protein: 40, kh: 30, fett: 5 })).toEqual(['protein', 'lowfat', 'kalorienarm'])
    expect(naehrwertKategorien({ kcal: 600, protein: 20, kh: 100, fett: 12 })).toEqual(['lowfat', 'highcarb'])
  })
  it('schlägt zu den offenen Makros passende Portionen vor', async () => {
    const ziel = { kcal: 700, protein: 50, kh: 70, fett: 20 }
    const v = schlageVor(ziel, await rez.ladeRezepte(), await rez.ladePruefer(FREI))
    expect(v).toHaveLength(5)
    expect(v.map((x) => x.abweichung)).toEqual([...v.map((x) => x.abweichung)].sort((a, b) => a - b))
    for (const x of v) { expect(x.werte.kcal).toBeLessThanOrEqual(770); expect(x.werte).toEqual(mal(jePortion(x.rezept), x.portionen)) }
    expect(Math.abs(v[0].werte.kcal - 700)).toBeLessThan(200)
    expect(v[0].werte.protein).toBeGreaterThan(30)
    expect(abweichung(ziel, ziel)).toBe(0)
    expect(abweichung(ziel, mal(ziel, 1.2))).toBeGreaterThan(abweichung(ziel, mal(ziel, 0.8)))
    expect(schlageVor(mal(ziel, 0.1), await rez.ladeRezepte(), () => [])).toEqual([])
    expect(zielFuerMahlzeit({ kcal: 1800, protein: 90, kh: 200, fett: 60 }, 2)).toMatchObject({ teiler: 2, ziel: { kcal: 900 } })
    expect(zielFuerMahlzeit(ziel, 3).teiler).toBe(1)
  })
  it('Allergie, Ernährungsform und Ungemochtes schließen aus', async () => {
    const rs = await rez.ladeRezepte(), ziel = { kcal: 600, protein: 40, kh: 60, fett: 20 }
    const namen = async (v: Partial<Vorlieben>) => schlageVor(ziel, rs, await rez.ladePruefer({ ...FREI, ...v }), 99).map((x) => x.rezept.name).join()
    expect(await namen({})).toMatch(/Lachs|Kabeljau/)
    expect(await namen({ allergien: ['fisch'] })).not.toMatch(/Lachs|Kabeljau|Thunfisch/)
    const vegan = await namen({ form: 'vegan' })
    expect(vegan).toMatch(/Tofu|Dal/)
    expect(vegan).not.toMatch(/Hähnchen|Joghurt|Omelett|Lachs/)
    expect(await namen({ ungemocht: ['Tofu'] })).not.toContain('Tofu')
  })
  it('Grundrezepte kommen nur einmal, Gelöschtes bleibt weg', async () => {
    const r = await rez.ladeRezepte()
    expect(r).toHaveLength(GRUNDREZEPTE.length)
    await rez.loescheRezept(r[0].id)
    await rez.schreibeGrundrezepte()
    expect(await rez.ladeRezepte()).toHaveLength(GRUNDREZEPTE.length - 1)
  })
  it('Grundzutaten erscheinen erst bei der Suche', async () => {
    expect(await ern.lokaleLebensmittel()).toEqual([])
    expect((await ern.lokaleLebensmittel('banane')).map((x) => x.name)).toContain('Banane')
  })
  it('eigenes Rezept anlegen, ändern und in Portionen eintragen', async () => {
    const z = await ern.zutatAus(zutatId(8120), 200)
    const d = { name: ' Müsli ', kategorien: ['fruehstueck' as const], minuten: 5, portionen: 4, zubereitung: ['Mischen.', ' '] }
    await expect(rez.speichereRezept(d, [])).rejects.toThrow('Zutat')
    await expect(rez.speichereRezept({ ...d, portionen: 0 }, [z])).rejects.toThrow('Portionen')
    const id = await rez.speichereRezept(d, [z])
    const r = (await rez.ladeRezept(id))!
    expect(r).toMatchObject({ zubereitung: ['Mischen.'], grundrezept: false })
    await rez.setzeRezeptFavorit(id, true)
    await rez.trageRezeptEin(HEUTE, 'fruehstueck', id, 1.5)
    let t = (await ern.ladeTag(HEUTE, HEUTE))!
    expect(t.summe.kcal).toBeCloseTo(379 * 0.75)
    expect(t.mahlzeiten[0].eintraege[0]).toMatchObject({ menge: 75, gruppe: { name: r.name } })
    await rez.speichereRezept({ ...d, name: 'Neu' }, [{ ...z, menge: 400 }], id)
    expect(await rez.ladeRezept(id)).toMatchObject({ name: 'Neu', favorit: true, anzahl: 1, zutaten: [{ menge: 400 }] })
    await rez.loescheRezept(id)
    t = (await ern.ladeTag(HEUTE, HEUTE))!
    expect(t.summe.kcal).toBeCloseTo(379 * 0.75)
    expect(await db.recipe_items.where('recipeId').equals(id).count()).toBe(0)
  })
  it('Wochenplan: planen, einmal eintragen, löschen', async () => {
    const r = (await rez.ladeRezepte())[0]
    const id = await rez.plane(HEUTE, 'abend', r.id, 1), morgen = await rez.plane(vor(-1), 'mittag', r.id, 2)
    expect((await rez.ladePlanung(HEUTE)).map((p) => p.id)).toEqual([id, morgen])
    expect((await ern.ladeTag(HEUTE, HEUTE))!.summe.kcal).toBe(0)
    await Promise.all([rez.planGegessen(id), rez.planGegessen(id)])
    expect((await ern.ladeTag(HEUTE, HEUTE))!.summe.kcal).toBeCloseTo(jePortion(r).kcal, 0)
    const snack = await rez.plane(HEUTE, 'snack', r.id, 1)
    await rez.trageRezeptEin(HEUTE, 'snack', r.id, 2)
    expect((await rez.ladePlanung(HEUTE)).find((p) => p.id === snack)!.eingetragenAt).not.toBeNull()
    await rez.loescheRezept(r.id)
    expect((await rez.ladePlanung(HEUTE)).map((p) => p.id)).toEqual([id, snack])
    await expect(rez.plane(HEUTE, 'abend', r.id, 1)).rejects.toThrow('nicht mehr')
  })
})

describe('Backup und Migration v3', () => {
  it('sichert alles Neue und legt nichts doppelt an', async () => {
    await dreiWochen()
    await fs.speichereKoerperfett(HEUTE, 15)
    await ber.erstelleFaelligeBerichte()
    await ber.beantworteAnpassung(true, (await ber.ladeAnpassung(HEUTE))!.pruefung.nachher!, HEUTE)
    await rez.plane(HEUTE, 'abend', (await rez.ladeRezepte())[0].id, 1)
    const b = await erstelleBackup()
    for (const t of ['weight_entries', 'body_fat_entries', 'recipes', 'recipe_items', 'meal_plans', 'weekly_reports', 'recommendations'] as const) expect([t, b.daten[t].length > 0]).toEqual([t, true])
    await repo.loescheAlles()
    for (let i = 0; i < 2; i++) { const g = pruefeBackup(JSON.stringify(b)); expect(await vorschau(g)).toMatchObject({ wiegetage: 22, rezepte: GRUNDREZEPTE.length }); await importiere(g); expect((await erstelleBackup()).daten).toEqual(b.daten) }
    const kaputt = structuredClone(b) as any; kaputt.daten.weight_entries[0].kg = -3
    expect(() => pruefeBackup(JSON.stringify(kaputt))).toThrow('Ungültiger Eintrag')
    const ohne = structuredClone(b); ohne.daten.recipes = []
    expect(() => pruefeBackup(JSON.stringify(ohne))).toThrow('unvollständig')
  })
  it('importiert Backups aus v2 und v1, vorhandene Einträge bleiben', async () => {
    const b = (await erstelleBackup()) as any
    for (const t of ['weight_entries', 'body_fat_entries', 'recipes', 'recipe_items', 'meal_plans', 'weekly_reports', 'recommendations']) delete b.daten[t]
    b.daten.settings = [{ ...repo.STANDARD_EINSTELLUNGEN, id: 'einstellungen', createdAt: new Date().toISOString(), updatedAt: new Date(Date.now() + 1e6).toISOString(), dashboard: ['ziel', 'training', 'ernaehrung', 'letztes'] }]
    await fs.speichereGewicht(HEUTE, 79)
    for (const v of [4, 3, 1]) {
      const alt = structuredClone(b); alt.schemaVersion = v
      if (v < 4) delete alt.daten.custom_meals
      if (v === 1) { for (const t of ['nutrition_goals', 'food_products', 'custom_foods', 'daily_nutrition', 'meals', 'meal_items']) delete alt.daten[t]; for (const p of alt.daten.profile) { delete p.wochentage; delete p.deload } }
      await importiere(pruefeBackup(JSON.stringify(alt)))
      expect(await fs.ladeGewichte()).toHaveLength(1)
      expect(await rez.ladeRezepte()).toHaveLength(GRUNDREZEPTE.length)
    }
    const d = (await repo.ladeEinstellungen()).dashboard
    expect([...d].sort()).toEqual([...WIDGETS].sort())
    expect(d[0]).toBe('ziel')
  })
  it('Datenbank v2 → v3: neue Karten kommen dazu, Leos Reihenfolge bleibt', async () => {
    await Dexie.delete('mig-v3')
    const a = new GymDb('mig-v3', MIGRATIONEN.slice(0, 4))
    await oeffneDb(a, 4)
    await a.table('settings').put({ id: 'einstellungen', dashboard: ['ziel', 'training'] })
    await a.table('meal_items').put({ id: 'm', tag: '2026-12-01' })
    a.close()
    const n = new GymDb('mig-v3')
    await oeffneDb(n)
    const e = (await n.settings.toArray())[0].dashboard
    expect(e.filter((x) => x === 'ziel' || x === 'training')).toEqual(['ziel', 'training'])
    expect(e).toEqual(expect.arrayContaining(['gewicht', 'fortschritt']))
    expect(e).not.toContain('letztes')
    expect(await n.meal_items.count()).toBe(1)
    n.close()
  })
})
