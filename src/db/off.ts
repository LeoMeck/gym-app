// Anbindung an Open Food Facts. Gesucht wird nur auf Knopfdruck. Alle Antworten gelten als ungeprüft und werden gesäubert.
import type { LebensmittelDaten } from '../domain/ernaehrung'
import { istVollstaendig, pruefeNaehrwerte, type Unvollstaendig } from '../domain/naehrwerte'
import { AppFehler } from './repo'

/** Produkt aus der Suche. Nährwerte dürfen fehlen, dann muss der Nutzer sie ergänzen. */
export interface Fund extends Omit<LebensmittelDaten, 'pro100'> { code: string; pro100: Unvollstaendig; hinweise: string[]; scans: number }

// Die frühere Suche unter world.openfoodfacts.org/cgi/search.pl verlangt seit 2026 ein Konto, diese nicht.
const SUCHE = 'https://search.openfoodfacts.org/search'
const PRODUKT = 'https://world.openfoodfacts.org/api/v2/product'
const FELDER = 'code,product_name,product_name_de,generic_name_de,brands,nutriments,unique_scans_n,allergens,ingredients_analysis,ingredients_text_de,ingredients_text,serving_quantity,serving_quantity_unit,serving_size,product_quantity,product_quantity_unit,nutrition_data_per'
const DETAILFELDER = `${FELDER},allergens_tags,traces_tags,ingredients_analysis_tags`
/** Nur ASCII. Browser, die den Kopf nicht setzen dürfen, lassen ihn weg. */
const KOPF = { 'User-Agent': 'Gym-App/2.0 (private PWA)' }
const FRIST_MS = 12000
export const MAX_PRO_MINUTE = 10

type Roh = Record<string, unknown>
const objekt = (x: unknown): Roh => (x && typeof x === 'object' && !Array.isArray(x) ? (x as Roh) : {})
const text = (x: unknown, max: number): string => (typeof x === 'string' ? x.replace(/<[^>]*>|_/g, '').replace(/\s+/g, ' ').trim().slice(0, max) : '')
const zahl = (x: unknown): number | null => { const n = typeof x === 'string' && x.trim() ? Number(x) : x; return typeof n === 'number' && Number.isFinite(n) && n >= 0 ? n : null }
const texte = (x: unknown): string[] => (Array.isArray(x) ? x.filter((y): y is string => typeof y === 'string') : typeof x === 'string' ? x.split(',') : [])
const kennungen = (x: unknown) => [...new Set(texte(x).map((t) => t.trim().replace(/^[a-z]{2}:/, '').slice(0, 100)).filter(Boolean))].slice(0, 100)
const marken = (x: unknown) => [...new Set(texte(x).map((t) => t.trim().replace(/^xx:/, '').replace(/-/g, ' ').trim()).filter(Boolean))].slice(0, 2).map((m) => m[0].toUpperCase() + m.slice(1)).join(', ').slice(0, 200)
const runde = (n: number | null, st = 2) => (n === null ? null : Math.round(n * 10 ** st) / 10 ** st)

/** Macht aus einem Rohdatensatz ein Produkt. Ohne Name oder Kennung: null. */
export function leseProdukt(roh: unknown): Fund | null {
  const r = objekt(roh), n = objekt(r.nutriments)
  const code = typeof r.code === 'string' && /^\d{1,30}$/.test(r.code) ? r.code : null
  const name = text(r.product_name_de, 200) || text(r.product_name, 200) || text(r.generic_name_de, 200)
  if (!code || !name) return null
  const kj = zahl(n['energy-kj_100g'])
  const hinweise: string[] = []
  // Unmögliche Angaben verwerfen, statt mit ihnen zu rechnen
  const g = (k: string) => { const x = zahl(n[`${k}_100g`]); return x !== null && x > 105 ? null : runde(x) }
  const kcalRoh = zahl(n['energy-kcal_100g']) ?? (kj === null ? null : kj / 4.184)
  const pro100: Unvollstaendig = {
    kcal: kcalRoh !== null && kcalRoh > 2000 ? null : runde(kcalRoh, 1), protein: g('proteins'), kh: g('carbohydrates'), fett: g('fat'),
    zucker: g('sugars'), gesaettigt: g('saturated-fat'), ballaststoffe: g('fiber'), salz: g('salt'),
  }
  hinweise.push(...pruefeNaehrwerte(pro100, { alkohol: zahl(n.alcohol_100g), polyole: zahl(n.polyols_100g) }))
  const ml = r.nutrition_data_per === '100ml' || text(r.product_quantity_unit, 5) === 'ml' || text(r.serving_quantity_unit, 5) === 'ml'
  const einheit = ml ? 'ml' as const : 'g' as const
  const portionen: LebensmittelDaten['portionen'] = []
  const portion = (bez: string, m: number | null) => { if (m !== null && m >= 1 && m <= 5000 && !portionen.some((p) => p.menge === m)) portionen.push({ name: bez, menge: runde(m, 1)! }) }
  // Oft ist die ganze Packung als Portion eingetragen, dann gilt sie nicht als Vorschlag
  if (zahl(r.serving_quantity) !== zahl(r.product_quantity)) portion('1 Portion', zahl(r.serving_quantity))
  portion('Ganze Packung', zahl(r.product_quantity))
  const zutaten = text(r.ingredients_text_de, 5000) || text(r.ingredients_text, 5000)
  const allergene = kennungen(r.allergens_tags ?? r.allergens), spuren = kennungen(r.traces_tags)
  const analyse = kennungen(r.ingredients_analysis_tags ?? r.ingredients_analysis)
  const art = (ja: string) => (analyse.includes(ja) ? true : analyse.includes(`non-${ja}`) ? false : null)
  return {
    code, name, marke: marken(r.brands), einheit, pro100, portionen, zutaten, allergene, spuren, angabenVorhanden: !!zutaten || allergene.length > 0,
    vegetarisch: art('vegetarian'), vegan: art('vegan'), hinweise, scans: zahl(r.unique_scans_n) ?? 0,
  }
}

/** Entfernt Zeichen, die in der Suche eine Sonderbedeutung haben. */
export const saeubereSuche = (q: string): string => q.toLowerCase().replace(/[^\p{L}\p{N}%,.]+/gu, ' ').replace(/(^|\s)[.,%]+(?=\s|$)/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 80)

const suchform = (s: string) => s.toLowerCase().normalize('NFD').replace(/[^a-z0-9]/g, '')
/** Vollständige Produkte zuerst, dann Treffer im Namen, dann oft gescannte. Doppelte fallen weg. */
export function ordne(xs: Fund[], q: string): Fund[] {
  const s = suchform(q), gesehen = new Set<string>()
  const punkte = (f: Fund) => (istVollstaendig(f.pro100) ? 100 : 0) - (f.hinweise.length && istVollstaendig(f.pro100) ? 30 : 0) + (suchform(`${f.name}${f.marke}`).includes(s) ? 20 : 0) + (suchform(f.name) === s ? 10 : 0) + Math.min(25, Math.log2(1 + f.scans) * 4)
  return xs.map((f, i) => ({ f, p: punkte(f) - i * 0.3 })).sort((a, b) => b.p - a.p).map((x) => x.f)
    .filter((f) => { const k = `${suchform(f.name)}|${suchform(f.marke)}|${f.pro100.kcal}|${f.pro100.protein}`; if (gesehen.has(k)) return false; gesehen.add(k); return true })
}

const OFFLINE = 'Keine Internetverbindung. Gespeicherte und eigene Lebensmittel kannst du weiter eintragen.'
async function hole(url: string): Promise<unknown> {
  if (typeof navigator !== 'undefined' && navigator.onLine === false) throw new AppFehler(OFFLINE)
  const ab = new AbortController()
  const uhr = setTimeout(() => ab.abort(), FRIST_MS)
  try {
    const r = await fetch(url, { signal: ab.signal, headers: KOPF, credentials: 'omit', referrerPolicy: 'no-referrer' })
    if (r.status === 404) return null
    if (r.status === 429) throw new AppFehler('Zu viele Anfragen an Open Food Facts. Warte eine Minute und suche dann noch einmal.')
    if (!r.ok) throw new AppFehler('Open Food Facts antwortet gerade nicht. Versuch es später noch einmal oder lege das Lebensmittel selbst an.')
    return await r.json()
  } catch (e) {
    if (e instanceof AppFehler) throw e
    if (ab.signal.aborted) throw new AppFehler('Die Suche dauert zu lange. Prüfe deine Verbindung und versuch es noch einmal.')
    if (e instanceof SyntaxError) throw new AppFehler('Open Food Facts hat eine unlesbare Antwort geschickt. Versuch es später noch einmal.')
    throw new AppFehler('Open Food Facts ist nicht erreichbar. Prüfe deine Verbindung. Gespeicherte und eigene Lebensmittel funktionieren weiter.')
  } finally { clearTimeout(uhr) }
}

const merke = new Map<string, Fund[]>()
let zeiten: number[] = []
/** Nur für Tests */
export const vergissSuchen = () => { merke.clear(); zeiten = [] }

export async function suche(eingabe: string): Promise<Fund[]> {
  const q = saeubereSuche(eingabe)
  if (q.length < 2) throw new AppFehler('Gib mindestens zwei Buchstaben ein.')
  const da = merke.get(q)
  if (da) return da
  const jetzt = Date.now()
  zeiten = zeiten.filter((t) => jetzt - t < 60000)
  if (zeiten.length >= MAX_PRO_MINUTE) throw new AppFehler(`Open Food Facts erlaubt nur wenige Suchen pro Minute. Warte noch ${Math.ceil((60000 - (jetzt - zeiten[0])) / 1000)} Sekunden.`)
  zeiten.push(jetzt)
  const d = objekt(await hole(`${SUCHE}?${new URLSearchParams({ q: `${q} countries:"en:germany"`, langs: 'de', page_size: '50', fields: FELDER })}`))
  if (!Array.isArray(d.hits)) throw new AppFehler('Open Food Facts hat eine unlesbare Antwort geschickt. Versuch es später noch einmal.')
  const funde = ordne(d.hits.map(leseProdukt).filter((x): x is Fund => x !== null), q).slice(0, 30)
  if (merke.size > 50) merke.clear()
  merke.set(q, funde)
  return funde
}

/** Lädt die vollständigen Angaben (z. B. Spuren). null, wenn es das Produkt nicht mehr gibt. */
export async function ladeProdukt(code: string): Promise<Fund | null> {
  const d = objekt(await hole(`${PRODUKT}/${encodeURIComponent(code)}?fields=${DETAILFELDER}`))
  return d.product ? leseProdukt({ code, ...objekt(d.product) }) : null
}
