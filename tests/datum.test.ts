import { expect, it } from 'vitest'
import { gruss, naechsterTermin } from '../src/domain/datum'

it.each([
  [4, 59, 'Guten Abend'], [5, 0, 'Guten Morgen'], [11, 59, 'Guten Morgen'], [12, 0, 'Guten Tag'],
  [17, 59, 'Guten Tag'], [18, 0, 'Guten Abend'], [23, 59, 'Guten Abend'], [0, 0, 'Guten Abend'],
])('%i:%i Uhr: %s', (h, m, text) => {
  expect(gruss(new Date(2026, 11, 16, h, m))).toBe(text)
})

it('findet den nächsten festen Trainingstag', () => {
  const mi = new Date(2026, 11, 16, 12)
  expect(naechsterTermin([], mi, false)).toBeNull()
  expect(naechsterTermin([0, 2, 4], mi, false)).toBe('2026-12-16')
  expect(naechsterTermin([0, 2, 4], mi, true)).toBe('2026-12-18')
  expect(naechsterTermin([0], mi, false)).toBe('2026-12-21')
  expect(naechsterTermin([2], mi, true)).toBe('2026-12-23')
})
