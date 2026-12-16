// Kalorien- und Makrobedarf. Jeder Schritt wird mit Begründung zurückgegeben, damit die App ihn erklären kann.
import type { Level, ProfilDaten, Ziel } from './types'

export const BERUFE = ['sitzend', 'gemischt', 'stehend', 'koerperlich'] as const
export type Beruf = (typeof BERUFE)[number]
export const BERUF_NAME: Record<Beruf, string> = { sitzend: 'Überwiegend sitzend', gemischt: 'Sitzen und Stehen', stehend: 'Überwiegend Stehen und Gehen', koerperlich: 'Körperlich anstrengend' }
export const ALLTAGE = ['wenig', 'etwas', 'viel'] as const
export type Alltag = (typeof ALLTAGE)[number]
export const ALLTAG_NAME: Record<Alltag, string> = { wenig: 'Wenig', etwas: 'Etwas', viel: 'Viel' }
export const ERNAEHRUNGSZIELE = ['aufbau', 'abbau', 'halten', 'zielgewicht'] as const
export type Ernaehrungsziel = (typeof ERNAEHRUNGSZIELE)[number]
export const ERNAEHRUNGSZIEL_NAME: Record<Ernaehrungsziel, string> = { aufbau: 'Muskelaufbau', abbau: 'Fettabbau', halten: 'Gewicht halten', zielgewicht: 'Eigenes Zielgewicht' }

export interface Makros { kcal: number; protein: number; kh: number; fett: number }
export const KCAL_JE_G = { protein: 4, kh: 4, fett: 9 } as const
export const makroKcal = (m: Pick<Makros, 'protein' | 'kh' | 'fett'>): number => m.protein * 4 + m.kh * 4 + m.fett * 9

export interface BedarfEingabe {
  koerper: Pick<ProfilDaten, 'alter' | 'geschlecht' | 'groesseCm' | 'gewichtKg' | 'level'>
  beruf: Beruf
  alltag: Alltag
  schritte: number
  trainingsTage: number
  trainingsMinuten: number
  ziel: Ernaehrungsziel
  zielKg: number | null
}
export interface Schritt { titel: string; wert: string; text: string; quellen?: string[] }
export interface Bedarf { bmr: number; pal: number; tdee: number; richtung: 'aufbau' | 'abbau' | 'halten'; ziele: Makros; schritte: Schritt[]; hinweise: string[] }

/** Vorauswahl aus den Trainingszielen */
export const zielAusTraining = (z: Ziel[]): Ernaehrungsziel =>
  z.includes('fettabbau') || (z.includes('definition') && !z.includes('muskelaufbau')) ? 'abbau' : z.includes('muskelaufbau') || z.includes('maximalkraft') ? 'aufbau' : 'halten'

export const grundumsatz = (k: BedarfEingabe['koerper']): number =>
  10 * k.gewichtKg + 6.25 * k.groesseCm - 5 * k.alter + { maennlich: 5, weiblich: -161, divers: -78 }[k.geschlecht]

const PAL_BERUF: Record<Beruf, number> = { sitzend: 1.4, gemischt: 1.5, stehend: 1.6, koerperlich: 1.8 }
const PAL_ALLTAG: Record<Alltag, number> = { wenig: 0, etwas: 0.05, viel: 0.1 }
const schrittZuschlag = (n: number) => (n < 5000 ? 0 : n < 7500 ? 0.05 : n < 10000 ? 0.1 : n < 12500 ? 0.15 : 0.2)
/** Aktivität ohne Training. Bei Arbeit im Stehen stecken viele Schritte schon im Berufswert, dann zählt der Zuschlag halb. */
export const aktivitaet = (e: Pick<BedarfEingabe, 'beruf' | 'alltag' | 'schritte'>): number =>
  PAL_BERUF[e.beruf] + PAL_ALLTAG[e.alltag] + schrittZuschlag(e.schritte) * (e.beruf === 'stehend' || e.beruf === 'koerperlich' ? 0.5 : 1)

/** zusätzlich zum Ruheumsatz, je kg Körpergewicht und Stunde Krafttraining */
const TRAINING_KCAL = 3
const UEBERSCHUSS: Record<Level, number> = { anfaenger: 0.15, fortgeschritten: 0.1, erfahren: 0.05 }
const DEFIZIT = 0.2
const KCAL_JE_KG = 7700
const PROTEIN = { aufbau: 1.8, abbau: 2, halten: 1.6 }
const FETT = { aufbau: 1, abbau: 0.8, halten: 1 }
const bmi = (kg: number, cm: number) => kg / (cm / 100) ** 2
const auf10 = (n: number) => Math.round(n / 10) * 10
const z = (n: number, stellen = 0) => n.toLocaleString('de-DE', { maximumFractionDigits: stellen })

export function berechneBedarf(e: BedarfEingabe): Bedarf {
  const { koerper: k } = e
  const hinweise: string[] = []
  const bmr = grundumsatz(k)
  const pal = aktivitaet(e)
  const training = (TRAINING_KCAL * k.gewichtKg * (e.trainingsMinuten / 60) * e.trainingsTage) / 7
  const tdee = bmr * pal + training

  let richtung: Bedarf['richtung'] = e.ziel === 'zielgewicht' ? 'halten' : e.ziel
  if (e.ziel === 'zielgewicht' && e.zielKg !== null && Math.abs(e.zielKg - k.gewichtKg) > 0.5) richtung = e.zielKg < k.gewichtKg ? 'abbau' : 'aufbau'
  const schutz = k.alter < 18 ? 'Unter 18 plant die App kein Kaloriendefizit. Sprich mit einer Ärztin oder einem Arzt, wenn du abnehmen möchtest.'
    : bmi(k.gewichtKg, k.groesseCm) < 18.5 || (e.ziel === 'zielgewicht' && e.zielKg !== null && bmi(e.zielKg, k.groesseCm) < 18.5) ? 'Dein Gewicht oder Zielgewicht liegt im Untergewicht (BMI unter 18,5). Die App plant deshalb kein Kaloriendefizit. Sprich mit einer Ärztin oder einem Arzt.' : null
  if (richtung === 'abbau' && schutz) { richtung = 'halten'; hinweise.push(schutz) }
  if (k.alter < 19) hinweise.push('Die Formel für den Grundumsatz wurde mit Erwachsenen ab 19 Jahren entwickelt. Für dich ist sie ungenauer.')

  let diff = 0, zielText = 'Du isst so viel, wie du verbrauchst.'
  if (richtung === 'aufbau') {
    diff = tdee * UEBERSCHUSS[k.level]
    zielText = `${z(UEBERSCHUSS[k.level] * 100)} % mehr als dein Verbrauch. Empfohlen werden etwa 10 bis 20 %, für Erfahrene weniger. Der genaue Wert je Level ist eine Praxisregel.`
  } else if (richtung === 'abbau') {
    const proWoche = (0.01 * k.gewichtKg * KCAL_JE_KG) / 7
    diff = -Math.min(tdee * DEFIZIT, proWoche, Math.max(0, tdee - bmr))
    zielText = `${z((-diff / tdee) * 100)} % weniger als dein Verbrauch, rechnerisch etwa ${z((-diff * 7) / KCAL_JE_KG, 1)} kg pro Woche. Empfohlen werden 0,5 bis 1 % des Körpergewichts pro Woche, damit Muskeln erhalten bleiben. Die App plant höchstens 20 % und nie weniger als deinen Grundumsatz (Praxisregel).`
  }
  const kcal = auf10(tdee + diff)

  const grenze = 30 * (k.groesseCm / 100) ** 2
  const bezug = Math.min(k.gewichtKg, grenze)
  const protein = Math.round(PROTEIN[richtung] * bezug)
  const fett = Math.round(Math.max(FETT[richtung] * bezug, (0.2 * kcal) / 9))
  const kh = Math.max(0, Math.round((kcal - protein * 4 - fett * 9) / 4))
  const bezugText = bezug < k.gewichtKg ? ` Gerechnet mit ${z(bezug, 1)} kg (BMI 30), damit der Wert bei höherem Gewicht nicht zu groß wird (Praxisregel).` : ''

  return {
    bmr, pal, tdee, richtung, ziele: { kcal, protein, kh, fett }, hinweise,
    schritte: [
      { titel: 'Grundumsatz', wert: `${z(bmr)} kcal`, text: `10 × ${z(k.gewichtKg, 1)} kg + 6,25 × ${z(k.groesseCm, 1)} cm − 5 × ${k.alter} Jahre ${k.geschlecht === 'maennlich' ? '+ 5' : k.geschlecht === 'weiblich' ? '− 161' : '− 78 (Mittelwert der Formeln für Männer und Frauen, Praxisregel)'}. So viel verbrauchst du in Ruhe. Bei einzelnen Menschen kann das um mehr als 10 % danebenliegen.`, quellen: ['mifflin1990', 'frankenfield2005'] },
      { titel: 'Alltag', wert: `× ${z(pal, 3)}`, text: `Aktivitätsfaktor aus Beruf, Alltag und ${z(e.schritte)} Schritten. Die Spanne von 1,4 bis 2,0 und die Schrittstufen sind belegt, die genaue Zuordnung ist eine Praxisregel.`, quellen: ['efsa2013', 'tudorlocke2004'] },
      { titel: 'Training', wert: `+ ${z(training)} kcal`, text: `${e.trainingsTage} Einheiten pro Woche mit etwa ${z(e.trainingsMinuten)} Minuten, auf alle Tage verteilt. Gerechnet mit ${TRAINING_KCAL} kcal je kg und Stunde (Praxisregel).` },
      { titel: 'Gesamtverbrauch', wert: `${z(tdee)} kcal`, text: 'Grundumsatz mal Aktivitätsfaktor plus Training.' },
      { titel: 'Kalorienziel', wert: `${z(kcal)} kcal`, text: zielText, quellen: richtung === 'aufbau' ? ['iraki2019'] : richtung === 'abbau' ? ['helms2014'] : undefined },
      { titel: 'Protein', wert: `${protein} g`, text: `${z(PROTEIN[richtung], 1)} g je kg Körpergewicht. Über etwa 1,6 g je kg zeigte sich im Mittel kein weiterer Muskelzuwachs, ${richtung === 'abbau' ? 'im Defizit ist etwas mehr sinnvoll' : 'für den Aufbau gelten 1,6 bis 2,2 g als guter Bereich'}.${bezugText}`, quellen: richtung === 'abbau' ? ['morton2018', 'helms2014'] : ['morton2018', 'iraki2019'] },
      { titel: 'Fett', wert: `${fett} g`, text: `${z(FETT[richtung], 1)} g je kg Körpergewicht, mindestens 20 % der Kalorien. Empfohlen werden 0,5 bis 1,5 g je kg. Die genaue Wahl ist eine Praxisregel.`, quellen: ['iraki2019'] },
      { titel: 'Kohlenhydrate', wert: `${kh} g`, text: 'Die übrigen Kalorien. Sie liefern Energie für das Training.', quellen: ['iraki2019'] },
    ],
  }
}

/** Weist bei eigenen Zielen auf Unstimmigkeiten hin. Ändert nichts. */
export function pruefeEigeneZiele(m: Makros, b: Pick<Bedarf, 'bmr'>): string[] {
  const aus = makroKcal(m), h: string[] = []
  if (Math.abs(aus - m.kcal) > m.kcal * 0.05) h.push(`Protein, Kohlenhydrate und Fett ergeben zusammen ${z(aus)} kcal, dein Kalorienziel ist ${z(m.kcal)} kcal.`)
  if (m.kcal < b.bmr) h.push(`Das liegt unter deinem geschätzten Grundumsatz von ${z(b.bmr)} kcal. So wenig solltest du nur mit ärztlicher Begleitung essen.`)
  return h
}
