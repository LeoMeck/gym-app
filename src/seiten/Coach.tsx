// Coach (v4): Übersicht aller Hinweise, Einzelansicht mit Begründung, Annehmen nach Bestätigung, Ablehnen.
import { BatteryLow, Check, ChevronRight, Dumbbell, Lightbulb, Repeat, TrendingUp, X, type LucideIcon } from 'lucide-react'
import { useState } from 'react'
import { UEBUNG } from '../data/uebungen'
import { beantworteHinweis, ladeBeantwortete, ladeHinweis, ladeOffeneHinweise } from '../db/coach'
import { useLiveQuery } from '../db/live'
import { aktiverPlan } from '../db/repo'
import { SCHWELLEN, type Aktion, type CoachRow, type Regel } from '../domain/coach'
import { datumKurz } from '../domain/datum'
import { Bestaetigung, cx, gehe, Karte, Knopf, Laedt, melde, Seite, tue } from '../ui/kit'
import { QuellenLinks } from '../ui/uebung'

const ICON: Record<Regel, LucideIcon> = { stagnation: Repeat, zu_wenig: Dumbbell, zu_viel: Dumbbell, deload: BatteryLow, kraft: TrendingUp, alternative: Repeat }
export const hinweisIcon = (r: Regel) => ICON[r]

/** Zeile für Dashboard und Übersicht */
export function HinweisZeile({ h, onClick }: { h: CoachRow; onClick: () => void }) {
  const I = ICON[h.regel]
  return (
    <button onClick={onClick} className="flex min-h-14 w-full items-center gap-3 border-t border-rand py-2.5 text-left first-of-type:border-0">
      <span className={cx('grid size-10 shrink-0 place-items-center rounded-full', h.positiv ? 'bg-gruen/12 text-gruen' : 'bg-bernstein/12 text-bernstein')}><I size={20} aria-hidden /></span>
      <span className="min-w-0 flex-1"><span className="block font-semibold leading-snug">{h.titel}</span><span className="line-clamp-2 block text-[0.95rem] text-grau">{h.text}</span></span>
      <ChevronRight size={20} className="shrink-0 text-grau" aria-hidden />
    </button>
  )
}

/** Was beim Annehmen passiert, in Worten */
function AktionText({ a, tage }: { a: Aktion; tage: string[] }) {
  if (a.art === 'deload') return <p>Diese Woche wird zur Deload-Woche: halbe Satzzahl, etwa 10 % weniger Gewicht. Danach beginnt der Block neu.</p>
  if (a.art === 'tausch') return <p><b>{UEBUNG[a.uebungId]?.name}</b> wird im Plan durch <b>{UEBUNG[a.neuId]?.name}</b> ersetzt{tage.length ? ` (${tage.join(', ')})` : ''}. Sätze und Wiederholungen bleiben.</p>
  return <ul className="flex list-disc flex-col gap-1 pl-5">{a.aenderungen.map((x) => <li key={x.tagName + x.uebungId}>{x.tagName}: {UEBUNG[x.uebungId]?.name} {x.von} → {x.nach} Sätze</li>)}</ul>
}

export function CoachHinweisSeite({ id }: { id: string }) {
  const d = useLiveQuery(async () => ({ h: await ladeHinweis(id), plan: await aktiverPlan() }), [id])
  const [frage, setFrage] = useState(false)
  if (!d) return <Laedt />
  const { h } = d
  if (!h) return <Seite titel="Hinweis" zurueck="coach"><Karte><p>Diesen Hinweis gibt es nicht mehr. Er trifft wahrscheinlich nicht mehr zu.</p></Karte></Seite>
  const offen = h.status === 'offen'
  const tage = h.aktion?.art === 'tausch' ? d.plan?.tage.filter((t) => t.uebungen.some((u) => u.uebungId === (h.aktion as { uebungId: string }).uebungId)).map((t) => t.name) ?? [] : []
  const antworte = (ja: boolean) => void tue(async () => {
    await beantworteHinweis(h.id, ja)
    melde(ja ? (h.aktion ? 'Plan angepasst. Alte Trainings bleiben, wie sie waren.' : 'Gut, vermerkt.') : `Abgelehnt. Frühestens in ${SCHWELLEN.ruheTage / 7} Wochen wieder.`)
    gehe('coach', true)
  })
  return (
    <Seite titel="Coach" ober={h.positiv ? 'Gute Entwicklung' : 'Hinweis'} zurueck="coach">
      <Karte ton={h.positiv ? 'akzent' : 'bernstein'}>
        <h2 className="text-xl font-bold leading-snug">{h.titel}</h2>
        <p className="mt-2">{h.text}</p>
      </Karte>
      <Karte>
        <h3 className="flex items-center gap-2 font-semibold"><Lightbulb size={18} className="text-akzent" aria-hidden />Warum?</h3>
        <ul className="mt-2 flex list-disc flex-col gap-1.5 pl-5 text-grau">{h.begruendung.map((b) => <li key={b}>{b}</li>)}</ul>
        <div className="mt-2">{h.quelle === 'praxisregel' ? <p className="text-[0.9rem] text-grau">Grundlage: Praxisregel, keine einzelne Studie.</p> : <QuellenLinks ids={[h.quelle]} />}</div>
      </Karte>
      {h.aktion && <Karte><h3 className="mb-2 font-semibold">{offen ? 'Wenn du annimmst' : 'Vorschlag'}</h3><AktionText a={h.aktion} tage={tage} /></Karte>}
      {offen ? <>
        <Knopf icon={Check} onClick={() => (h.aktion ? setFrage(true) : antworte(true))}>{h.aktion ? 'Annehmen' : 'Verstanden'}</Knopf>
        <Knopf art="neben" icon={X} onClick={() => antworte(false)}>{h.aktion ? 'Ablehnen' : 'Nicht hilfreich'}</Knopf>
        <p className="text-center text-[0.95rem] text-grau">Beantwortete Hinweise kommen frühestens nach {SCHWELLEN.ruheTage / 7} Wochen wieder.</p>
      </> : <p className="text-grau">{h.status === 'angenommen' ? 'Angenommen' : 'Abgelehnt'}{h.beantwortetAt ? ` am ${datumKurz(h.beantwortetAt)}` : ''}.</p>}
      {frage && h.aktion && <Bestaetigung titel="Plan ändern?" text={<div className="flex flex-col gap-2"><AktionText a={h.aktion} tage={tage} /><p>Dein Plan bekommt eine neue Version. Bisherige Trainings bleiben unverändert.</p></div>} ja="Ja, Plan ändern" onJa={() => antworte(true)} onClose={() => setFrage(false)} />}
    </Seite>
  )
}

export default function Coach() {
  const d = useLiveQuery(async () => ({ offen: await ladeOffeneHinweise(), alt: await ladeBeantwortete() }))
  const [n, setN] = useState(10)
  if (!d) return <Laedt />
  return (
    <Seite titel="Coach" zurueck="dashboard">
      <p className="text-grau">Der Coach prüft deine Trainings nach festen Regeln, ohne KI. Jeder Hinweis zeigt die Daten dahinter. Planänderungen passieren nur, wenn du zustimmst.</p>
      <Karte className="!py-2">
        <h2 className="pt-1 text-lg font-semibold">Offen</h2>
        {d.offen.length ? d.offen.map((h) => <HinweisZeile key={h.id} h={h} onClick={() => gehe(`coach/${h.id}`)} />) : <p className="py-2 text-grau">Gerade nichts. Der Coach meldet sich, wenn ihm in deinen Trainings etwas auffällt.</p>}
      </Karte>
      {d.alt.length > 0 && <Karte className="!py-2">
        <h2 className="pt-1 text-lg font-semibold">Beantwortet</h2>
        {d.alt.slice(0, n).map((h) => <button key={h.id} onClick={() => gehe(`coach/${h.id}`)} className="flex min-h-12 w-full items-center justify-between gap-3 border-t border-rand py-2 text-left first-of-type:border-0"><span className="min-w-0">{h.titel}</span><span className="shrink-0 text-[0.95rem] text-grau">{h.status === 'angenommen' ? 'angenommen' : 'abgelehnt'}</span></button>)}
        {d.alt.length > n && <button onClick={() => setN(n + 20)} className="min-h-11 text-akzent">Mehr anzeigen</button>}
      </Karte>}
      <Karte><h2 className="font-semibold">Wann sich der Coach meldet</h2><ul className="mt-2 flex list-disc flex-col gap-1 pl-5 text-[0.95rem] text-grau">
        <li>Stagnation: {SCHWELLEN.stagnationWochen} Wochen ohne höheres geschätztes Maximum bei einer Übung (Praxisregel).</li>
        <li>Deload: in {SCHWELLEN.abfallTrainings} von {SCHWELLEN.abfallVon} Trainings mehrere Übungen schwächer als beim letzten Mal (Praxisregel, Leistungsabfall als Warnzeichen nach Grandou 2020).</li>
        <li>Volumen: Sätze pro Woche im Schnitt unter oder über dem Zielbereich aus deiner Planerstellung.</li>
        <li>Alternativübung: Übung in {SCHWELLEN.ausgelassen} der letzten 3 Male ausgelassen oder getauscht.</li>
        <li>Kraft: geschätztes Maximum einer Grundübung in 6 Wochen um mindestens {SCHWELLEN.kraftProzent} % gestiegen.</li>
      </ul><p className="mt-2 text-[0.9rem] text-grau">Keine medizinischen Aussagen. Bei Schmerzen frag eine Ärztin oder einen Arzt.</p></Karte>
    </Seite>
  )
}
