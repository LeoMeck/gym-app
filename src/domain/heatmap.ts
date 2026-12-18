// Muskel-Heatmap (v4): dokumentierte Sätze je Muskel aus abgeschlossenen Trainings, verglichen mit dem Zielbereich der Planerstellung.
import { UEBUNG } from '../data/uebungen'
import type { TrainingDaten } from './auswertung'
import { montag, plusTage, ausTag } from './datum'
import { bewerte, type Bereiche, type Bewertung } from './planer'
import { MUSKEL_NAME, MUSKELN, type Muskel, type MuskelAlle } from './types'

/** Hauptmuskel zählt einen Satz, mitarbeitender Muskel einen halben (Praxisregel, angelehnt an Pelland 2026). */
export const GEWICHT_PRIMAER = 1
export const GEWICHT_SEKUNDAER = 0.5
/** So viele abgeschlossene Wochen gehen in den Schnitt */
export const SCHNITT_WOCHEN = 4
/** Ab so vielen auswertbaren Wochen ordnet die App ein */
export const MIN_WOCHEN = 2

const ALLE = Object.keys(MUSKEL_NAME) as MuskelAlle[]
const null0 = () => Object.fromEntries(ALLE.map((m) => [m, 0])) as Record<MuskelAlle, number>

export interface MuskelWoche {
  montag: string
  /** gewichtete Sätze */
  saetze: Record<MuskelAlle, number>
  /** Trainings, in denen der Muskel als Hauptmuskel dran war */
  frequenz: Record<MuskelAlle, number>
  trainings: number
  deload: boolean
}

/** Nur erledigte Sätze zählen. Zeitübungen (z. B. Plank) zählen wie andere Sätze. */
export function muskelWoche(trainings: TrainingDaten[], mo: string): MuskelWoche {
  const bis = plusTage(mo, 6), ts = trainings.filter((t) => t.tag >= mo && t.tag <= bis)
  const saetze = null0(), frequenz = null0()
  for (const t of ts) {
    const direkt = new Set<MuskelAlle>()
    for (const u of t.uebungen) {
      const n = u.saetze.length, p = u.primaer ?? UEBUNG[u.uebungId]?.primaer ?? [], s = u.sekundaer ?? UEBUNG[u.uebungId]?.sekundaer ?? []
      if (!n) continue
      p.forEach((m) => { saetze[m] += n * GEWICHT_PRIMAER; direkt.add(m) })
      s.forEach((m) => { saetze[m] += n * GEWICHT_SEKUNDAER })
    }
    direkt.forEach((m) => frequenz[m]++)
  }
  return { montag: mo, saetze, frequenz, trainings: ts.length, deload: ts.some((t) => t.deload) }
}

/** Wochen von alt nach neu, die laufende Woche zuletzt */
export function muskelWochen(trainings: TrainingDaten[], heute: string, anzahl: number): MuskelWoche[] {
  const jetzt = montag(ausTag(heute))
  return Array.from({ length: anzahl }, (_, i) => muskelWoche(trainings, plusTage(jetzt, -7 * (anzahl - 1 - i))))
}

/** Auswertbar: abgeschlossen, mit Training, keine Deload-Woche (dort ist weniger gewollt). */
export const auswertbar = (w: MuskelWoche[], heute: string): MuskelWoche[] => w.filter((x) => x.montag < montag(ausTag(heute)) && x.trainings > 0 && !x.deload).slice(-SCHNITT_WOCHEN)

export interface MuskelStand {
  muskel: MuskelAlle
  dieseWoche: number
  /** Schnitt der auswertbaren Wochen, null ohne Daten */
  schnitt: number | null
  frequenz: number | null
  wochen: number
  bewertung: Bewertung | 'offen'
}
const runde = (x: number) => Math.round(x * 10) / 10

/**
 * Einordnung je Muskel. „offen“: zu wenige Wochen. Nebenmuskeln haben kein Ziel und sind immer „neutral“.
 * Bereiche kommen aus wochenZiel() der Planerstellung (v1).
 */
export function muskelStand(wochen: MuskelWoche[], heute: string, bereiche: Bereiche | null): MuskelStand[] {
  const basis = auswertbar(wochen, heute), jetzt = wochen.at(-1)
  return ALLE.map((m) => {
    const schnitt = basis.length ? runde(basis.reduce((n, w) => n + w.saetze[m], 0) / basis.length) : null
    const frequenz = basis.length ? runde(basis.reduce((n, w) => n + w.frequenz[m], 0) / basis.length) : null
    const b = (MUSKELN as readonly string[]).includes(m) && bereiche ? bereiche[m as Muskel] : null
    const bewertung: MuskelStand['bewertung'] = !b ? 'neutral' : basis.length < MIN_WOCHEN || schnitt === null ? 'offen' : bewerte(schnitt, b)
    return { muskel: m, dieseWoche: runde(jetzt?.montag === montag(ausTag(heute)) ? jetzt.saetze[m] : 0), schnitt, frequenz, wochen: basis.length, bewertung }
  })
}

/** Übungen, die einen Muskel in den Wochen trainiert haben, mit gewichteten Sätzen, meiste zuerst */
export function uebungenFuer(trainings: TrainingDaten[], m: MuskelAlle, von: string, bis: string): { uebungId: string; name: string; saetze: number; rolle: 'haupt' | 'neben' }[] {
  const x = new Map<string, { uebungId: string; name: string; saetze: number; rolle: 'haupt' | 'neben' }>()
  for (const t of trainings) {
    if (t.tag < von || t.tag > bis) continue
    for (const u of t.uebungen) {
      const p = u.primaer ?? UEBUNG[u.uebungId]?.primaer ?? [], s = u.sekundaer ?? UEBUNG[u.uebungId]?.sekundaer ?? []
      const rolle = p.includes(m) ? 'haupt' : s.includes(m) ? 'neben' : null
      if (!rolle || !u.saetze.length) continue
      const a = x.get(u.uebungId) ?? { uebungId: u.uebungId, name: u.name, saetze: 0, rolle }
      a.saetze += u.saetze.length * (rolle === 'haupt' ? GEWICHT_PRIMAER : GEWICHT_SEKUNDAER)
      x.set(u.uebungId, a)
    }
  }
  return [...x.values()].sort((a, b) => b.saetze - a.saetze)
}

/** Stärke der Färbung von 0 bis 1: Anteil am Ziel, ohne Ziel gemessen an 10 Sätzen (Praxisregel für die Darstellung) */
export const intensitaet = (saetze: number, ziel: number | null): number => Math.max(0, Math.min(1, saetze / (ziel && ziel > 0 ? ziel : 10)))
