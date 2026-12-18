import { describe, expect, it } from 'vitest'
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
