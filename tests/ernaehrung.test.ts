import { describe, expect, it } from 'vitest'
import { aktivitaet, berechneBedarf, grundumsatz, makroKcal, pruefeEigeneZiele, zielAusTraining, type BedarfEingabe } from '../src/domain/bedarf'
import { fuerMenge, ganzzahl, pruefeNaehrwerte, summe, warnungen, type Pruefling, type Vorlieben } from '../src/domain/naehrwerte'

const koerper = { alter: 25, geschlecht: 'maennlich', groesseCm: 180, gewichtKg: 80, level: 'fortgeschritten' } as const
const E: BedarfEingabe = { koerper, beruf: 'sitzend', alltag: 'wenig', schritte: 8000, trainingsTage: 4, trainingsMinuten: 70, ziel: 'halten', zielKg: null }

describe('Bedarf', () => {
  it('Grundumsatz nach Mifflin-St Jeor', () => {
    expect(grundumsatz(koerper)).toBe(1805)
    expect(grundumsatz({ ...koerper, geschlecht: 'weiblich' })).toBe(1639)
    expect(grundumsatz({ ...koerper, geschlecht: 'divers' })).toBe(1722)
  })
  it('Aktivität: Schritte zählen bei stehender Arbeit nur halb', () => {
    expect(aktivitaet(E)).toBeCloseTo(1.5)
    expect(aktivitaet({ beruf: 'sitzend', alltag: 'wenig', schritte: 4999 })).toBeCloseTo(1.4)
    expect(aktivitaet({ beruf: 'koerperlich', alltag: 'viel', schritte: 15000 })).toBeCloseTo(2)
  })
  it('Gesamtverbrauch und Ziele mit festen Werten', () => {
    const b = berechneBedarf(E)
    // 1805 × 1,5 + 3 × 80 × 70/60 × 4/7 = 2707,5 + 160
    expect(b.tdee).toBeCloseTo(2867.5)
    expect(b.ziele).toEqual({ kcal: 2870, protein: 128, fett: 80, kh: 410 })
    // 10 % mehr: 3154 → 3150
    expect(berechneBedarf({ ...E, ziel: 'aufbau' }).ziele).toEqual({ kcal: 3150, protein: 144, fett: 80, kh: 464 })
    // 20 % weniger: 2294 → 2290
    expect(berechneBedarf({ ...E, ziel: 'abbau' }).ziele).toEqual({ kcal: 2290, protein: 160, fett: 64, kh: 269 })
  })
  it('Makros ergeben immer das Kalorienziel', () => {
    for (const ziel of ['aufbau', 'abbau', 'halten'] as const) for (const gewichtKg of [45, 80, 130, 200]) for (const groesseCm of [150, 180, 205]) {
      const b = berechneBedarf({ ...E, koerper: { ...koerper, gewichtKg, groesseCm }, ziel })
      expect(Math.abs(makroKcal(b.ziele) - b.ziele.kcal)).toBeLessThanOrEqual(4)
      expect(b.ziele.kh).toBeGreaterThan(0)
      expect(b.ziele.kcal).toBeGreaterThanOrEqual(Math.floor(b.bmr / 10) * 10)
    }
  })
  it('Zielgewicht bestimmt die Richtung', () => {
    const r = (zielKg: number) => berechneBedarf({ ...E, ziel: 'zielgewicht', zielKg }).richtung
    expect([r(75), r(80.4), r(85)]).toEqual(['abbau', 'halten', 'aufbau'])
  })
  it('plant kein Defizit unter 18, bei Untergewicht oder Ziel im Untergewicht', () => {
    for (const x of [{ koerper: { ...koerper, alter: 16 }, ziel: 'abbau' }, { koerper: { ...koerper, gewichtKg: 55 }, ziel: 'abbau' }, { ziel: 'zielgewicht', zielKg: 55 }] as Partial<BedarfEingabe>[]) {
      const b = berechneBedarf({ ...E, ...x })
      expect(b.richtung).toBe('halten')
      expect(b.hinweise.join()).toMatch(/kein Kaloriendefizit/)
    }
  })
  it('Vorauswahl aus Trainingszielen und Hinweise zu eigenen Zielen', () => {
    expect([zielAusTraining(['muskelaufbau']), zielAusTraining(['muskelaufbau', 'fettabbau']), zielAusTraining(['definition']), zielAusTraining(['fitness'])]).toEqual(['aufbau', 'abbau', 'abbau', 'halten'])
    expect(pruefeEigeneZiele({ kcal: 2870, protein: 128, fett: 80, kh: 410 }, { bmr: 1805 })).toEqual([])
    expect(pruefeEigeneZiele({ kcal: 1500, protein: 200, fett: 80, kh: 410 }, { bmr: 1805 })).toHaveLength(2)
  })
})

const n = (kcal: number | null, protein: number | null, kh: number | null, fett: number | null, ballaststoffe: number | null = null) => ({ kcal, protein, kh, fett, zucker: null, gesaettigt: null, ballaststoffe, salz: null })
describe('Nährwerte', () => {
  it('rechnet Portionen ungerundet und rundet erst die Summe', () => {
    const p = { kcal: 64, protein: 11, kh: 4, fett: 0.2 }
    expect(fuerMenge(p, 250)).toEqual({ kcal: 160, protein: 27.5, kh: 10, fett: 0.5 })
    expect(fuerMenge(p, 0.1).kcal).toBeCloseTo(0.064)
    // Dreimal 0,4 ergibt 1, nicht 0
    expect(ganzzahl(summe([0.4, 0.4, 0.4].map((kcal) => ({ kcal, protein: 0, kh: 0, fett: 0 }))).kcal)).toBe('1')
    expect(summe([])).toEqual({ kcal: 0, protein: 0, kh: 0, fett: 0 })
  })
  it('erkennt fehlende und unplausible Werte', () => {
    expect(pruefeNaehrwerte(n(64, 11, 4, 0.2))).toEqual([])
    expect(pruefeNaehrwerte(n(372, 13.5, 58.7, 7, 10))).toEqual([])
    expect(pruefeNaehrwerte(n(null, 11, null, 0.2))[0]).toBe('Es fehlt: Kalorien, Kohlenhydrate.')
    expect(pruefeNaehrwerte(n(270, 11, 4, 0.2))[0]).toMatch(/passen nicht/) // kJ als kcal eingetragen
    expect(pruefeNaehrwerte(n(400, 50, 50, 20)).join()).toMatch(/mehr als 100 g/)
    expect(pruefeNaehrwerte(n(3700, 0, 0, 100)).join()).toMatch(/nicht möglich/)
  })
  it('berücksichtigt Alkohol und Zuckeralkohole', () => {
    expect(pruefeNaehrwerte(n(85, 0.1, 2.5, 0))).not.toEqual([])
    expect(pruefeNaehrwerte(n(85, 0.1, 2.5, 0), { alkohol: 13 })).toEqual([])
    expect(pruefeNaehrwerte(n(20, 0, 95, 0), { polyole: 94 })).toEqual([])
  })
})

describe('Warnhinweise', () => {
  const P: Pruefling = { name: 'Riegel', marke: '', zutaten: '', allergene: [], spuren: [], angabenVorhanden: true, vegetarisch: null, vegan: null }
  const V: Vorlieben = { form: 'alles', allergien: [], unvertraeglich: [], ungemocht: [] }
  const w = (p: Partial<Pruefling>, v: Partial<Vorlieben>) => warnungen({ ...P, ...p }, { ...V, ...v }).map((x) => x.art)
  it('Allergenangaben, Spuren und Treffer im Namen', () => {
    expect(w({ allergene: ['milk'] }, { allergien: ['milch'] })).toEqual(['allergie'])
    expect(w({ spuren: ['nuts'] }, { allergien: ['nuesse'] })).toEqual(['spuren'])
    expect(w({ name: 'Haselnusscreme' }, { allergien: ['nuesse'] })).toEqual(['allergie'])
    expect(w({ name: 'Nüsse' }, { allergien: ['nuesse'] })).toEqual(['allergie'])
    expect(w({ name: 'Vollei' }, { allergien: ['ei'] })).toEqual(['allergie'])
    expect(w({ allergene: ['milk'] }, {})).toEqual([])
  })
  it('kein Fehlalarm bei ähnlichen Wörtern', () => {
    expect(w({ name: 'Reis mit Weintrauben' }, { allergien: ['ei', 'sulfite'] })).toEqual([])
    expect(w({ name: 'Erdnüsse' }, { allergien: ['nuesse'] })).toEqual([])
    expect(w({ name: 'Hafermilch' }, { allergien: ['milch'] })).toEqual([])
    expect(w({ name: 'Erdnussbutter' }, { allergien: ['milch', 'erdnuss'] })).toEqual(['allergie'])
    expect(w({ name: 'Laktosefreie Milch', allergene: ['milk'] }, { allergien: ['laktose'] })).toEqual([])
    expect(w({ name: 'Laktosefreie Milch', allergene: ['milk'] }, { allergien: ['milch'] })).toEqual(['allergie'])
  })
  it('sagt, wenn Angaben fehlen', () => expect(w({ angabenVorhanden: false }, { allergien: ['soja'] })).toEqual(['unbekannt']))
  it('Ernährungsform und ungeliebte Lebensmittel', () => {
    expect(w({ name: 'Hähnchenbrust' }, { form: 'vegetarisch' })).toEqual(['form'])
    expect(w({ name: 'Veganes Hack' }, { form: 'vegan' })).toEqual([])
    expect(w({ name: 'Skyr', vegetarisch: true, vegan: false }, { form: 'vegetarisch' })).toEqual([])
    expect(w({ name: 'Skyr', vegetarisch: true, vegan: false }, { form: 'vegan' })).toEqual(['form'])
    expect(w({ name: 'Lachsfilet', vegetarisch: false }, { form: 'pescetarisch' })).toEqual([])
    expect(w({ zutaten: 'Wasser, Rosinen' }, { ungemocht: ['rosinen'], unvertraeglich: [] })).toEqual(['ungemocht'])
  })
})
