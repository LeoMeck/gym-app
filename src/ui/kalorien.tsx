// Vorschlag zur Kalorienanpassung mit Begründung, dazu der Verlauf der Ziele.
import { ArrowRight, ChevronDown, Flame } from 'lucide-react'
import { useState } from 'react'
import { beantworteAnpassung, ladeAnpassung, ladeEmpfehlungen, ladeZielverlauf } from '../db/bericht'
import { useLiveQuery } from '../db/live'
import { tagAnzeige } from '../domain/datum'
import { ganzzahl } from '../domain/naehrwerte'
import { makroText } from './ernaehrung'
import { IconKreis, Karte, Knopf, melde, tue } from './kit'
import { QuellenLinks } from './uebung'

export const ladeKalorien = async () => ({ anpassung: await ladeAnpassung(), ziele: await ladeZielverlauf(), antworten: await ladeEmpfehlungen() })
export type KalorienDaten = Awaited<ReturnType<typeof ladeKalorien>>
/** Für Seiten, die die Daten nicht selbst laden */
export function KalorienTeil() {
  const d = useLiveQuery(ladeKalorien)
  return d ? <><KalorienKarte d={d.anpassung} /><Zielverlauf d={d} /></> : null
}

export function KalorienKarte({ d }: { d: KalorienDaten['anpassung'] }) {
  const [offen, setOffen] = useState(false)
  if (!d) return null
  const { pruefung: p, ziele } = d, n = p.nachher
  const antworte = (ja: boolean) => void tue(async () => { await beantworteAnpassung(ja, n!); melde(ja ? 'Neue Ziele gelten ab heute.' : 'Deine Ziele bleiben, wie sie sind.') })
  const kurz = !n && p.gruende.length > 1 && !offen
  return (
    <Karte ton={n ? 'akzent' : undefined}>
      <div className="flex items-center gap-3"><IconKreis icon={Flame} ton={n ? 'akzent' : undefined} /><div className="min-w-0 flex-1"><p className="text-[0.95rem] text-grau">{n ? 'Vorschlag für deine Kalorien' : 'Kalorienanpassung'}</p><h2 className="text-lg font-semibold leading-snug">{p.titel}</h2></div></div>
      {n && <div className="mt-3 flex items-center gap-3"><p><span className="block text-2xl font-bold tabular-nums">{ganzzahl(ziele.kcal)}</span><span className="text-[0.9rem] text-grau">bisher</span></p><ArrowRight className="shrink-0 text-grau" aria-label="neu" /><p><span className="block text-2xl font-bold tabular-nums">{ganzzahl(n.kcal)} kcal</span><span className="text-[0.9rem] text-grau">{makroText(n)}</span></p></div>}
      <div className="mt-3 flex flex-col gap-2">{(kurz ? p.gruende.slice(0, 1) : p.gruende).map((g, i) => <p key={g} className={i ? 'text-grau' : ''}>{g}</p>)}</div>
      {kurz ? <button onClick={() => setOffen(true)} className="-mb-2 flex min-h-11 items-center gap-1 text-akzent">Einzelheiten<ChevronDown size={18} aria-hidden /></button> : p.quellen.length > 0 && <div className="mt-2"><QuellenLinks ids={p.quellen} /></div>}
      {n && <div className="mt-3 flex flex-col gap-3"><Knopf onClick={() => antworte(true)}>Neue Ziele übernehmen</Knopf><Knopf art="neben" onClick={() => antworte(false)}>Ablehnen</Knopf></div>}
    </Karte>
  )
}

export function Zielverlauf({ d }: { d: Pick<KalorienDaten, 'ziele' | 'antworten'> }) {
  const [mehr, setMehr] = useState(false)
  if (d.ziele.length < 2 && !d.antworten.length) return null
  return (
    <Karte>
      <h2 className="text-lg font-semibold">Deine Ziele im Verlauf</h2>
      {(mehr ? d.ziele : d.ziele.slice(0, 4)).map((z) => <p key={z.von} className="flex justify-between gap-3 border-t border-rand py-2 first-of-type:border-0"><span>{z.von === z.bis ? tagAnzeige(z.von) : `${tagAnzeige(z.von)} bis ${tagAnzeige(z.bis)}`}<span className="block text-[0.95rem] text-grau">{makroText(z.ziele)}</span></span><span className="shrink-0 font-semibold tabular-nums">{ganzzahl(z.ziele.kcal)} kcal</span></p>)}
      {d.ziele.length > 4 && !mehr && <button onClick={() => setMehr(true)} className="min-h-11 text-akzent">Alle anzeigen</button>}
      {d.antworten.length > 0 && <h3 className="mt-3 font-semibold">Vorschläge der App</h3>}
      {d.antworten.map((a) => <details key={a.id} className="border-t border-rand first-of-type:border-0"><summary className="flex min-h-12 cursor-pointer list-none items-center justify-between gap-3 py-2"><span>{tagAnzeige(a.tag)}<span className="block text-[0.95rem] text-grau">{ganzzahl(a.vorher.kcal)} auf {ganzzahl(a.nachher.kcal)} kcal, {a.status}</span></span><ChevronDown size={20} className="shrink-0 text-grau" aria-hidden /></summary><div className="flex flex-col gap-1.5 pb-3 text-[0.95rem] text-grau">{a.begruendung.map((g) => <p key={g}>{g}</p>)}{a.quellen.length > 0 && <QuellenLinks ids={a.quellen} />}</div></details>)}
    </Karte>
  )
}
