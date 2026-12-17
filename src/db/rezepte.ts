// Rezepte, Mahlzeitenplan und die mitgelieferten Grundzutaten.
import { GRUNDREZEPTE } from '../data/rezepte'
import { GRUNDZUTATEN, zutatId } from '../data/zutaten'
import { plusTage } from '../domain/datum'
import type { EigenesRow, Zutat } from '../domain/ernaehrung'
import { MAHLZEITEN, type MahlzeitArt, type Pruefling, type Vorlieben } from '../domain/naehrwerte'
import { fuerPortionen, rezeptWarnungen, type PlanMahlzeit, type RezeptDaten, type RezeptRow, type RezeptVoll, type RezeptZutat } from '../domain/rezepte'
import { basis, db, jetzt, neueId, setzeMeta } from './db'
import { alsZutat, fuegeHinzu } from './ernaehrung'
import { AppFehler } from './repo'
import { portionenZahl, rezeptDaten, zutat } from './schema'

const STAND = '2026-12-17T00:00:00.000Z'
const grundId = (id: string) => `grund-${id}`
/**
 * Legt Grundzutaten und Grundrezepte genau einmal an. Danach gehören sie Leo: Änderungen und gelöschte Einträge bleiben so.
 * Feste IDs und Zeitstempel verhindern Duplikate beim Import.
 */
export async function schreibeGrundrezepte(): Promise<void> {
  if (await db.meta.get('grundrezepte')) return
  const b = { createdAt: STAND, updatedAt: STAND }, nutzung = { favorit: false, anzahl: 0, zuletztAt: null }
  const lebensmittel = new Map(GRUNDZUTATEN.map((g) => [g.id, g]))
  await db.transaction('rw', [db.custom_foods, db.recipes, db.recipe_items, db.meta], async () => {
    const neu = async <T extends { id: string }>(t: { bulkGet(ids: string[]): PromiseLike<(T | undefined)[]>; bulkPut(x: T[]): PromiseLike<unknown> }, xs: T[]) => { const da = await t.bulkGet(xs.map((x) => x.id)); await t.bulkPut(xs.filter((_, i) => !da[i])) }
    await neu<EigenesRow>(db.custom_foods, GRUNDZUTATEN.map((g) => ({ ...g, ...b, ...nutzung })))
    await neu<RezeptRow>(db.recipes, GRUNDREZEPTE.map(({ id, zutaten: _, ...r }) => ({ ...r, id: grundId(id), ...b, ...nutzung, grundrezept: true })))
    await neu<RezeptZutat>(db.recipe_items, GRUNDREZEPTE.flatMap((r) => r.zutaten.map(([nr, menge], i) => {
      const l = lebensmittel.get(zutatId(nr))!
      return { ...alsZutat({ ...l, lebensmittelId: l.id, quelle: 'eigen', menge }), id: `${grundId(r.id)}-${i}`, ...b, recipeId: grundId(r.id), reihenfolge: i }
    })))
    await setzeMeta('grundrezepte', 1)
  })
}

const voll = (r: RezeptRow, items: RezeptZutat[]): RezeptVoll => ({ ...r, zutaten: items.filter((x) => x.recipeId === r.id).sort((a, b) => a.reihenfolge - b.reihenfolge) })
/** Favoriten zuerst, dann nach Name */
export async function ladeRezepte(): Promise<RezeptVoll[]> {
  const [rs, items] = await Promise.all([db.recipes.toArray(), db.recipe_items.toArray()])
  return rs.map((r) => voll(r, items)).sort((a, b) => Number(b.favorit) - Number(a.favorit) || a.name.localeCompare(b.name, 'de'))
}
export async function ladeRezept(id: string): Promise<RezeptVoll | null> {
  const r = await db.recipes.get(id)
  return r ? voll(r, await db.recipe_items.where('recipeId').equals(id).toArray()) : null
}
/** Angaben zu Allergenen aus dem gespeicherten Lebensmittel. Gibt es das nicht mehr, bleibt nur der Name. */
export async function ladePruefer(v: Vorlieben) {
  const alle = new Map<string, Pruefling>([...(await db.food_products.toArray()), ...(await db.custom_foods.toArray())].map((l) => [l.id, l]))
  for (const g of GRUNDZUTATEN) if (!alle.has(g.id)) alle.set(g.id, g)
  // Der Name der Zutat zählt immer mit, auch wenn das Lebensmittel inzwischen umbenannt wurde
  const pruefling = (z: Zutat): Pruefling => { const l = alle.get(z.lebensmittelId); return l ? { ...l, name: l.name === z.name ? l.name : `${z.name} ${l.name}` } : { name: z.name, marke: z.marke, zutaten: '', allergene: [], spuren: [], angabenVorhanden: false, vegetarisch: null, vegan: null } }
  return (r: { zutaten: Zutat[] }) => rezeptWarnungen(r.zutaten.map(pruefling), v)
}

export async function speichereRezept(d: RezeptDaten, zutaten: Zutat[], id?: string): Promise<string> {
  if (!d.name.trim()) throw new AppFehler('Gib dem Rezept einen Namen.')
  if (!zutaten.length) throw new AppFehler('Füge mindestens eine Zutat hinzu.')
  const ok = rezeptDaten.safeParse({ ...d, zubereitung: d.zubereitung.map((s) => s.trim()).filter(Boolean) })
  if (!ok.success) throw new AppFehler('Bitte prüfe Name, Dauer und Portionen.')
  const zs = zutaten.map(alsZutat)
  if (zs.length > 50 || zs.some((z) => !zutat.safeParse(z).success)) throw new AppFehler('Bitte prüfe die Zutaten und Mengen.')
  const b = basis(id)
  await db.transaction('rw', db.recipes, db.recipe_items, async () => {
    const alt = id ? await db.recipes.get(id) : undefined
    await db.recipes.put({ favorit: false, anzahl: 0, zuletztAt: null, grundrezept: false, ...alt, ...b, ...(alt ? { createdAt: alt.createdAt } : {}), ...ok.data })
    await db.recipe_items.where('recipeId').equals(b.id).delete()
    await db.recipe_items.bulkAdd(zs.map((z, i) => ({ ...basis(), ...z, recipeId: b.id, reihenfolge: i })))
  })
  return b.id
}
export const setzeRezeptFavorit = async (id: string, favorit: boolean): Promise<void> => { await db.recipes.update(id, { favorit, updatedAt: jetzt() }) }
/** Löscht das Rezept und noch nicht gegessene Planungen. Eingetragene Mahlzeiten behalten ihre Kopie. */
export async function loescheRezept(id: string): Promise<void> {
  await db.transaction('rw', db.recipes, db.recipe_items, db.meal_plans, async () => {
    await db.recipe_items.where('recipeId').equals(id).delete()
    await db.meal_plans.filter((p) => p.recipeId === id && !p.eingetragenAt).delete()
    await db.recipes.delete(id)
  })
}
const pruefePortionen = (n: number) => { if (!portionenZahl.safeParse(n).success) throw new AppFehler('Möglich sind 0,5 bis 20 Portionen.') }
/** Ist das Rezept für diese Mahlzeit noch offen geplant, gilt die Planung damit als gegessen. */
export async function trageRezeptEin(tag: string, art: MahlzeitArt, id: string, portionen: number, planErledigen = true): Promise<void> {
  pruefePortionen(portionen)
  const r = await ladeRezept(id)
  if (!r) throw new AppFehler('Dieses Rezept gibt es nicht mehr.')
  const mengen = fuerPortionen(r, portionen), gruppe = { id: neueId(), name: r.name }
  await fuegeHinzu(tag, art, r.zutaten.map((z, i) => ({ ...alsZutat(z), menge: mengen[i], gruppe })))
  if (planErledigen) { const p = await db.meal_plans.where('tag').equals(tag).filter((x) => x.recipeId === id && x.art === art && !x.eingetragenAt).first(); if (p) await db.meal_plans.update(p.id, { eingetragenAt: jetzt(), updatedAt: jetzt() }) }
  await db.recipes.update(id, { anzahl: r.anzahl + 1, zuletztAt: jetzt(), updatedAt: jetzt() })
}

// ---------- Mahlzeitenplan ----------
export const ladePlanung = async (von: string, tage = 7): Promise<PlanMahlzeit[]> =>
  (await db.meal_plans.where('tag').between(von, plusTage(von, tage - 1), true, true).toArray()).sort((a, b) => a.tag.localeCompare(b.tag) || MAHLZEITEN.indexOf(a.art) - MAHLZEITEN.indexOf(b.art) || a.createdAt.localeCompare(b.createdAt))
export async function plane(tag: string, art: MahlzeitArt, recipeId: string, portionen: number): Promise<string> {
  pruefePortionen(portionen)
  const r = await db.recipes.get(recipeId)
  if (!r) throw new AppFehler('Dieses Rezept gibt es nicht mehr.')
  const p: PlanMahlzeit = { ...basis(), tag, art, recipeId, name: r.name, portionen, eingetragenAt: null }
  await db.meal_plans.add(p)
  return p.id
}
export const entfernePlanung = (id: string): Promise<void> => db.meal_plans.delete(id)
/** Trägt eine geplante Mahlzeit ein. Ein zweites Tippen trägt nichts doppelt ein. */
export async function planGegessen(id: string): Promise<void> {
  const p = await db.meal_plans.get(id)
  if (!p || p.eingetragenAt) return
  if (!(await db.meal_plans.where('id').equals(id).filter((x) => !x.eingetragenAt).modify({ eingetragenAt: jetzt(), updatedAt: jetzt() }))) return
  try { await trageRezeptEin(p.tag, p.art, p.recipeId, p.portionen, false) } catch (e) { await db.meal_plans.update(id, { eingetragenAt: null }); throw e }
}
