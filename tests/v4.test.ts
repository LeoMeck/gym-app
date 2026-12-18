import { describe, expect, it } from 'vitest'
import type { TrainingDaten } from '../src/domain/auswertung'
import { plusTage } from '../src/domain/datum'
import { intensitaet, muskelStand, muskelWoche, muskelWochen, uebungenFuer } from '../src/domain/heatmap'
import type { Bereiche } from '../src/domain/planer'
import { MUSKELN } from '../src/domain/types'
import { leereUmfaenge, MESSANLEITUNG, UMFAENGE, umfangReihe, umfangSatz, type MassRow } from '../src/domain/koerperwerte'

const row = (tag: string, x: Partial<MassRow>): MassRow => ({ id: tag, createdAt: '', updatedAt: '', tag, ...leereUmfaenge(), ...x })
const d = (t: string) => t.slice(8)

describe('Körperwerte', () => {
  it('jeder Umfang hat eine Messanleitung', () => {
    for (const u of UMFAENGE) expect(MESSANLEITUNG[u].length).toBeGreaterThan(20)
  })
  it('Reihe nur aus gemessenen Werten', () => {
    const rows = [row('2026-12-01', { bauch: 86 }), row('2026-12-08', { taille: 80 }), row('2026-12-15', { bauch: 85 })]
    expect(umfangReihe(rows, 'bauch')).toEqual([{ tag: '2026-12-01', cm: 86 }, { tag: '2026-12-15', cm: 85 }])
    expect(umfangReihe(rows, 'brust')).toEqual([])
  })
  it('Satz zur Entwicklung, kleine Schwankungen gelten als gleich', () => {
    expect(umfangSatz([], 'Bauchumfang', d)).toContain('noch keine Messung')
    expect(umfangSatz([{ tag: '2026-12-01', cm: 86 }], 'Bauchumfang', d)).toContain('zweiten Messung')
    expect(umfangSatz([{ tag: '2026-12-01', cm: 86 }, { tag: '2026-12-15', cm: 84.5 }], 'Bauchumfang', d)).toBe('Bauchumfang: 84,5 cm, seit dem 01 1,5 cm weniger.')
    expect(umfangSatz([{ tag: '2026-12-01', cm: 36 }, { tag: '2026-12-15', cm: 36.3 }], 'Oberarm', d)).toContain('praktisch gleich')
  })
})

// Montag, 14.12.2026; „heute“ ist Freitag der Woche darauf
const MO = '2026-12-14', HEUTE = '2026-12-25'
const satz = { gewicht: 60, wdh: 10, rir: 0 }
export const tr = (tag: string, xs: [string, number][], x: Partial<TrainingDaten> = {}): TrainingDaten => ({
  id: tag + xs.join(), tag, startedAt: `${tag}T10:00:00.000Z`, name: 'Tag', minuten: 60, deload: false, uebungen: xs.map(([uebungId, n]) => ({ uebungId, name: uebungId, zeit: false, saetze: Array(n).fill(satz) })), ...x,
})
const BEREICHE = Object.fromEntries(MUSKELN.map((m) => [m, { min: 8, ziel: 12, max: 18, prio: 'normal' }])) as Bereiche

describe('Muskel-Heatmap: Volumen', () => {
  it('Hauptmuskel voll, mitarbeitende Muskeln halb, nur Trainings der Woche', () => {
    // Bankdrücken: Brust primär; Trizeps und Schultern sekundär
    const w = muskelWoche([tr(MO, [['bankdruecken', 4]]), tr(plusTage(MO, 2), [['bankdruecken', 2]]), tr(plusTage(MO, 7), [['bankdruecken', 9]])], MO)
    expect(w.saetze.brust).toBe(6)
    expect(w.saetze.trizeps).toBe(3)
    expect(w.frequenz.brust).toBe(2)
    expect(w.frequenz.trizeps).toBe(0)
    expect(w.trainings).toBe(2)
  })
  it('Stand beim Training gilt, auch wenn sich die Übungsdatenbank ändert', () => {
    const t = tr(MO, [['bankdruecken', 3]]); t.uebungen[0].primaer = ['schultern']; t.uebungen[0].sekundaer = []
    expect(muskelWoche([t], MO).saetze).toMatchObject({ schultern: 3, brust: 0, trizeps: 0 })
  })
  it('Übungen je Muskel mit Rolle', () => {
    const x = uebungenFuer([tr(MO, [['bankdruecken', 4], ['kh_bankdruecken', 2]])], 'trizeps', MO, plusTage(MO, 6))
    expect(x.map((u) => [u.uebungId, u.saetze, u.rolle])).toEqual([['bankdruecken', 2, 'neben'], ['kh_bankdruecken', 1, 'neben']])
  })
})

describe('Muskel-Heatmap: Einordnung', () => {
  const woche = (mo: string, brust: number, x: Partial<TrainingDaten> = {}) => tr(mo, [['bankdruecken', brust]], x)
  const stand = (ts: TrainingDaten[], heute = HEUTE) => Object.fromEntries(muskelStand(muskelWochen(ts, heute, 8), heute, BEREICHE).map((s) => [s.muskel, s]))
  it('zu wenig, passend, zu viel im Schnitt der letzten vollen Wochen', () => {
    expect(stand([woche(plusTage(MO, -7), 4), woche(MO, 6)]).brust).toMatchObject({ schnitt: 5, bewertung: 'unter', wochen: 2 })
    expect(stand([woche(plusTage(MO, -7), 10), woche(MO, 12)]).brust).toMatchObject({ schnitt: 11, bewertung: 'im' })
    expect(stand([woche(plusTage(MO, -7), 20), woche(MO, 22)]).brust).toMatchObject({ schnitt: 21, bewertung: 'ueber' })
  })
  it('laufende Woche, Deload-Wochen und Wochen ohne Training zählen nicht in den Schnitt', () => {
    const s = stand([woche(plusTage(MO, -14), 10), woche(plusTage(MO, -7), 2, { deload: true }), woche(MO, 12), woche(plusTage(MO, 8), 30)])
    expect(s.brust).toMatchObject({ schnitt: 11, wochen: 2, dieseWoche: 30, bewertung: 'im' })
  })
  it('mit nur einer Woche noch keine Einordnung, ohne Ziel neutral', () => {
    expect(stand([woche(MO, 2)]).brust.bewertung).toBe('offen')
    expect(stand([woche(plusTage(MO, -7), 2), woche(MO, 2)]).unterarme.bewertung).toBe('neutral')
    const aus = { ...BEREICHE, brust: { min: 0, ziel: 0, max: 0, prio: 'aus' as const } }
    expect(muskelStand(muskelWochen([woche(plusTage(MO, -7), 2), woche(MO, 2)], HEUTE, 8), HEUTE, aus).find((x) => x.muskel === 'brust')!.bewertung).toBe('neutral')
  })
  it('Färbung nach Anteil am Ziel', () => {
    expect([intensitaet(0, 12), intensitaet(6, 12), intensitaet(30, 12), intensitaet(5, null)]).toEqual([0, 0.5, 1, 0.5])
  })
})

// ---------- Coach ----------
import { ausgelassen, coachHinweise, kraft, leistungsabfall, nochRuhig, stagnation, volumen, type CoachEingabe, type CoachPlan } from '../src/domain/coach'
import type { MuskelStand } from '../src/domain/heatmap'

const C_HEUTE = '2026-12-31'
/** Training mit festen Werten je Übung: [id, kg, wdh, saetze] */
const tk = (tag: string, xs: [string, number, number, number][], x: Partial<TrainingDaten> = {}): TrainingDaten => ({
  id: tag + xs.join(), tag, startedAt: `${tag}T10:00:00.000Z`, name: 'Tag A', minuten: 60, deload: false,
  uebungen: xs.map(([uebungId, gewicht, wdh, n]) => ({ uebungId, name: uebungId, zeit: false, saetze: Array(n).fill({ gewicht, wdh, rir: 0 }) })), ...x,
})
const PLAN: CoachPlan = { tage: [{ name: 'Tag A', uebungen: [{ uebungId: 'bankdruecken', saetze: 3 }, { uebungId: 'kniebeuge', saetze: 3 }, { uebungId: 'latzug', saetze: 3 }] }] }
const stand0 = () => Object.fromEntries(Object.keys(MUSKEL_NAME_ALLE).map((m) => [m, { muskel: m, dieseWoche: 0, schnitt: null, frequenz: null, wochen: 0, bewertung: 'offen' }])) as unknown as Record<string, MuskelStand>
import { MUSKEL_NAME as MUSKEL_NAME_ALLE } from '../src/domain/types'
const ein = (trainings: TrainingDaten[], x: Partial<CoachEingabe> = {}): CoachEingabe => ({
  heute: C_HEUTE, trainings, stand: stand0() as CoachEingabe['stand'], bereiche: BEREICHE, plan: PLAN, block: null, deloadAn: true, verletzungen: [], gemieden: [], ...x,
})
/** Alle 3–4 Tage ein Training über n Tage zurück */
const reihe = (tage: number[], f: (i: number) => [string, number, number, number][], x: (i: number) => Partial<TrainingDaten> = () => ({})) => tage.map((t, i) => tk(plusTage(C_HEUTE, -t), f(i), x(i)))

describe('Coach: Stagnation', () => {
  it('erkennt 3 Wochen ohne höheres geschätztes Maximum und schlägt eine Alternative vor', () => {
    const ts = reihe([40, 33, 26, 19, 12, 5], (i) => [['bankdruecken', 60, i < 2 ? 8 + i : 9, 3]])
    const h = stagnation(ein(ts))
    expect(h).toHaveLength(1)
    expect(h[0]).toMatchObject({ schluessel: 'stagnation:bankdruecken', regel: 'stagnation', quelle: 'praxisregel' })
    expect(h[0].aktion).toMatchObject({ art: 'tausch', uebungId: 'bankdruecken' })
    expect(h[0].begruendung.join(' ')).toContain('Praxisregel')
  })
  it('keine Stagnation bei Steigerung, zu wenigen Trainings oder Übung nicht im Plan', () => {
    expect(stagnation(ein(reihe([40, 33, 26, 19, 12, 5], (i) => [['bankdruecken', 60, 6 + i, 3]])))).toEqual([])
    expect(stagnation(ein(reihe([26, 12, 5], () => [['bankdruecken', 60, 8, 3]])))).toEqual([])
    expect(stagnation(ein(reihe([40, 33, 26, 19, 12, 5], () => [['kh_curl', 12, 8, 3]])))).toEqual([])
  })
})

describe('Coach: Leistungsabfall und Deload', () => {
  const xs = (kg: number): [string, number, number, number][] => [['bankdruecken', kg, 8, 3], ['kniebeuge', kg + 20, 8, 3], ['latzug', kg - 5, 8, 3]]
  it('schlägt Deload vor, wenn mehrere Übungen in 2 von 3 Trainings schwächer sind', () => {
    const ts = reihe([14, 10, 7, 3], (i) => xs([70, 66, 62, 60][i]))
    const h = leistungsabfall(ein(ts, { block: { phase: 'aufbau', woche: 3, aufbauWochen: 6, deloadMontag: '2027-01-18', wochenBisDeload: 3 } }))
    expect(h).toHaveLength(1)
    expect(h[0]).toMatchObject({ regel: 'deload', quelle: 'grandou2020', aktion: { art: 'deload' } })
    // Ohne Deload-Wochen im Profil nur als Hinweis ohne Planänderung
    expect(leistungsabfall(ein(ts, { deloadAn: false }))[0].aktion).toBeNull()
  })
  it('kein Deload-Vorschlag bei gleichbleibender Leistung, in einer Deload-Woche oder kurz nach einer', () => {
    expect(leistungsabfall(ein(reihe([14, 10, 7, 3], () => xs(70))))).toEqual([])
    expect(leistungsabfall(ein(reihe([14, 10, 7, 3], (i) => xs([70, 69, 70, 69][i]))))).toEqual([])
    const fallend = reihe([14, 10, 7, 3], (i) => xs([70, 66, 62, 60][i]))
    expect(leistungsabfall(ein(fallend, { block: { phase: 'deload', woche: 6, aufbauWochen: 6, deloadMontag: '2026-12-28', wochenBisDeload: 0 } }))).toEqual([])
    expect(leistungsabfall(ein([tk(plusTage(C_HEUTE, -16), xs(40), { deload: true }), ...fallend]))).toEqual([])
  })
})

describe('Coach: Kraftentwicklung', () => {
  it('meldet den größten Anstieg einer Grundübung ab 5 %', () => {
    const ts = reihe([35, 21, 7], (i) => [['bankdruecken', [60, 62.5, 65][i], 8, 3], ['kniebeuge', 100, 8, 3]])
    expect(kraft(ein(ts))[0]).toMatchObject({ schluessel: 'kraft:bankdruecken', positiv: true, aktion: null })
  })
  it('nichts bei weniger als 5 % oder bei Isolationsübungen', () => {
    expect(kraft(ein(reihe([35, 21, 7], (i) => [['bankdruecken', [60, 61, 62][i], 8, 3]])))).toEqual([])
    expect(kraft(ein(reihe([35, 21, 7], (i) => [['kh_curl', [10, 12, 14][i], 8, 3]]), { plan: { tage: [{ name: 'A', uebungen: [{ uebungId: 'kh_curl', saetze: 3 }] }] } }))).toEqual([])
  })
})

describe('Coach: Alternativübung', () => {
  it('schlägt einen dauerhaften Tausch vor, wenn eine Übung oft ausgelassen wird', () => {
    const ts = reihe([10, 6, 2], (i) => (i === 0 ? [['latzug', 50, 10, 3]] : [['kniebeuge', 100, 8, 3]]), (i) => (i === 0 ? {} : { ausgelassen: ['latzug'] }))
    const h = ausgelassen(ein(ts))
    expect(h).toHaveLength(1)
    expect(h[0].aktion).toMatchObject({ art: 'tausch', uebungId: 'latzug' })
    expect((h[0].aktion as { neuId: string }).neuId).not.toBe('latzug')
  })
  it('nicht bei einmal ausgelassen oder gemiedener Alternative ohne Ersatz', () => {
    const ts = reihe([10, 6, 2], (i) => (i === 2 ? [] : [['latzug', 50, 10, 3]]), (i) => (i === 2 ? { ausgelassen: ['latzug'] } : {}))
    expect(ausgelassen(ein(ts))).toEqual([])
  })
})

describe('Coach: Volumen je Muskel', () => {
  const mit = (m: string, s: Partial<MuskelStand>) => { const x = stand0(); x[m] = { ...x[m], schnitt: 4, wochen: 3, ...s } as MuskelStand; return x as CoachEingabe['stand'] }
  it('zu wenig: Plan zu knapp, Sätze werden ergänzt', () => {
    const h = volumen(ein([], { stand: mit('brust', { bewertung: 'unter' }) }))
    expect(h).toHaveLength(1)
    expect(h[0]).toMatchObject({ schluessel: 'zu_wenig:brust', quelle: 'bazvalle2022' })
    const a = h[0].aktion as Extract<CoachEingabe['plan'], null> | { art: 'saetze'; aenderungen: { uebungId: string; von: number; nach: number }[] }
    expect(a).toMatchObject({ art: 'saetze', aenderungen: [{ uebungId: 'bankdruecken', von: 3, nach: 5 }] })
  })
  it('zu wenig, obwohl der Plan reicht: nur Hinweis, keine Planänderung', () => {
    const plan: CoachPlan = { tage: [{ name: 'A', uebungen: [{ uebungId: 'bankdruecken', saetze: 4 }, { uebungId: 'kh_bankdruecken', saetze: 4 }] }] }
    const h = volumen(ein([], { plan, stand: mit('brust', { bewertung: 'unter' }) }))
    expect(h[0].aktion).toBeNull()
    expect(h[0].text).toContain('Der Plan passt')
  })
  it('zu viel: Sätze werden reduziert, nie unter 2', () => {
    const plan: CoachPlan = { tage: [{ name: 'A', uebungen: [{ uebungId: 'bankdruecken', saetze: 5 }, { uebungId: 'kh_bankdruecken', saetze: 5 }] }, { name: 'B', uebungen: [{ uebungId: 'bankdruecken', saetze: 5 }, { uebungId: 'kh_bankdruecken', saetze: 5 }] }] }
    const h = volumen(ein([], { plan, stand: mit('brust', { schnitt: 20, bewertung: 'ueber' }) }))
    const a = h[0].aktion as { art: 'saetze'; aenderungen: { nach: number }[] }
    expect(h[0].regel).toBe('zu_viel')
    expect(a.art).toBe('saetze')
    expect(a.aenderungen.every((x) => x.nach >= 2)).toBe(true)
  })
  it('nichts, wenn der Muskel im Bereich liegt, noch Daten fehlen oder er kein Ziel hat', () => {
    for (const bewertung of ['im', 'offen', 'neutral'] as const) expect(volumen(ein([], { stand: mit('brust', { bewertung }) }))).toEqual([])
  })
})

describe('Coach: Ablauf', () => {
  it('sortiert nach Wichtigkeit und hält beantwortete Hinweise 3 Wochen zurück', () => {
    const ts = reihe([14, 10, 7, 3], (i) => [['bankdruecken', [70, 66, 62, 60][i], 8, 3], ['kniebeuge', [90, 86, 82, 80][i], 8, 3]])
    expect(coachHinweise(ein(ts))[0].regel).toBe('deload')
    const alt = [{ schluessel: 'deload', status: 'abgelehnt' as const, beantwortetAt: `${plusTage(C_HEUTE, -10)}T10:00:00.000Z` }]
    expect(nochRuhig('deload', alt, C_HEUTE)).toBe(true)
    expect(nochRuhig('deload', alt, plusTage(C_HEUTE, 12))).toBe(false)
    expect(nochRuhig('deload', [{ ...alt[0], status: 'offen' as const }], C_HEUTE)).toBe(false)
  })
})
