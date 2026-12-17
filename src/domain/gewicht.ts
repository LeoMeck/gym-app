// Gewichtsverlauf: rollierender 7-Tage-Schnitt und Trend. Lücken bleiben Lücken, es wird nichts geschätzt.
import { ausTag, plusTage } from './datum'

export interface TagKg { tag: string; kg: number }
export const FENSTER = 7
/** So viele Einträge braucht ein 7-Tage-Schnitt mindestens (Praxisregel) */
export const MIN_SCHNITT = 3

export const schnitt = (xs: number[]): number | null => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : null)
export const imZeitraum = <T extends { tag: string }>(xs: T[], von: string, bis: string): T[] => xs.filter((x) => x.tag >= von && x.tag <= bis)
/** Tage zwischen zwei Kalendertagen, unabhängig von der Sommerzeit */
export const abstand = (von: string, bis: string): number => Math.round((ausTag(bis).getTime() - ausTag(von).getTime()) / 864e5)

/** Mittel der Einträge vom Tag selbst und den sechs Tagen davor. null bei zu wenigen Einträgen. */
export function schnitt7(werte: TagKg[], tag: string): number | null {
  const w = imZeitraum(werte, plusTage(tag, -(FENSTER - 1)), tag)
  return w.length >= MIN_SCHNITT ? schnitt(w.map((x) => x.kg)) : null
}
export interface VerlaufPunkt { tag: string; kg: number | null; schnitt: number | null }
/** Ein Punkt je Kalendertag, damit Lücken im Diagramm ihren echten Abstand behalten */
export function gewichtsReihe(werte: TagKg[], von: string, bis: string): VerlaufPunkt[] {
  const da = new Map(werte.map((x) => [x.tag, x.kg])), out: VerlaufPunkt[] = []
  for (let t = von; t <= bis; t = plusTage(t, 1)) out.push({ tag: t, kg: da.get(t) ?? null, schnitt: schnitt7(werte, t) })
  return out
}

const median = (xs: number[]): number => { const s = [...xs].sort((a, b) => a - b), m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2 }
export { median }

export interface Trend { proWoche: number; prozentProWoche: number; eintraege: number; tage: number }
/**
 * Trend in kg pro Woche als Median aller Steigungen zwischen zwei Einträgen (Theil-Sen). Einzelne Ausreißer
 * ändern ihn kaum. null, wenn die Einträge weniger als zwei Drittel des Zeitraums abdecken oder zu selten sind.
 */
export function trend(werte: TagKg[], bis: string, tage: number): Trend | null {
  const w = imZeitraum(werte, plusTage(bis, -(tage - 1)), bis).sort((a, b) => a.tag.localeCompare(b.tag))
  if (w.length < Math.max(4, (tage / 7) * MIN_SCHNITT) || abstand(w[0].tag, w.at(-1)!.tag) < ((tage - 1) * 2) / 3) return null
  const t = w.map((x) => abstand(w[0].tag, x.tag)), steigung: number[] = []
  for (let i = 0; i < w.length; i++) for (let j = i + 1; j < w.length; j++) steigung.push((w[j].kg - w[i].kg) / (t[j] - t[i]))
  const proWoche = median(steigung) * 7
  return { proWoche, prozentProWoche: (proWoche / schnitt(w.map((x) => x.kg))!) * 100, eintraege: w.length, tage }
}
/** Unterschied der Wochenmittel: diese 7 Tage gegen die 7 davor */
export function wochenDiff(werte: TagKg[], tag: string): number | null {
  const a = schnitt7(werte, tag), b = schnitt7(werte, plusTage(tag, -7))
  return a === null || b === null ? null : a - b
}
export const kgText = (n: number, stellen = 1): string => n.toLocaleString('de-DE', { minimumFractionDigits: stellen, maximumFractionDigits: stellen })
/** Mit Vorzeichen, gerundete Null ohne */
export const diffText = (n: number, stellen = 1): string => { const t = kgText(Math.abs(n), stellen); return /^[0,]+$/.test(t) ? `±${t}` : `${n > 0 ? '+' : '−'}${t}` }

/** Ordnet den Trend in einem Satz ein. Unter 0,1 % pro Woche gilt das Gewicht als stabil (Praxisregel). */
export function gewichtSatz(werte: TagKg[], heute: string, richtung: 'aufbau' | 'abbau' | 'halten' | null): string {
  if (!werte.length) return 'Noch kein Gewicht eingetragen. Wiege dich am besten morgens nach dem Aufstehen.'
  const t = trend(werte, heute, 28) ?? trend(werte, heute, 14)
  if (!t) return 'Für einen Trend fehlen noch Einträge. Nach etwa zwei Wochen mit mindestens drei Einträgen pro Woche siehst du hier, wohin es geht.'
  const wochen = t.tage / 7
  if (Math.abs(t.prozentProWoche) < 0.1) return `Dein Gewicht ist in den letzten ${wochen} Wochen stabil geblieben.${richtung === 'halten' ? ' Genau das ist dein Ziel.' : ''}`
  const auf = t.proWoche > 0
  const passt = richtung === null ? '' : richtung === 'halten' ? ' Dein Ziel ist, das Gewicht zu halten.' : (richtung === 'aufbau') === auf ? ` Das ist die Richtung, die zu deinem Ziel passt.` : ` Dein Ziel geht in die andere Richtung.`
  return `Du hast in den letzten ${wochen} Wochen im Schnitt ${kgText(Math.abs(t.proWoche), 2)} kg pro Woche ${auf ? 'zugenommen' : 'abgenommen'} (${kgText(Math.abs(t.prozentProWoche), 2)} % deines Gewichts).${passt}`
}
