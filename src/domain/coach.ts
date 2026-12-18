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

// ---------- Regeln ----------
// Schwellenwerte sind Praxisregeln, soweit nicht anders vermerkt. Eine verbindliche Definition für Stagnation gibt es
// in der Forschung nicht; übliche Faustregeln nennen 3 bis 4 Wochen ohne Fortschritt.
import { UEBUNG } from '../data/uebungen'
import { uebungsVerlauf, type TrainingDaten } from './auswertung'
import { plusTage, tagAnzeige } from './datum'
import type { BlockInfo } from './deload'
import type { MuskelStand } from './heatmap'
import { alternativen, wochenVolumen, type Bereiche } from './planer'
import { MUSKEL_NAME, MUSKELN, type MuskelAlle, type Region } from './types'

export const SCHWELLEN = {
  /** Stagnation: Wochen, in denen das geschätzte Maximum nicht über dem Stand davor liegt */
  stagnationWochen: 3,
  /** ab so viel Prozent weniger zählt eine Übung als schlechter als beim letzten Mal */
  abfallProzent: 2.5,
  /** von den letzten Trainings müssen so viele schlechter sein */
  abfallTrainings: 2,
  abfallVon: 3,
  /** Kraft: Anstieg des geschätzten Maximums in 6 Wochen */
  kraftProzent: 5,
  /** Übung ausgelassen oder getauscht in so vielen der letzten 3 Male */
  ausgelassen: 2,
  /** so viele Sätze darf eine Übung höchstens haben, wenn der Coach Sätze ergänzt */
  maxSaetze: 5,
  minSaetze: 2,
  /** beantwortete Hinweise kommen frühestens nach so vielen Tagen wieder */
  ruheTage: 21,
}
/** Reihenfolge auf dem Dashboard */
export const RANG: Record<Regel, number> = { deload: 0, stagnation: 1, zu_wenig: 2, zu_viel: 3, alternative: 4, kraft: 5 }

export interface CoachPlan { tage: { name: string; uebungen: { uebungId: string; saetze: number }[] }[] }
export interface CoachEingabe {
  heute: string
  trainings: TrainingDaten[]
  stand: Record<MuskelAlle, MuskelStand>
  bereiche: Bereiche | null
  plan: CoachPlan | null
  block: BlockInfo | null
  /** Deload-Wochen sind im Profil gewünscht */
  deloadAn: boolean
  verletzungen: Region[]
  gemieden: string[]
}

const prozent = (x: number) => `${Math.round(x * 10) / 10}`.replace('.', ',')
const kg1 = (x: number) => `${Math.round(x * 10) / 10}`.replace('.', ',')
const imPlan = (p: CoachPlan | null) => [...new Set(p?.tage.flatMap((t) => t.uebungen.map((u) => u.uebungId)) ?? [])]

function ersatz(e: CoachEingabe, id: string): string | null {
  return alternativen(id, { verletzungen: e.verletzungen, gemieden: e.gemieden }, imPlan(e.plan))[0]?.id ?? null
}

/** Stagnation: in den letzten 3 Wochen kein höheres geschätztes Maximum als in den 3 Wochen davor, je mindestens 2 normale Trainings. */
export function stagnation(e: CoachEingabe): CoachHinweis[] {
  const w = SCHWELLEN.stagnationWochen * 7, grenze = plusTage(e.heute, -w), start = plusTage(e.heute, -2 * w)
  return imPlan(e.plan).flatMap((id) => {
    const pts = uebungsVerlauf(e.trainings, id).filter((x) => !x.deload && x.e1rm && x.tag > start && x.tag <= e.heute)
    const alt = pts.filter((x) => x.tag <= grenze), neu = pts.filter((x) => x.tag > grenze)
    if (alt.length < 2 || neu.length < 2) return []
    const vorher = Math.max(...alt.map((x) => x.e1rm!)), jetzt = Math.max(...neu.map((x) => x.e1rm!))
    if (jetzt > vorher) return []
    const name = UEBUNG[id]?.name ?? id, neuId = ersatz(e, id)
    return [{
      schluessel: `stagnation:${id}`, regel: 'stagnation', positiv: false, quelle: 'praxisregel',
      titel: `${name}: seit ${SCHWELLEN.stagnationWochen} Wochen keine Steigerung`,
      text: neuId ? `Probier für ein paar Wochen ${UEBUNG[neuId].name}. Ein neuer Reiz hilft oft weiter.` : 'Achte auf Schlaf, genug Essen und saubere Ausführung. Hilft das nicht, tausch die Übung für ein paar Wochen.',
      begruendung: [
        `Geschätztes Maximum vom ${tagAnzeige(alt[0].tag)} bis ${tagAnzeige(alt.at(-1)!.tag)}: bis ${kg1(vorher)} kg (${alt.length} Trainings).`,
        `Seitdem: höchstens ${kg1(jetzt)} kg (${neu.length} Trainings).`,
        `Praxisregel: Ab ${SCHWELLEN.stagnationWochen} Wochen ohne Steigerung lohnt sich eine Änderung. Eine feste Grenze aus Studien gibt es dafür nicht.`,
      ],
      daten: { uebung: id, vorherKg: vorher, jetztKg: jetzt, trainingsVorher: alt.length, trainingsJetzt: neu.length },
      aktion: neuId ? { art: 'tausch', uebungId: id, neuId } : null,
    }]
  })
}

/** Leistungsabfall: In mindestens 2 der letzten 3 normalen Trainings waren mehrere Übungen schlechter als beim letzten Mal. */
export function leistungsabfall(e: CoachEingabe): CoachHinweis[] {
  if (e.block?.phase === 'deload' || e.trainings.some((t) => t.deload && t.tag > plusTage(e.heute, -21))) return []
  const normal = e.trainings.filter((t) => !t.deload)
  const letzte = normal.filter((t) => t.tag > plusTage(e.heute, -21)).slice(-SCHWELLEN.abfallVon)
  if (letzte.length < SCHWELLEN.abfallVon) return []
  const bewertet = letzte.map((t) => {
    let schlechter = 0, besser = 0
    for (const u of t.uebungen) {
      const pts = uebungsVerlauf(normal.filter((x) => x.startedAt <= t.startedAt), u.uebungId).filter((x) => x.e1rm)
      const jetzt = pts.at(-1), vorher = pts.at(-2)
      if (!jetzt || !vorher || jetzt.startedAt !== t.startedAt) continue
      if (jetzt.e1rm! < vorher.e1rm! * (1 - SCHWELLEN.abfallProzent / 100)) schlechter++
      else if (jetzt.e1rm! > vorher.e1rm!) besser++
    }
    return { t, schlechter, besser }
  })
  const schwach = bewertet.filter((x) => x.schlechter >= 2 && x.schlechter > x.besser)
  if (schwach.length < SCHWELLEN.abfallTrainings) return []
  const kannPlan = e.deloadAn && !!e.block
  return [{
    schluessel: 'deload', regel: 'deload', positiv: false, quelle: 'grandou2020',
    titel: 'Leistung fällt ab: Deload sinnvoll',
    text: kannPlan ? 'Eine leichtere Woche ab sofort: halbe Satzzahl, etwa 10 % weniger Gewicht, nicht bis zum Muskelversagen.' : 'Leg eine leichtere Woche ein: halbe Satzzahl, etwa 10 % weniger Gewicht, nicht bis zum Muskelversagen.',
    begruendung: [
      ...schwach.map((x) => `${tagAnzeige(x.t.tag)} (${x.t.name}): ${x.schlechter} Übungen schwächer als beim letzten Mal, ${x.besser} besser.`),
      `Praxisregel: ${SCHWELLEN.abfallTrainings} von ${SCHWELLEN.abfallVon} Trainings mit mehr als ${prozent(SCHWELLEN.abfallProzent)} % weniger geschätztem Maximum bei mehreren Übungen.`,
      'Ein anhaltender Leistungsabfall ist laut einer Übersichtsarbeit das einzige verlässliche Zeichen für zu viel Belastung im Krafttraining.',
    ],
    daten: { trainings: letzte.length, schwach: schwach.length },
    aktion: kannPlan ? { art: 'deload' } : null,
  }]
}

/** Positive Entwicklung: geschätztes Maximum einer Grundübung in 6 Wochen um mindestens 5 % gestiegen. Nur die beste. */
export function kraft(e: CoachEingabe): CoachHinweis[] {
  const von = plusTage(e.heute, -42)
  const xs = imPlan(e.plan).filter((id) => UEBUNG[id]?.mehrgelenkig).flatMap((id) => {
    const pts = uebungsVerlauf(e.trainings, id).filter((x) => !x.deload && x.e1rm && x.tag >= von)
    if (pts.length < 3) return []
    const a = pts[0], b = pts.slice(-2).reduce((m, x) => (x.e1rm! > m.e1rm! ? x : m))
    const p = (b.e1rm! / a.e1rm! - 1) * 100
    return p >= SCHWELLEN.kraftProzent && b.tag > a.tag ? [{ id, a, b, p }] : []
  }).sort((x, y) => y.p - x.p)
  const x = xs[0]
  if (!x) return []
  const name = UEBUNG[x.id]?.name ?? x.id
  return [{
    schluessel: `kraft:${x.id}`, regel: 'kraft', positiv: true, quelle: 'praxisregel',
    titel: `${name}: ${prozent(x.p)} % stärker`,
    text: 'Dein Training wirkt. Mach so weiter und steigere, sobald alle Sätze das obere Ende erreichen.',
    begruendung: [`Geschätztes Maximum am ${tagAnzeige(x.a.tag)}: ${kg1(x.a.e1rm!)} kg, zuletzt ${kg1(x.b.e1rm!)} kg.`, `Gezeigt ab ${SCHWELLEN.kraftProzent} % Anstieg in 6 Wochen (Praxisregel).`],
    daten: { uebung: x.id, vorherKg: x.a.e1rm!, jetztKg: x.b.e1rm!, prozent: Math.round(x.p * 10) / 10 },
    aktion: null,
  }]
}

/** Übung wird oft übersprungen oder getauscht: dauerhaft ersetzen. */
export function ausgelassen(e: CoachEingabe): CoachHinweis[] {
  return imPlan(e.plan).flatMap((id) => {
    const male = e.trainings.filter((t) => t.uebungen.some((u) => u.uebungId === id) || t.ausgelassen?.includes(id)).slice(-3)
    const weg = male.filter((t) => t.ausgelassen?.includes(id) && !t.uebungen.some((u) => u.uebungId === id)).length
    if (male.length < 3 || weg < SCHWELLEN.ausgelassen) return []
    const neuId = ersatz(e, id)
    if (!neuId) return []
    const name = UEBUNG[id]?.name ?? id
    return [{
      schluessel: `alternative:${id}`, regel: 'alternative', positiv: false, quelle: 'praxisregel',
      titel: `${name} durch ${UEBUNG[neuId].name} ersetzen?`,
      text: 'Du hast die Übung zuletzt oft ausgelassen oder getauscht. Eine Alternative für dieselben Muskeln passt vielleicht besser.',
      begruendung: [`In ${weg} der letzten ${male.length} Trainings mit dieser Übung ausgelassen oder getauscht.`, `${UEBUNG[neuId].name} trainiert dieselben Hauptmuskeln mit einer ähnlichen Bewegung.`],
      daten: { uebung: id, neu: neuId, ausgelassen: weg, von: male.length },
      aktion: { art: 'tausch', uebungId: id, neuId },
    }]
  })
}

type SatzAenderung = Extract<Aktion, { art: 'saetze' }>['aenderungen'][number]
/** Ändert Sätze von Übungen mit dem Muskel als Hauptmuskel, eine nach der anderen, bis das Planvolumen im Ziel liegt. */
function satzAenderungen(p: CoachPlan, m: (typeof MUSKELN)[number], ziel: number, mehr: boolean): SatzAenderung[] {
  const kopie = p.tage.map((t) => ({ name: t.name, uebungen: t.uebungen.map((u) => ({ ...u })) }))
  const kandidaten = kopie.flatMap((t) => t.uebungen.filter((u) => UEBUNG[u.uebungId]?.primaer.includes(m)).map((u) => ({ t, u, von: u.saetze })))
  for (let runde = 0; runde < 20; runde++) {
    const v = wochenVolumen(kopie)[m]
    if (mehr ? v >= ziel : v <= ziel) break
    const frei = kandidaten.filter((k) => (mehr ? k.u.saetze < SCHWELLEN.maxSaetze : k.u.saetze > SCHWELLEN.minSaetze)).sort((a, b) => (mehr ? a.u.saetze - b.u.saetze : b.u.saetze - a.u.saetze))[0]
    if (!frei) break
    frei.u.saetze += mehr ? 1 : -1
  }
  return kandidaten.filter((k) => k.u.saetze !== k.von).map((k) => ({ uebungId: k.u.uebungId, tagName: k.t.name, von: k.von, nach: k.u.saetze }))
}

/** Zu wenig oder zu viel im Schnitt der letzten Wochen, verglichen mit dem Zielbereich aus der Planerstellung. */
export function volumen(e: CoachEingabe): CoachHinweis[] {
  if (!e.bereiche) return []
  const planVol = e.plan ? wochenVolumen(e.plan.tage) : null
  return MUSKELN.flatMap((m): CoachHinweis[] => {
    const s = e.stand[m], b = e.bereiche![m]
    if (s.bewertung !== 'unter' && s.bewertung !== 'ueber') return []
    const mehr = s.bewertung === 'unter', geplant = planVol ? Math.round(planVol[m] * 10) / 10 : null
    const planZuKnapp = geplant !== null && (mehr ? geplant < b.min : geplant > b.max)
    const aenderungen = planZuKnapp && e.plan ? satzAenderungen(e.plan, m, mehr ? b.min : b.max, mehr) : []
    const name = MUSKEL_NAME[m]
    const grund = [
      `Im Schnitt ${prozent(s.schnitt!)} Sätze pro Woche in den letzten ${s.wochen} vollen Trainingswochen (mitarbeitende Muskeln halb gezählt).`,
      `Zielbereich aus deiner Planerstellung: ${b.min} bis ${b.max} Sätze.`,
      ...(geplant !== null ? [`Dein Plan sieht ${prozent(geplant)} Sätze vor.`] : []),
    ]
    return [{
      schluessel: `${mehr ? 'zu_wenig' : 'zu_viel'}:${m}`, regel: mehr ? 'zu_wenig' : 'zu_viel', positiv: false, quelle: mehr ? 'bazvalle2022' : 'pelland2026',
      titel: `${name}: ${mehr ? 'eher zu wenig' : 'eher zu viel'} Volumen`,
      text: aenderungen.length ? `Vorschlag: ${aenderungen.map((a) => `${UEBUNG[a.uebungId]?.name} ${a.von} → ${a.nach} Sätze`).join(', ')}.`
        : planZuKnapp ? (mehr ? `Im Plan ist keine Übung mit ${name} als Hauptmuskel, die noch Sätze aufnehmen kann. Füge eine Übung hinzu.` : 'Die Übungen haben schon wenige Sätze. Prüfe, ob du eine Übung streichen willst.')
          : mehr ? 'Der Plan passt. Es fehlen eher Einheiten oder Sätze im Training. Versuch, die geplanten Sätze zu schaffen.' : 'Der Plan passt. Du machst mehr Sätze als geplant. Das ist in Ordnung, solange die Leistung stimmt.',
      begruendung: grund,
      daten: { muskel: m, schnitt: s.schnitt, min: b.min, max: b.max, geplant },
      aktion: aenderungen.length ? { art: 'saetze', aenderungen } : null,
    }]
  })
}

/** Alle Hinweise, wichtigste zuerst */
export function coachHinweise(e: CoachEingabe): CoachHinweis[] {
  return [...leistungsabfall(e), ...stagnation(e), ...volumen(e), ...ausgelassen(e), ...kraft(e)].sort((a, b) => RANG[a.regel] - RANG[b.regel])
}

/** Ein beantworteter Hinweis kommt erst nach der Ruhezeit wieder. */
export function nochRuhig(schluessel: string, alte: Pick<CoachRow, 'schluessel' | 'status' | 'beantwortetAt'>[], heute: string): boolean {
  const grenze = plusTage(heute, -SCHWELLEN.ruheTage)
  return alte.some((h) => h.schluessel === schluessel && h.status !== 'offen' && !!h.beantwortetAt && h.beantwortetAt.slice(0, 10) > grenze)
}
