// Double Progression (Praxisregel): erst Wiederholungen bis zum oberen Ende, dann Gewicht. Nie automatisch.
import { DELOAD_GEWICHT } from './deload'
import type { Vorgabe } from './types'

export interface Satz { gewicht: number; wdh: number; rir: number | null }
export interface Leistung { saetze: Satz[]; deload?: boolean; technik?: 'sauber' | 'unsauber' | null }

export const kg = (n: number) => String(Math.round(n * 100) / 100).replace('.', ',')
export const e1rm = (gewicht: number, wdh: number): number => (wdh < 1 ? 0 : wdh === 1 ? gewicht : gewicht * (1 + wdh / 30))
export const volumen = (s: Satz[]): number => s.reduce((n, x) => n + x.gewicht * x.wdh, 0)
export const rundeStufe = (g: number, stufe: number): number => Math.max(0, Math.round(Math.floor(g / stufe + 1e-9) * stufe * 100) / 100)
const summe = (xs: number[]) => xs.reduce((a, b) => a + b, 0)

export type Trend = 'besser' | 'gleich' | 'schlechter'
/** Vergleicht zwei Trainings derselben Übung. `vorher` und `jetzt` enthalten nur erledigte Sätze. */
export function vergleiche(vorher: Satz[], jetzt: Satz[]): { trend: Trend; text: string } | null {
  if (!vorher.length || !jetzt.length) return null
  const alle = [...vorher, ...jetzt]
  const gleichesGewicht = alle.every((s) => s.gewicht === alle[0].gewicht)
  if (gleichesGewicht) {
    const n = Math.min(vorher.length, jetzt.length)
    const dW = summe(jetzt.slice(0, n).map((s) => s.wdh)) - summe(vorher.slice(0, n).map((s) => s.wdh))
    if (dW) return { trend: dW > 0 ? 'besser' : 'schlechter', text: `${dW > 0 ? '+' : '−'}${Math.abs(dW)} Wdh. bei gleichem Gewicht` }
    const mitRir = [...vorher.slice(0, n), ...jetzt.slice(0, n)].every((s) => s.rir !== null)
    const dR = mitRir ? summe(jetzt.slice(0, n).map((s) => s.rir!)) - summe(vorher.slice(0, n).map((s) => s.rir!)) : 0
    if (dR >= n) return { trend: 'besser', text: 'Gleiche Leistung mit mehr Reserve' }
    const dS = jetzt.length - vorher.length
    if (dS > 0) return { trend: 'besser', text: `${dS} ${dS === 1 ? 'Satz' : 'Sätze'} mehr` }
    if (dS < 0) return { trend: 'gleich', text: 'Gleiche Leistung, weniger Sätze' }
    return { trend: 'gleich', text: 'Gleiche Leistung wie letztes Mal' }
  }
  const schnitt = (xs: Satz[]) => summe(xs.map((s) => e1rm(s.gewicht, s.wdh + (s.rir ?? 0)))) / xs.length
  const a = schnitt(vorher)
  const b = schnitt(jetzt)
  if (a === 0) return { trend: 'besser', text: 'Mehr Zusatzgewicht' }
  const p = (b / a - 1) * 100
  const text = `${p >= 0 ? '+' : '−'}${kg(Math.round(Math.abs(p) * 10) / 10)} % geschätzte Kraft`
  return { trend: p > 1 ? 'besser' : p < -1 ? 'schlechter' : 'gleich', text }
}

export interface Empfehlung {
  art: 'start' | 'steigern' | 'halten' | 'senken' | 'deload'
  /** Vorbelegung, gilt ohne Zutun */
  gewicht: number | null
  wdh: number[]
  /** nur nach Bestätigung */
  vorschlagKg: number | null
  grund: string
}

/**
 * @param verlauf Trainings dieser Übung, neuestes zuerst, nur erledigte Sätze
 * @param ziel    Vorgabe aus dem Plan (im Deload bereits reduziert)
 */
export function empfehle(verlauf: Leistung[], ziel: Vorgabe, stufe: number, opt: { deload?: boolean; deloadNaechsteWoche?: boolean; zeit?: boolean } = {}): Empfehlung {
  const normal = verlauf.filter((l) => !l.deload && l.saetze.length)
  const letzte = normal[0]
  const einheit = opt.zeit ? 'Sekunden' : 'Wiederholungen'
  if (!letzte) {
    return { art: 'start', gewicht: null, wdh: Array(ziel.saetze).fill(ziel.wdhMin), vorschlagKg: null, grund: `Noch keine Werte. Wähle ein Gewicht, mit dem du ${ziel.wdhMin} bis ${ziel.wdhMax} ${einheit} schaffst und noch etwa ${ziel.rir} in Reserve hast.` }
  }
  const s = letzte.saetze
  const gewicht = Math.max(...s.map((x) => x.gewicht))
  const halten = (grund: string, art: Empfehlung['art'] = 'halten', vorschlagKg: number | null = null): Empfehlung => ({
    art, gewicht, vorschlagKg, grund,
    wdh: Array.from({ length: ziel.saetze }, (_, i) => Math.max(1, s[Math.min(i, s.length - 1)].wdh)),
  })
  if (opt.deload) {
    const g = gewicht === 0 ? 0 : Math.max(stufe, rundeStufe(gewicht * DELOAD_GEWICHT, stufe))
    return { art: 'deload', gewicht: Math.min(g, gewicht), wdh: Array(ziel.saetze).fill(ziel.wdhMin), vorschlagKg: null, grund: 'Deload-Woche: weniger Sätze, etwa 10 % weniger Gewicht und mehr Reserve. Danach geht es mit deinen normalen Werten weiter.' }
  }
  const zuSchwer = (l: Leistung) => l.saetze.filter((x) => x.wdh < ziel.wdhMin).length > l.saetze.length / 2
  if (gewicht > 0 && normal.length >= 2 && zuSchwer(letzte) && zuSchwer(normal[1]) && Math.max(...normal[1].saetze.map((x) => x.gewicht)) >= gewicht) {
    const neu = Math.max(0, Math.round((gewicht - stufe) * 100) / 100)
    return halten(`Zweimal in Folge unter ${ziel.wdhMin} ${einheit}. Mit ${kg(neu)} kg kommst du wieder in den Zielbereich.`, 'senken', neu)
  }
  if (s.some((x) => x.wdh < ziel.wdhMin)) return halten(`Noch nicht alle Sätze im Bereich ${ziel.wdhMin}–${ziel.wdhMax}. Gewicht halten.`)
  if (s.some((x) => x.gewicht !== gewicht)) return halten(`Nicht alle Sätze mit ${kg(gewicht)} kg. Erst alle Sätze mit diesem Gewicht schaffen.`)
  if (s.length < ziel.saetze) return halten(`Letztes Mal ${s.length} von ${ziel.saetze} Sätzen. Erst alle Sätze schaffen, dann steigern.`)
  if (s.some((x) => x.wdh < ziel.wdhMax)) {
    const abfall = s.length > 1 && s[s.length - 1].wdh < s[0].wdh * 0.7
    return halten(`Ziel: in allen Sätzen ${ziel.wdhMax} ${einheit}, dann mehr Gewicht.${abfall ? ' Die Wiederholungen fallen stark ab, eine längere Pause kann helfen.' : ''}`)
  }
  if (letzte.technik === 'unsauber') return halten('Oberes Ende erreicht, aber die Technik war als unsauber markiert. Erst sauber wiederholen, dann steigern.')
  if (s.some((x) => x.rir === null)) return halten('Oberes Ende erreicht, aber der RIR fehlt. Trag ihn ein, dann kann ich eine Steigerung vorschlagen.')
  if (s.some((x) => x.rir! < ziel.rir)) return halten(`Oberes Ende erreicht, aber näher am Limit als geplant (Ziel RIR ${ziel.rir}). Gewicht halten.`)
  const neu = Math.round((gewicht + stufe) * 100) / 100
  return halten(`Alle Sätze mit ${ziel.wdhMax} ${einheit} bei RIR ${ziel.rir} oder mehr. Nächste Stufe: ${kg(neu)} kg.${opt.deloadNaechsteWoche ? ' Nächste Woche steht der Deload an, du kannst auch danach steigern.' : ''}`, 'steigern', neu)
}
