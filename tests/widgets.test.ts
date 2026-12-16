import { describe, expect, it } from 'vitest'
import { STANDARD_EINSTELLUNGEN } from '../src/db/repo'
import { TABELLEN } from '../src/db/schema'
import { umsortiert, WIDGETS, zielplatz } from '../src/domain/widgets'

describe('Dashboard bearbeiten', () => {
  const karten = [{ oben: 0, hoehe: 200 }, { oben: 216, hoehe: 100 }, { oben: 332, hoehe: 100 }]
  it('sortiert um, ohne das Original zu ändern', () => {
    const l = ['a', 'b', 'c']
    expect(umsortiert(l, 0, 2)).toEqual(['b', 'c', 'a'])
    expect(umsortiert(l, 2, 0)).toEqual(['c', 'a', 'b'])
    expect(umsortiert(l, 1, 9)).toEqual(['a', 'c', 'b'])
    expect(l).toEqual(['a', 'b', 'c'])
  })
  it('findet den neuen Platz auch bei verschieden hohen Karten', () => {
    expect(zielplatz(karten, 0, 0)).toBe(0)
    expect(zielplatz(karten, 0, 60)).toBe(0)
    expect(zielplatz(karten, 0, 80)).toBe(1)
    expect(zielplatz(karten, 0, 900)).toBe(2)
    expect(zielplatz(karten, 2, -70)).toBe(1)
    expect(zielplatz(karten, 2, -900)).toBe(0)
  })
  it('Einstellung: Standard zeigt alles, alte Backups bekommen den Standard, Unsinn wird abgelehnt', () => {
    const zeile = { ...STANDARD_EINSTELLUNGEN, id: 'einstellungen', createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() }
    const { dashboard, ...alt } = zeile
    expect(dashboard).toEqual([...WIDGETS])
    expect(TABELLEN.settings.parse(alt)).toMatchObject({ dashboard: [...WIDGETS] })
    expect(TABELLEN.settings.safeParse({ ...zeile, dashboard: [] }).success).toBe(true)
    expect(TABELLEN.settings.safeParse({ ...zeile, dashboard: ['ziel', 'ziel'] }).success).toBe(false)
    expect(TABELLEN.settings.safeParse({ ...zeile, dashboard: ['x'] }).success).toBe(false)
  })
})
