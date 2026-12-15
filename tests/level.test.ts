import { expect, it } from 'vitest'
import { levelVorschlag } from '../src/domain/level'

it.each([
  [0, 'selten', 0, 'anfaenger'],
  [5, 'regelmaessig', 0, 'anfaenger'],
  [6, 'regelmaessig', 0, 'fortgeschritten'],
  [14, 'meist', 0, 'fortgeschritten'],
  [24, 'selten', 0, 'fortgeschritten'],
  [24, 'regelmaessig', 0, 'erfahren'],
  [24, 'regelmaessig', 6, 'fortgeschritten'],
  [3, 'regelmaessig', 12, 'anfaenger'],
] as const)('%i Monate, %s, %i Monate Pause: %s', (trainingsMonate, regelmaessigkeit, pauseMonate, level) => {
  expect(levelVorschlag({ trainingsMonate, regelmaessigkeit, pauseMonate })).toBe(level)
})
