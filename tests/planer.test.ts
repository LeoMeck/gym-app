import { describe, expect, it } from 'vitest'
import { GERAET_NAME, STANDARD_GERAETE } from '../src/data/geraete'
import { ALLE_SPLITS, SPLITS } from '../src/data/splits'
import { UEBUNG, UEBUNGEN } from '../src/data/uebungen'
import { QUELLE } from '../src/data/quellen'
import { alternativen, erstellePlan, frequenz, planVarianten, sperrgrund, tagMinuten, wochenVolumen, type PlanEingabe } from '../src/domain/planer'
import { MUSKELN, REGIONEN, type Level, type Muskel, type Prioritaet } from '../src/domain/types'

const prio = (p: Partial<Record<Muskel, Prioritaet>> = {}) => ({ ...Object.fromEntries(MUSKELN.map((m) => [m, 'normal'])), ...p }) as Record<Muskel, Prioritaet>
const eingabe = (x: Partial<PlanEingabe> = {}): PlanEingabe => ({
  level: 'fortgeschritten', ziele: ['muskelaufbau'], minuten: 75, geraete: STANDARD_GERAETE, prioritaeten: prio(),
  verletzungen: [], gemieden: [], bevorzugt: [], erfahrungMaschinen: 'viel', erfahrungFrei: 'etwas', ...x,
})
const alleIds = (p: { tage: { uebungen: { uebungId: string }[] }[] }) => p.tage.flatMap((t) => t.uebungen.map((u) => u.uebungId))

describe('Daten', () => {
  it('Übungen sind eindeutig, vollständig und nutzen bekannte Geräte', () => {
    expect(new Set(UEBUNGEN.map((u) => u.id)).size).toBe(UEBUNGEN.length)
    for (const u of UEBUNGEN) {
      expect(u.primaer.length, u.id).toBeGreaterThan(0)
      expect(u.ausfuehrung.length, u.id).toBeGreaterThan(1)
      expect(u.fehler.length, u.id).toBeGreaterThan(0)
      u.geraete.forEach((g) => expect(GERAET_NAME[g], `${u.id}: ${g}`).toBeTruthy())
      u.belastet.forEach((r) => expect(REGIONEN).toContain(r))
    }
  })
  it('Splits nennen nur vorhandene Quellen und treffen jeden Muskel', () => {
    for (const s of ALLE_SPLITS) {
      s.quellen.forEach((q) => expect(QUELLE[q], q).toBeTruthy())
      MUSKELN.forEach((m) => expect(s.tage.some((t) => t.muskeln.includes(m)), `${s.id} ${m}`).toBe(true))
    }
  })
})

describe('Plan-Erstellung', () => {
  for (const tage of [2, 3, 4, 5, 6]) for (const level of ['anfaenger', 'fortgeschritten', 'erfahren'] as Level[]) {
    it(`${tage} Tage, ${level}: mehrere Varianten, Zeitlimit eingehalten, kein leerer Tag`, () => {
      for (const minuten of [45, 60, 90]) {
        const v = planVarianten(tage, eingabe({ level, minuten }))
        expect(v.length).toBeGreaterThanOrEqual(2)
        for (const p of v) {
          expect(p.tage).toHaveLength(tage)
          for (const t of p.tage) {
            expect(t.uebungen.length, `${p.splitId} ${t.name}`).toBeGreaterThan(0)
            expect(tagMinuten(t.uebungen)).toBeLessThanOrEqual(minuten)
            expect(new Set(t.uebungen.map((u) => u.uebungId)).size).toBe(t.uebungen.length)
            t.uebungen.forEach((u) => { expect(u.saetze).toBeGreaterThanOrEqual(2); expect(u.saetze).toBeLessThanOrEqual(4) })
          }
        }
      }
    })
  }
  it('erreicht bei 4 Tagen und 75 Minuten die Wochenziele der großen Muskeln', () => {
    const p = erstellePlan(SPLITS[4][0], eingabe())
    const v = wochenVolumen(p.tage)
    for (const m of ['brust', 'ruecken', 'quadrizeps', 'beinbeuger'] as Muskel[]) expect(v[m], m).toBeGreaterThanOrEqual(p.ziel[m] * 0.8)
    expect(frequenz(p.tage).brust).toBe(2)
  })
  it('Beispiel: Ganzkörper mit Priorität auf Arme und Schultern', () => {
    const normal = erstellePlan(SPLITS[3][0], eingabe())
    const p = erstellePlan(SPLITS[3][0], eingabe({ prioritaeten: prio({ bizeps: 'prioritaet', trizeps: 'prioritaet', schultern: 'prioritaet' }) }))
    const a = wochenVolumen(normal.tage)
    const b = wochenVolumen(p.tage)
    for (const m of ['bizeps', 'trizeps', 'schultern'] as Muskel[]) {
      expect(b[m], m).toBeGreaterThan(a[m])
      expect(b[m], m).toBeGreaterThanOrEqual(p.ziel[m] * 0.75)
      // Bei knapper Zeit werden priorisierte Muskeln besser versorgt als alle übrigen
      for (const n of ['brust', 'ruecken', 'quadrizeps', 'beinbeuger', 'waden'] as Muskel[]) expect(b[m] / p.ziel[m]).toBeGreaterThan(b[n] / p.ziel[n])
    }
    // Priorisierte Übungen stehen in jeder Einheit in der vorderen Hälfte
    for (const t of p.tage) {
      const i = t.uebungen.findIndex((x) => UEBUNG[x.uebungId].primaer.some((m) => ['bizeps', 'trizeps', 'schultern'].includes(m)))
      expect(i).toBeGreaterThanOrEqual(0)
      expect(i).toBeLessThanOrEqual(1)
    }
  })
  it('„weniger“ senkt das direkte Volumen', () => {
    const direkt = (p: ReturnType<typeof erstellePlan>) => p.tage.flatMap((t) => t.uebungen).filter((x) => UEBUNG[x.uebungId].primaer.includes('quadrizeps')).reduce((n, x) => n + x.saetze, 0)
    expect(direkt(erstellePlan(SPLITS[4][0], eingabe({ prioritaeten: prio({ quadrizeps: 'weniger' }) })))).toBeLessThan(direkt(erstellePlan(SPLITS[4][0], eingabe())))
  })
  it('Verletzungen: belastende Übungen fehlen und der Ersatz wird genannt', () => {
    for (const region of REGIONEN) for (const s of ALLE_SPLITS) {
      const p = erstellePlan(s, eingabe({ verletzungen: [region] }))
      alleIds(p).forEach((id) => expect(UEBUNG[id].belastet, `${s.id} ${id}`).not.toContain(region))
    }
    const p = erstellePlan(SPLITS[4][0], eingabe({ verletzungen: ['schulter'] }))
    const e = p.ersetzt.find((x) => x.von === 'bankdruecken')
    expect(e?.nach).toBe('brustpresse')
    expect(e?.grund).toContain('Schulter')
  })
  it('Zeitlimit: warnt, wenn die Zeit nicht reicht', () => {
    const p = erstellePlan(SPLITS[2][0], eingabe({ level: 'erfahren', minuten: 30 }))
    expect(p.hinweise.some((h) => h.typ === 'warnung' && h.text.includes('30 Minuten'))).toBe(true)
  })
  it('nutzt nur vorhandene Geräte, auch ganz ohne', () => {
    for (const geraete of [['kurzhanteln', 'bank'], ['kabelzug', 'latzug'], []]) {
      const p = erstellePlan(SPLITS[3][0], eingabe({ geraete }))
      alleIds(p).forEach((id) => UEBUNG[id].geraete.forEach((g) => expect(geraete).toContain(g)))
      expect(alleIds(p).length).toBeGreaterThan(0)
    }
  })
  it('gemiedene Übungen fehlen, bevorzugte kommen vor', () => {
    const p = erstellePlan(SPLITS[4][0], eingabe({ gemieden: ['bankdruecken'], bevorzugt: ['butterfly', 'hammercurl', 'face_pull'] }))
    expect(alleIds(p)).not.toContain('bankdruecken')
    for (const id of ['butterfly', 'hammercurl', 'face_pull']) expect(alleIds(p)).toContain(id)
  })
  it('Maximalkraft: schwere Langhantelübung zuerst', () => {
    const p = erstellePlan(SPLITS[4][0], eingabe({ ziele: ['maximalkraft'], erfahrungFrei: 'viel' }))
    const x = p.tage[0].uebungen[0]
    expect(UEBUNG[x.uebungId].art).toBe('langhantel')
    expect(x.wdhMax).toBe(6)
  })
  it('Anfänger bekommen keine anspruchsvollen Übungen', () => {
    for (const s of ALLE_SPLITS) alleIds(erstellePlan(s, eingabe({ level: 'anfaenger', erfahrungFrei: 'keine' }))).forEach((id) => expect(UEBUNG[id].schwierigkeit, id).toBeLessThan(3))
  })
  it('Alternativen: gleiches Muster zuerst, gesperrte fehlen', () => {
    const k = { geraete: STANDARD_GERAETE, verletzungen: ['schulter' as const], gemieden: [] }
    const a = alternativen('bankdruecken', k)
    expect(a[0].id).toBe('brustpresse')
    a.forEach((u) => expect(sperrgrund(u, k)).toBeNull())
  })
})
