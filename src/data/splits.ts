import type { Muskel } from '../domain/types'

export interface SplitTag { name: string; muskeln: Muskel[] }
export interface Split { id: string; name: string; tage: SplitTag[]; begruendung: string; quellen: string[] }

const OBEN: Muskel[] = ['brust', 'ruecken', 'schultern', 'bizeps', 'trizeps']
const UNTEN: Muskel[] = ['quadrizeps', 'beinbeuger', 'gesaess', 'waden', 'bauch']
const PUSH: Muskel[] = ['brust', 'schultern', 'trizeps']
const PULL: Muskel[] = ['ruecken', 'bizeps', 'bauch']
const BEINE: Muskel[] = ['quadrizeps', 'beinbeuger', 'gesaess', 'waden']
const ALLE: Muskel[] = [...OBEN, ...UNTEN]

const gk = (n: string): SplitTag => ({ name: `Ganzkörper ${n}`, muskeln: ALLE })
const ok = (n = ''): SplitTag => ({ name: `Oberkörper${n && ' ' + n}`, muskeln: OBEN })
const uk = (n = ''): SplitTag => ({ name: `Unterkörper${n && ' ' + n}`, muskeln: UNTEN })
const push = (n = ''): SplitTag => ({ name: `Push${n && ' ' + n}`, muskeln: PUSH })
const pull = (n = ''): SplitTag => ({ name: `Pull${n && ' ' + n}`, muskeln: PULL })
const beine = (n = ''): SplitTag => ({ name: `Beine${n && ' ' + n}`, muskeln: BEINE })

const JE_2 = ['ramos2024', 'schoenfeld2016', 'acsm2026']
const JE_1 = ['ramos2024', 'pelland2026']
const EINMAL = 'Jeder Muskel kommt nur einmal direkt dran. Für Muskelaufbau ist das bei gleicher Satzzahl vertretbar, für Kraft sind mindestens zwei Einheiten pro Woche besser.'

/** Reihenfolge = Empfehlung (Praxisregel). */
export const SPLITS: Record<number, Split[]> = {
  2: [
    { id: '2-gk', name: 'Ganzkörper A/B', tage: [gk('A'), gk('B')], begruendung: 'Bei zwei Tagen die einzige Aufteilung, die jeden Muskel zweimal pro Woche trifft.', quellen: JE_2 },
    { id: '2-okuk', name: 'Oberkörper / Unterkörper', tage: [ok(), uk()], begruendung: EINMAL, quellen: JE_1 },
  ],
  3: [
    { id: '3-gk', name: 'Ganzkörper A/B/C', tage: [gk('A'), gk('B'), gk('C')], begruendung: 'Jeder Muskel dreimal pro Woche mit wenigen Sätzen pro Einheit. Fällt ein Tag aus, fehlt kein Muskel ganz.', quellen: JE_2 },
    { id: '3-okukgk', name: 'Oberkörper / Unterkörper / Ganzkörper', tage: [ok(), uk(), gk('')].map((t) => ({ ...t, name: t.name.trim() })), begruendung: 'Jeder Muskel zweimal pro Woche, mit mehr Platz pro Muskel an den ersten beiden Tagen.', quellen: JE_2 },
    { id: '3-ppl', name: 'Push / Pull / Beine', tage: [push(), pull(), beine()], begruendung: EINMAL, quellen: JE_1 },
  ],
  4: [
    { id: '4-okuk', name: 'Oberkörper / Unterkörper 2×', tage: [ok('A'), uk('A'), ok('B'), uk('B')], begruendung: 'Jeder Muskel zweimal pro Woche, genug Platz für 12 und mehr Wochensätze.', quellen: JE_2 },
    { id: '4-gk', name: 'Ganzkörper 4×', tage: [gk('A'), gk('B'), gk('C'), gk('D')], begruendung: 'Sehr hohe Frequenz mit wenigen Sätzen je Muskel und Einheit. Günstig für Kraft.', quellen: ['ramos2024', 'pelland2026'] },
    { id: '4-split', name: '4er-Split', tage: [{ name: 'Brust + Trizeps', muskeln: ['brust', 'trizeps'] }, { name: 'Rücken + Bizeps', muskeln: ['ruecken', 'bizeps'] }, beine(), { name: 'Schultern + Bauch', muskeln: ['schultern', 'bauch'] }], begruendung: EINMAL, quellen: JE_1 },
  ],
  5: [
    { id: '5-okukppl', name: 'Oberkörper / Unterkörper + Push / Pull / Beine', tage: [ok(), uk(), push(), pull(), beine()], begruendung: 'Jeder Muskel zweimal pro Woche bei fünf überschaubaren Einheiten.', quellen: JE_2 },
    { id: '5-okukgk', name: 'Oberkörper / Unterkörper 2× + Ganzkörper', tage: [ok('A'), uk('A'), ok('B'), uk('B'), { name: 'Ganzkörper', muskeln: ALLE }], begruendung: 'Jeder Muskel dreimal pro Woche. Der letzte Tag füllt auf, was noch fehlt.', quellen: JE_2 },
    { id: '5-split', name: '5er-Split', tage: [{ name: 'Brust', muskeln: ['brust', 'bauch'] }, { name: 'Rücken', muskeln: ['ruecken'] }, beine(), { name: 'Schultern', muskeln: ['schultern', 'bauch'] }, { name: 'Arme', muskeln: ['bizeps', 'trizeps'] }], begruendung: EINMAL, quellen: JE_1 },
  ],
  6: [
    { id: '6-ppl', name: 'Push / Pull / Beine 2×', tage: [push('A'), pull('A'), beine('A'), push('B'), pull('B'), beine('B')], begruendung: 'Jeder Muskel zweimal pro Woche mit kurzen, klaren Einheiten.', quellen: JE_2 },
    { id: '6-okuk', name: 'Oberkörper / Unterkörper 3×', tage: [ok('A'), uk('A'), ok('B'), uk('B'), ok('C'), uk('C')], begruendung: 'Jeder Muskel dreimal pro Woche, wenige Sätze pro Einheit.', quellen: ['ramos2024', 'pelland2026'] },
    { id: '6-arnold', name: 'Brust + Rücken / Schultern + Arme / Beine 2×', tage: ['A', 'B'].flatMap((n): SplitTag[] => [{ name: `Brust + Rücken ${n}`, muskeln: ['brust', 'ruecken'] }, { name: `Schultern + Arme ${n}`, muskeln: ['schultern', 'bizeps', 'trizeps', 'bauch'] }, beine(n)]), begruendung: 'Jeder Muskel zweimal direkt, Arme und Schultern bekommen einen eigenen Tag.', quellen: JE_2 },
  ],
}
export const ALLE_SPLITS = Object.values(SPLITS).flat()
