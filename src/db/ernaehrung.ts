// Lesen und Schreiben der Ernährung. Jede Änderung wird sofort gespeichert.
import { berechneBedarf, makroKcal, type Bedarf, type Makros } from '../domain/bedarf'
import { tagStr } from '../domain/datum'
import type { EigeneMahlzeit, EigenesRow, ErnaehrungDaten, ErnaehrungRow, LebensmittelDaten, Mahlzeit, MahlzeitEintrag, ProduktRow, Zutat } from '../domain/ernaehrung'
import { fuerEintrag, istVollstaendig, MAHLZEITEN, summe, type MahlzeitArt } from '../domain/naehrwerte'
import { tagMinuten } from '../domain/planer'
import type { ProfilDaten } from '../domain/types'
import { basis, db, jetzt, neueId } from './db'
import type { Fund } from './off'
import { aktiverPlan, AppFehler, ladeProfil } from './repo'
import { eigeneMahlzeit, ernaehrungDaten, lebensmittelDaten, MENGE, zutat } from './schema'

const ID = 'ernaehrung'
export const ladeErnaehrung = async (): Promise<ErnaehrungRow | null> => (await db.nutrition_goals.get(ID)) ?? null
export async function speichereErnaehrung(d: ErnaehrungDaten): Promise<void> {
  const ok = ernaehrungDaten.safeParse(d)
  if (!ok.success) throw new AppFehler('Bitte prüfe deine Angaben zur Ernährung. Mindestens ein Wert ist nicht möglich.')
  if (ok.data.ziel === 'zielgewicht' && ok.data.zielKg === null) throw new AppFehler('Bitte gib dein Zielgewicht ein.')
  const alt = await ladeErnaehrung()
  await db.nutrition_goals.put({ ...ok.data, ...basis(ID), ...(alt ? { createdAt: alt.createdAt } : {}) })
}

export interface Ziele { angaben: ErnaehrungRow; bedarf: Bedarf; ziele: Makros }
/** Trainingstage und Dauer kommen aus dem aktiven Plan, ohne Plan aus dem Profil. */
export async function ladeTraining(profil: ProfilDaten): Promise<{ trainingsTage: number; trainingsMinuten: number }> {
  const p = await aktiverPlan()
  return p ? { trainingsTage: p.tage.length, trainingsMinuten: p.tage.reduce((n, t) => n + tagMinuten(t.uebungen), 0) / p.tage.length } : { trainingsTage: profil.tageProWoche, trainingsMinuten: profil.minutenProEinheit }
}
export async function ladeZiele(): Promise<Ziele | null> {
  const [angaben, p] = await Promise.all([ladeErnaehrung(), ladeProfil()])
  if (!angaben || !p) return null
  const bedarf = berechneBedarf({ koerper: p.profil, ...angaben, ...(await ladeTraining(p.profil)) })
  return { angaben, bedarf, ziele: angaben.eigeneZiele ?? bedarf.ziele }
}

// ---------- Tag ----------
export interface MahlzeitVoll { art: MahlzeitArt; eintraege: MahlzeitEintrag[]; summe: Makros }
export interface Tag { tag: string; mahlzeiten: MahlzeitVoll[]; summe: Makros; ziele: Makros }
export const werteVon: (x: Pick<Zutat, 'pro100' | 'menge' | 'einheit'>) => Makros = fuerEintrag

/** Heute gelten die aktuellen Ziele, an früheren Tagen die damals gespeicherten. */
export async function ladeTag(tag: string, heute = tagStr(new Date())): Promise<(Tag & { z: Ziele }) | null> {
  const z = await ladeZiele()
  if (!z) return null
  const [meals, items, fest] = await Promise.all([db.meals.where('tag').equals(tag).toArray(), db.meal_items.where('tag').equals(tag).toArray(), db.daily_nutrition.get(`tag-${tag}`)])
  const art = new Map(meals.map((m) => [m.id, m.art]))
  const mahlzeiten = MAHLZEITEN.map((a) => { const eintraege = items.filter((i) => art.get(i.mealId) === a).sort((x, y) => x.reihenfolge - y.reihenfolge); return { art: a, eintraege, summe: summe(eintraege.map(werteVon)) } })
  return { tag, mahlzeiten, summe: summe(mahlzeiten.map((m) => m.summe)), ziele: tag === heute ? z.ziele : fest?.ziele ?? z.ziele, z }
}

/** Hält fest, welche Ziele am Tag galten. Frühere Tage behalten ihren Stand, nur heute zieht mit. */
export async function halteZielFest(tag: string, ziele: Makros, heute = tagStr(new Date())): Promise<void> {
  const id = `tag-${tag}`, alt = await db.daily_nutrition.get(id)
  if (alt && (tag !== heute || (Object.keys(ziele) as (keyof Makros)[]).every((k) => alt.ziele[k] === ziele[k]))) return
  await db.daily_nutrition.put({ ...basis(id), ...(alt ? { createdAt: alt.createdAt } : {}), tag, ziele })
}
/** Zieht das Ziel von heute nach, wenn heute schon etwas eingetragen ist. */
export async function aktualisiereHeute(ziele: Makros): Promise<void> {
  const heute = tagStr(new Date())
  if (await db.daily_nutrition.get(`tag-${heute}`)) await halteZielFest(heute, ziele, heute)
}

// ---------- Lebensmittel ----------
export type Lebensmittel = (ProduktRow & { eigen: false }) | (EigenesRow & { eigen: true })
export const produktId = (code: string) => `off-${code}`
export async function ladeLebensmittel(id: string): Promise<Lebensmittel | null> {
  const p = await db.food_products.get(id)
  if (p) return { ...p, eigen: false }
  const e = await db.custom_foods.get(id)
  return e ? { ...e, eigen: true } : null
}
const einfach = (s: string) => s.toLowerCase().replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue').replace(/ß/g, 'ss').replace(/[^a-z0-9]+/g, ' ')
/** Lokale Lebensmittel: Favoriten zuerst, dann oft und kürzlich benutzte. */
export async function lokaleLebensmittel(q = '', jetztMs = Date.now()): Promise<Lebensmittel[]> {
  const alle: Lebensmittel[] = [...(await db.food_products.toArray()).map((x) => ({ ...x, eigen: false as const })), ...(await db.custom_foods.toArray()).map((x) => ({ ...x, eigen: true as const }))]
  const worte = einfach(q).split(' ').filter(Boolean)
  const punkte = (x: Lebensmittel) => (x.favorit ? 1e6 : 0) + (x.anzahl + 1) / (1 + (jetztMs - Date.parse(x.zuletztAt ?? x.createdAt)) / (7 * 864e5))
  // Mitgelieferte Grundzutaten erst zeigen, wenn danach gesucht wird oder sie schon benutzt wurden
  return alle.filter((x) => worte.length || x.favorit || x.anzahl > 0 || !x.id.startsWith('basis-')).filter((x) => { const t = einfach(`${x.name} ${x.marke}`); return worte.every((w) => t.includes(w)) }).sort((a, b) => punkte(b) - punkte(a))
}

const pruefeLebensmittel = (d: LebensmittelDaten): LebensmittelDaten => {
  const ok = lebensmittelDaten.safeParse(d)
  if (!ok.success) throw new AppFehler('Bitte prüfe Name und Nährwerte. Je 100 g sind höchstens 100 g Protein, Kohlenhydrate oder Fett möglich.')
  if (ok.data.pro100.protein + ok.data.pro100.kh + ok.data.pro100.fett > 105) throw new AppFehler('Protein, Kohlenhydrate und Fett ergeben zusammen mehr als 100 g. Bitte prüfe die Werte.')
  return ok.data
}
/** Speichert ein Produkt auf dem Gerät, damit es offline da ist. Nutzungsdaten bleiben erhalten. */
export async function merkeProdukt(f: Fund): Promise<string> {
  if (!istVollstaendig(f.pro100)) throw new AppFehler('Bei diesem Produkt fehlen Nährwerte. Ergänze sie zuerst.')
  const { code, hinweise, scans: _, ...roh } = f
  const ok = lebensmittelDaten.safeParse(roh)
  if (!ok.success) throw new AppFehler('Die Angaben zu diesem Produkt sind unbrauchbar. Lege es als eigenes Lebensmittel an.')
  const id = produktId(code)
  await db.transaction('rw', db.food_products, async () => {
    const alt = await db.food_products.get(id)
    await db.food_products.put({ favorit: false, anzahl: 0, zuletztAt: null, ...alt, ...basis(id), ...(alt ? { createdAt: alt.createdAt } : {}), ...ok.data, quelle: 'openfoodfacts', code, abgerufenAt: jetzt(), hinweise })
  })
  return id
}
export async function speichereEigenes(d: LebensmittelDaten, id?: string): Promise<string> {
  const ok = pruefeLebensmittel(d), b = basis(id)
  await db.transaction('rw', db.custom_foods, async () => {
    const alt = id ? await db.custom_foods.get(id) : undefined
    await db.custom_foods.put({ favorit: false, anzahl: 0, zuletztAt: null, ...alt, ...b, ...(alt ? { createdAt: alt.createdAt } : {}), ...ok })
  })
  return b.id
}
const tabelle = (x: Pick<Lebensmittel, 'eigen'>) => (x.eigen ? db.custom_foods : db.food_products)
export async function setzeFavorit(id: string, favorit: boolean): Promise<void> {
  const l = await ladeLebensmittel(id)
  if (l) await tabelle(l).update(id, { favorit, updatedAt: jetzt() })
}
/** Entfernt nur das Lebensmittel. Schon eingetragene Mahlzeiten behalten ihre Kopie. */
export async function loescheLebensmittel(id: string): Promise<void> {
  const l = await ladeLebensmittel(id)
  if (l) await tabelle(l).delete(id)
}

// ---------- Einträge ----------
/** Tage im Zeitraum (beide eingeschlossen), an denen etwas eingetragen ist */
export const tageMitEintrag = async (von: string, bis: string): Promise<string[]> => [...new Set((await db.meal_items.where('tag').between(von, bis, true, true).toArray()).map((x) => x.tag))]
const pruefeMenge = (n: number) => { if (!(n >= MENGE.min && n <= MENGE.max)) throw new AppFehler('Die Menge muss zwischen 0,1 und 5000 liegen.') }
const schreibtabellen = () => [db.meals, db.meal_items, db.daily_nutrition, db.food_products, db.custom_foods, db.custom_meals]
type Neu = Zutat & Pick<MahlzeitEintrag, 'gruppe'>
export const alsZutat = ({ lebensmittelId, quelle, name, marke, einheit, menge, pro100 }: Zutat): Zutat => ({ lebensmittelId, quelle, name, marke, einheit, menge, pro100: { ...pro100 } })

export async function fuegeHinzu(tag: string, art: MahlzeitArt, neu: Neu[], vorlage?: string): Promise<string[]> {
  const z = await ladeZiele()
  if (!z) throw new AppFehler('Richte zuerst die Ernährung ein.')
  neu.forEach((n) => pruefeMenge(n.menge))
  return db.transaction('rw', schreibtabellen(), async () => {
    const mealId = `mahlzeit-${tag}-${art}`
    if (!(await db.meals.get(mealId))) await db.meals.add({ ...basis(mealId), tag, art } satisfies Mahlzeit)
    const da = await db.meal_items.where('mealId').equals(mealId).toArray()
    const ab = Math.max(-1, ...da.map((x) => x.reihenfolge)) + 1
    const rows = neu.map((n, i): MahlzeitEintrag => ({ ...basis(), mealId, tag, reihenfolge: ab + i, ...n }))
    await db.meal_items.bulkAdd(rows)
    const v = vorlage && await db.custom_meals.get(vorlage)
    if (v) await db.custom_meals.update(v.id, { anzahl: v.anzahl + 1, zuletztAt: jetzt(), updatedAt: jetzt() })
    for (const n of neu) {
      if (n.quelle === 'hand') continue
      const t = n.quelle === 'eigen' ? db.custom_foods : db.food_products
      const l = await t.get(n.lebensmittelId)
      if (l) await t.update(l.id, { anzahl: l.anzahl + 1, zuletztAt: jetzt(), updatedAt: jetzt() })
    }
    await halteZielFest(tag, z.ziele)
    return rows.map((r) => r.id)
  })
}
/** Kopie eines gespeicherten Lebensmittels mit Menge */
export async function zutatAus(lebensmittelId: string, menge: number): Promise<Zutat> {
  const l = await ladeLebensmittel(lebensmittelId)
  if (!l) throw new AppFehler('Dieses Lebensmittel gibt es nicht mehr.')
  pruefeMenge(menge)
  return alsZutat({ ...l, lebensmittelId, quelle: l.eigen ? 'eigen' : 'openfoodfacts', menge })
}
export const trageEin = async (tag: string, art: MahlzeitArt, lebensmittelId: string, menge: number): Promise<string> =>
  (await fuegeHinzu(tag, art, [await zutatAus(lebensmittelId, menge)]))[0]

// ---------- Eigene Mahlzeiten ----------
/** Zutat nur aus Name und Makros. Ohne Kalorien rechnet die App sie aus den Makros aus. */
export function zutatVonHand(name: string, m: Omit<Makros, 'kcal'> & { kcal: number | null }, id = `hand-${neueId()}`): Zutat {
  const z: Zutat = { lebensmittelId: id, quelle: 'hand', name: name.trim(), marke: '', einheit: 'portion', menge: 1, pro100: { ...m, kcal: m.kcal ?? Math.round(makroKcal(m)), zucker: null, gesaettigt: null, ballaststoffe: null, salz: null } }
  if (!zutat.safeParse(z).success) throw new AppFehler('Bitte prüfe Name und Makros.')
  return z
}
export async function speichereMahlzeit(name: string, zutaten: Zutat[], id?: string): Promise<string> {
  if (!name.trim()) throw new AppFehler('Gib der Mahlzeit einen Namen.')
  if (!zutaten.length) throw new AppFehler('Füge mindestens eine Zutat hinzu.')
  const ok = eigeneMahlzeit.safeParse({ name, zutaten: zutaten.map(alsZutat) })
  if (!ok.success) throw new AppFehler('Bitte prüfe Name, Zutaten und Mengen.')
  const b = basis(id)
  await db.transaction('rw', db.custom_meals, async () => {
    const alt = id ? await db.custom_meals.get(id) : undefined
    await db.custom_meals.put({ favorit: false, anzahl: 0, zuletztAt: null, ...alt, ...b, ...(alt ? { createdAt: alt.createdAt } : {}), ...ok.data })
  })
  return b.id
}
/** Oft und kürzlich benutzte zuerst */
export async function eigeneMahlzeiten(q = ''): Promise<EigeneMahlzeit[]> {
  const worte = einfach(q).split(' ').filter(Boolean)
  return (await db.custom_meals.toArray())
    .filter((m) => { const t = einfach([m.name, ...m.zutaten.map((z) => z.name)].join(' ')); return worte.every((w) => t.includes(w)) })
    .sort((a, b) => (b.zuletztAt ?? b.createdAt).localeCompare(a.zuletztAt ?? a.createdAt))
}
/** Schon eingetragene Tage behalten ihre Kopie. */
export const loescheMahlzeit = (id: string): Promise<void> => db.custom_meals.delete(id)
export async function trageEigeneEin(tag: string, art: MahlzeitArt, id: string): Promise<string[]> {
  const m = await db.custom_meals.get(id)
  if (!m) throw new AppFehler('Diese Mahlzeit gibt es nicht mehr.')
  const gruppe = { id: neueId(), name: m.name }
  return fuegeHinzu(tag, art, m.zutaten.map((z) => ({ ...alsZutat(z), gruppe })), id)
}
/** Entfernt alle Einträge einer eigenen Mahlzeit an diesem Tag. */
export async function loescheGruppe(mealId: string, gruppeId: string): Promise<void> {
  await db.transaction('rw', db.meals, db.meal_items, async () => {
    for (const x of await db.meal_items.where('mealId').equals(mealId).toArray()) if (x.gruppe?.id === gruppeId) await loescheEintrag(x.id)
  })
}
export async function aendereMenge(id: string, menge: number): Promise<void> {
  pruefeMenge(menge)
  await db.meal_items.update(id, { menge, updatedAt: jetzt() })
}
export async function loescheEintrag(id: string): Promise<void> {
  await db.transaction('rw', db.meals, db.meal_items, async () => {
    const x = await db.meal_items.get(id)
    if (!x) return
    await db.meal_items.delete(id)
    if (!(await db.meal_items.where('mealId').equals(x.mealId).count())) await db.meals.delete(x.mealId)
  })
}

// ---------- Häufige Mahlzeiten ----------
export interface Haeufig { schluessel: string; anzahl: number; zuletzt: string; eintraege: MahlzeitEintrag[]; summe: Makros }
/** Frühere Zusammenstellungen dieser Mahlzeit, die häufigsten zuerst. */
export async function haeufigeMahlzeiten(art: MahlzeitArt, ohneTag: string, max = 4): Promise<Haeufig[]> {
  const meals = (await db.meals.toArray()).filter((m) => m.art === art && m.tag !== ohneTag)
  const items = await db.meal_items.where('mealId').anyOf(meals.map((m) => m.id)).toArray()
  const gruppen = new Map<string, Haeufig>()
  for (const m of meals.sort((a, b) => a.tag.localeCompare(b.tag))) {
    const e = items.filter((i) => i.mealId === m.id).sort((a, b) => a.reihenfolge - b.reihenfolge)
    if (!e.length) continue
    const schluessel = e.map((x) => `${x.lebensmittelId}:${x.menge}`).sort().join('|')
    gruppen.set(schluessel, { schluessel, anzahl: (gruppen.get(schluessel)?.anzahl ?? 0) + 1, zuletzt: m.tag, eintraege: e, summe: summe(e.map(werteVon)) })
  }
  return [...gruppen.values()].sort((a, b) => b.anzahl - a.anzahl || b.zuletzt.localeCompare(a.zuletzt)).slice(0, max)
}
export function trageMahlzeitEin(tag: string, art: MahlzeitArt, h: Haeufig): Promise<string[]> {
  const neu = new Map<string, string>()
  return fuegeHinzu(tag, art, h.eintraege.map((e) => {
    if (!e.gruppe) return alsZutat(e)
    if (!neu.has(e.gruppe.id)) neu.set(e.gruppe.id, neueId())
    return { ...alsZutat(e), gruppe: { id: neu.get(e.gruppe.id)!, name: e.gruppe.name } }
  }))
}
/** Zuletzt eingetragene Menge dieses Lebensmittels, als Vorbelegung */
export async function letzteMenge(lebensmittelId: string): Promise<number | null> {
  return (await db.meal_items.filter((x) => x.lebensmittelId === lebensmittelId).toArray()).sort((a, b) => b.createdAt.localeCompare(a.createdAt))[0]?.menge ?? null
}
