import { expect, it } from 'vitest'
import { verschiebe } from '../src/domain/verschieben'

const plan = (...tage: string[]) => tage.map((t) => ({ name: t, uebungen: [...t].map((uebungId) => ({ uebungId })) }))
const text = (p: ReturnType<typeof plan> | null) => p?.map((t) => t.uebungen.map((u) => u.uebungId).join('')) ?? null

it('verschiebt innerhalb eines Tages, Original bleibt gleich', () => {
  const p = plan('abcd', 'xy')
  expect(text(verschiebe(p, [0, 0], [0, 2]))).toEqual(['bcad', 'xy'])
  expect(text(verschiebe(p, [0, 3], [0, 0]))).toEqual(['dabc', 'xy'])
  expect(text(verschiebe(p, [0, 1], [0, 99]))).toEqual(['acdb', 'xy'])
  expect(text(p)).toEqual(['abcd', 'xy'])
})
it('verschiebt in einen anderen Tag', () => expect(text(verschiebe(plan('abcd', 'xy'), [0, 1], [1, 1]))).toEqual(['acd', 'xby']))
it('verhindert leere Tage, doppelte Übungen und unnötige Änderungen', () => {
  expect(verschiebe(plan('a', 'xy'), [0, 0], [1, 0])).toBeNull()
  expect(verschiebe(plan('ab', 'ax'), [0, 0], [1, 0])).toBeNull()
  expect(verschiebe(plan('ab'), [0, 1], [0, 1])).toBeNull()
  expect(verschiebe(plan('ab'), [0, 0], [0, -1])).toBeNull()
  expect(verschiebe(plan('ab'), [0, 5], [0, 0])).toBeNull()
})
