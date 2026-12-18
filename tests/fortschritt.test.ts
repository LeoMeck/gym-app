import { describe, expect, it } from 'vitest'
import { pruefeKalorien, neueZiele, type AnpassungEingabe } from '../src/domain/anpassung'
import { bestesE1rm, dauerText, hauptuebung, konstanz, kraftTrend, uebungsVerlauf, vergleicheZeitraum, wochenWerte, type TrainingDaten } from '../src/domain/auswertung'
import { erstelleBericht, hatDaten, type BerichtEingabe } from '../src/domain/bericht'
import { plusTage } from '../src/domain/datum'
import { diffText, gewichtSatz, gewichtsReihe, schnitt7, trend, wochenDiff } from '../src/domain/gewicht'

const HEUTE = '2026-12-20' // Sonntag
const reihe = (tage: number, f: (i: number) => number | null, bis = HEUTE) => Array.from({ length: tage }, (_, i) => ({ tag: plusTage(bis, i - tage + 1), kg: f(i)! })).filter((x) => x.kg !== null)

describe('Gewicht: 7-Tage-Schnitt und Trend', () => {
  it('mittelt den Tag und die sechs davor', () => {
    const w = reihe(10, (i) => 80 + i)
    expect(schnitt7(w, HEUTE)).toBeCloseTo(86) // 83 bis 89
  })
  it('braucht drei Einträge und schätzt Lücken nicht', () => {
    const w = [{ tag: plusTage(HEUTE, -6), kg: 80 }, { tag: plusTage(HEUTE, -2), kg: 82 }]
    expect(schnitt7(w, HEUTE)).toBeNull()
    w.push({ tag: HEUTE, kg: 81 })
    expect(schnitt7(w, HEUTE)).toBeCloseTo(81)
    const r = gewichtsReihe(w, plusTage(HEUTE, -6), HEUTE)
    expect(r).toHaveLength(7)
    expect(r.map((x) => x.kg)).toEqual([80, null, null, null, 82, null, 81])
    expect(r[4].schnitt).toBeNull()
  })
  it('Trend stimmt auch mit Lücken und ignoriert Ausreißer', () => {
    const f = (i: number) => 80 + i * 0.05 // 0,35 kg pro Woche
    expect(trend(reihe(21, f), HEUTE, 21)!.proWoche).toBeCloseTo(0.35)
    const luecken = reihe(21, (i) => (i % 3 === 1 ? null : f(i)))
    expect(trend(luecken, HEUTE, 21)).toMatchObject({ eintraege: 14 })
    expect(trend(luecken, HEUTE, 21)!.proWoche).toBeCloseTo(0.35)
    const ausreisser = reihe(21, (i) => (i === 20 ? 90 : i === 2 ? 74 : f(i)))
    expect(Math.abs(trend(ausreisser, HEUTE, 21)!.proWoche - 0.35)).toBeLessThan(0.06)
  })
  it('kein Trend bei zu wenigen oder zu eng liegenden Einträgen', () => {
    expect(trend([], HEUTE, 21)).toBeNull()
    expect(trend(reihe(21, (i) => (i % 5 ? null : 80)), HEUTE, 21)).toBeNull()
    expect(trend(reihe(10, () => 80), HEUTE, 21)).toBeNull()
  })
  it('Sommerzeit verschiebt nichts', () => {
    const w = reihe(21, (i) => 80 + i * 0.1, '2026-04-05')
    expect(trend(w, '2026-04-05', 21)!.proWoche).toBeCloseTo(0.7)
  })
  it('vergleicht zwei Wochen und erklärt den Verlauf', () => {
    expect(wochenDiff(reihe(14, (i) => (i < 7 ? 80 : 81)), HEUTE)).toBeCloseTo(1)
    expect(wochenDiff(reihe(7, () => 80), HEUTE)).toBeNull()
    expect(gewichtSatz([], HEUTE, null)).toContain('Noch kein Gewicht')
    expect(gewichtSatz(reihe(5, () => 80), HEUTE, 'aufbau')).toContain('fehlen noch Einträge')
    expect(gewichtSatz(reihe(28, () => 80), HEUTE, 'halten')).toContain('stabil')
    expect(gewichtSatz(reihe(28, (i) => 80 - i * 0.05), HEUTE, 'abbau')).toMatch(/0,35 kg pro Woche abgenommen.*passt/)
    expect(gewichtSatz(reihe(28, (i) => 80 - i * 0.05), HEUTE, 'aufbau')).toContain('andere Richtung')
    expect([diffText(0.04), diffText(-0.04), diffText(-0.5), diffText(1)]).toEqual(['±0,0', '±0,0', '−0,5', '+1,0'])
  })
})

const s = (gewicht: number, ...wdh: number[]) => wdh.map((w) => ({ gewicht, wdh: w, rir: null }))
const training = (tag: string, saetze = s(60, 10, 10), x: Partial<TrainingDaten> = {}): TrainingDaten =>
  ({ id: tag, tag, startedAt: `${tag}T17:00:00.000Z`, name: 'A', minuten: 60, deload: false, uebungen: [{ uebungId: 'bank', name: 'Bankdrücken', zeit: false, saetze }], ...x })

describe('Training auswerten', () => {
  it('1RM nach Epley, nur bis 12 Wiederholungen', () => {
    expect(bestesE1rm(s(60, 10, 8))).toBe(80)
    expect(bestesE1rm(s(100, 1))).toBe(100)
    expect(bestesE1rm(s(40, 20))).toBeNull()
    expect(bestesE1rm(s(0, 10))).toBeNull()
  })
  it('Verlauf einer Übung', () => {
    const v = uebungsVerlauf([training('2026-12-08', s(62.5, 8)), training('2026-12-01')], 'bank')
    expect(v.map((x) => [x.tag, x.volumen, x.wdh, x.beste])).toEqual([['2026-12-01', 1200, 20, 10], ['2026-12-08', 500, 8, 8]])
    const plank = training('2026-12-01', [], { uebungen: [{ uebungId: 'plank', name: 'Plank', zeit: true, saetze: s(0, 60, 45) }] })
    expect(uebungsVerlauf([plank], 'plank')[0]).toMatchObject({ e1rm: null, volumen: 0, beste: 60 })
    expect(wochenWerte([plank], '2026-12-01', '2026-12-01')[0]).toMatchObject({ volumen: 0, wdh: 0, saetze: 2 })
  })
  it('Wochen ohne Training bleiben sichtbar, Volumen zählt Gewicht mal Wiederholungen', () => {
    const w = wochenWerte([training('2026-11-30'), training('2026-12-02'), training('2026-12-14')], '2026-12-01', HEUTE)
    expect(w.map((x) => [x.montag, x.trainings, x.volumen])).toEqual([['2026-11-30', 2, 2400], ['2026-12-07', 0, 0], ['2026-12-14', 1, 1200]])
  })
  it('Konstanz: laufende Woche zählt erst, wenn sie geschafft ist', () => {
    const ts = ['2026-11-30', '2026-12-02', '2026-12-07', '2026-12-09', '2026-12-14'].map((t) => training(t))
    expect(konstanz(wochenWerte(ts, '2026-11-30', '2026-12-16'), 2, '2026-12-16')).toEqual({ geschafft: 2, wochen: 2, serie: 2 })
    expect(konstanz(wochenWerte([...ts, training('2026-12-16')], '2026-11-30', '2026-12-16'), 2, '2026-12-16')).toEqual({ geschafft: 3, wochen: 3, serie: 3 })
    expect(konstanz(wochenWerte(ts, '2026-11-30', '2026-12-21'), 2, '2026-12-21')).toMatchObject({ geschafft: 2, wochen: 3, serie: 0 })
  })
  it('Kraftentwicklung und Vergleich ohne Deload', () => {
    const ts = [training('2026-12-01', s(60, 10)), training('2026-12-08', s(40, 10), { deload: true }), training('2026-12-15', s(63, 10))]
    expect(kraftTrend(ts, '2026-12-01', HEUTE)).toMatchObject({ uebungen: 1 })
    expect(kraftTrend(ts, '2026-12-01', HEUTE)!.prozent).toBeCloseTo(5)
    expect(kraftTrend(ts.slice(0, 2), '2026-12-01', HEUTE)).toBeNull()
    expect(vergleicheZeitraum(ts, '2026-12-14', HEUTE)).toEqual({ besser: 1, schlechter: 0, bewertet: 1 })
    expect(hauptuebung(ts, () => true)).toBe('bank')
    expect(hauptuebung([], () => true)).toBeNull()
  })
  it('Dauer in Worten', () => expect([200, 60, 45, 121, 0].map(dauerText)).toEqual(['3 Stunden 20 Minuten', '1 Stunde', '45 Minuten', '2 Stunden 1 Minute', '0 Minuten']))
})

const ZIELE = { kcal: 2800, protein: 150, kh: 370, fett: 80 }
const kalorien = (x: Partial<AnpassungEingabe> = {}): AnpassungEingabe => ({
  heute: HEUTE, richtung: 'aufbau', level: 'fortgeschritten', geschuetzt: false, gewichte: reihe(21, () => 80), essen: reihe(22, () => 1).map((t) => ({ tag: t.tag, kcal: 2800 })), ziele: ZIELE, zielVerlauf: [], bmr: 1800, kraft: 1, trainings: { ist: 12, soll: 12 }, abgelehntAm: null, ...x,
})
const mitRate = (prozent: number) => reihe(21, (i) => 80 + (80 * prozent * i) / 700)

describe('Kalorienanpassung', () => {
  it('Aufbau ohne Zunahme: moderate Erhöhung mit Begründung und Quellen', () => {
    const a = pruefeKalorien(kalorien())
    expect(a).toMatchObject({ art: 'vorschlag', richtung: 'mehr', nachher: { kcal: 3000, protein: 150, fett: 80, kh: 420 } })
    expect(a.gruende.join(' ')).toMatch(/langsamer zu.*Gewicht:.*Gegessen:.*Training:/)
    expect(a.quellen).toContain('iraki2019')
  })
  it('passt, wenn das Tempo stimmt', () => {
    expect(pruefeKalorien(kalorien({ gewichte: mitRate(0.35) })).art).toBe('passt')
    expect(pruefeKalorien(kalorien({ richtung: 'abbau', gewichte: mitRate(-0.7) })).art).toBe('passt')
    expect(pruefeKalorien(kalorien({ richtung: 'halten' })).art).toBe('passt')
  })
  it('reagiert nicht auf einzelne Ausreißer', () => {
    const w = mitRate(0.35)
    for (const i of [0, 10, 20]) for (const d of [-4, 4]) expect(pruefeKalorien(kalorien({ gewichte: w.map((x, j) => (j === i ? { ...x, kg: x.kg + d } : x)) })).art).toBe('passt')
  })
  it('kein Vorschlag ohne genug Daten', () => {
    expect(pruefeKalorien(kalorien({ gewichte: [] })).art).toBe('datenfehlen')
    expect(pruefeKalorien(kalorien({ gewichte: reihe(14, () => 80) })).art).toBe('datenfehlen')
    expect(pruefeKalorien(kalorien({ gewichte: reihe(21, (i) => (i >= 7 && i < 14 ? null : 80)) })).art).toBe('datenfehlen')
    const a = pruefeKalorien(kalorien({ essen: kalorien().essen.map((x, i) => (i % 2 ? x : { ...x, kcal: 400 })) }))
    expect(a.art).toBe('datenfehlen')
    expect(a.gruende.join()).toContain('Ernährung: 10 vollständige Tage')
  })
  it('Schritte bleiben zwischen 100 und 200 kcal, auch bei großer Abweichung', () => {
    for (const r of [-3, -1, -0.2, 0, 0.1, 0.18, 0.6, 1, 3]) {
      const a = pruefeKalorien(kalorien({ gewichte: mitRate(r) }))
      expect(a.art).toBe('vorschlag')
      const d = Math.abs(a.nachher!.kcal - 2800)
      expect(d).toBeGreaterThanOrEqual(100); expect(d).toBeLessThanOrEqual(200)
      expect(a.richtung).toBe(r > 0.5 ? 'weniger' : 'mehr')
    }
  })
  it('ändert das Ziel nicht, wenn es gar nicht getroffen wird', () => {
    expect(pruefeKalorien(kalorien({ essen: kalorien().essen.map((x) => ({ ...x, kcal: 2400 })) })).art).toBe('erstziel')
    expect(pruefeKalorien(kalorien({ richtung: 'abbau', essen: kalorien().essen.map((x) => ({ ...x, kcal: 3200 })) })).art).toBe('erstziel')
  })
  it('Diät: zu schnell mehr, zu langsam weniger, aber nicht bei fallender Kraft oder nahe am Grundumsatz', () => {
    expect(pruefeKalorien(kalorien({ richtung: 'abbau', gewichte: mitRate(-1.5) }))).toMatchObject({ art: 'vorschlag', richtung: 'mehr' })
    expect(pruefeKalorien(kalorien({ richtung: 'abbau' }))).toMatchObject({ art: 'vorschlag', richtung: 'weniger' })
    expect(pruefeKalorien(kalorien({ richtung: 'abbau', kraft: -6 })).art).toBe('passt')
    expect(pruefeKalorien(kalorien({ richtung: 'abbau', bmr: 2780 })).art).toBe('passt')
    expect(pruefeKalorien(kalorien({ richtung: 'abbau', bmr: 2700 })).nachher!.kcal).toBe(2700)
    expect(pruefeKalorien(kalorien({ richtung: 'abbau', geschuetzt: true })).art).toBe('passt')
  })
  it('wartet nach einer Zieländerung und nach einer Ablehnung', () => {
    expect(pruefeKalorien(kalorien({ zielVerlauf: [{ tag: plusTage(HEUTE, -10), kcal: 2600 }] })).art).toBe('warten')
    expect(pruefeKalorien(kalorien({ zielVerlauf: [{ tag: plusTage(HEUTE, -10), kcal: 2810 }] })).art).toBe('vorschlag')
    expect(pruefeKalorien(kalorien({ abgelehntAm: plusTage(HEUTE, -13) })).art).toBe('warten')
    expect(pruefeKalorien(kalorien({ abgelehntAm: plusTage(HEUTE, -14) })).art).toBe('vorschlag')
  })
  it('verändert nur die Kohlenhydrate', () => {
    expect(neueZiele(ZIELE, -150)).toEqual({ kcal: 2650, protein: 150, fett: 80, kh: 333 })
    expect(neueZiele({ ...ZIELE, kh: 10 }, -150).kh).toBe(0)
  })
})

describe('Wochenbericht', () => {
  const MO = '2026-12-14'
  const tage = (mo: string, n: number) => Array.from({ length: n }, (_, i) => plusTage(mo, i))
  const voll: BerichtEingabe = {
    montag: MO, gewichte: [...tage('2026-12-07', 7).map((tag) => ({ tag, kg: 80 })), ...tage(MO, 7).map((tag) => ({ tag, kg: 80.3 }))],
    trainings: [training('2026-12-07'), training('2026-12-09'), training('2026-12-11'), training('2026-12-14', s(60, 11, 10), { minuten: 70 }), training('2026-12-16', s(60, 11, 11), { minuten: 70 }), training('2026-12-18', s(60, 12, 11))],
    trainingsSoll: 3, essen: tage(MO, 6).map((tag) => ({ tag, summe: { kcal: 2750, protein: 148, kh: 360, fett: 80 }, ziele: ZIELE })), ernaehrungAn: true, richtung: 'aufbau', level: 'fortgeschritten', rekorde: [{ uebungName: 'Bankdrücken', tag: '2026-12-18' }], deloadKommt: false,
  }
  const teil = (b: ReturnType<typeof erstelleBericht>, id: string) => b.teile.find((t) => t.id === id)!.saetze.join(' ')
  it('mit vollständigen Daten', () => {
    const b = erstelleBericht(voll)
    expect(b.zusammenfassung).toBe('Du warst diese Woche dreimal im Gym und hast insgesamt 3 Stunden 20 Minuten trainiert. Dein Gewicht liegt im Schnitt bei 80,3 kg (+0,3 kg).')
    expect(b.zahlen).toMatchObject({ trainings: 3, minuten: 200, wiegetage: 7, essenstage: 6, kcalSchnitt: 2750 })
    expect(teil(b, 'training')).toContain('3 von 3 Übungen liefen besser')
    expect(teil(b, 'ernaehrung')).toContain('Kalorienziel an 6 von 6 Tagen')
    expect(teil(b, 'ziele')).toMatch(/geplanten Tempo.*Bankdrücken.*zum 2. Mal in Folge.*Proteinziel.*Kalorienziel/)
    expect(teil(b, 'empfehlung')).toContain('genau so weiter')
  })
  it('sagt bei Lücken, dass Daten fehlen, statt zu schätzen', () => {
    const b = erstelleBericht({ ...voll, gewichte: [{ tag: MO, kg: 80 }], trainings: [], essen: [...voll.essen.slice(0, 2), { tag: '2026-12-18', summe: { kcal: 300, protein: 5, kh: 50, fett: 5 }, ziele: ZIELE }], rekorde: [] })
    expect(b.zahlen).toMatchObject({ gewichtSchnitt: null, gewichtDiff: null, kcalSchnitt: null, trainings: 0, essenstage: 2 })
    expect(b.zusammenfassung).toBe('Du warst diese Woche nicht im Gym.')
    expect(teil(b, 'gewicht')).toContain('Nur 1 Eintrag')
    expect(teil(b, 'ernaehrung')).toContain('Nur 2 Tage sind vollständig')
    expect(teil(b, 'auffaellig')).toContain('An 1 Tag steht weniger als die Hälfte')
    expect(teil(b, 'empfehlung')).toMatch(/Gewicht an mindestens vier Tagen.*Essen an mindestens fünf/)
    const leer = erstelleBericht({ ...voll, gewichte: [], essen: [], ernaehrungAn: false })
    expect(teil(leer, 'gewicht')).toContain('kein Gewicht eingetragen')
    expect(teil(leer, 'ernaehrung')).toContain('nicht eingerichtet')
    // Nutzungsart ohne Ernährung: kein Wort zum Essen
    const ohne = erstelleBericht({ ...voll, essen: [], ernaehrungAn: false, ernaehrungGenutzt: false })
    expect(teil(ohne, 'ernaehrung')).toBe('')
    expect(JSON.stringify(ohne.teile)).not.toMatch(/Essen|Kalorien|Protein/)
  })
  it('kündigt Deload an und erkennt leere Wochen', () => {
    expect(teil(erstelleBericht({ ...voll, deloadKommt: true }), 'empfehlung')).toContain('Ab Montag, 21. Dezember')
    expect(hatDaten(voll, MO)).toBe(true)
    expect(hatDaten(voll, '2026-11-02')).toBe(false)
  })
})
