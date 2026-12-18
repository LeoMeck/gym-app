// Regelbasierter Coach (v4): Datentypen. Die Regeln folgen in diesem Modul.
import type { Basis } from './types'

export const REGELN = ['stagnation', 'zu_wenig', 'zu_viel', 'deload', 'kraft', 'alternative'] as const
export type Regel = (typeof REGELN)[number]
export const HINWEIS_STATUS = ['offen', 'angenommen', 'abgelehnt'] as const
export type HinweisStatus = (typeof HINWEIS_STATUS)[number]

/** Was beim Annehmen am Plan geändert wird. Ohne Aktion heißt Annehmen nur „verstanden“. */
export type Aktion =
  | { art: 'saetze'; aenderungen: { uebungId: string; tagName: string; von: number; nach: number }[] }
  | { art: 'tausch'; uebungId: string; neuId: string }
  | { art: 'deload' }

export interface CoachHinweis {
  /** Regel plus Gegenstand, z. B. „stagnation:bankdruecken“. Daran erkennt die App denselben Hinweis wieder. */
  schluessel: string
  regel: Regel
  titel: string
  text: string
  /** Begründung mit Daten, jeder Eintrag ein Satz */
  begruendung: string[]
  daten: Record<string, number | string | null>
  /** ID einer Quelle aus src/data/quellen.ts oder 'praxisregel' */
  quelle: string
  aktion: Aktion | null
  /** positiv: grüner Hinweis; sonst Bernstein */
  positiv: boolean
}
export interface CoachRow extends Basis, CoachHinweis { tag: string; status: HinweisStatus; beantwortetAt: string | null }
