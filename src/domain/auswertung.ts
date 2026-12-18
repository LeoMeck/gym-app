// Auswertung des Trainings für Diagramme, Wochenbericht und Kalorienanpassung. Nur beendete Trainings und erledigte Sätze.
import { montag, plusTage, ausTag } from './datum'
import { median } from './gewicht'
import { e1rm, vergleiche, volumen, type Satz } from './progression'
import type { MuskelAlle } from './types'

/** primaer/sekundaer: Stand beim Training (Kopie in der Session); fehlt er, gilt die Übungsdatenbank */
export interface TrainingUebung { uebungId: string; name: string; zeit: boolean; saetze: Satz[]; primaer?: MuskelAlle[]; sekundaer?: MuskelAlle[] }
/** ausgelassen: Übungen, die übersprungen oder im Training getauscht wurden (IDs, soweit bekannt) */
export interface TrainingDaten { id: string; tag: string; startedAt: string; name: string; minuten: number; deload: boolean; uebungen: TrainingUebung[]; ausgelassen?: string[] }

/** Nur bis 12 Wiederholungen, darüber wird die Schätzung zu ungenau (Praxisregel, wie bei den Rekorden) */
export function bestesE1rm(saetze: Satz[]): number | null {
  const w = saetze.filter((s) => s.gewicht > 0 && s.wdh >= 1 && s.wdh <= 12).map((s) => e1rm(s.gewicht, s.wdh))
  return w.length ? Math.round(Math.max(...w) * 10) / 10 : null
}
export interface UebungPunkt { tag: string; startedAt: string; e1rm: number | null; volumen: number; wdh: number; beste: number; deload: boolean }
/** Verlauf einer Übung, ältestes Training zuerst. beste = meiste Wiederholungen (oder Sekunden) in einem Satz. */
export function uebungsVerlauf(ts: TrainingDaten[], uebungId: string): UebungPunkt[] {
  return ts.flatMap((t): UebungPunkt[] => {
    const s = t.uebungen.filter((u) => u.uebungId === uebungId).flatMap((u) => u.saetze)
    const zeit = t.uebungen.some((u) => u.uebungId === uebungId && u.zeit)
    return s.length ? [{ tag: t.tag, startedAt: t.startedAt, e1rm: zeit ? null : bestesE1rm(s), volumen: zeit ? 0 : volumen(s), wdh: s.reduce((n, x) => n + x.wdh, 0), beste: Math.max(...s.map((x) => x.wdh)), deload: t.deload }] : []
  }).sort((a, b) => a.startedAt.localeCompare(b.startedAt))
}

/** Zeitübungen zählen nicht zu Volumen und Wiederholungen, weil dort Sekunden stehen */
const zaehlend = (t: TrainingDaten): Satz[] => t.uebungen.filter((u) => !u.zeit).flatMap((u) => u.saetze)
export const trainingVolumen = (t: TrainingDaten): number => volumen(zaehlend(t))
export interface Woche { montag: string; trainings: number; minuten: number; volumen: number; wdh: number; saetze: number; deload: boolean }
/** Alle Wochen von bis, auch die ohne Training */
export function wochenWerte(ts: TrainingDaten[], von: string, bis: string): Woche[] {
  const out: Woche[] = []
  for (let m = montag(ausTag(von)); m <= bis; m = plusTage(m, 7)) {
    const w = ts.filter((t) => t.tag >= m && t.tag <= plusTage(m, 6))
    out.push({
      montag: m, trainings: w.length, minuten: w.reduce((n, t) => n + t.minuten, 0), volumen: w.reduce((n, t) => n + trainingVolumen(t), 0), deload: w.some((t) => t.deload),
      wdh: w.reduce((n, t) => n + zaehlend(t).reduce((k, s) => k + s.wdh, 0), 0), saetze: w.reduce((n, t) => n + t.uebungen.reduce((k, u) => k + u.saetze.length, 0), 0),
    })
  }
  return out
}
export interface Konstanz { geschafft: number; wochen: number; serie: number }
/** Wochen mit erreichter Trainingszahl. Die laufende Woche zählt erst mit, wenn sie geschafft ist. */
export function konstanz(wochen: Woche[], soll: number, heute: string): Konstanz {
  const laufend = montag(ausTag(heute))
  const w = wochen.filter((x) => x.montag < laufend || (x.montag === laufend && x.trainings >= soll))
  let serie = 0
  while (serie < w.length && w[w.length - 1 - serie].trainings >= soll) serie++
  return { geschafft: w.filter((x) => x.trainings >= soll).length, wochen: w.length, serie }
}

export interface Kraft { prozent: number; uebungen: number }
/** Mittlere Veränderung des geschätzten Maximums: je Übung erstes gegen letztes normales Training im Zeitraum, davon der Median */
export function kraftTrend(ts: TrainingDaten[], von: string, bis: string): Kraft | null {
  const w = ts.filter((t) => !t.deload && t.tag >= von && t.tag <= bis)
  const xs = [...new Set(w.flatMap((t) => t.uebungen.map((u) => u.uebungId)))].flatMap((id) => {
    const p = uebungsVerlauf(w, id).filter((x) => x.e1rm)
    return p.length >= 2 ? [(p.at(-1)!.e1rm! / p[0].e1rm! - 1) * 100] : []
  })
  return xs.length ? { prozent: median(xs), uebungen: xs.length } : null
}
/** Wie viele Übungen sich gegenüber dem letzten normalen Mal verbessert haben */
export function vergleicheZeitraum(ts: TrainingDaten[], von: string, bis: string): { besser: number; schlechter: number; bewertet: number } {
  const n = { besser: 0, schlechter: 0, bewertet: 0 }
  for (const t of ts.filter((x) => !x.deload && x.tag >= von && x.tag <= bis)) for (const u of t.uebungen) {
    const vorher = ts.filter((x) => !x.deload && x.startedAt < t.startedAt && x.uebungen.some((y) => y.uebungId === u.uebungId)).sort((a, b) => b.startedAt.localeCompare(a.startedAt))[0]
    const v = vorher && vergleiche(vorher.uebungen.find((y) => y.uebungId === u.uebungId)!.saetze, u.saetze)
    if (!v) continue
    n.bewertet++
    if (v.trend === 'besser') n.besser++
    if (v.trend === 'schlechter') n.schlechter++
  }
  return n
}
/** Übung für die Dashboard-Karte: die mit den meisten Trainings, Grundübungen zuerst */
export function hauptuebung(ts: TrainingDaten[], istGrund: (id: string) => boolean): string | null {
  const n = new Map<string, number>()
  for (const t of ts) for (const u of t.uebungen) if (bestesE1rm(u.saetze) && !u.zeit) n.set(u.uebungId, (n.get(u.uebungId) ?? 0) + 1)
  return [...n].sort((a, b) => Number(istGrund(b[0])) - Number(istGrund(a[0])) || b[1] - a[1])[0]?.[0] ?? null
}
export const dauerText = (minuten: number): string => {
  const m = Math.round(minuten), h = Math.floor(m / 60), r = m % 60
  const teile = [h ? `${h} ${h === 1 ? 'Stunde' : 'Stunden'}` : '', r || !h ? `${r} ${r === 1 ? 'Minute' : 'Minuten'}` : ''].filter(Boolean)
  return teile.join(' ')
}
