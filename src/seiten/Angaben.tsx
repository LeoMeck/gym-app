// Formularabschnitte, die Onboarding und Profil gemeinsam nutzen.
import { useState } from 'react'
import { UEBUNG } from '../data/uebungen'
import { planEingabe } from '../db/repo'
import { WOCHENTAGE } from '../domain/datum'
import { LEVEL_TEXT, levelVorschlag } from '../domain/level'
import { LEVEL_NAME, MUSKEL_NAME, MUSKELN, REGION_NAME, REGIONEN, ZIEL_NAME, ZIELE, type Erfahrung, type Level, type Muskel, type Prioritaet, type ProfilDaten, type Ziel } from '../domain/types'
import { Chip, cx, eingabeStil, Feld, Karte, Knopf, Segment, ZahlFeld } from '../ui/kit'
import { Koerper as KoerperBild, type Aussehen } from '../ui/koerper'
import { QuellenLinks, UebungWaehlen } from '../ui/uebung'

/** Während der Eingabe dürfen Zahlen fehlen. */
export type Entwurf = { [K in keyof ProfilDaten]: ProfilDaten[K] extends number ? number | null : ProfilDaten[K] } & { ziele: Ziel[] }
export const LEER: Entwurf = {
  name: 'Leo', alter: null, geschlecht: 'maennlich', groesseCm: null, gewichtKg: null, koerperfett: null, trainingsMonate: null, regelmaessigkeit: 'meist', pauseMonate: 0,
  level: 'anfaenger', erfahrungMaschinen: 'etwas', erfahrungFrei: 'etwas', tageProWoche: 3, minutenProEinheit: 60, wochentage: [], deload: true,
  prioritaeten: Object.fromEntries(MUSKELN.map((m) => [m, 'normal'])) as Entwurf['prioritaeten'], verletzungen: [], verletzungText: '', gemieden: [], bevorzugt: [], ziele: ['muskelaufbau'],
}
export const alsDaten = (e: Entwurf) => { const { ziele, ...p } = e; return { daten: p as ProfilDaten, ziele } }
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
    <Feld label="Feste Trainingstage (optional)" hinweis={e.wochentage.length && e.wochentage.length !== e.tageProWoche ? `Du trainierst ${e.tageProWoche}× pro Woche, hast aber ${e.wochentage.length} ${e.wochentage.length === 1 ? 'Tag' : 'Tage'} gewählt. Das geht, das Dashboard zeigt dann nur diese Tage an.` : 'Das Dashboard zeigt dir dann den nächsten Termin. Du kannst trotzdem jeden Tag trainieren.'}>
      <div className="grid grid-cols-7 gap-1.5">{WOCHENTAGE.map((w, i) => <button key={w} aria-label={w} aria-pressed={e.wochentage.includes(i)} onClick={() => set({ wochentage: wechsle(e.wochentage, i).sort((a, b) => a - b) })} className={cx('min-h-12 rounded-2xl border', e.wochentage.includes(i) ? 'border-akzent bg-akzent/15 font-semibold' : 'border-rand bg-karte text-grau')}>{w.slice(0, 2)}</button>)}</div>
    </Feld>
    <Feld label="Deload-Wochen" hinweis="Alle 5 bis 8 Wochen eine leichtere Woche, je nach Level. Der Nutzen ist nicht klar belegt, viele planen sie zur Erholung ein. Du kannst jede einzeln verschieben oder überspringen."><Segment label="Deload-Wochen" wert={e.deload ? 'ja' : 'nein'} optionen={[['ja', 'Ja'], ['nein', 'Nein']]} onChange={(x) => set({ deload: x === 'ja' })} /></Feld>
  </>
}
const PRIO: { id: Prioritaet; kurz: string; text: string; aussehen: Aussehen }[] = [
  { id: 'aus', kurz: 'Aus', text: 'Keine gezielten Übungen. Nebenbei arbeitet der Muskel trotzdem mit.', aussehen: { fill: 'transparent', stroke: 'var(--color-grau)', strich: '3 3' } },
  { id: 'weniger', kurz: 'Erhalt', text: 'Wenige Sätze, die den Muskel halten.', aussehen: { fill: 'color-mix(in srgb, var(--color-grau) 55%, var(--color-karte2))' } },
  { id: 'normal', kurz: 'Normal', text: 'Übliches Volumen für dein Level.', aussehen: { fill: 'color-mix(in srgb, var(--color-akzent) 48%, var(--color-karte2))' } },
  { id: 'prioritaet', kurz: 'Hoch', text: 'Mehr Wochensätze und ein Platz weiter vorn im Training.', aussehen: { fill: 'var(--color-akzent)', stroke: 'color-mix(in srgb, var(--color-akzent) 60%, white)' } },
]
const PRIO_VON = Object.fromEntries(PRIO.map((p) => [p.id, p])) as Record<Prioritaet, (typeof PRIO)[number]>
const Farbfeld = ({ p }: { p: Prioritaet }) => { const a = PRIO_VON[p].aussehen; return <svg viewBox="0 0 16 16" className="size-4 shrink-0" aria-hidden><circle cx="8" cy="8" r="6.8" fill={a.fill} stroke={a.stroke ?? 'none'} strokeWidth="1.4" strokeDasharray={a.strich} /></svg> }

function Prioritaeten({ e, set }: P) {
  const [m, setM] = useState<Muskel>('brust')
  const p = PRIO_VON[e.prioritaeten[m]]
  const gleich = MUSKELN.every((x) => e.prioritaeten[x] === 'normal')
  return <>
    <p className="-mb-2 text-grau">Tippe einen Muskel an und wähle, wie wichtig er dir ist.</p>
    <KoerperBild gewaehlt={m} onWahl={setM} aussehen={(x) => PRIO_VON[e.prioritaeten[x]].aussehen} sagt={(x) => PRIO_VON[e.prioritaeten[x]].kurz} />
    <Karte className="sticky bottom-[calc(env(safe-area-inset-bottom)+5.5rem)] z-5 !p-3 shadow-2xl">
      <p className="mb-2 text-lg font-semibold" aria-live="polite">{MUSKEL_NAME[m]}</p>
      <Segment label={MUSKEL_NAME[m]} wert={e.prioritaeten[m]} optionen={PRIO.map((x) => [x.id, x.kurz])} onChange={(x) => set({ prioritaeten: { ...e.prioritaeten, [m]: x } })} />
      <p className="mt-2 text-[0.95rem] text-grau">{p.text}</p>
    </Karte>
    <div className="grid grid-cols-2 gap-2">{MUSKELN.map((x) => <button key={x} aria-pressed={m === x} onClick={() => setM(x)} className={cx('flex min-h-14 items-center gap-2.5 rounded-2xl border px-3 py-1.5 text-left', m === x ? 'border-text' : 'border-rand bg-karte')}><Farbfeld p={e.prioritaeten[x]} /><span className="min-w-0 leading-tight"><span className="block">{MUSKEL_NAME[x]}</span><span className="block text-[0.9rem] text-grau">{PRIO_VON[e.prioritaeten[x]].kurz}</span></span></button>)}</div>
    {MUSKELN.every((x) => e.prioritaeten[x] === 'aus') && <p role="alert" className="text-rot">Mindestens ein Muskel muss im Plan bleiben.</p>}
    {!gleich && <Knopf art="neben" onClick={() => set({ prioritaeten: LEER.prioritaeten })}>Alle auf Normal</Knopf>}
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
  const k = { ...planEingabe({ profil: alsDaten(e).daten, ziele: e.ziele }), gemieden: [] }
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
  { id: 'prioritaeten', titel: 'Muskeln gewichten', C: Prioritaeten, ok: (e) => MUSKELN.some((m) => e.prioritaeten[m] !== 'aus') },
  { id: 'einschraenkungen', titel: 'Einschränkungen', C: Einschraenkungen, ok: () => true },
  { id: 'vorlieben', titel: 'Übungen', C: Vorlieben, ok: () => true },
]
export const Hinweiskarte = ({ children }: { children: React.ReactNode }) => <Karte ton="bernstein">{children}</Karte>
