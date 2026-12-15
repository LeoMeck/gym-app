import { useLiveQuery } from 'dexie-react-hooks'
import { ArrowDown, ArrowUp, Info, Plus, Replace, Trash2 } from 'lucide-react'
import { useEffect, useState } from 'react'
import { UEBUNG } from '../data/uebungen'
import { aktiverPlan, ladeProfil, planEingabe, speicherePlan } from '../db/repo'
import { pruefePlan, tagMinuten, vorgabeFuer, wochenZiel, type EntwurfTag, type EntwurfUebung } from '../domain/planer'
import { Bestaetigung, eingabeStil, gehe, Karte, Knopf, Laedt, melde, Seite, Sheet, Stepper, tue } from '../ui/kit'
import { bereich, UebungInfo, UebungWaehlen } from '../ui/uebung'
import { VolumenTabelle } from './PlanWahl'

export default function PlanBearbeiten() {
  const d = useLiveQuery(async () => ({ plan: await aktiverPlan(), profil: await ladeProfil() }))
  const [tage, setTage] = useState<EntwurfTag[] | null>(null)
  const [edit, setEdit] = useState<[number, number] | null>(null)
  const [wahl, setWahl] = useState<{ t: number; u: number | null } | null>(null)
  const [info, setInfo] = useState<string | null>(null)
  const [verwerfen, setVerwerfen] = useState(false)
  useEffect(() => {
    if (d?.plan && !tage) setTage(d.plan.tage.map((t) => ({ name: t.name, muskeln: t.muskeln, uebungen: t.uebungen.map(({ uebungId, saetze, wdhMin, wdhMax, rir, pauseSek }) => ({ uebungId, saetze, wdhMin, wdhMax, rir, pauseSek })) })))
  }, [d, tage])
  const [geaendert, setGeaendert] = useState(false)
  if (!d?.plan || !d.profil || !tage) return <Laedt />
  const e = planEingabe(d.profil)
  const plan = d.plan.plan
  const setze = (f: (x: EntwurfTag[]) => void) => { setTage((alt) => { const n = structuredClone(alt!); f(n); return n }); setGeaendert(true) }
  const aendere = (t: number, u: number, x: Partial<EntwurfUebung>) => setze((n) => { Object.assign(n[t].uebungen[u], x) })
  const ziel = wochenZiel(e)
  const speichern = () => void tue(async () => { await speicherePlan({ name: plan.name, splitId: plan.splitId, tage, level: e.level }, plan); melde('Plan gespeichert.'); gehe('training', true) })
  const u = edit && tage[edit[0]].uebungen[edit[1]]
  return (
    <div className="pb-20">
      <Seite titel="Plan bearbeiten" ober={plan.name}>
        <p className="text-grau">Änderungen gelten ab dem nächsten Training. Bisherige Trainings bleiben, wie sie waren.</p>
        {pruefePlan(tage, ziel, e).map((h) => <Karte key={h.text} ton={h.typ === 'warnung' ? 'bernstein' : undefined}>{h.text}</Karte>)}
        {tage.map((t, ti) => (
          <Karte key={ti}>
            <div className="mb-2 flex items-center gap-3"><input aria-label={`Name von Tag ${ti + 1}`} className={eingabeStil + ' font-semibold'} maxLength={60} value={t.name} onChange={(x) => setze((n) => { n[ti].name = x.target.value })} /><span className="shrink-0 text-grau">{tagMinuten(t.uebungen)} min</span></div>
            {t.uebungen.map((x, ui) => <button key={x.uebungId + ui} className="flex min-h-13 w-full items-center justify-between gap-3 border-t border-rand py-2 text-left" onClick={() => setEdit([ti, ui])}><span>{UEBUNG[x.uebungId].name}</span><span className="shrink-0 text-[0.95rem] text-grau">{x.saetze} × {bereich(x, UEBUNG[x.uebungId].zeit)}</span></button>)}
            <Knopf klein art="text" icon={Plus} className="mt-1 !px-0" onClick={() => setWahl({ t: ti, u: null })}>Übung hinzufügen</Knopf>
          </Karte>
        ))}
        <Karte><h2 className="mb-3 text-lg font-semibold">Wochensätze</h2><VolumenTabelle tage={tage} ziel={ziel} /></Karte>
        <Knopf art="text" onClick={() => gehe('profil/prioritaeten')}>Prioritäten ändern</Knopf>
      </Seite>
      <div className="fixed inset-x-0 bottom-0 z-10 border-t border-rand bg-grund/95 px-4 pb-[calc(env(safe-area-inset-bottom)+0.75rem)] pt-3 backdrop-blur"><div className="mx-auto flex max-w-xl gap-3"><Knopf art="neben" className="!w-auto" onClick={() => (geaendert ? setVerwerfen(true) : gehe('training', true))}>Zurück</Knopf><Knopf disabled={!geaendert} onClick={speichern}>Speichern</Knopf></div></div>

      {edit && u && <Sheet titel={UEBUNG[u.uebungId].name} onClose={() => setEdit(null)}>
        <div key={u.uebungId} className="flex flex-col gap-3">
          {([['Sätze', 'saetze', 1, 1, 10], [UEBUNG[u.uebungId].zeit ? 'Sekunden von' : 'Wiederholungen von', 'wdhMin', UEBUNG[u.uebungId].zeit ? 5 : 1, 1, 300], ['bis', 'wdhMax', UEBUNG[u.uebungId].zeit ? 5 : 1, 1, 300], ['Ziel-RIR', 'rir', 1, 0, 5], ['Pause in Sekunden', 'pauseSek', 15, 0, 600]] as const).map(([l, f, stufe, min, max]) => (
            <div key={f} className="grid grid-cols-[1fr_11rem] items-center gap-3"><span>{l}</span><Stepper ganz label={l} wert={u[f]} stufe={stufe} min={min} max={max} onChange={(w) => aendere(edit[0], edit[1], { [f]: w })} /></div>
          ))}
          {u.wdhMin > u.wdhMax && <p role="alert" className="text-rot">Der untere Wert darf nicht größer sein als der obere.</p>}
        </div>
        <div className="grid grid-cols-2 gap-2">
          <Knopf klein art="neben" icon={ArrowUp} disabled={edit[1] === 0} onClick={() => { setze((n) => { const a = n[edit[0]].uebungen; a.splice(edit[1] - 1, 0, ...a.splice(edit[1], 1)) }); setEdit([edit[0], edit[1] - 1]) }}>Nach oben</Knopf>
          <Knopf klein art="neben" icon={ArrowDown} disabled={edit[1] === tage[edit[0]].uebungen.length - 1} onClick={() => { setze((n) => { const a = n[edit[0]].uebungen; a.splice(edit[1] + 1, 0, ...a.splice(edit[1], 1)) }); setEdit([edit[0], edit[1] + 1]) }}>Nach unten</Knopf>
          <Knopf klein art="neben" icon={Replace} onClick={() => { setWahl({ t: edit[0], u: edit[1] }); setEdit(null) }}>Tauschen</Knopf>
          <Knopf klein art="neben" icon={Info} onClick={() => setInfo(u.uebungId)}>Anleitung</Knopf>
        </div>
        <Knopf art="gefahr" icon={Trash2} disabled={tage[edit[0]].uebungen.length === 1} onClick={() => { setze((n) => { n[edit[0]].uebungen.splice(edit[1], 1) }); setEdit(null) }}>Aus dem Plan entfernen</Knopf>
        {tage[edit[0]].uebungen.length === 1 && <p className="text-grau">Ein Tag braucht mindestens eine Übung.</p>}
      </Sheet>}
      {wahl && <UebungWaehlen titel={wahl.u === null ? 'Übung hinzufügen' : 'Übung tauschen'} kontext={e} ersatzFuer={wahl.u === null ? undefined : tage[wahl.t].uebungen[wahl.u].uebungId} ohne={tage[wahl.t].uebungen.map((x) => x.uebungId)} onClose={() => setWahl(null)}
        onWahl={(id) => {
          setze((n) => {
            const v = { uebungId: id, ...vorgabeFuer(UEBUNG[id], e, false) }
            if (wahl.u === null) n[wahl.t].uebungen.push(v)
            else n[wahl.t].uebungen[wahl.u] = { ...v, saetze: n[wahl.t].uebungen[wahl.u].saetze }
          })
          setWahl(null)
        }} />}
      {info && <UebungInfo id={info} kontext={e} onClose={() => setInfo(null)} />}
      {verwerfen && <Bestaetigung titel="Änderungen verwerfen?" text="Deine Änderungen am Plan sind noch nicht gespeichert." ja="Verwerfen" gefahr onJa={() => gehe('training', true)} onClose={() => setVerwerfen(false)} />}
    </div>
  )
}
