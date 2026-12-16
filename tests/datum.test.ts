import { expect, it } from 'vitest'
import { gruss } from '../src/domain/datum'

it.each([
  [4, 59, 'Guten Abend'], [5, 0, 'Guten Morgen'], [11, 59, 'Guten Morgen'], [12, 0, 'Guten Tag'],
  [17, 59, 'Guten Tag'], [18, 0, 'Guten Abend'], [23, 59, 'Guten Abend'], [0, 0, 'Guten Abend'],
])('%i:%i Uhr: %s', (h, m, text) => {
  expect(gruss(new Date(2026, 11, 16, h, m))).toBe(text)
})
