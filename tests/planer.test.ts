import { describe, expect, it } from 'vitest'
import { GERAET_NAME, STANDARD_GERAETE } from '../src/data/geraete'
import { ALLE_SPLITS, SPLITS } from '../src/data/splits'
import { UEBUNG, UEBUNGEN } from '../src/data/uebungen'
import { QUELLE } from '../src/data/quellen'
import { alternativen, bewerte, erstellePlan, frequenz, planVarianten, sperrgrund, tagMinuten, wochenVolumen, wochenZiel, type PlanEingabe } from '../src/domain/planer'
import { passtZurSuche } from '../src/ui/uebung'
import { MUSKELN, REGIONEN, type Level, type Muskel, type Prioritaet } from '../src/domain/types'

const prio = (p: Partial<Record<Muskel, Prioritaet>> = {}) => ({ ...Object.fromEntries(MUSKELN.map((m) => [m, 'normal'])), ...p }) as Record<Muskel, Prioritaet>
const eingabe = (x: Partial<PlanEingabe> = {}): PlanEingabe => ({
  level: 'fortgeschritten', ziele: ['muskelaufbau'], minuten: 75, prioritaeten: prio(),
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
    for (const m of ['brust', 'ruecken', 'quadrizeps', 'beinbeuger'] as Muskel[]) expect(v[m], m).toBeGreaterThanOrEqual(p.ziel[m].min)
    expect(frequenz(p.tage).brust).toBe(2)
  })
  it('Beispiel: Ganzkörper mit Priorität auf Arme und Schultern', () => {
    const normal = erstellePlan(SPLITS[3][0], eingabe())
    const p = erstellePlan(SPLITS[3][0], eingabe({ prioritaeten: prio({ bizeps: 'prioritaet', trizeps: 'prioritaet', schultern: 'prioritaet' }) }))
    const a = wochenVolumen(normal.tage)
    const b = wochenVolumen(p.tage)
    for (const m of ['bizeps', 'trizeps', 'schultern'] as Muskel[]) {
      expect(b[m], m).toBeGreaterThan(a[m])
      expect(b[m], m).toBeGreaterThanOrEqual(p.ziel[m].min)
      // Bei knapper Zeit werden priorisierte Muskeln besser versorgt als alle übrigen
      for (const n of ['brust', 'ruecken', 'quadrizeps', 'beinbeuger', 'waden'] as Muskel[]) expect(b[m] / p.ziel[m].ziel).toBeGreaterThan(b[n] / p.ziel[n].ziel)
    }
    // Priorisierte Übungen stehen in jeder Einheit in der vorderen Hälfte
    for (const t of p.tage) {
      const i = t.uebungen.findIndex((x) => UEBUNG[x.uebungId].primaer.some((m) => ['bizeps', 'trizeps', 'schultern'].includes(m)))
      expect(i).toBeGreaterThanOrEqual(0)
      expect(i).toBeLessThanOrEqual(1)
    }
  })
  it('Erhaltung senkt das direkte Volumen', () => {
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
  it('Zeitlimit: sagt, wenn die Zeit nicht für das übliche Volumen reicht', () => {
    const p = erstellePlan(SPLITS[2][0], eingabe({ level: 'erfahren', minuten: 30 }))
    expect(p.hinweise.some((h) => h.text.includes('30 Minuten'))).toBe(true)
  })
  it('Vorschläge nutzen Geräte, die in den meisten Gyms stehen', () => {
    for (const s of ALLE_SPLITS) alleIds(erstellePlan(s, eingabe())).forEach((id) => UEBUNG[id].geraete.forEach((g) => expect(STANDARD_GERAETE, id).toContain(g)))
  })
  it('ausgeschlossene Muskeln bekommen keine gezielten Übungen', () => {
    for (const m of MUSKELN) for (const s of ALLE_SPLITS) {
      const p = erstellePlan(s, eingabe({ prioritaeten: prio({ [m]: 'aus' }) }))
      p.tage.forEach((t) => expect(t.uebungen.length, `${s.id} ohne ${m}`).toBeGreaterThan(0))
      // Übungen, die nur diesen Muskel treffen, kommen nie vor
      alleIds(p).forEach((id) => expect(UEBUNG[id].primaer.every((x) => x === m), `${id} trotz ausgeschlossen: ${m}`).toBe(false))
      expect(p.ziel[m]).toMatchObject({ min: 0, ziel: 0 })
      expect(p.hinweise.some((h) => h.text.startsWith('Ohne Training'))).toBe(false)
    }
  })
  it('entfällt ein Tag durch Ausschlüsse, bleibt kein leerer Tag übrig', () => {
    const beine = prio({ quadrizeps: 'aus', beinbeuger: 'aus', gesaess: 'aus', waden: 'aus', bauch: 'aus' })
    for (const n of [2, 3, 4, 5, 6]) {
      const v = planVarianten(n, eingabe({ prioritaeten: beine }))
      expect(v.length).toBeGreaterThan(0)
      v.forEach((p) => p.tage.forEach((t) => expect(t.uebungen.length, `${p.splitId} ${t.name}`).toBeGreaterThan(0)))
    }
    expect(planVarianten(3, eingabe({ prioritaeten: Object.fromEntries(MUSKELN.map((m) => [m, 'aus'])) as Record<Muskel, Prioritaet> }))).toEqual([])
  })
  it('Zielbereiche richten sich nach Level, Priorität, Ziel und Zeit', () => {
    const z = (x: Partial<PlanEingabe>, tage = 4) => wochenZiel(eingabe({ minuten: 120, ...x }), tage).brust
    expect(z({})).toEqual({ min: 8, ziel: 12, max: 18, prio: 'normal' })
    expect(z({ level: 'anfaenger' }).ziel).toBeLessThan(z({}).ziel)
    expect(z({ level: 'erfahren' }).ziel).toBeGreaterThan(z({}).ziel)
    expect(z({ prioritaeten: prio({ brust: 'prioritaet' }) }).min).toBeGreaterThan(z({}).min)
    expect(z({ prioritaeten: prio({ brust: 'weniger' }) }).max).toBeLessThan(z({}).ziel)
    expect(z({ ziele: ['fitness'] }).ziel).toBe(9)
    expect(z({ minuten: 45 }, 3)).toMatchObject({ min: 4, ziel: 12, max: 18 })
  })
  it('bewertet Wochensätze nach dem Bereich', () => {
    const b = { min: 8, ziel: 12, max: 16, prio: 'normal' as const }
    expect([7.5, 8, 16, 16.5].map((n) => bewerte(n, b))).toEqual(['unter', 'im', 'im', 'ueber'])
    expect(bewerte(20, { ...b, prio: 'weniger' })).toBe('neutral')
    expect(bewerte(3, { min: 0, ziel: 0, max: 0, prio: 'aus' })).toBe('neutral')
  })
  it('warnt weiter, wenn die Zeit für ein sinnvolles Minimum fehlt', () => {
    expect(planVarianten(2, eingabe({ level: 'erfahren', minuten: 45 })).every((p) => p.hinweise.some((h) => h.typ === 'warnung'))).toBe(true)
  })
  it('ein üblicher Plan kommt ohne Warnung aus', () => {
    for (const level of ['anfaenger', 'fortgeschritten', 'erfahren'] as Level[]) for (const minuten of [45, 60, 75, 90]) for (const tage of [2, 3, 4, 5, 6]) {
      if (tage * minuten < 150) continue // Dann reicht die Zeit wirklich nicht, siehe nächster Test
      const v = planVarianten(tage, eingabe({ level, minuten }))
      v.forEach((p) => { const vol = wochenVolumen(p.tage); MUSKELN.forEach((m) => expect(bewerte(vol[m], p.ziel[m]), `${p.splitId} ${m} ${vol[m]}`).not.toBe('ueber')) })
      expect(v.some((p) => !p.hinweise.some((h) => h.typ === 'warnung')), `${level} ${tage}×${minuten}: ${v.map((p) => p.hinweise.map((h) => h.text).join(' ')).join(' | ')}`).toBe(true)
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
  it('Tauschen schlägt nur vor, was denselben Muskel ähnlich belastet', () => {
    const k = { verletzungen: [], gemieden: [] }
    const ids = (id: string) => alternativen(id, k).map((u) => u.id)
    expect(ids('butterfly')).toContain('bankdruecken')
    for (const id of ['kreuzheben', 'kniebeuge', 'latzug', 'trizeps_seil']) expect(ids('butterfly')).not.toContain(id)
    expect(ids('sz_curl')).toEqual(expect.arrayContaining(['preacher_maschine', 'preacher_kh', 'scott_curl']))
    expect(ids('reverse_butterfly')).not.toContain('schulterpresse')
    expect(ids('beinbeuger_sitzend')).not.toContain('kreuzheben')
    for (const u of UEBUNGEN) {
      expect(alternativen(u.id, k).length, u.id).toBeGreaterThan(1)
      alternativen(u.id, k).forEach((a) => expect(a.primaer, `${u.id} → ${a.id}`).toContain(u.primaer[0]))
    }
  })
  it('Suche findet Namen, Muskeln und Geräte, auch ohne Umlaute', () => {
    const finde = (q: string) => UEBUNGEN.filter((u) => passtZurSuche(u, q)).map((u) => u.id)
    expect(finde('preacher')).toEqual(expect.arrayContaining(['scott_curl', 'preacher_maschine', 'preacher_kh', 'preacher_kabel']))
    expect(finde('Curls Maschine')).toContain('preacher_maschine')
    expect(finde('bankdruecken')).toContain('bankdruecken')
    expect(finde('Bankdrücken')).toContain('bankdruecken')
    expect(finde('t-bar')).toContain('tbar_rudern')
    expect(finde('xyz')).toEqual([])
  })
  it('Alternativen: gleiches Muster zuerst, gesperrte fehlen', () => {
    const k = { verletzungen: ['schulter' as const], gemieden: [] }
    const a = alternativen('bankdruecken', k)
    expect(a[0].id).toBe('brustpresse')
    a.forEach((u) => expect(sperrgrund(u, k)).toBeNull())
  })
})
