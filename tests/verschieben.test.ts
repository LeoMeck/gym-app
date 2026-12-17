import { expect, it } from 'vitest'
import { verschiebe } from '../src/domain/verschieben'

const plan = (...tage: string[]) => tage.map((t) => ({ name: t, uebungen: [...t].map((uebungId) => ({ uebungId })) }))
const text = (p: ReturnType<typeof plan> | null) => p?.map((t) => t.uebungen.map((u) => u.uebungId).join('')) ?? null

it('verschiebt innerhalb eines Tages, Original bleibt gleich', () => {
  const p = plan('abcd', 'xy')
  expect(text(verschiebe(p, 0, 0, 2))).toEqual(['bcad', 'xy'])
  expect(text(verschiebe(p, 0, 3, 0))).toEqual(['dabc', 'xy'])
  expect(text(p)).toEqual(['abcd', 'xy'])
})
it('bleibt im eigenen Tag, auch wenn weit darüber hinaus gezogen wird', () => {
  expect(text(verschiebe(plan('abcd', 'xy'), 0, 1, 99))).toEqual(['acdb', 'xy'])
  expect(text(verschiebe(plan('abcd', 'xy'), 1, 1, -5))).toEqual(['abcd', 'yx'])
})
it('verhindert unnötige und ungültige Änderungen', () => {
  expect(verschiebe(plan('ab'), 0, 1, 1)).toBeNull()
  expect(verschiebe(plan('ab'), 0, 0, -1)).toBeNull()
  expect(verschiebe(plan('ab'), 0, 5, 0)).toBeNull()
  expect(verschiebe(plan('ab'), 3, 0, 1)).toBeNull()
})
