import type { Ton } from './farben'
import { mitCoach, mitErnaehrung, type Nutzung } from './types'

/** Karten, die auf dem Dashboard liegen können. Reihenfolge = Standard. */
export const WIDGETS = ['training', 'coach', 'ernaehrung', 'gewicht', 'fortschritt', 'ziel', 'letztes'] as const
export type Widget = (typeof WIDGETS)[number]
export const WIDGET_NAME: Record<Widget, string> = { training: 'Nächstes Training', coach: 'Coach', ernaehrung: 'Ernährung', gewicht: 'Körpergewicht', fortschritt: 'Trainingsfortschritt', ziel: 'Ziel und Trainingswoche', letztes: 'Letztes Training' }
/** Farbton der Karte im bunten Modus */
export const WIDGET_TON: Record<Widget, Ton> = { training: 'orange', coach: 'gelb', ernaehrung: 'gruen', gewicht: 'gelb', fortschritt: 'pink', ziel: 'lila', letztes: 'blau' }

/** Karten, die zur Nutzungsart passen. Die anderen bleiben gespeichert und kommen beim Zurückwechseln wieder. */
export const widgetErlaubt = (w: Widget, n: Nutzung): boolean => (w === 'ernaehrung' ? mitErnaehrung(n) : w === 'coach' ? mitCoach(n) : true)

export function umsortiert<T>(liste: T[], von: number, nach: number): T[] {
  const n = [...liste], z = Math.max(0, Math.min(nach, n.length - 1))
  if (von < 0 || von >= n.length) return n
  n.splice(z, 0, ...n.splice(von, 1))
  return n
}
/** Neuer Platz einer Karte, die um dy verschoben wurde: Sie tauscht, sobald ihre vordere Kante die Mitte einer Nachbarkarte erreicht. */
export function zielplatz(karten: { oben: number; hoehe: number }[], von: number, dy: number): number {
  const a = karten[von].oben + dy, b = a + karten[von].hoehe
  const mitte = (k: { oben: number; hoehe: number }) => k.oben + k.hoehe / 2
  return dy > 0 ? von + karten.filter((k, i) => i > von && b > mitte(k)).length : von - karten.filter((k, i) => i < von && a < mitte(k)).length
}
