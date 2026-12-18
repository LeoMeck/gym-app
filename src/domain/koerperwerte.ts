// Körpermaße der Stufe v4. Gewicht und Körperfett liegen weiter in ihren Tabellen aus v3.
import type { Basis } from './types'

export const UMFAENGE = ['bauch', 'taille', 'huefte', 'brust', 'oberarm', 'oberschenkel'] as const
export type Umfang = (typeof UMFAENGE)[number]
export const UMFANG_NAME: Record<Umfang, string> = { bauch: 'Bauchumfang', taille: 'Taillenumfang', huefte: 'Hüftumfang', brust: 'Brust', oberarm: 'Oberarm', oberschenkel: 'Oberschenkel' }
export const UMFANG_KURZ: Record<Umfang, string> = { bauch: 'Bauch', taille: 'Taille', huefte: 'Hüfte', brust: 'Brust', oberarm: 'Oberarm', oberschenkel: 'Oberschenkel' }
/** Grenzen beim Speichern in cm */
export const UMFANG_GRENZEN = { min: 10, max: 250 }

/** Wo und wie messen. Gleiche Stelle, gleiche Tageszeit, Maßband waagerecht und anliegend, ohne einzuschnüren (Praxisregel). */
export const MESSANLEITUNG: Record<Umfang, string> = {
  bauch: 'Auf Höhe des Bauchnabels, entspannt stehen, nach dem normalen Ausatmen messen. Bauch nicht einziehen.',
  taille: 'An der schmalsten Stelle zwischen unterster Rippe und Beckenknochen, nach dem normalen Ausatmen.',
  huefte: 'An der breitesten Stelle des Gesäßes, Füße geschlossen.',
  brust: 'Über die Brustwarzen und unter den Achseln, Arme locker hängen lassen, nach dem normalen Ausatmen.',
  oberarm: 'Rechter Arm, an der dicksten Stelle, Arm locker hängend und nicht angespannt.',
  oberschenkel: 'Rechtes Bein, an der dicksten Stelle knapp unter dem Gesäß, Gewicht auf beiden Beinen.',
}
export const MESS_REGELN = [
  'Morgens nach dem Aufstehen messen, nach dem Toilettengang und vor dem Essen.',
  'Immer dieselbe Körperseite und dieselbe Stelle nehmen, am besten vor dem Spiegel.',
  'Maßband waagerecht und anliegend halten, ohne die Haut einzudrücken.',
  'Alle 1 bis 2 Wochen reicht. Kleine Schwankungen von etwa 0,5 cm sind normal.',
]

/** Ein Eintrag je Tag; fehlende Umfänge bleiben leer. */
export type UmfangWerte = Record<Umfang, number | null>
export interface MassRow extends Basis, UmfangWerte { tag: string }
export const leereUmfaenge = (): UmfangWerte => Object.fromEntries(UMFAENGE.map((u) => [u, null])) as UmfangWerte

/** Gemessene Werte eines Umfangs, ältester zuerst */
export const umfangReihe = (rows: MassRow[], u: Umfang): { tag: string; cm: number }[] => rows.flatMap((r) => (r[u] === null ? [] : [{ tag: r.tag, cm: r[u]! }]))

const cm = (x: number) => `${x.toLocaleString('de-DE', { maximumFractionDigits: 1 })} cm`
/** Kurzer Satz zur Entwicklung. Unter 0,5 cm gilt als gleich, weil Messungen so stark schwanken (Praxisregel). */
export function umfangSatz(reihe: { tag: string; cm: number }[], name: string, datum: (tag: string) => string): string {
  const a = reihe[0], b = reihe.at(-1)
  if (!a || !b) return `Für ${name} gibt es noch keine Messung.`
  if (a === b) return `${name}: ${cm(b.cm)}. Ab der zweiten Messung siehst du hier eine Entwicklung.`
  const d = Math.round((b.cm - a.cm) * 10) / 10
  if (Math.abs(d) < 0.5) return `${name}: ${cm(b.cm)}, seit dem ${datum(a.tag)} praktisch gleich.`
  return `${name}: ${cm(b.cm)}, seit dem ${datum(a.tag)} ${cm(Math.abs(d))} ${d > 0 ? 'mehr' : 'weniger'}.`
}
