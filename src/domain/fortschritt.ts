// Datensätze der Stufe v3: Gewicht, Körperfett, Wochenberichte, Kalorien-Vorschläge.
import type { Makros } from './bedarf'
import type { Basis } from './types'

/** Ein Wert je Tag; ein zweiter Eintrag am selben Tag ersetzt den ersten. */
export interface GewichtRow extends Basis { tag: string; kg: number }
/** Eigene Schätzung von Leo, wird nie berechnet */
export interface KoerperfettRow extends Basis { tag: string; prozent: number }

export const BERICHT_TEILE = ['gewicht', 'training', 'ernaehrung', 'ziele', 'auffaellig', 'empfehlung'] as const
export type BerichtTeil = (typeof BERICHT_TEILE)[number]
export const TEIL_NAME: Record<BerichtTeil, string> = { gewicht: 'Gewicht', training: 'Training', ernaehrung: 'Ernährung', ziele: 'Erreichte Ziele', auffaellig: 'Auffälligkeiten', empfehlung: 'Für die nächste Woche' }
export interface BerichtZahlen { trainings: number; trainingsSoll: number; minuten: number; volumen: number; gewichtSchnitt: number | null; gewichtDiff: number | null; wiegetage: number; kcalSchnitt: number | null; proteinSchnitt: number | null; essenstage: number }
export interface BerichtInhalt { zusammenfassung: string; zahlen: BerichtZahlen; teile: { id: BerichtTeil; saetze: string[] }[] }
/** Gespeicherter Stand zum Zeitpunkt der Erstellung */
export interface BerichtRow extends BerichtInhalt, Basis { montag: string; gelesen: boolean }

export type EmpfehlungStatus = 'angenommen' | 'abgelehnt'
export interface EmpfehlungRow extends Basis {
  art: 'kalorien'
  tag: string
  richtung: 'mehr' | 'weniger'
  vorher: Makros
  nachher: Makros
  begruendung: string[]
  quellen: string[]
  status: EmpfehlungStatus
}
