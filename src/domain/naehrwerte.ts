// Nährwerte je Portion, Plausibilität von Produktdaten und Warnhinweise zu Vorlieben und Allergien.
import { makroKcal, type Makros } from './bedarf'

export const MAHLZEITEN = ['fruehstueck', 'mittag', 'abend', 'snack'] as const
export type MahlzeitArt = (typeof MAHLZEITEN)[number]
export const MAHLZEIT_NAME: Record<MahlzeitArt, string> = { fruehstueck: 'Frühstück', mittag: 'Mittagessen', abend: 'Abendessen', snack: 'Snacks' }

export interface Zusatz { zucker: number | null; gesaettigt: number | null; ballaststoffe: number | null; salz: number | null }
/** je 100 g oder 100 ml */
export interface Naehrwerte extends Makros, Zusatz {}
export type Unvollstaendig = { [K in keyof Naehrwerte]: number | null }
export interface Portion { name: string; menge: number }
export type Einheit = 'g' | 'ml'
/** portion: von Hand eingetragen, die Nährwerte gelten dann je Portion statt je 100 */
export type EintragEinheit = Einheit | 'portion'
export const mengeText = (menge: number, e: EintragEinheit): string => { const m = menge.toLocaleString('de-DE', { maximumFractionDigits: 2 }); return e === 'portion' ? `${m} ${menge === 1 ? 'Portion' : 'Portionen'}` : `${m} ${e}` }

export const KEINE: Makros = { kcal: 0, protein: 0, kh: 0, fett: 0 }
/** Ungerundet, damit sich Rundungsfehler nicht aufsummieren. Gerundet wird nur bei der Anzeige. */
export const fuerMenge = (p: Makros, menge: number): Makros => ({ kcal: (p.kcal * menge) / 100, protein: (p.protein * menge) / 100, kh: (p.kh * menge) / 100, fett: (p.fett * menge) / 100 })
export const fuerEintrag = (x: { pro100: Makros; menge: number; einheit: EintragEinheit }): Makros => fuerMenge(x.pro100, x.einheit === 'portion' ? x.menge * 100 : x.menge)
export const summe = (xs: Makros[]): Makros => xs.reduce((a, b) => ({ kcal: a.kcal + b.kcal, protein: a.protein + b.protein, kh: a.kh + b.kh, fett: a.fett + b.fett }), KEINE)
export const ganzzahl = (n: number): string => Math.round(n).toLocaleString('de-DE')

export const istVollstaendig = (n: Unvollstaendig): n is Naehrwerte => n.kcal !== null && n.protein !== null && n.kh !== null && n.fett !== null
const FELD = { kcal: 'Kalorien', protein: 'Protein', kh: 'Kohlenhydrate', fett: 'Fett' } as const

/** Fehlende oder unplausible Werte. alkohol in Vol.-%, polyole in g. */
export function pruefeNaehrwerte(n: Unvollstaendig, extra: { alkohol?: number | null; polyole?: number | null } = {}): string[] {
  const fehlt = (Object.keys(FELD) as (keyof typeof FELD)[]).filter((k) => n[k] === null)
  const h: string[] = []
  if (fehlt.length) h.push(`Es fehlt: ${fehlt.map((k) => FELD[k]).join(', ')}.`)
  if ((n.protein ?? 0) + (n.kh ?? 0) + (n.fett ?? 0) > 105) h.push('Protein, Kohlenhydrate und Fett ergeben zusammen mehr als 100 g je 100 g.')
  if ((n.kcal ?? 0) > 905) h.push('Mehr als 900 kcal je 100 g sind nicht möglich.')
  if ((n.zucker ?? 0) > (n.kh ?? 100) + 1) h.push('Mehr Zucker als Kohlenhydrate angegeben.')
  if (istVollstaendig(n)) {
    const basis = makroKcal(n), polyole = Math.min(extra.polyole ?? 0, n.kh)
    const von = basis - polyole * 4, bis = basis + (n.ballaststoffe ?? 0) * 2 + (extra.alkohol ?? 0) * 0.789 * 7
    const spielraum = Math.max(20, bis * 0.2)
    if (n.kcal < von - spielraum || n.kcal > bis + spielraum) h.push(`Die Kalorien passen nicht zu den Makros (angegeben ${ganzzahl(n.kcal)}, rechnerisch etwa ${ganzzahl(bis)} kcal).`)
  }
  return h
}

// ---------- Vorlieben, Allergien, Unverträglichkeiten ----------
export const ERNAEHRUNGSFORMEN = ['alles', 'pescetarisch', 'vegetarisch', 'vegan'] as const
export type Ernaehrungsform = (typeof ERNAEHRUNGSFORMEN)[number]
export const FORM_NAME: Record<Ernaehrungsform, string> = { alles: 'Alles', pescetarisch: 'Pescetarisch', vegetarisch: 'Vegetarisch', vegan: 'Vegan' }

const MILCH = /milch|joghurt|jogurt|käse|quark|skyr|butter|sahne|molke|whey|casein|kasein|mozzarella|parmesan|gouda|feta|kefir|schmand|crème fraîche|milk|cheese|yogh?urt|cream/
/** tag = Kennung bei Open Food Facts; wort = Treffer im Namen oder in den Zutaten */
export const ALLERGENE = {
  gluten: { name: 'Gluten', tag: 'gluten', wort: /gluten(?!frei|-free)|weizen|roggen|gerste|dinkel|hafer|grünkern|seitan|bulgur|couscous|brot|brötchen|nudel|pasta|spaghetti|wheat|barley|\brye\b|\boats?\b/ },
  milch: { name: 'Milch', tag: 'milk', wort: MILCH },
  laktose: { name: 'Laktose', tag: 'milk', wort: MILCH },
  ei: { name: 'Ei', tag: 'eggs', wort: /(^|[^a-zäöüß])ei(er|ern)?($|[^a-zäöüß])|[a-zäöü]+eier|vollei|eigelb|eiklar|eiweißpulver|omelett|rührei|spiegelei|mayonnaise|\beggs?\b/ },
  nuesse: { name: 'Schalenfrüchte (Nüsse)', tag: 'nuts', wort: /(?<!erd|kokos|muskat)n[uü]ss|mandel|cashew|pistazie|macadamia|nougat|marzipan|\bnuts?\b|almond/ },
  erdnuss: { name: 'Erdnüsse', tag: 'peanuts', wort: /erdn[uü]ss|peanut/ },
  soja: { name: 'Soja', tag: 'soybeans', wort: /soja|tofu|tempeh|edamame|\bsoy/ },
  fisch: { name: 'Fisch', tag: 'fish', wort: /fisch|lachs|forelle|hering|kabeljau|makrele|sardine|sardelle|sushi|\btuna\b|salmon|\bfish\b/ },
  krebstiere: { name: 'Krebstiere', tag: 'crustaceans', wort: /garnele|krabbe|shrimp|scampi|hummer|krebs|prawn/ },
  weichtiere: { name: 'Weichtiere', tag: 'molluscs', wort: /muschel|tintenfisch|calamari|auster|schnecken|oktopus/ },
  sesam: { name: 'Sesam', tag: 'sesame-seeds', wort: /sesam|tahin|hummus/ },
  senf: { name: 'Senf', tag: 'mustard', wort: /senf|mustard/ },
  sellerie: { name: 'Sellerie', tag: 'celery', wort: /sellerie|celery/ },
  lupine: { name: 'Lupinen', tag: 'lupin', wort: /lupine|lupin/ },
  sulfite: { name: 'Sulfite', tag: 'sulphur-dioxide-and-sulphites', wort: /sulfit|schwefeldioxid|\bwein\b/ },
} as const
export type Allergen = keyof typeof ALLERGENE
export const ALLERGEN_IDS = Object.keys(ALLERGENE) as Allergen[]

const FLEISCH = /fleisch|hähnchen|hühnchen|huhn|hühner|pute|truthahn|rind|schwein|schinken|speck|salami|wurst|würst|hack|steak|bacon|kalb|lamm|ente\b|gans\b|gelatine|chicken|beef|pork|turkey|\bham\b/
const ERSATZ = /vegan|vegetarisch|veggie|pflanzlich|plant.based/
/** Pflanzliche Namen, die wie Milchprodukte klingen, sollen nicht warnen. */
const ohneScheinmilch = (s: string) => s.replace(/(hafer|mandel|soja|kokos|reis|cashew|erbsen|dinkel)[- ]?(milch|drink|joghurt|sahne|quark)/g, '$1').replace(/milchsäure\S*|(erdnuss|mandel|cashew|nuss|kakao|shea)[- ]?butter|butternut\S*/g, (_, a?: string) => a ?? '')

export interface Pruefling { name: string; marke: string; zutaten: string; allergene: string[]; spuren: string[]; angabenVorhanden: boolean; vegetarisch: boolean | null; vegan: boolean | null }
export interface Vorlieben { form: Ernaehrungsform; allergien: Allergen[]; unvertraeglich: string[]; ungemocht: string[] }
export interface Warnung { art: 'allergie' | 'spuren' | 'form' | 'ungemocht' | 'unbekannt'; text: string }

export function warnungen(p: Pruefling, v: Vorlieben): Warnung[] {
  const w: Warnung[] = []
  const name = `${p.name} ${p.marke}`.toLowerCase(), alles = `${name} ${p.zutaten.toLowerCase()}`
  const treffer = (a: Allergen, text: string) => {
    if (a === 'gluten' && /glutenfrei|gluten-free/.test(name)) return false
    const t = a === 'milch' || a === 'laktose' ? (ERSATZ.test(name) ? '' : ohneScheinmilch(text)) : text
    return ALLERGENE[a].wort.test(t)
  }
  for (const a of v.allergien) {
    const { name: n, tag } = ALLERGENE[a]
    if (a === 'laktose' && /laktosefrei|lactosefrei|lactose.free|ohne la[kc]tose/.test(name)) continue
    if (p.allergene.includes(tag)) w.push({ art: 'allergie', text: `Enthält ${n}${a === 'laktose' ? ' (Milch)' : ''}.` })
    else if (treffer(a, alles)) w.push({ art: 'allergie', text: `Könnte ${n} enthalten (Treffer im Namen oder in den Zutaten).` })
    else if (p.spuren.includes(tag) && a !== 'laktose') w.push({ art: 'spuren', text: `Kann Spuren enthalten: ${n}.` })
  }
  for (const u of v.unvertraeglich) if (alles.includes(u.toLowerCase())) w.push({ art: 'allergie', text: `Enthält „${u}“ (steht bei deinen Unverträglichkeiten).` })
  if ((v.allergien.length || v.unvertraeglich.length) && !p.angabenVorhanden && !w.length) w.push({ art: 'unbekannt', text: 'Zu Allergenen und Zutaten gibt es hier keine Angaben. Prüfe die Packung.' })

  const ersatz = ERSATZ.test(name)
  const fisch = ALLERGENE.fisch.wort.test(alles) || ALLERGENE.krebstiere.wort.test(alles) || ALLERGENE.weichtiere.wort.test(alles) || ['fish', 'crustaceans', 'molluscs'].some((t) => p.allergene.includes(t))
  const fleisch = !ersatz && FLEISCH.test(alles)
  if (v.form === 'pescetarisch' && (fleisch || (p.vegetarisch === false && !fisch))) w.push({ art: 'form', text: 'Enthält vermutlich Fleisch.' })
  if ((v.form === 'vegetarisch' || v.form === 'vegan') && (p.vegetarisch === false || (p.vegetarisch === null && !ersatz && (fleisch || fisch)))) w.push({ art: 'form', text: 'Vermutlich nicht vegetarisch.' })
  else if (v.form === 'vegan' && (p.vegan === false || (p.vegan === null && !ersatz && (p.allergene.some((t) => t === 'milk' || t === 'eggs') || treffer('milch', alles) || treffer('ei', alles) || /honig/.test(alles))))) w.push({ art: 'form', text: 'Vermutlich nicht vegan.' })
  for (const u of v.ungemocht) if (alles.includes(u.toLowerCase())) w.push({ art: 'ungemocht', text: `Enthält „${u}“, das magst du nicht.` })
  return w
}
