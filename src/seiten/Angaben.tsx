// Formularabschnitte, die Onboarding und Profil gemeinsam nutzen.
import { useState } from 'react'
import { GERAETE, STANDARD_GERAETE } from '../data/geraete'
import { UEBUNG } from '../data/uebungen'
import { planEingabe } from '../db/repo'
import { LEVEL_TEXT, levelVorschlag } from '../domain/level'
import { LEVEL_NAME, MUSKEL_NAME, MUSKELN, REGION_NAME, REGIONEN, ZIEL_NAME, ZIELE, type Erfahrung, type Level, type Prioritaet, type ProfilDaten, type Ziel } from '../domain/types'
import { Chip, cx, eingabeStil, Feld, Karte, Knopf, Segment, ZahlFeld } from '../ui/kit'
import { QuellenLinks, UebungWaehlen } from '../ui/uebung'

/** Während der Eingabe dürfen Zahlen fehlen. */
export type Entwurf = { [K in keyof ProfilDaten]: ProfilDaten[K] extends number ? number | null : ProfilDaten[K] } & { ziele: Ziel[]; geraete: string[] }
export const LEER: Entwurf = {
  name: 'Leo', alter: null, geschlecht: 'maennlich', groesseCm: null, gewichtKg: null, koerperfett: null, trainingsMonate: null, regelmaessigkeit: 'meist', pauseMonate: 0,
  level: 'anfaenger', erfahrungMaschinen: 'etwas', erfahrungFrei: 'etwas', tageProWoche: 3, minutenProEinheit: 60,
  prioritaeten: Object.fromEntries(MUSKELN.map((m) => [m, 'normal'])) as Entwurf['prioritaeten'], verletzungen: [], verletzungText: '', gemieden: [], bevorzugt: [], ziele: ['muskelaufbau'], geraete: STANDARD_GERAETE,
}
export const alsDaten = (e: Entwurf) => { const { ziele, geraete, ...p } = e; return { daten: p as ProfilDaten, ziele, geraete } }
type P = { e: Entwurf; set: (x: Partial<Entwurf>) => void }
const wechsle = <T,>(xs: T[], x: T) => (xs.includes(x) ? xs.filter((y) => y !== x) : [...xs, x])

function Koerper({ e, set }: P) {
  return <>
    <Feld label="Name"><input aria-label="Name" className={eingabeStil} value={e.name} maxLength={60} onChange={(x) => set({ name: x.target.value })} /></Feld>
    <div className="grid grid-cols-2 gap-3">
      <ZahlFeld label="Alter" einheit="Jahre" ganz min={14} max={100} wert={e.alter} onChange={(alter) => set({ alter })} />
      <ZahlFeld label="Größe" einheit="cm" min={120} max={230} wert={e.groesseCm} onChange={(groesseCm) => set({ groesseCm })} />
      <ZahlFeld label="Gewicht" einheit="kg" min={35} max={300} wert={e.gewichtKg} onChange={(gewichtKg) => set({ gewichtKg })} />
      <ZahlFeld label="Körperfett" einheit="%" optional min={3} max={65} wert={e.koerperfett} onChange={(koerperfett) => set({ koerperfett })} />
    </div>
    <Feld label="Geschlecht" hinweis="Wird nur gespeichert und in v1 für keine Berechnung genutzt."><Segment label="Geschlecht" wert={e.geschlecht} optionen={[['maennlich', 'Männlich'], ['weiblich', 'Weiblich'], ['divers', 'Divers']]} onChange={(geschlecht) => set({ geschlecht })} /></Feld>
    <p className="text-grau">Ungefähre Angaben reichen. Körperfett ist deine eigene Schätzung.</p>
  </>
}
const ERF: [Erfahrung, string][] = [['keine', 'Keine'], ['etwas', 'Etwas'], ['viel', 'Viel']]
function Erfahrungen({ e, set }: P) {
  const setH = (x: Partial<Entwurf>) => { const n = { ...e, ...x }; set({ ...x, level: levelVorschlag({ ...n, trainingsMonate: n.trainingsMonate ?? 0, pauseMonate: n.pauseMonate ?? 0 }) }) }
  const vor = levelVorschlag({ ...e, trainingsMonate: e.trainingsMonate ?? 0, pauseMonate: e.pauseMonate ?? 0 })
  return <>
    <div className="grid grid-cols-2 gap-3">
      <ZahlFeld label="Krafttraining seit" einheit="Monaten" ganz min={0} max={900} wert={e.trainingsMonate} onChange={(trainingsMonate) => setH({ trainingsMonate })} />
      <ZahlFeld label="Aktuelle Pause" einheit="Monate" ganz min={0} max={900} wert={e.pauseMonate} onChange={(pauseMonate) => setH({ pauseMonate })} />
    </div>
    <Feld label="Wie regelmäßig?"><Segment label="Regelmäßigkeit" wert={e.regelmaessigkeit} optionen={[['selten', 'Selten'], ['meist', 'Meist'], ['regelmaessig', 'Fast immer']]} onChange={(regelmaessigkeit) => setH({ regelmaessigkeit })} /></Feld>
    <Feld label="Trainingslevel" hinweis="Bestimmt Satzzahl, Übungsauswahl und wie oft ein Deload kommt.">
      <div role="radiogroup" aria-label="Trainingslevel" className="flex flex-col gap-2">
        {(Object.keys(LEVEL_NAME) as Level[]).map((l) => (
          <button key={l} role="radio" aria-checked={e.level === l} onClick={() => set({ level: l })} className={cx('rounded-2xl border p-4 text-left', e.level === l ? 'border-akzent bg-akzent/15' : 'border-rand bg-karte')}>
            <span className="flex justify-between gap-2 font-semibold">{LEVEL_NAME[l]}{vor === l && <span className="font-normal text-akzent">Vorschlag</span>}</span><span className="mt-1 block text-[0.95rem] text-grau">{LEVEL_TEXT[l]}</span>
          </button>
        ))}
      </div>
      <QuellenLinks ids={['santos2021']} />
      <p className="text-[0.9rem] text-grau">Die Monatsgrenzen sind eine Praxisregel.</p>
    </Feld>
    <Feld label="Erfahrung mit Maschinen"><Segment label="Erfahrung mit Maschinen" wert={e.erfahrungMaschinen} optionen={ERF} onChange={(erfahrungMaschinen) => set({ erfahrungMaschinen })} /></Feld>
    <Feld label="Erfahrung mit freien Gewichten"><Segment label="Erfahrung mit freien Gewichten" wert={e.erfahrungFrei} optionen={ERF} onChange={(erfahrungFrei) => set({ erfahrungFrei })} /></Feld>
  </>
}
function Ziele({ e, set }: P) {
  return <>
    <Feld label="Trainingsziele" hinweis="Mehrere möglich." fehler={e.ziele.length ? null : 'Wähle mindestens ein Ziel.'}><div className="flex flex-wrap gap-2">{ZIELE.map((z) => <Chip key={z} an={e.ziele.includes(z)} onClick={() => set({ ziele: wechsle(e.ziele, z) })}>{ZIEL_NAME[z]}</Chip>)}</div></Feld>
    {e.ziele.includes('maximalkraft') && <p className="text-grau">Maximalkraft: Langhantel-Grundübungen kommen zuerst und mit 3–6 Wiederholungen in den Plan.</p>}
    {e.ziele.includes('fettabbau') && <p className="text-grau">Fettabbau: Das Krafttraining erhält dabei deine Muskeln. Kalorien kommen mit der nächsten Stufe der App.</p>}
  </>
}
function Zeit({ e, set }: P) {
  return <>
    <Feld label="Trainingstage pro Woche"><Segment label="Trainingstage pro Woche" wert={e.tageProWoche} optionen={[2, 3, 4, 5, 6].map((n) => [n, String(n)])} onChange={(tageProWoche) => set({ tageProWoche })} /></Feld>
    <Feld label="Zeit pro Einheit" hinweis="Mit Aufwärmen, ohne Umziehen."><div className="flex flex-wrap gap-2">{[30, 45, 60, 75, 90, 120].map((n) => <Chip key={n} an={e.minutenProEinheit === n} onClick={() => set({ minutenProEinheit: n })}>{n} min</Chip>)}</div></Feld>
  </>
}
function Geraete({ e, set }: P) {
  return <>
    <p className="text-grau">Ein typisches deutsches Gym ist vorausgewählt. Wähle ab, was bei dir fehlt.</p>
    <div className="flex gap-2"><Knopf klein art="neben" onClick={() => set({ geraete: STANDARD_GERAETE })}>Standard</Knopf><Knopf klein art="neben" onClick={() => set({ geraete: GERAETE.map((g) => g.id) })}>Alle</Knopf><Knopf klein art="neben" onClick={() => set({ geraete: [] })}>Keine</Knopf></div>
    {[...new Set(GERAETE.map((g) => g.gruppe))].map((gr) => <Feld key={gr} label={gr}><div className="flex flex-wrap gap-2">{GERAETE.filter((g) => g.gruppe === gr).map((g) => <Chip key={g.id} an={e.geraete.includes(g.id)} onClick={() => set({ geraete: wechsle(e.geraete, g.id) })}>{g.name}</Chip>)}</div></Feld>)}
  </>
}
function Prioritaeten({ e, set }: P) {
  const opt: [Prioritaet, string][] = [['weniger', 'Weniger'], ['normal', 'Normal'], ['prioritaet', 'Priorität']]
  return <>
    <p className="text-grau">Priorität bedeutet mehr Wochensätze und ein Platz weiter vorn. „Weniger“ hält den Muskel nur.</p>
    {MUSKELN.map((m) => <Feld key={m} label={MUSKEL_NAME[m]}><Segment label={MUSKEL_NAME[m]} wert={e.prioritaeten[m]} optionen={opt} onChange={(p) => set({ prioritaeten: { ...e.prioritaeten, [m]: p } })} /></Feld>)}
  </>
}
function Einschraenkungen({ e, set }: P) {
  return <>
    <Feld label="Was soll geschont werden?" hinweis="Übungen, die diese Stelle deutlich belasten, kommen nicht in den Plan. Im Plan siehst du, was ersetzt wurde."><div className="flex flex-wrap gap-2">{REGIONEN.map((r) => <Chip key={r} an={e.verletzungen.includes(r)} onClick={() => set({ verletzungen: wechsle(e.verletzungen, r) })}>{REGION_NAME[r]}</Chip>)}</div></Feld>
    <Feld label="Notiz" hinweis="Nur für dich. Die App wertet den Text nicht aus."><textarea aria-label="Notiz zu Einschränkungen" rows={3} maxLength={2000} className={cx(eingabeStil, 'py-3')} value={e.verletzungText} onChange={(x) => set({ verletzungText: x.target.value })} /></Feld>
    <p className="text-grau">Die App ersetzt keine ärztliche Beratung. Bei Schmerzen frag eine Ärztin oder einen Arzt.</p>
  </>
}
function Vorlieben({ e, set }: P) {
  const [offen, setOffen] = useState<'bevorzugt' | 'gemieden' | null>(null)
  const k = { ...planEingabe({ profil: alsDaten(e).daten, ziele: e.ziele, geraete: e.geraete }), gemieden: [] }
  const block = (f: 'bevorzugt' | 'gemieden', label: string, hinweis: string) => (
    <Feld label={label} hinweis={hinweis}>
      <div className="flex flex-wrap gap-2">{e[f].map((id) => <Chip key={id} an onClick={() => set({ [f]: e[f].filter((x) => x !== id) })}>{UEBUNG[id].name}</Chip>)}</div>
      <Knopf klein art="neben" onClick={() => setOffen(f)}>Übung hinzufügen</Knopf>
    </Feld>
  )
  return <>
    {block('bevorzugt', 'Lieblingsübungen', 'Werden bevorzugt eingebaut. Antippen entfernt sie wieder.')}
    {block('gemieden', 'Übungen vermeiden', 'Kommen nicht in den Plan.')}
    {offen && <UebungWaehlen titel={offen === 'bevorzugt' ? 'Lieblingsübung' : 'Übung vermeiden'} kontext={k} ohne={[...e.bevorzugt, ...e.gemieden]} onClose={() => setOffen(null)} onWahl={(id) => { set({ [offen]: [...e[offen], id] }); setOffen(null) }} />}
  </>
}

export const ABSCHNITTE: { id: string; titel: string; C: (p: P) => React.ReactNode; ok: (e: Entwurf) => boolean }[] = [
  { id: 'koerper', titel: 'Über dich', C: Koerper, ok: (e) => e.alter !== null && e.groesseCm !== null && e.gewichtKg !== null },
  { id: 'erfahrung', titel: 'Deine Erfahrung', C: Erfahrungen, ok: (e) => e.trainingsMonate !== null && e.pauseMonate !== null },
  { id: 'ziele', titel: 'Deine Ziele', C: Ziele, ok: (e) => e.ziele.length > 0 },
  { id: 'zeit', titel: 'Tage und Zeit', C: Zeit, ok: () => true },
  { id: 'geraete', titel: 'Dein Gym', C: Geraete, ok: () => true },
  { id: 'prioritaeten', titel: 'Muskeln gewichten', C: Prioritaeten, ok: () => true },
  { id: 'einschraenkungen', titel: 'Einschränkungen', C: Einschraenkungen, ok: () => true },
  { id: 'vorlieben', titel: 'Übungen', C: Vorlieben, ok: () => true },
]
export const Hinweiskarte = ({ children }: { children: React.ReactNode }) => <Karte ton="bernstein">{children}</Karte>
