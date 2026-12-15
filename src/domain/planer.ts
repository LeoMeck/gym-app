// Regelbasierte Plan-Erstellung. Startwerte und Grenzen sind Praxisregeln (siehe docs/recherche-v1.md).
import { GERAET_NAME, STANDARD_GERAETE } from '../data/geraete'
import { SPLITS, type Split } from '../data/splits'
import { UEBUNG, UEBUNGEN } from '../data/uebungen'
import {
  MUSKEL_NAME, MUSKELN, REGION_NAME,
  type Erfahrung, type Level, type Muskel, type MuskelAlle, type Muster, type Prioritaet, type Region, type Uebung, type Vorgabe, type Ziel,
} from './types'

export interface PlanEingabe {
  level: Level
  ziele: Ziel[]
  minuten: number
  geraete: string[]
  prioritaeten: Record<Muskel, Prioritaet>
  verletzungen: Region[]
  gemieden: string[]
  bevorzugt: string[]
  erfahrungMaschinen: Erfahrung
  erfahrungFrei: Erfahrung
}
export interface EntwurfUebung extends Vorgabe { uebungId: string }
export interface EntwurfTag { name: string; muskeln: Muskel[]; uebungen: EntwurfUebung[] }
export interface Hinweis { typ: 'warnung' | 'info'; text: string }
export interface Ersatz { von: string; nach: string | null; grund: string }
export interface PlanEntwurf {
  splitId: string
  name: string
  begruendung: string
  quellen: string[]
  tage: EntwurfTag[]
  ziel: Record<Muskel, number>
  hinweise: Hinweis[]
  ersetzt: Ersatz[]
}

const BASIS_SAETZE: Record<Level, Record<Prioritaet, number>> = {
  anfaenger: { weniger: 4, normal: 8, prioritaet: 11 },
  fortgeschritten: { weniger: 5, normal: 12, prioritaet: 16 },
  erfahren: { weniger: 6, normal: 16, prioritaet: 20 },
}
/** Kleinere Normalziele, weil Grundübungen diese Muskeln mittrainieren (Praxisregel). */
const FAKTOR: Partial<Record<Muskel, number>> = { bauch: 0.5, waden: 0.6, gesaess: 0.75 }
const MAX_DIREKT_PRO_EINHEIT = 10
const MAX_SAETZE_PRO_UEBUNG = 4

const MUSTER_JE_MUSKEL: Record<Muskel, Muster[]> = {
  brust: ['h_druecken', 'schraeg_druecken', 'brust_iso'],
  ruecken: ['v_ziehen', 'h_ziehen'],
  schultern: ['seitheben', 'v_druecken', 'hintere_schulter'],
  bizeps: ['bizeps_iso'],
  trizeps: ['trizeps_iso'],
  bauch: ['bauch_beugen', 'bauch_stabil'],
  quadrizeps: ['kniebeuge', 'knie_strecken', 'ausfallschritt'],
  beinbeuger: ['hueftstreckung', 'knie_beugen'],
  gesaess: ['hueft_iso', 'hueftstreckung', 'ausfallschritt', 'kniebeuge'],
  waden: ['waden'],
}
/** Nur diese Grundübungen kommen mit 3–6 Wiederholungen in den Plan. */
const SCHWER_MUSTER: Muster[] = ['h_druecken', 'schraeg_druecken', 'v_druecken', 'kniebeuge', 'hueftstreckung']
const GROSSE: Muskel[] = ['quadrizeps', 'brust', 'ruecken', 'beinbeuger']

export const wochenZiel = (e: Pick<PlanEingabe, 'level' | 'ziele' | 'prioritaeten'>): Record<Muskel, number> => {
  const nurFitness = e.ziele.length > 0 && e.ziele.every((z) => z === 'fitness' || z === 'gewicht_halten')
  return Object.fromEntries(MUSKELN.map((m) => {
    const p = e.prioritaeten[m]
    let n = BASIS_SAETZE[e.level][p]
    if (p === 'normal') n *= FAKTOR[m] ?? 1
    if (p === 'weniger') n = Math.min(n, BASIS_SAETZE[e.level].normal * (FAKTOR[m] ?? 1))
    if (nurFitness && p === 'normal') n *= 0.75
    return [m, Math.round(n)]
  })) as Record<Muskel, number>
}

/** Direkte Sätze zählen 1, indirekte 0,5 (Pelland 2026). */
export function wochenVolumen(tage: { uebungen: { uebungId: string; saetze: number }[] }[]): Record<MuskelAlle, number> {
  const v = Object.fromEntries(Object.keys(MUSKEL_NAME).map((m) => [m, 0])) as Record<MuskelAlle, number>
  for (const t of tage) for (const x of t.uebungen) {
    const u = UEBUNG[x.uebungId]
    if (!u) continue
    u.primaer.forEach((m) => (v[m] += x.saetze))
    u.sekundaer.forEach((m) => (v[m] += x.saetze * 0.5))
  }
  return v
}

/** Einheiten pro Woche, in denen der Muskel direkt trainiert wird. */
export function frequenz(tage: { uebungen: { uebungId: string }[] }[]): Record<Muskel, number> {
  return Object.fromEntries(MUSKELN.map((m) => [m, tage.filter((t) => t.uebungen.some((x) => UEBUNG[x.uebungId]?.primaer.includes(m))).length])) as Record<Muskel, number>
}

export function uebungMinuten(x: { uebungId: string; saetze: number; pauseSek: number }): number {
  const u = UEBUNG[x.uebungId]
  return (u?.mehrgelenkig ? 3 : 1.5) + x.saetze * (0.75 + x.pauseSek / 60)
}
export function tagMinuten(uebungen: { uebungId: string; saetze: number; pauseSek: number }[]): number {
  return uebungen.length ? Math.round(5 + uebungen.reduce((s, x) => s + uebungMinuten(x), 0)) : 0
}

type Kontext = Pick<PlanEingabe, 'geraete' | 'verletzungen' | 'gemieden'>
/** Grund, warum eine Übung nicht in Frage kommt, oder null. */
export function sperrgrund(u: Uebung, k: Kontext): string | null {
  const r = u.belastet.filter((x) => k.verletzungen.includes(x))
  if (r.length) return `belastet: ${r.map((x) => REGION_NAME[x]).join(', ')}`
  if (k.gemieden.includes(u.id)) return 'von dir ausgeschlossen'
  const g = u.geraete.filter((x) => !k.geraete.includes(x))
  if (g.length) return `Gerät fehlt: ${g.map((x) => GERAET_NAME[x] ?? x).join(', ')}`
  return null
}

/** Passende Alternativen: gleiches Bewegungsmuster zuerst, dann gleicher Hauptmuskel. */
export function alternativen(uebungId: string, k: Kontext, ohne: string[] = []): Uebung[] {
  const u = UEBUNG[uebungId]
  if (!u) return []
  const punkte = (a: Uebung) =>
    (a.muster === u.muster ? 10 : 0) + a.primaer.filter((m) => u.primaer.includes(m)).length * 4 +
    a.sekundaer.filter((m) => u.sekundaer.includes(m)).length + (a.mehrgelenkig === u.mehrgelenkig ? 2 : 0)
  return UEBUNGEN
    .filter((a) => a.id !== u.id && !ohne.includes(a.id) && a.primaer.some((m) => u.primaer.includes(m)) && !sperrgrund(a, k))
    .sort((a, b) => punkte(b) - punkte(a))
}

export function vorgabeFuer(u: Uebung, e: Pick<PlanEingabe, 'level' | 'ziele'>, schwer: boolean): Vorgabe {
  const rir = e.level === 'anfaenger' ? 3 : e.level === 'fortgeschritten' || u.mehrgelenkig ? 2 : 1
  if (u.zeit) return { ...u.standard, rir }
  if (schwer) return { saetze: 3, wdhMin: 3, wdhMax: 6, rir: e.level === 'anfaenger' ? 3 : 2, pauseSek: 180 }
  const aufbau = e.ziele.some((z) => z === 'muskelaufbau' || z === 'maximalkraft' || z === 'definition')
  const ausdauer = e.ziele.includes('kraftausdauer')
  if (ausdauer && !aufbau) return u.mehrgelenkig ? { saetze: 3, wdhMin: 12, wdhMax: 20, rir, pauseSek: 120 } : { saetze: 3, wdhMin: 15, wdhMax: 25, rir, pauseSek: 75 }
  if (u.mehrgelenkig) {
    const frei = u.art === 'langhantel' && e.level !== 'anfaenger'
    return { saetze: 3, wdhMin: frei ? 6 : 8, wdhMax: frei ? 10 : 12, rir, pauseSek: 150 }
  }
  return ausdauer ? { saetze: 3, wdhMin: 15, wdhMax: 25, rir, pauseSek: 90 } : { saetze: 3, wdhMin: 10, wdhMax: 15, rir, pauseSek: 90 }
}

const istFrei = (u: Uebung) => u.art === 'langhantel' || u.art === 'kurzhantel' || (u.art === 'koerper' && u.schwierigkeit > 1)

export function erstellePlan(split: Split, e: PlanEingabe): PlanEntwurf {
  const ziel = wochenZiel(e)
  const tage: EntwurfTag[] = split.tage.map((t) => ({ name: t.name, muskeln: t.muskeln, uebungen: [] }))
  const ersetzt = new Map<string, Ersatz>()
  const maxKraft = e.ziele.includes('maximalkraft')

  const genutzt = (id: string) => tage.reduce((n, t) => n + t.uebungen.filter((x) => x.uebungId === id).length, 0)
  const musterGenutzt = (m: Muster) => tage.reduce((n, t) => n + t.uebungen.filter((x) => UEBUNG[x.uebungId].muster === m).length, 0)
  const direktAmTag = (t: EntwurfTag, m: Muskel) => t.uebungen.reduce((n, x) => n + (UEBUNG[x.uebungId].primaer.includes(m) ? x.saetze : 0), 0)

  const punkte = (u: Uebung, index: number): number => {
    const kraftUebung = maxKraft && u.art === 'langhantel' && u.mehrgelenkig
    let p = -index - genutzt(u.id) * (kraftUebung ? 1 : 6)
    if (e.bevorzugt.includes(u.id)) p += 50 - genutzt(u.id) * 20
    if (kraftUebung) p += 6
    if (e.level === 'anfaenger') p += u.schwierigkeit === 1 ? 3 : u.schwierigkeit === 3 ? -30 : 0
    if (istFrei(u)) p += { keine: -5, etwas: 0, viel: 1 }[e.erfahrungFrei]
    else p += { keine: -1, etwas: 0, viel: 0.5 }[e.erfahrungMaschinen]
    return p
  }

  const waehle = (muster: Muster, m: Muskel, tag: EntwurfTag): Uebung | null => {
    const rang = UEBUNGEN.filter((u) => u.muster === muster && u.primaer.includes(m) && !tag.uebungen.some((x) => x.uebungId === u.id))
      .map((u, i) => ({ u, p: punkte(u, i) })).sort((a, b) => b.p - a.p)
    const wahl = rang.find((x) => !sperrgrund(x.u, e))?.u ?? null
    // Seltene Geräte, die schon im Standardprofil fehlen, sind keine erwähnenswerte Änderung
    const ideal = rang.find(({ u }) => u.geraete.every((g) => e.geraete.includes(g) || STANDARD_GERAETE.includes(g)))?.u
    if (ideal && ideal !== wahl && !ersetzt.has(ideal.id)) ersetzt.set(ideal.id, { von: ideal.id, nach: wahl?.id ?? null, grund: sperrgrund(ideal, e)! })
    return wahl
  }

  const passt = (tag: EntwurfTag, mehr: number) => 5 + tag.uebungen.reduce((s, x) => s + uebungMinuten(x), 0) + mehr <= e.minuten

  /** Versucht, am Tag Volumen für den Muskel zu ergänzen. */
  const ergaenze = (tag: EntwurfTag, m: Muskel, fehlt: number, proTag: number): boolean => {
    const frei = MAX_DIREKT_PRO_EINHEIT - direktAmTag(tag, m)
    if (frei < 1) return false
    const vorhanden = tag.uebungen.filter((x) => UEBUNG[x.uebungId].primaer.includes(m))
    const erhoehe = (max: number) => {
      const x = vorhanden.find((y) => y.saetze < max && !(UEBUNG[y.uebungId].zeit && y.saetze >= 3))
      if (!x || !passt(tag, 0.75 + x.pauseSek / 60)) return false
      x.saetze++
      return true
    }
    // Muskeln mit nur einem Bewegungsmuster: erst mehr Sätze, dann eine zweite Übung
    if (erhoehe(MUSTER_JE_MUSKEL[m].length === 1 ? MAX_SAETZE_PRO_UEBUNG : 3)) return true
    if (fehlt >= 1.5 || !vorhanden.length) {
      const muster = MUSTER_JE_MUSKEL[m].map((mu, i) => {
        const bevorzugt = UEBUNGEN.some((u) => u.muster === mu && e.bevorzugt.includes(u.id) && u.primaer.includes(m) && !genutzt(u.id) && !sperrgrund(u, e))
        const kraft = maxKraft && mu === 'v_druecken' ? -3 : 0
        const amTag = tag.uebungen.some((x) => UEBUNG[x.uebungId].muster === mu)
        return { mu, p: musterGenutzt(mu) * 10 + i + kraft + (amTag ? 100 : 0) - (bevorzugt ? 60 : 0) }
      }).sort((a, b) => a.p - b.p)
      for (const { mu } of muster) {
        const u = waehle(mu, m, tag)
        if (!u) continue
        const schwer = maxKraft && u.art === 'langhantel' && u.mehrgelenkig && SCHWER_MUSTER.includes(mu) &&
          !tage.some((t) => t.uebungen.some((x) => x.uebungId === u.id && x.wdhMax <= 6))
        const v = vorgabeFuer(u, e, schwer)
        for (const n of [Math.max(2, Math.min(3, Math.round(Math.min(fehlt, proTag)), frei)), 2]) {
          const neu = { uebungId: u.id, ...v, saetze: n }
          if (n <= frei && passt(tag, uebungMinuten(neu))) { tag.uebungen.push(neu); return true }
        }
      }
    }
    return erhoehe(MAX_SAETZE_PRO_UEBUNG)
  }

  const fuelle = (muskeln: Muskel[], anteil: number) => {
    const offen = new Set(muskeln.filter((m) => tage.some((t) => t.muskeln.includes(m))))
    while (offen.size) {
      const vol = wochenVolumen(tage)
      let wahl: Muskel | null = null
      let best = 0
      for (const m of offen) {
        const soll = ziel[m] * anteil
        if (soll - vol[m] < 0.75) { offen.delete(m); continue }
        const gewicht = { prioritaet: 2.5, normal: 1, weniger: 0.7 }[e.prioritaeten[m]]
        const dringend = ((soll - vol[m]) / soll) * gewicht
        if (dringend > best) { best = dringend; wahl = m }
      }
      if (!wahl) break
      const m = wahl
      const kandidaten = tage.filter((t) => t.muskeln.includes(m)).sort((a, b) => direktAmTag(a, m) - direktAmTag(b, m) || tagMinuten(a.uebungen) - tagMinuten(b.uebungen))
      const fehlt = ziel[m] * anteil - vol[m]
      if (!kandidaten.some((t) => ergaenze(t, m, fehlt, ziel[m] / kandidaten.length))) offen.delete(m)
    }
  }
  // Erst die Grundübungen der großen Muskeln, weil sie Arme, Schultern und Gesäß mittrainieren. Danach nach Priorität auffüllen.
  // Haben kleine Muskeln Priorität, ist der Sockel kleiner, damit Zeit für sie bleibt.
  const kleinePrio = MUSKELN.some((m) => !GROSSE.includes(m) && e.prioritaeten[m] === 'prioritaet')
  fuelle(GROSSE, kleinePrio ? 0.4 : 0.6)
  fuelle([...MUSKELN], 1)

  tage.forEach((t) => sortiere(t.uebungen, e.prioritaeten))

  const entwurf: PlanEntwurf = {
    splitId: split.id, name: split.name, begruendung: split.begruendung, quellen: split.quellen, tage, ziel,
    hinweise: [], ersetzt: [...ersetzt.values()],
  }
  entwurf.hinweise = pruefePlan(tage, ziel, e)
  return entwurf
}

/** Schwere Grundübung zuerst, danach priorisierte Muskeln, dann der Rest; Waden und Bauch am Ende. */
export function sortiere(xs: EntwurfUebung[], prio: Record<Muskel, Prioritaet>): void {
  const rang = (x: EntwurfUebung) => {
    const u = UEBUNG[x.uebungId]
    const istPrio = u.primaer.some((m) => prio[m as Muskel] === 'prioritaet')
    if (u.mehrgelenkig) return (istPrio ? 0 : 2) + (x.wdhMax <= 6 ? -1 : 0)
    if (istPrio) return 3
    return u.primaer.includes('waden') ? 6 : u.primaer.includes('bauch') ? 7 : 5
  }
  const r = new Map(xs.map((x) => [x, rang(x)]))
  xs.sort((a, b) => r.get(a)! - r.get(b)!)
  // Erste normale Grundübung bleibt vor den priorisierten Isolationsübungen, weitere folgen danach.
  const ersteNormale = xs.findIndex((x) => r.get(x) === 2)
  if (ersteNormale >= 0) {
    const spaeter = xs.filter((x, i) => r.get(x) === 2 && i > ersteNormale)
    const rest = xs.filter((x) => !spaeter.includes(x))
    const letztePrio = rest.reduce((p, x, i) => (r.get(x) === 3 ? i : p), rest.findIndex((x) => r.get(x) === 2))
    rest.splice(letztePrio + 1, 0, ...spaeter)
    xs.splice(0, xs.length, ...rest)
  }
}

export function pruefePlan(tage: EntwurfTag[], ziel: Record<Muskel, number>, e: PlanEingabe): Hinweis[] {
  const h: Hinweis[] = []
  const vol = wochenVolumen(tage)
  const freq = frequenz(tage)
  const zahl = (n: number) => String(Math.round(n * 2) / 2).replace('.', ',')
  const zuWenig = MUSKELN.filter((m) => vol[m] < ziel[m] * 0.8)
  if (zuWenig.length) {
    const voll = tage.some((t) => tagMinuten(t.uebungen) > e.minuten - 8)
    const text = zuWenig.map((m) => `${MUSKEL_NAME[m]} ${zahl(vol[m])} von ${ziel[m]}`).join(', ')
    h.push({ typ: 'warnung', text: `${voll ? `${e.minuten} Minuten reichen nicht für alle Wochensätze` : 'Nicht alle Wochensätze passen in diese Aufteilung'}: ${text}. ${voll ? 'Mehr Zeit, ein weiterer Tag oder weniger Prioritäten helfen.' : 'Eine andere Aufteilung oder mehr Geräte helfen.'}` })
  }
  const lang = tage.filter((t) => tagMinuten(t.uebungen) > e.minuten)
  if (lang.length) h.push({ typ: 'warnung', text: `Länger als ${e.minuten} Minuten: ${lang.map((t) => `${t.name} (ca. ${tagMinuten(t.uebungen)} min)`).join(', ')}.` })
  const prio = MUSKELN.filter((m) => e.prioritaeten[m] === 'prioritaet')
  if (prio.length > 5) h.push({ typ: 'warnung', text: 'Mehr als fünf Muskeln haben Priorität. Dann bekommt keiner davon wirklich mehr Platz.' })
  const einmal = prio.filter((m) => freq[m] === 1)
  if (einmal.length && tage.length > 1) h.push({ typ: 'info', text: `${einmal.map((m) => MUSKEL_NAME[m]).join(', ')}: Priorität, aber nur einmal pro Woche direkt trainiert.` })
  if (e.ziele.includes('maximalkraft') && GROSSE.some((m) => freq[m] < 2)) h.push({ typ: 'info', text: 'Für Maximalkraft sind mindestens zwei Einheiten pro Woche und Muskel besser (ACSM 2026).' })
  const ohne = MUSKELN.filter((m) => vol[m] === 0)
  if (ohne.length) h.push({ typ: 'warnung', text: `Ohne Training: ${ohne.map((m) => MUSKEL_NAME[m]).join(', ')}. Es fehlt eine passende Übung oder ein Tag dafür.` })
  return h
}

export const planVarianten = (tage: number, e: PlanEingabe): PlanEntwurf[] => (SPLITS[tage] ?? []).map((s) => erstellePlan(s, e))

export const DELOAD_NACH_WOCHEN: Record<Level, number> = { anfaenger: 8, fortgeschritten: 6, erfahren: 5 }
