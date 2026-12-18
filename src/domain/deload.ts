import { montag, plusTage } from './datum'
import type { DeloadAnpassung, Vorgabe } from './types'

export interface BlockInfo {
  phase: 'aufbau' | 'deload'
  /** Aufbauwoche im Block, ab 1 (in der Deload-Woche: letzte Aufbauwoche) */
  woche: number
  aufbauWochen: number
  /** Montag der laufenden oder nächsten Deload-Woche, wenn weiter trainiert wird */
  deloadMontag: string
  wochenBisDeload: number
}

/**
 * Geht den Block Woche für Woche durch. Eine vergangene Woche ganz ohne Training zählt als Erholung
 * und startet den Block neu (Praxisregel). Anpassungen hängen am Montag der geplanten Deload-Woche.
 */
export function blockInfo(
  plan: { blockStart: string; aufbauWochen: number; deloadAnpassung: Record<string, DeloadAnpassung>; deloadSofort?: string[] },
  trainingsTage: Date[],
  heute: Date,
): BlockInfo {
  const jetzt = montag(heute)
  const trainiert = new Set(trainingsTage.map(montag))
  let gezaehlt = 0
  let w = plan.blockStart > jetzt ? jetzt : plan.blockStart
  const schritt = (woche: string): 'aufbau' | 'deload' => {
    // Vom Coach vorgezogene Deload-Woche: gilt sofort, danach beginnt der Block neu
    if (plan.deloadSofort?.includes(woche) && !plan.deloadAnpassung[woche]) return 'deload'
    if (gezaehlt >= plan.aufbauWochen) {
      const a = plan.deloadAnpassung[woche]
      if (!a) return 'deload'
      if (a === 'uebersprungen') gezaehlt = 0
    }
    return 'aufbau'
  }
  for (; w < jetzt; w = plusTage(w, 7)) {
    if (schritt(w) === 'deload' || !trainiert.has(w)) gezaehlt = 0
    else gezaehlt++
  }
  const phase = schritt(jetzt)
  if (phase === 'deload') return { phase, woche: gezaehlt, aufbauWochen: plan.aufbauWochen, deloadMontag: jetzt, wochenBisDeload: 0 }
  const woche = gezaehlt + 1
  let n = Math.max(1, plan.aufbauWochen - gezaehlt)
  // Bereits verschobene kommende Wochen überspringen
  while (plan.deloadAnpassung[plusTage(jetzt, n * 7)] === 'verschoben') n++
  if (plan.deloadAnpassung[plusTage(jetzt, n * 7)] === 'uebersprungen') n += plan.aufbauWochen
  return { phase, woche, aufbauWochen: plan.aufbauWochen, deloadMontag: plusTage(jetzt, n * 7), wochenBisDeload: n }
}

/** Halbe Satzzahl, 2 RIR mehr; das Gewicht senkt die Progression um etwa 10 %. */
export const deloadVorgabe = (v: Vorgabe): Vorgabe => ({ ...v, saetze: Math.max(1, Math.ceil(v.saetze / 2)), rir: Math.min(5, v.rir + 2) })
export const DELOAD_GEWICHT = 0.9
