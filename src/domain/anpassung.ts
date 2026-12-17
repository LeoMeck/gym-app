// Vorschlag zur Anpassung der Kalorien. Ändert nie selbst etwas: Das Ergebnis wird angezeigt und erst nach Bestätigung gespeichert.
import type { Makros } from './bedarf'
import { plusTage, tagAnzeige } from './datum'
import { abstand, diffText, imZeitraum, schnitt, trend, type TagKg } from './gewicht'
import { ganzzahl } from './naehrwerte'
import type { Level } from './types'

/** Beobachtet werden drei volle Wochen. Alle Grenzen hier sind Praxisregeln, wenn keine Quelle dabeisteht. */
export const TAGE = 21
export const MIN_WIEGEN = 4
export const MIN_ESSEN = 5
/** Nach einer Ablehnung so lange kein neuer Vorschlag */
export const RUHE_TAGE = 14
export const SCHRITT = { min: 100, max: 200 }
const SPIELRAUM = 0.05
const ZIELTREUE = 0.07
const KCAL_JE_KG = 7700
/** Gewünschte Veränderung in % des Körpergewichts pro Woche. Aufbau: Iraki 2019, Fettabbau: Helms 2014 und Garthe 2011. Erfahrene und Halten: Praxisregel. */
export function zielrate(richtung: 'aufbau' | 'abbau' | 'halten', level: Level): [number, number] {
  return richtung === 'abbau' ? [-1, -0.5] : richtung === 'halten' ? [-0.25, 0.25] : level === 'erfahren' ? [0.1, 0.25] : [0.25, 0.5]
}

export interface AnpassungEingabe {
  heute: string
  richtung: 'aufbau' | 'abbau' | 'halten'
  level: Level
  /** unter 18 oder Untergewicht: nie weniger vorschlagen */
  geschuetzt: boolean
  gewichte: TagKg[]
  essen: { tag: string; kcal: number }[]
  ziele: Makros
  /** Kalorienziel je Tag, wie es damals galt */
  zielVerlauf: { tag: string; kcal: number }[]
  bmr: number
  /** Veränderung der geschätzten Kraft in % */
  kraft: number | null
  trainings: { ist: number; soll: number }
  abgelehntAm: string | null
}
export interface Anpassung {
  art: 'datenfehlen' | 'warten' | 'passt' | 'erstziel' | 'vorschlag'
  titel: string
  gruende: string[]
  richtung?: 'mehr' | 'weniger'
  nachher?: Makros
  quellen: string[]
}

/** Tage mit offenbar unvollständigem Eintrag (unter der Hälfte des Ziels) zählen nicht mit. */
export const vollstaendigeTage = <T extends { kcal: number }>(essen: T[], zielKcal: number): T[] => essen.filter((e) => e.kcal >= zielKcal / 2)

/** Die Änderung kommt aus den Kohlenhydraten. Protein und Fett bleiben. */
export function neueZiele(alt: Makros, delta: number): Makros {
  const kcal = Math.round((alt.kcal + delta) / 10) * 10
  return { kcal, protein: alt.protein, fett: alt.fett, kh: Math.max(0, Math.round((alt.kh * 4 + kcal - alt.kcal) / 4)) }
}

export function pruefeKalorien(e: AnpassungEingabe): Anpassung {
  const von = plusTage(e.heute, -(TAGE - 1))
  // Heute ist beim Essen noch nicht fertig, deshalb enden die drei Wochen dort gestern.
  const essen = vollstaendigeTage(imZeitraum(e.essen, plusTage(von, -1), plusTage(e.heute, -1)), e.ziele.kcal)
  const quellen = e.richtung === 'aufbau' ? ['iraki2019', 'helms2023', 'turicchi2020'] : e.richtung === 'abbau' ? ['helms2014', 'garthe2011', 'turicchi2020'] : ['turicchi2020']

  const geaendert = e.zielVerlauf.filter((z) => z.tag >= von && Math.abs(z.kcal - e.ziele.kcal) > 50).map((z) => z.tag).sort().at(-1)
  if (geaendert) {
    const ab = plusTage(geaendert, TAGE + 1)
    return { art: 'warten', titel: 'Neues Ziel wirkt noch', quellen: [], gruende: [`Dein Kalorienziel ist noch keine drei Wochen alt. Ab dem ${tagAnzeige(ab)} prüft die App, wie dein Gewicht darauf reagiert.`] }
  }

  const fehlt: string[] = []
  const wochen = [0, 1, 2].map((i) => { const a = plusTage(von, i * 7), b = plusTage(a, 6); return { wiegen: imZeitraum(e.gewichte, a, b).length, essen: imZeitraum(essen, plusTage(a, -1), plusTage(b, -1)).length } })
  const t = trend(e.gewichte, e.heute, TAGE)
  if (!t || wochen.some((w) => w.wiegen < MIN_WIEGEN)) fehlt.push(`Gewicht: ${wochen.reduce((n, w) => n + w.wiegen, 0)} Einträge in drei Wochen. Nötig sind mindestens ${MIN_WIEGEN} in jeder Woche.`)
  if (wochen.some((w) => w.essen < MIN_ESSEN)) fehlt.push(`Ernährung: ${essen.length} vollständige Tage in drei Wochen. Nötig sind mindestens ${MIN_ESSEN} in jeder Woche.`)
  if (!t || fehlt.length) return { art: 'datenfehlen', titel: 'Noch zu wenig Daten', quellen: [], gruende: ['Die App schlägt erst etwas vor, wenn drei Wochen mit genug Einträgen vorliegen. Einzelne Tage schwanken zu stark.', ...fehlt] }

  const [lo, hi] = zielrate(e.richtung, e.level), rate = t.prozentProWoche
  const ist = schnitt(essen.map((x) => x.kcal))!
  const gewicht = schnitt(imZeitraum(e.gewichte, von, e.heute).map((x) => x.kg))!
  const p = (n: number) => diffText(n, 2)
  const gruende = [
    `Gewicht: ${p(t.proWoche)} kg pro Woche (${p(rate)} %), aus ${t.eintraege} Einträgen in drei Wochen. Einzelne Ausreißer zählen dabei kaum.`,
    `Passend zu deinem Ziel wären ${p(lo)} bis ${p(hi)} % pro Woche.`,
    `Gegessen: im Schnitt ${ganzzahl(ist)} kcal an ${essen.length} vollständig eingetragenen Tagen, dein Ziel sind ${ganzzahl(e.ziele.kcal)} kcal.`,
  ]
  // Aus Gewichtsverlauf und Aufnahme folgt der tatsächliche Verbrauch. Nur zur Einordnung, gerechnet mit 7.700 kcal je kg.
  const bilanz = (t.proWoche * KCAL_JE_KG) / 7
  if (Math.abs(bilanz) >= 50) gruende.push(`Das entspricht rechnerisch einem ${bilanz > 0 ? 'Überschuss' : 'Defizit'} von etwa ${ganzzahl(Math.round(Math.abs(bilanz) / 10) * 10)} kcal pro Tag.`)
  if (e.kraft !== null) gruende.push(`Kraft: ${p(e.kraft)} % im selben Zeitraum, gemessen am geschätzten Maximum deiner Übungen.`)
  gruende.push(`Training: ${e.trainings.ist} von ${e.trainings.soll} geplanten Einheiten.`)
  const ergebnis = (art: Anpassung['art'], titel: string, ...mehr: string[]): Anpassung => ({ art, titel, gruende: [...mehr, ...gruende], quellen })

  if (rate >= lo - SPIELRAUM && rate <= hi + SPIELRAUM) return ergebnis('passt', 'Dein Kalorienziel passt', 'Dein Gewicht entwickelt sich wie geplant. Du musst nichts ändern.')
  const mehr = rate < lo
  if (mehr ? ist < e.ziele.kcal * (1 - ZIELTREUE) : ist > e.ziele.kcal * (1 + ZIELTREUE))
    return ergebnis('erstziel', 'Erst das jetzige Ziel treffen', `Du isst im Schnitt ${ganzzahl(Math.abs(ist - e.ziele.kcal))} kcal ${mehr ? 'weniger' : 'mehr'} als geplant. Das erklärt die Abweichung wahrscheinlich. Ein neues Ziel würde daran nichts ändern.`)

  if (!mehr && e.geschuetzt) return ergebnis('passt', 'Keine Senkung', 'Unter 18 Jahren oder bei Untergewicht schlägt die App nie weniger Kalorien vor.')
  if (!mehr && e.richtung === 'abbau' && e.kraft !== null && e.kraft <= -5)
    return ergebnis('passt', 'Kalorien besser nicht weiter senken', 'Du nimmst langsamer ab als geplant, aber deine Kraft geht deutlich zurück. Damit Muskeln erhalten bleiben, schlägt die App gerade keine weitere Senkung vor.')
  if (e.abgelehntAm && abstand(e.abgelehntAm, e.heute) < RUHE_TAGE)
    return { art: 'warten', titel: 'Vorschlag abgelehnt', quellen: [], gruende: [`Du hast am ${tagAnzeige(e.abgelehntAm)} einen Vorschlag abgelehnt. Ab dem ${tagAnzeige(plusTage(e.abgelehntAm, RUHE_TAGE))} prüft die App wieder.`] }

  const luecke = (Math.abs((lo + hi) / 2 - rate) / 100) * gewicht * (KCAL_JE_KG / 7)
  let schritt = Math.min(SCHRITT.max, Math.max(SCHRITT.min, Math.round(luecke / 50) * 50))
  if (!mehr) schritt = Math.min(schritt, Math.floor((e.ziele.kcal - e.bmr) / 10) * 10)
  if (schritt < SCHRITT.min / 2) return ergebnis('passt', 'Keine weitere Senkung', 'Dein Ziel liegt schon nahe an deinem geschätzten Grundumsatz. Weniger schlägt die App nicht vor. Mehr Bewegung im Alltag ist hier der bessere Weg.')
  const nachher = neueZiele(e.ziele, mehr ? schritt : -schritt)
  const warum = e.richtung === 'aufbau' ? (mehr ? 'Du nimmst langsamer zu, als für den Muskelaufbau geplant.' : 'Du nimmst schneller zu als geplant. Das bringt vor allem mehr Fett, kaum mehr Muskeln.')
    : e.richtung === 'abbau' ? (mehr ? 'Du nimmst schneller ab als empfohlen. Das kann Muskeln kosten.' : 'Du nimmst langsamer ab als geplant, obwohl du dein Kalorienziel triffst.')
      : mehr ? 'Du nimmst ab, obwohl du dein Gewicht halten möchtest.' : 'Du nimmst zu, obwohl du dein Gewicht halten möchtest.'
  const aktiv = e.trainings.soll > 0 && e.trainings.ist < e.trainings.soll * 0.6 ? ['Du hast deutlich weniger trainiert als geplant. Auch das verändert deinen Verbrauch.'] : []
  return {
    art: 'vorschlag', titel: `${ganzzahl(Math.abs(nachher.kcal - e.ziele.kcal))} kcal ${mehr ? 'mehr' : 'weniger'} pro Tag`, richtung: mehr ? 'mehr' : 'weniger', nachher, quellen,
    gruende: [warum, ...aktiv, ...gruende, 'Hat sich dein Alltag geändert, zum Beispiel Beruf oder Schritte? Dann passe zuerst deine Angaben an.'],
  }
}
