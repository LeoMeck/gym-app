import { describe, expect, it } from 'vitest'
import { rm10, schaetze10RM } from '../src/domain/rm'

const heute = new Date('2026-12-16T12:00:00Z')
const t = (datum: string, gewicht: number, wdh: number[], x: { rir?: number; deload?: boolean } = {}) => ({ datum: `${datum}T10:00:00Z`, deload: x.deload, saetze: wdh.map((w) => ({ gewicht, wdh: w, rir: x.rir ?? null })) })

describe('Geschätztes 10RM', () => {
  it('10 Wiederholungen bis zum Versagen ergeben genau das Gewicht', () => {
    expect(schaetze10RM(80, 10)).toBe(80)
    expect(schaetze10RM(80, 6)).toBe(72)
    expect(schaetze10RM(80, 14)).toBe(88)
  })
  it('nimmt den besten Satz der letzten zwei Trainings und aktualisiert sich', () => {
    const v = [t('2026-12-14', 60, [10, 9, 8]), t('2026-12-10', 60, [9, 8, 8])]
    expect(rm10(v, heute)).toMatchObject({ kg: 60, sicher: true, grund: null, aus: { gewicht: 60, wdh: 10 } })
    expect(rm10([t('2026-12-16', 62.5, [10]), ...v], heute)?.kg).toBe(62.5)
  })
  it('ein schlechter Tag senkt den Wert nicht, zwei schon', () => {
    const gut = t('2026-12-08', 60, [10]), schlecht = (d: string) => t(d, 60, [8])
    expect(rm10([schlecht('2026-12-12'), gut], heute)?.kg).toBe(60)
    expect(rm10([schlecht('2026-12-15'), schlecht('2026-12-12'), gut], heute)?.kg).toBe(57)
  })
  it('ohne brauchbare Daten kein Wert', () => {
    expect(rm10([], heute)).toBeNull()
    expect(rm10([t('2026-12-14', 0, [12])], heute)).toBeNull()
    expect(rm10([t('2026-12-14', 40, [30, 1])], heute)).toBeNull()
    expect(rm10([t('2026-12-14', 40, [10], { deload: true })], heute)).toBeNull()
  })
  it.each([
    ['ein Training', [t('2026-12-14', 60, [10])]],
    ['lange her', [t('2026-10-01', 60, [10]), t('2026-09-28', 60, [10])]],
    ['sehr schwere Sätze', [t('2026-12-14', 100, [3]), t('2026-12-10', 100, [3])]],
    ['stark unterschiedlich', [t('2026-12-14', 40, [10]), t('2026-12-10', 60, [10])]],
  ])('kennzeichnet unsichere Werte: %s', (_, v) => {
    const r = rm10(v, heute)!
    expect(r.sicher).toBe(false)
    expect(r.grund).toBeTruthy()
  })
  it('rechnet alte Sätze mit RIR hoch', () => expect(rm10([t('2026-12-14', 60, [8], { rir: 2 })], heute)?.kg).toBe(60))
})
