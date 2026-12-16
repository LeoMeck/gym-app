import { describe, expect, it } from 'vitest'
import { blockInfo, deloadVorgabe } from '../src/domain/deload'
import { montag, plusTage, ausTag } from '../src/domain/datum'
import { e1rm, empfehle, vergleiche, volumen, type Satz } from '../src/domain/progression'
import { bestwerte, neueRekorde } from '../src/domain/rekorde'

const s = (gewicht: number, wdh: number[], rir: number | null = 2): Satz[] => wdh.map((w) => ({ gewicht, wdh: w, rir }))
const ziel = { saetze: 3, wdhMin: 8, wdhMax: 10, rir: 2, pauseSek: 120 }

describe('Progressive Overload', () => {
  it('erkennt 60 kg 10/9/8 → 10/10/9 als Verbesserung', () => {
    expect(vergleiche(s(60, [10, 9, 8]), s(60, [10, 10, 9]))).toEqual({ trend: 'besser', text: '+2 Wdh. bei gleichem Gewicht' })
  })
  it('steigert dabei noch nicht, weil nicht alle Sätze am oberen Ende sind', () => {
    const e = empfehle([{ saetze: s(60, [10, 10, 9]) }], ziel, 2.5)
    expect(e.art).toBe('halten')
    expect(e.vorschlagKg).toBeNull()
    expect(e.gewicht).toBe(60)
  })
  it('schlägt bei 10/10/10 die nächste Stufe vor, belegt aber das alte Gewicht vor', () => {
    const e = empfehle([{ saetze: s(60, [10, 10, 10]) }], ziel, 2.5)
    expect(e).toMatchObject({ art: 'steigern', vorschlagKg: 62.5, gewicht: 60 })
    expect(e.grund).toContain('62,5')
  })
  it.each([
    ['zu wenige Sätze', { saetze: s(60, [10, 10]) }],
    ['unter dem Bereich', { saetze: s(60, [10, 10, 7]) }],
    ['gemischte Gewichte', { saetze: [...s(60, [10, 10]), ...s(55, [10])] }],
    ['unsaubere Technik', { saetze: s(60, [10, 10, 10]), technik: 'unsauber' as const }],
  ])('keine Steigerung: %s', (_, l) => expect(empfehle([l], ziel, 2.5).vorschlagKg).toBeNull())
  it('schlägt nach zwei zu schweren Trainings weniger Gewicht vor', () => {
    expect(empfehle([{ saetze: s(60, [7, 6, 6]) }], ziel, 2.5).vorschlagKg).toBeNull()
    expect(empfehle([{ saetze: s(60, [7, 6, 6]) }, { saetze: s(60, [7, 7, 6]) }], ziel, 2.5)).toMatchObject({ art: 'senken', vorschlagKg: 57.5 })
  })
  it('Deload: weniger Gewicht, keine Steigerung; danach zählen die normalen Werte', () => {
    const v = [{ saetze: s(60, [10, 10, 10]) }]
    expect(empfehle(v, deloadVorgabe(ziel), 2.5, { deload: true })).toMatchObject({ art: 'deload', gewicht: 52.5, vorschlagKg: null })
    expect(empfehle([{ saetze: s(52.5, [8, 8]), deload: true }, ...v], ziel, 2.5)).toMatchObject({ art: 'steigern', gewicht: 60 })
  })
  it.each([null, 0, 1, 3])('RIR %s spielt für die Steigerung keine Rolle mehr', (rir) => {
    expect(empfehle([{ saetze: s(60, [10, 10, 10], rir) }], ziel, 2.5).vorschlagKg).toBe(62.5)
  })
  it('altes Training mit RIR gegen neues ohne: Reserve verzerrt den Vergleich nicht', () => {
    expect(vergleiche(s(60, [10, 10, 10], 2), s(62.5, [10, 10, 10], null))?.trend).toBe('besser')
  })
  it('ohne Verlauf kein erfundenes Gewicht', () => expect(empfehle([], ziel, 2.5).gewicht).toBeNull())
  it('vergleicht unterschiedliche Gewichte und mehr Reserve', () => {
    expect(vergleiche(s(60, [10, 10, 10]), s(62.5, [10, 9, 9]))?.trend).toBe('besser')
    expect(vergleiche(s(60, [10, 10, 10], 1), s(60, [10, 10, 10], 3))?.trend).toBe('besser')
    expect(vergleiche(s(60, [10, 10, 10]), s(60, [9, 9, 9]))?.trend).toBe('schlechter')
  })
})

describe('Volumen und Rekorde', () => {
  it('rechnet Volumen und e1RM', () => {
    expect(volumen(s(60, [10, 9, 8]))).toBe(1620)
    expect(e1rm(60, 10)).toBe(80)
    expect(e1rm(100, 1)).toBe(100)
  })
  it('erster Wert ist Ausgangswert, erst ein höherer Wert ist ein Rekord', () => {
    expect(neueRekorde({}, s(60, [10])).every((r) => r.ausgangswert)).toBe(true)
    expect(neueRekorde({ gewicht: 60, e1rm: 80, volumen: 600 }, s(60, [10]))).toEqual([])
    const r = neueRekorde({ gewicht: 60, e1rm: 80, volumen: 600 }, s(62.5, [10]))
    expect(r.map((x) => x.typ)).toEqual(['gewicht', 'e1rm', 'volumen'])
    expect(r.every((x) => !x.ausgangswert)).toBe(true)
  })
  it('ohne Zusatzgewicht zählen Wiederholungen, über 12 Wdh. kein e1RM', () => {
    expect(bestwerte(s(0, [12, 15]))).toEqual([{ typ: 'wdh', wert: 15, gewicht: 0, wdh: 15 }])
    expect(bestwerte(s(20, [15])).some((r) => r.typ === 'e1rm')).toBe(false)
  })
})

describe('Deload', () => {
  const start = '2026-01-05'
  const plan = { blockStart: start, aufbauWochen: 6, deloadAnpassung: {} as Record<string, 'verschoben' | 'uebersprungen'> }
  const wochen = (n: number) => Array.from({ length: n }, (_, i) => ausTag(plusTage(start, i * 7 + 2)))
  const am = (woche: number) => ausTag(plusTage(start, woche * 7 + 1))
  it('Woche 1: Deload in 6 Wochen', () => expect(blockInfo(plan, [], am(0))).toMatchObject({ phase: 'aufbau', woche: 1, wochenBisDeload: 6, deloadMontag: plusTage(start, 42) }))
  it('Woche 6 kündigt an, Woche 7 ist Deload, Woche 8 beginnt neu', () => {
    expect(blockInfo(plan, wochen(5), am(5))).toMatchObject({ woche: 6, wochenBisDeload: 1 })
    expect(blockInfo(plan, wochen(6), am(6)).phase).toBe('deload')
    expect(blockInfo(plan, wochen(7), am(7))).toMatchObject({ phase: 'aufbau', woche: 1 })
  })
  it('verschieben und überspringen', () => {
    const w7 = plusTage(start, 42)
    const v = { ...plan, deloadAnpassung: { [w7]: 'verschoben' as const } }
    expect(blockInfo(v, wochen(5), am(5)).wochenBisDeload).toBe(2)
    expect(blockInfo(v, wochen(6), am(6))).toMatchObject({ phase: 'aufbau', wochenBisDeload: 1 })
    expect(blockInfo(v, wochen(7), am(7)).phase).toBe('deload')
    const u = { ...plan, deloadAnpassung: { [w7]: 'uebersprungen' as const } }
    expect(blockInfo(u, wochen(5), am(5)).wochenBisDeload).toBe(7)
    expect(blockInfo(u, wochen(6), am(6))).toMatchObject({ phase: 'aufbau', woche: 1, wochenBisDeload: 6 })
  })
  it('eine Woche ohne Training startet den Block neu', () => {
    expect(blockInfo(plan, wochen(4), am(5))).toMatchObject({ phase: 'aufbau', woche: 1 })
  })
  it('halbiert die Sätze und erhöht den RIR', () => expect(deloadVorgabe({ ...ziel, saetze: 3 })).toMatchObject({ saetze: 2, rir: 4 }))
  it('Wochen stimmen auch bei Zeitumstellung und am Sonntag', () => {
    expect(montag(new Date(2026, 2, 29, 23))).toBe('2026-03-23')
    expect(plusTage('2026-03-23', 7)).toBe('2026-03-30')
  })
})
