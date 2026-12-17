import { useLiveQuery } from '../db/live'
import { Plus, X } from 'lucide-react'
import { useState, type ReactNode } from 'react'
import { ladeErnaehrung, ladeZiele, speichereErnaehrung } from '../db/ernaehrung'
import { ladeProfil } from '../db/repo'
import { ALLTAGE, ALLTAG_NAME, BERUFE, BERUF_NAME, ERNAEHRUNGSZIELE, ERNAEHRUNGSZIEL_NAME, pruefeEigeneZiele, zielAusTraining, type Makros } from '../domain/bedarf'
import type { ErnaehrungDaten } from '../domain/ernaehrung'
import { ALLERGEN_IDS, ALLERGENE, ERNAEHRUNGSFORMEN, FORM_NAME, ganzzahl } from '../domain/naehrwerte'
import { KalorienKarte, Zielverlauf } from '../ui/kalorien'
import { Chip, cx, eingabeStil, Feld, gehe, Karte, Knopf, Laedt, melde, Segment, Seite, Sheet, tue, ZahlFeld } from '../ui/kit'
import { QuellenLinks } from '../ui/uebung'

type Entwurf = Omit<ErnaehrungDaten, 'schritte'> & { schritte: number | null }
const wechsle = <T,>(xs: T[], x: T) => (xs.includes(x) ? xs.filter((y) => y !== x) : [...xs, x])
const BERUF_TEXT: Record<(typeof BERUFE)[number], string> = { sitzend: 'Büro, Studium, Schule, Fahren', gemischt: 'Zum Beispiel Labor oder Unterricht', stehend: 'Verkauf, Gastronomie, Pflege', koerperlich: 'Bau, Landwirtschaft, Umzüge' }

function Wortliste({ label, hinweis, platz, werte, onChange }: { label: string; hinweis: string; platz: string; werte: string[]; onChange: (x: string[]) => void }) {
  const [t, setT] = useState('')
  const dazu = () => { const neu = t.split(',').map((x) => x.trim().slice(0, 60)).filter((x) => x.length > 1 && !werte.some((w) => w.toLowerCase() === x.toLowerCase())); if (neu.length) onChange([...werte, ...neu].slice(0, 100)); setT('') }
  return (
    <Feld label={label} hinweis={hinweis}>
      <div className="flex gap-2"><input aria-label={label} className={eingabeStil} value={t} placeholder={platz} maxLength={200} enterKeyHint="done" onChange={(e) => setT(e.target.value)} onBlur={dazu} onKeyDown={(e) => e.key === 'Enter' && dazu()} /><button aria-label={`${label} hinzufügen`} onClick={dazu} className="grid size-12 shrink-0 place-items-center rounded-full bg-karte2"><Plus size={20} /></button></div>
      {werte.length > 0 && <div className="flex flex-wrap gap-2">{werte.map((w) => <button key={w} aria-label={`${w} entfernen`} onClick={() => onChange(werte.filter((x) => x !== w))} className="flex min-h-11 items-center gap-1.5 rounded-full border border-akzent bg-akzent/20 px-4">{w}<X size={16} aria-hidden /></button>)}</div>}
    </Feld>
  )
}
const Leiste = ({ children }: { children: ReactNode }) => <div className="fixed inset-x-0 bottom-0 z-10 border-t border-rand bg-grund/95 px-4 pb-[calc(var(--unten)+0.75rem)] pt-3 backdrop-blur"><div className="mx-auto flex max-w-xl gap-3">{children}</div></div>

/** Abfrage beim ersten Öffnen, später aus dem Profil erreichbar. Gespeichert wird erst mit dem Knopf unten. */
export function ErnaehrungAngaben() {
  const d = useLiveQuery(async () => ({ da: await ladeErnaehrung(), profil: await ladeProfil() }))
  const [aend, setAend] = useState<Partial<Entwurf>>({})
  if (!d?.profil) return <Laedt />
  const erste = !d.da
  const start: Entwurf = d.da ?? { beruf: 'sitzend', alltag: 'etwas', schritte: null, ziel: zielAusTraining(d.profil.ziele), zielKg: null, form: 'alles', allergien: [], unvertraeglich: [], ungemocht: [], eigeneZiele: null }
  const e: Entwurf = { ...start, ...aend }
  const set = (x: Partial<Entwurf>) => setAend((y) => ({ ...y, ...x }))
  const ok = e.schritte !== null && (e.ziel !== 'zielgewicht' || e.zielKg !== null)
  const speichern = () => void tue(async () => {
    const { beruf, alltag, schritte, ziel, zielKg, form, allergien, unvertraeglich, ungemocht, eigeneZiele } = e
    await speichereErnaehrung({ beruf, alltag, schritte: schritte!, ziel, zielKg, form, allergien, unvertraeglich, ungemocht, eigeneZiele })
    if (erste) gehe('ernaehrung-ziele')
    else { melde(eigeneZiele ? 'Gespeichert. Deine selbst eingegebenen Ziele bleiben.' : 'Gespeichert.'); gehe('ernaehrung-ziele', true) }
  })
  return (
    <div className="pb-20">
      <Seite titel={erste ? 'Deine Ernährung' : 'Ernährung'} ober={erste ? 'Einmal einrichten' : undefined}>
        {erste && <p className="text-grau">Daraus berechnet die App, wie viel du am Tag essen solltest. Alter, Größe, Gewicht und Training kennt sie schon. Ungefähre Angaben reichen.</p>}
        <Feld label="Beruf oder Ausbildung">
          <div role="radiogroup" aria-label="Beruf oder Ausbildung" className="flex flex-col gap-2">{BERUFE.map((b) => <button key={b} role="radio" aria-checked={e.beruf === b} onClick={() => set({ beruf: b })} className={cx('min-h-14 rounded-2xl border px-4 py-2 text-left', e.beruf === b ? 'border-akzent bg-akzent/15' : 'border-rand bg-karte')}><span className="block font-semibold">{BERUF_NAME[b]}</span><span className="block text-[0.95rem] text-grau">{BERUF_TEXT[b]}</span></button>)}</div>
        </Feld>
        <Feld label="Bewegung im Alltag" hinweis="Haushalt, Garten, Radfahren. Ohne Krafttraining und ohne Schritte."><Segment label="Bewegung im Alltag" wert={e.alltag} optionen={ALLTAGE.map((a) => [a, ALLTAG_NAME[a]])} onChange={(alltag) => set({ alltag })} /></Feld>
        <div><ZahlFeld label="Schritte pro Tag" einheit="Schritte" ganz min={0} max={60000} wert={e.schritte} onChange={(schritte) => set({ schritte })} /><p className="mt-2 text-[0.95rem] text-grau">Den Durchschnitt findest du in der Health-App unter „Schritte“.</p></div>
        <Feld label="Ernährungsziel" hinweis={erste ? 'Vorausgewählt nach deinen Trainingszielen.' : undefined}><div role="group" aria-label="Ernährungsziel" className="flex flex-wrap gap-2">{ERNAEHRUNGSZIELE.map((z) => <Chip key={z} an={e.ziel === z} onClick={() => set({ ziel: z })}>{ERNAEHRUNGSZIEL_NAME[z]}</Chip>)}</div></Feld>
        {e.ziel === 'zielgewicht' && <ZahlFeld label="Zielgewicht" einheit="kg" min={35} max={300} wert={e.zielKg} onChange={(zielKg) => set({ zielKg })} />}
        <Feld label="Was isst du?"><div role="group" aria-label="Was isst du?" className="flex flex-wrap gap-2">{ERNAEHRUNGSFORMEN.map((f) => <Chip key={f} an={e.form === f} onClick={() => set({ form: f })}>{FORM_NAME[f]}</Chip>)}</div></Feld>
        <Feld label="Allergien und Unverträglichkeiten" hinweis="Die App warnt dich bei Treffern. Die Produktdaten können Lücken haben, deshalb zählt immer die Packung."><div className="flex flex-wrap gap-2">{ALLERGEN_IDS.map((a) => <Chip key={a} an={e.allergien.includes(a)} onClick={() => set({ allergien: wechsle(e.allergien, a) })}>{ALLERGENE[a].name}</Chip>)}</div></Feld>
        <Wortliste label="Weitere Unverträglichkeiten" hinweis="Die App sucht das Wort im Namen und in den Zutaten." platz="z. B. Fruktose" werte={e.unvertraeglich} onChange={(unvertraeglich) => set({ unvertraeglich })} />
        <Wortliste label="Mag ich nicht" hinweis="Du bekommst einen Hinweis, wenn es enthalten ist." platz="z. B. Rosinen" werte={e.ungemocht} onChange={(ungemocht) => set({ ungemocht })} />
      </Seite>
      <Leiste>
        <Knopf art="neben" className="!w-auto" onClick={() => gehe(erste ? 'dashboard' : 'ernaehrung-ziele', true)}>{erste ? 'Später' : 'Abbrechen'}</Knopf>
        <Knopf disabled={!ok || (!erste && !Object.keys(aend).length)} onClick={speichern}>{erste ? 'Bedarf berechnen' : 'Speichern'}</Knopf>
      </Leiste>
    </div>
  )
}

const ZIELFELDER: [keyof Makros, string, string, number, number][] = [['kcal', 'Kalorien', 'kcal', 800, 10000], ['protein', 'Protein', 'g', 0, 600], ['kh', 'Kohlenhydrate', 'g', 0, 1500], ['fett', 'Fett', 'g', 0, 500]]
function EigeneZiele({ start, bmr, eigen, speichere, onClose }: { start: Makros; bmr: number; eigen: boolean; speichere: (m: Makros | null) => void; onClose: () => void }) {
  const [m, setM] = useState<{ [K in keyof Makros]: number | null }>(start)
  const voll = Object.values(m).every((x) => x !== null)
  const hinweise = voll ? pruefeEigeneZiele(m as Makros, { bmr }) : []
  return (
    <Sheet titel="Ziele anpassen" onClose={onClose}>
      <div className="grid grid-cols-2 gap-3">{ZIELFELDER.map(([k, l, e, min, max]) => <ZahlFeld key={k} label={l} einheit={e} ganz min={min} max={max} wert={start[k]} onChange={(x) => setM((y) => ({ ...y, [k]: x }))} />)}</div>
      {hinweise.map((h) => <p key={h} className="text-bernstein">{h}</p>)}
      <Knopf disabled={!voll} onClick={() => speichere(m as Makros)}>Eigene Ziele speichern</Knopf>
      {eigen && <Knopf art="neben" onClick={() => speichere(null)}>Wieder berechnete Ziele nutzen</Knopf>}
    </Sheet>
  )
}

export function ErnaehrungZiele() {
  const z = useLiveQuery(ladeZiele)
  const [offen, setOffen] = useState(false)
  if (z === undefined) return <Laedt />
  if (!z) return <ErnaehrungAngaben />
  const { angaben, bedarf, ziele } = z
  const eigen = !!angaben.eigeneZiele
  const speichere = (m: Makros | null) => void tue(async () => { const { id: _i, createdAt: _c, updatedAt: _u, ...d } = angaben; await speichereErnaehrung({ ...d, eigeneZiele: m }); setOffen(false); melde(m ? 'Eigene Ziele gespeichert.' : 'Die App rechnet wieder für dich.') })
  return (
    <Seite titel="Deine Tagesziele" zurueck="ernaehrung">
      <Karte ton="akzent">
        <p className="text-grau">{eigen ? 'Von dir festgelegt' : `Berechnet für: ${ERNAEHRUNGSZIEL_NAME[angaben.ziel]}`}</p>
        <p className="text-4xl font-bold">{ganzzahl(ziele.kcal)} kcal</p>
        <p className="mt-1">{ganzzahl(ziele.protein)} g Protein · {ganzzahl(ziele.kh)} g Kohlenhydrate · <span className="whitespace-nowrap">{ganzzahl(ziele.fett)} g Fett</span></p>
      </Karte>
      {bedarf.hinweise.map((h) => <Karte key={h} ton="bernstein"><p>{h}</p></Karte>)}
      <Knopf onClick={() => gehe('ernaehrung')}>Zur Tagesübersicht</Knopf>
      <div className="grid grid-cols-2 gap-3"><Knopf art="neben" className="!px-3" onClick={() => setOffen(true)}>Ziele anpassen</Knopf><Knopf art="neben" className="!px-3" onClick={() => gehe('ernaehrung-angaben')}>Angaben ändern</Knopf></div>
      <KalorienKarte />
      <Zielverlauf />
      <h2 className="mt-2 text-2xl font-bold">So wird gerechnet</h2>
      {eigen && <p className="-mt-2 text-grau">Das wäre der berechnete Vorschlag. Es gelten deine eigenen Ziele.</p>}
      {bedarf.schritte.map((s) => <Karte key={s.titel}><p className="flex justify-between gap-3 text-lg font-semibold"><span>{s.titel}</span><span className="whitespace-nowrap">{s.wert}</span></p><p className="mt-1 text-[0.95rem] text-grau">{s.text}</p>{s.quellen && <QuellenLinks ids={s.quellen} />}</Karte>)}
      <p className="text-grau">Das sind Schätzungen, keine Messung und keine medizinische Beratung. Bei Erkrankungen oder Essstörungen frag vorher eine Ärztin oder einen Arzt.</p>
      {offen && <EigeneZiele start={ziele} bmr={bedarf.bmr} eigen={eigen} speichere={speichere} onClose={() => setOffen(false)} />}
    </Seite>
  )
}
