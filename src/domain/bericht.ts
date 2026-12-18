// Wochenbericht aus den Daten einer Woche (Montag bis Sonntag). Fehlen Daten, steht das im Bericht.
import { dauerText, konstanz, trainingVolumen, vergleicheZeitraum, wochenWerte, type TrainingDaten } from './auswertung'
import { vollstaendigeTage, zielrate } from './anpassung'
import type { Makros } from './bedarf'
import { plusTage, tagAnzeige } from './datum'
import type { BerichtInhalt, BerichtTeil } from './fortschritt'
import { diffText, imZeitraum, kgText, MIN_SCHNITT, schnitt, type TagKg } from './gewicht'
import { ganzzahl } from './naehrwerte'
import type { Level } from './types'

export interface BerichtEingabe {
  montag: string
  gewichte: TagKg[]
  trainings: TrainingDaten[]
  trainingsSoll: number
  essen: { tag: string; summe: Makros; ziele: Makros | null }[]
  /** Ernährung ist eingerichtet */
  ernaehrungAn: boolean
  /** false: Nutzungsart ohne Ernährung, der Bericht schweigt dazu ganz */
  ernaehrungGenutzt?: boolean
  richtung: 'aufbau' | 'abbau' | 'halten' | null
  level: Level
  rekorde: { uebungName: string; tag: string }[]
  /** kommende Woche ist als Deload geplant */
  deloadKommt: boolean
}
const MAL = ['gar nicht', 'einmal', 'zweimal', 'dreimal', 'viermal', 'fünfmal', 'sechsmal', 'siebenmal']
const mal = (n: number) => MAL[n] ?? `${n}-mal`
const aufzaehlung = (xs: string[]) => (xs.length < 2 ? xs.join('') : `${xs.slice(0, -1).join(', ')} und ${xs.at(-1)}`)
const MIN_ESSENSTAGE = 4

/** Gibt es in der Woche überhaupt etwas zu berichten? */
export const hatDaten = (e: Pick<BerichtEingabe, 'gewichte' | 'trainings' | 'essen'>, montag: string): boolean =>
  [e.gewichte, e.trainings, e.essen].some((xs) => imZeitraum<{ tag: string }>(xs, montag, plusTage(montag, 6)).length > 0)

export function erstelleBericht(e: BerichtEingabe): BerichtInhalt {
  const bis = plusTage(e.montag, 6), vorMontag = plusTage(e.montag, -7), vorBis = plusTage(e.montag, -1)
  const teile: Record<BerichtTeil, string[]> = { gewicht: [], training: [], ernaehrung: [], ziele: [], auffaellig: [], empfehlung: [] }

  // Gewicht
  const w = imZeitraum(e.gewichte, e.montag, bis), v = imZeitraum(e.gewichte, vorMontag, vorBis)
  const gewicht = w.length >= MIN_SCHNITT ? schnitt(w.map((x) => x.kg)) : null
  const gewichtVor = v.length >= MIN_SCHNITT ? schnitt(v.map((x) => x.kg)) : null
  const diff = gewicht !== null && gewichtVor !== null ? gewicht - gewichtVor : null
  const eintraege = (n: number) => `${n} ${n === 1 ? 'Eintrag' : 'Einträge'}`
  if (gewicht === null) teile.gewicht.push(w.length ? `Nur ${eintraege(w.length)} in dieser Woche. Für einen verlässlichen Wochenschnitt braucht es mindestens ${MIN_SCHNITT}.` : 'Du hast diese Woche kein Gewicht eingetragen. Dazu kann der Bericht nichts sagen.')
  else {
    teile.gewicht.push(`Dein Wochenschnitt liegt bei ${kgText(gewicht)} kg (${eintraege(w.length)}).`)
    if (diff === null) teile.gewicht.push('Aus der Vorwoche gibt es zu wenige Einträge für einen Vergleich.')
    else {
      const proz = (diff / gewichtVor!) * 100
      teile.gewicht.push(Math.abs(proz) < 0.1 ? 'Gegenüber der Vorwoche ist er praktisch gleich geblieben.' : `Das sind ${diffText(diff)} kg gegenüber der Vorwoche.`)
      if (e.richtung) {
        const [lo, hi] = zielrate(e.richtung, e.level)
        if (proz >= lo && proz <= hi) teile.ziele.push(e.richtung === 'halten' ? 'Gewicht gehalten.' : 'Dein Gewicht entwickelt sich im geplanten Tempo.')
        else if (proz < -1.2 || proz > 1.2) teile.auffaellig.push('Dein Gewicht hat sich ungewöhnlich stark verändert. Oft sind das Wasser, Salz oder mehr Kohlenhydrate. Entscheidend ist der Verlauf über mehrere Wochen.')
      }
    }
  }

  // Training
  const ts = imZeitraum(e.trainings, e.montag, bis), vor = imZeitraum(e.trainings, vorMontag, vorBis)
  const minuten = ts.reduce((n, t) => n + t.minuten, 0), vol = ts.reduce((n, t) => n + trainingVolumen(t), 0), volVor = vor.reduce((n, t) => n + trainingVolumen(t), 0)
  const deload = ts.some((t) => t.deload)
  const start = ts.length ? `Du warst diese Woche ${mal(ts.length)} im Gym und hast insgesamt ${dauerText(minuten)} trainiert` : 'Du warst diese Woche nicht im Gym'
  if (!ts.length) teile.training.push('Kein Training in dieser Woche.')
  else {
    teile.training.push(`${ts.length} von ${e.trainingsSoll} geplanten Einheiten, zusammen ${dauerText(minuten)}.`)
    if (vol > 0) teile.training.push(`Du hast ${ganzzahl(vol)} kg bewegt${volVor > 0 && !deload && !vor.some((t) => t.deload) ? `, das sind ${diffText((vol / volVor - 1) * 100, 0)} % gegenüber der Vorwoche` : ''}.`)
    if (deload) teile.training.push('Es war eine Deload-Woche, weniger Gewicht und Sätze waren also gewollt.')
    const x = vergleicheZeitraum(e.trainings, e.montag, bis)
    if (x.bewertet) teile.training.push(`${x.besser} von ${x.bewertet} Übungen liefen besser als beim letzten Mal.`)
    if (x.bewertet >= 4 && x.schlechter > x.bewertet / 2) teile.auffaellig.push(`${x.schlechter} von ${x.bewertet} Übungen liefen schwächer als beim letzten Mal.`)
    const rek = [...new Set(imZeitraum(e.rekorde, e.montag, bis).map((r) => r.uebungName))]
    if (rek.length) teile.ziele.push(`Neue Bestwerte bei ${aufzaehlung(rek.length > 4 ? [...rek.slice(0, 3), `${rek.length - 3} weiteren Übungen`] : rek)}.`)
  }
  if (ts.length >= e.trainingsSoll) {
    const serie = konstanz(wochenWerte(e.trainings, e.trainings[0]?.tag ?? e.montag, bis), e.trainingsSoll, plusTage(bis, 1)).serie
    teile.ziele.push(serie > 1 ? `Alle geplanten Trainings geschafft, zum ${serie}. Mal in Folge.` : 'Alle geplanten Trainings geschafft.')
  }

  // Ernährung
  const tage = imZeitraum(e.essen, e.montag, bis)
  const voll = tage.filter((t) => vollstaendigeTage([t.summe], t.ziele?.kcal ?? 0).length), halb = tage.length - voll.length
  const mittel = (xs: typeof voll, k: keyof Makros) => schnitt(xs.map((t) => t.summe[k]))
  const genug = voll.length >= MIN_ESSENSTAGE
  if (e.ernaehrungGenutzt === false) { /* Ernährung ausgeblendet */ } else if (!e.ernaehrungAn) teile.ernaehrung.push('Die Ernährung ist noch nicht eingerichtet.')
  else if (!tage.length) teile.ernaehrung.push('Du hast diese Woche nichts eingetragen. Dazu kann der Bericht nichts sagen.')
  else if (!genug) teile.ernaehrung.push(`Nur ${voll.length} ${voll.length === 1 ? 'Tag ist' : 'Tage sind'} vollständig eingetragen. Für einen aussagekräftigen Schnitt braucht es mindestens ${MIN_ESSENSTAGE}.`)
  else {
    teile.ernaehrung.push(`Im Schnitt ${ganzzahl(mittel(voll, 'kcal')!)} kcal, ${ganzzahl(mittel(voll, 'protein')!)} g Protein, ${ganzzahl(mittel(voll, 'kh')!)} g Kohlenhydrate und ${ganzzahl(mittel(voll, 'fett')!)} g Fett an ${voll.length} Tagen.`)
    const mitZiel = voll.filter((t) => t.ziele)
    if (mitZiel.length) {
      const kcalOk = mitZiel.filter((t) => kcalImZiel(t.summe.kcal, t.ziele!.kcal)).length, protOk = mitZiel.filter((t) => t.summe.protein >= t.ziele!.protein * 0.9).length
      teile.ernaehrung.push(`Kalorienziel an ${kcalOk} von ${mitZiel.length} Tagen getroffen (höchstens 10 % daneben), Proteinziel an ${protOk}.`)
      if (protOk >= mitZiel.length * 0.8) teile.ziele.push('Proteinziel an fast allen Tagen erreicht.')
      if (kcalOk >= mitZiel.length * 0.8) teile.ziele.push('Kalorienziel an fast allen Tagen getroffen.')
      if (protOk < mitZiel.length / 2) teile.empfehlung.push('Plane zu jeder Mahlzeit eine Proteinquelle ein, zum Beispiel Joghurt, Eier, Hähnchen, Fisch oder Tofu.')
      const zuViel = schnitt(mitZiel.map((t) => t.summe.kcal - t.ziele!.kcal))!
      if (Math.abs(zuViel) > schnitt(mitZiel.map((t) => t.ziele!.kcal))! * 0.1) teile.auffaellig.push(`Du lagst im Schnitt ${ganzzahl(Math.abs(zuViel))} kcal ${zuViel > 0 ? 'über' : 'unter'} deinem Ziel.`)
    }
  }
  if (halb) teile.auffaellig.push(`An ${halb} ${halb === 1 ? 'Tag' : 'Tagen'} steht weniger als die Hälfte deiner Kalorien. Diese Tage sind vermutlich unvollständig und zählen nicht mit.`)

  // Empfehlungen
  if (e.deloadKommt) teile.empfehlung.push(`Ab Montag, ${tagAnzeige(plusTage(bis, 1))}, ist eine Deload-Woche geplant. Trainiere leichter und nicht bis zum Muskelversagen.`)
  if (ts.length < e.trainingsSoll) teile.empfehlung.push(ts.length ? `Dir ${e.trainingsSoll - ts.length === 1 ? 'fehlte eine Einheit' : `fehlten ${e.trainingsSoll - ts.length} Einheiten`}. Leg die Trainingstage am besten schon am Sonntag fest.` : 'Starte mit einer Einheit. Nach einer Pause darf das Gewicht etwas niedriger sein.')
  if (w.length < MIN_SCHNITT) teile.empfehlung.push('Trag dein Gewicht an mindestens vier Tagen ein, am besten morgens nach dem Aufstehen.')
  if (e.ernaehrungAn && !genug) teile.empfehlung.push('Trag dein Essen an mindestens fünf Tagen vollständig ein. Dann kann die App dein Kalorienziel prüfen.')
  if (!teile.empfehlung.length) teile.empfehlung.push('Mach genau so weiter. Steigere das Gewicht, sobald du in allen Sätzen das obere Ende erreichst.')
  if (!teile.auffaellig.length) teile.auffaellig.push('Nichts Ungewöhnliches.')
  if (!teile.ziele.length) teile.ziele.push('Diese Woche keins der messbaren Ziele.')

  return {
    zusammenfassung: `${start}${diff !== null ? `. Dein Gewicht liegt im Schnitt bei ${kgText(gewicht!)} kg (${diffText(diff)} kg)` : ''}.`,
    zahlen: { trainings: ts.length, trainingsSoll: e.trainingsSoll, minuten, volumen: vol, gewichtSchnitt: gewicht, gewichtDiff: diff, wiegetage: w.length, kcalSchnitt: genug ? mittel(voll, 'kcal') : null, proteinSchnitt: genug ? mittel(voll, 'protein') : null, essenstage: voll.length },
    teile: (Object.keys(teile) as BerichtTeil[]).map((id) => ({ id, saetze: teile[id] })),
  }
}
/** Höchstens 10 % neben dem Ziel (Praxisregel) */
export const kcalImZiel = (ist: number, ziel: number): boolean => Math.abs(ist - ziel) <= ziel * 0.1
