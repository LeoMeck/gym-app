import type { Widget } from './widgets'
import type { Akzent, Thema } from './farben'
// Zentrale Typen. Alle Datensätze haben id (UUID bzw. fester Schlüssel) und Zeitstempel (ISO).

export const MUSKELN = [
  'brust', 'ruecken', 'schultern', 'bizeps', 'trizeps', 'bauch', 'quadrizeps', 'beinbeuger', 'gesaess', 'waden',
] as const
export type Muskel = (typeof MUSKELN)[number]
/** Wird angezeigt, hat aber kein eigenes Wochenziel. */
export const NEBENMUSKELN = ['unterer_ruecken', 'adduktoren', 'unterarme', 'trapez'] as const
export type MuskelAlle = Muskel | (typeof NEBENMUSKELN)[number]

export const MUSKEL_NAME: Record<MuskelAlle, string> = {
  brust: 'Brust', ruecken: 'Rücken', schultern: 'Schultern', bizeps: 'Bizeps', trizeps: 'Trizeps', bauch: 'Bauch',
  quadrizeps: 'Quadrizeps', beinbeuger: 'Beinbeuger', gesaess: 'Gesäß', waden: 'Waden',
  unterer_ruecken: 'Unterer Rücken', adduktoren: 'Adduktoren', unterarme: 'Unterarme', trapez: 'Nacken (Trapez)',
}

export const REGIONEN = ['schulter', 'ellenbogen', 'handgelenk', 'nacken', 'unterer_ruecken', 'huefte', 'knie', 'sprunggelenk'] as const
export type Region = (typeof REGIONEN)[number]
export const REGION_NAME: Record<Region, string> = {
  schulter: 'Schulter', ellenbogen: 'Ellenbogen', handgelenk: 'Handgelenk', nacken: 'Nacken',
  unterer_ruecken: 'Unterer Rücken', huefte: 'Hüfte', knie: 'Knie', sprunggelenk: 'Sprunggelenk',
}

export const MUSTER_NAME = {
  h_druecken: 'Horizontales Drücken', schraeg_druecken: 'Schräges Drücken', v_druecken: 'Vertikales Drücken',
  brust_iso: 'Brust-Isolation', h_ziehen: 'Horizontales Ziehen', v_ziehen: 'Vertikales Ziehen',
  seitheben: 'Seitliches Heben', hintere_schulter: 'Hintere Schulter', bizeps_iso: 'Armbeugen', trizeps_iso: 'Armstrecken',
  kniebeuge: 'Kniebeuge', ausfallschritt: 'Einbeinige Kniebeuge', knie_strecken: 'Kniestreckung',
  hueftstreckung: 'Hüftstreckung', hueft_iso: 'Gesäß-Isolation', knie_beugen: 'Kniebeugung', waden: 'Wadenheben',
  bauch_beugen: 'Rumpfbeugung', bauch_stabil: 'Rumpfstabilität', adduktion: 'Adduktion', rumpf_strecken: 'Rumpfstreckung',
  bauch_seitlich: 'Rumpfdrehung und Seitneigung', frontheben: 'Vorderes Heben', schulterheben: 'Schulterheben', unterarm_iso: 'Unterarme',
} as const
export type Muster = keyof typeof MUSTER_NAME

export type Art = 'langhantel' | 'kurzhantel' | 'maschine' | 'kabel' | 'koerper'

export interface Vorgabe { saetze: number; wdhMin: number; wdhMax: number; rir: number; pauseSek: number }

export interface Uebung {
  id: string
  name: string
  muster: Muster
  art: Art
  /** 1 leicht zu lernen, 2 mittel, 3 anspruchsvoll */
  schwierigkeit: 1 | 2 | 3
  mehrgelenkig: boolean
  primaer: MuskelAlle[]
  sekundaer: MuskelAlle[]
  /** alle genannten Geräte werden gebraucht */
  geraete: string[]
  /** Körperregionen, die deutlich belastet werden */
  belastet: Region[]
  ausfuehrung: string[]
  fehler: string[]
  standard: Vorgabe
  /** Standard-Gewichtsstufe in kg */
  stufe: number
  /** Sekunden statt Wiederholungen, z. B. Plank */
  zeit: boolean
}

export type Level = 'anfaenger' | 'fortgeschritten' | 'erfahren'
export const LEVEL_NAME: Record<Level, string> = { anfaenger: 'Anfänger', fortgeschritten: 'Fortgeschritten', erfahren: 'Erfahren' }
/** weniger = Erhaltung, aus = keine gezielten Übungen */
export type Prioritaet = 'prioritaet' | 'normal' | 'weniger' | 'aus'
export const ZIELE = ['muskelaufbau', 'fettabbau', 'gewicht_halten', 'definition', 'maximalkraft', 'fitness', 'kraftausdauer'] as const
export type Ziel = (typeof ZIELE)[number]
export const ZIEL_NAME: Record<Ziel, string> = {
  muskelaufbau: 'Muskelaufbau', fettabbau: 'Fettabbau', gewicht_halten: 'Gewicht halten', definition: 'Körperdefinition',
  maximalkraft: 'Maximalkraft', fitness: 'Allgemeine Fitness', kraftausdauer: 'Kraftausdauer',
}
export type Erfahrung = 'keine' | 'etwas' | 'viel'

export interface Basis { id: string; createdAt: string; updatedAt: string }

/** Alles, was im Onboarding abgefragt wird (ohne Ziele und Geräte, die eigene Tabellen haben). */
export interface ProfilDaten {
  name: string
  alter: number
  geschlecht: 'maennlich' | 'weiblich' | 'divers'
  groesseCm: number
  gewichtKg: number
  koerperfett: number | null
  trainingsMonate: number
  regelmaessigkeit: 'selten' | 'meist' | 'regelmaessig'
  pauseMonate: number
  level: Level
  erfahrungMaschinen: Erfahrung
  erfahrungFrei: Erfahrung
  tageProWoche: number
  minutenProEinheit: number
  /** feste Trainingstage, 0 = Montag bis 6 = Sonntag; leer = keine festen Tage */
  wochentage: number[]
  /** Deload-Wochen einplanen */
  deload: boolean
  prioritaeten: Record<Muskel, Prioritaet>
  verletzungen: Region[]
  verletzungText: string
  gemieden: string[]
  bevorzugt: string[]
}
export interface Profil extends ProfilDaten, Basis {}

export interface Einstellungen extends Basis {
  thema: Thema
  akzent: Akzent
  pausentimer: boolean
  timerAutostart: boolean
  timerTon: boolean
  timerVibration: boolean
  /** sichtbare Karten in ihrer Reihenfolge */
  dashboard: Widget[]
  /** Wie die App genutzt wird (v4). Ausgeblendete Bereiche behalten ihre Daten. */
  nutzung: Nutzung
}

export const NUTZUNGEN = ['komplett', 'training', 'begleiter'] as const
export type Nutzung = (typeof NUTZUNGEN)[number]
export const NUTZUNG_INFO: Record<Nutzung, { name: string; text: string }> = {
  komplett: { name: 'Komplett', text: 'Training, Ernährung mit Kalorienrechner, Coach-Hinweise und Anpassung von Training und Makros.' },
  training: { name: 'Training mit Coach', text: 'Kein Essen tracken. Training, Fortschritt, Körperwerte, Coach-Hinweise und Steigerungsvorschläge.' },
  begleiter: { name: 'Nur Trainingsbegleiter', text: 'Trainings dokumentieren und den Verlauf ansehen. Ohne Ernährung, ohne Coach und ohne Steigerungsvorschläge.' },
}
/** Ernährung, Kalorienrechner und Kalorienanpassung */
export const mitErnaehrung = (n: Nutzung): boolean => n === 'komplett'
/** Coach-Hinweise und Steigerungsvorschläge im Training */
export const mitCoach = (n: Nutzung): boolean => n !== 'begleiter'

export interface ZielRow extends Basis { ziel: Ziel; aktiv: boolean }
export interface Geraet extends Basis { name: string; gruppe: string; standard: boolean }
export interface NutzerGeraet extends Basis { geraetId: string; vorhanden: boolean }
export interface UebungRow extends Uebung, Basis {}
export interface UebungEinstellung extends Basis { uebungId: string; stufe: number }

export type DeloadAnpassung = 'verschoben' | 'uebersprungen'
export interface Plan extends Basis {
  /** gleich für alle Versionen desselben Plans */
  gruppeId: string
  version: number
  name: string
  splitId: string
  status: 'aktiv' | 'archiviert'
  /** Montag der ersten Blockwoche, JJJJ-MM-TT */
  blockStart: string
  aufbauWochen: number
  deloadAnpassung: Record<string, DeloadAnpassung>
  /** Montage, an denen auf Vorschlag des Coachs sofort eine Deload-Woche liegt (v4) */
  deloadSofort?: string[]
}
export interface PlanTag extends Basis { planId: string; reihenfolge: number; name: string; muskeln: Muskel[] }
export interface PlanUebung extends Basis, Vorgabe { planId: string; planTagId: string; reihenfolge: number; uebungId: string }

export interface Session extends Basis {
  planId: string | null
  planGruppeId: string | null
  planVersion: number | null
  planName: string
  tagIndex: number
  tagName: string
  status: 'laufend' | 'fertig' | 'abgebrochen'
  startedAt: string
  finishedAt: string | null
  /** gesetzt, solange pausiert */
  pausiertSeit: string | null
  pausiertMs: number
  deload: boolean
  aktuelleUebung: number
}
export interface SessionUebung extends Basis {
  sessionId: string
  reihenfolge: number
  uebungId: string
  name: string
  primaer: MuskelAlle[]
  sekundaer: MuskelAlle[]
  ziel: Vorgabe
  stufe: number
  zeit: boolean
  status: 'offen' | 'uebersprungen'
  ersetztName: string | null
  notiz: string
  technik: 'sauber' | 'unsauber' | null
  /** vorgeschlagenes neues Gewicht; null = kein Vorschlag oder schon beantwortet */
  vorschlagKg: number | null
  hinweis: string
}
export interface SessionSatz extends Basis {
  sessionId: string
  sessionUebungId: string
  uebungId: string
  reihenfolge: number
  gewicht: number
  wdh: number
  rir: number | null
  fertig: boolean
  fertigAt: string | null
}
export type RekordTyp = 'gewicht' | 'e1rm' | 'wdh' | 'volumen'
export interface Rekord extends Basis {
  uebungId: string
  uebungName: string
  typ: RekordTyp
  wert: number
  gewicht: number
  wdh: number
  sessionId: string
  datum: string
  /** erster Wert überhaupt: Ausgangswert, kein gefeierter Rekord */
  ausgangswert: boolean
}
export interface Meta extends Basis { wert: unknown }
