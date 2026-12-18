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
