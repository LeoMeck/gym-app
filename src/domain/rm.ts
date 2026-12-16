// Geschätztes 10RM: das Gewicht, mit dem voraussichtlich genau 10 Wiederholungen bis zum Muskelversagen gelingen.
// Grundlage ist die Epley-Formel, angewendet auf die Wiederholungen des Satzes und auf 10. Weil viele Sätze nahe
// an 10 Wiederholungen liegen, ist der Rechenschritt klein. Die Grenzen unten sind Praxisregeln.
import { tageZwischen } from './datum'
import type { Leistung } from './progression'

export interface Rm10 {
  kg: number
  /** false: nur ein grober Anhaltspunkt */
  sicher: boolean
  /** Satz, aus dem der Wert stammt */
  aus: { gewicht: number; wdh: number; datum: string }
  grund: string | null
}
export const RM_MIN_WDH = 3
export const RM_MAX_WDH = 20

/** Gewicht × (30 + Wiederholungen) / 40, also Epley für n Wiederholungen geteilt durch Epley für 10. */
export const schaetze10RM = (gewicht: number, wdh: number): number => (gewicht * (30 + wdh)) / 40

/**
 * Bester Schätzwert aus den letzten beiden normalen Trainings. Zwei statt einem, damit ein schlechter Tag
 * den Wert nicht sofort senkt. Ältere Sätze mit dokumentierter Reserve (RIR) werden entsprechend hochgerechnet.
 * @param verlauf neuestes Training zuerst, nur erledigte Sätze
 */
export function rm10(verlauf: (Leistung & { datum: string })[], heute = new Date()): Rm10 | null {
  const trainings = verlauf.filter((t) => !t.deload).map((t) => {
    const s = t.saetze.filter((x) => x.gewicht > 0 && x.wdh >= RM_MIN_WDH && x.wdh <= RM_MAX_WDH).map((x) => ({ x, wert: schaetze10RM(x.gewicht, x.wdh + (x.rir ?? 0)) }))
    return s.length ? { datum: t.datum, ...s.reduce((a, b) => (b.wert > a.wert ? b : a)) } : null
  }).filter((t) => !!t)
  if (!trainings.length) return null
  const zwei = trainings.slice(0, 2)
  const beste = zwei.reduce((a, b) => (b.wert > a.wert ? b : a))
  const alter = tageZwischen(new Date(zwei[0].datum), heute)
  const grund = trainings.length < 2 ? 'erst ein Training mit passenden Sätzen'
    : alter > 42 ? 'letztes Training ist über 6 Wochen her'
      : beste.x.wdh < 5 || beste.x.wdh > 15 ? 'die Wiederholungen liegen weit weg von 10'
        : Math.abs(zwei[0].wert - zwei[1].wert) / beste.wert > 0.1 ? 'die letzten beiden Trainings unterscheiden sich stark' : null
  return { kg: Math.round(beste.wert * 2) / 2, sicher: !grund, aus: { gewicht: beste.x.gewicht, wdh: beste.x.wdh, datum: beste.datum }, grund }
}
