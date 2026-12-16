import { useLiveQuery } from 'dexie-react-hooks'
import { useEffect, useState } from 'react'
import { aktiverPlan, ladeProfil, planEingabe, speicherePlan } from '../db/repo'
import { pruefePlan, wochenZiel, type EntwurfTag } from '../domain/planer'
import { Bestaetigung, gehe, Karte, Knopf, Laedt, melde, Seite, tue } from '../ui/kit'
import { PlanEditor } from '../ui/planeditor'
import { VolumenTabelle } from './PlanWahl'

export default function PlanBearbeiten() {
  const d = useLiveQuery(async () => ({ plan: await aktiverPlan(), profil: await ladeProfil() }))
  const [tage, setTage] = useState<EntwurfTag[] | null>(null)
  const [verwerfen, setVerwerfen] = useState(false)
  const [geaendert, setGeaendert] = useState(false)
  useEffect(() => {
    if (d?.plan && !tage) setTage(d.plan.tage.map((t) => ({ name: t.name, muskeln: t.muskeln, uebungen: t.uebungen.map(({ uebungId, saetze, wdhMin, wdhMax, rir, pauseSek }) => ({ uebungId, saetze, wdhMin, wdhMax, rir, pauseSek })) })))
  }, [d, tage])
  if (!d?.plan || !d.profil || !tage) return <Laedt />
  const e = planEingabe(d.profil)
  const plan = d.plan.plan
  const ziel = wochenZiel(e, tage.length)
  const speichern = () => void tue(async () => { await speicherePlan({ name: plan.name, splitId: plan.splitId, tage, level: e.level }, plan); melde('Plan gespeichert.'); gehe('training', true) })
  return (
    <div className="pb-20">
      <Seite titel="Plan bearbeiten" ober={plan.name}>
        <p className="text-grau">Änderungen gelten ab dem nächsten Training. Bisherige Trainings bleiben, wie sie waren.</p>
        {pruefePlan(tage, ziel, e).map((h) => <Karte key={h.text} ton={h.typ === 'warnung' ? 'bernstein' : undefined}>{h.text}</Karte>)}
        <PlanEditor tage={tage} e={e} onChange={(t) => { setTage(t); setGeaendert(true) }} />
        <Karte><h2 className="mb-3 text-lg font-semibold">Wochensätze</h2><VolumenTabelle tage={tage} ziel={ziel} /></Karte>
        <Knopf art="text" onClick={() => gehe('profil/prioritaeten')}>Prioritäten ändern</Knopf>
      </Seite>
      <div className="fixed inset-x-0 bottom-0 z-10 border-t border-rand bg-grund/95 px-4 pb-[calc(env(safe-area-inset-bottom)+0.75rem)] pt-3 backdrop-blur"><div className="mx-auto flex max-w-xl gap-3"><Knopf art="neben" className="!w-auto" onClick={() => (geaendert ? setVerwerfen(true) : gehe('training', true))}>Zurück</Knopf><Knopf disabled={!geaendert} onClick={speichern}>Speichern</Knopf></div></div>
      {verwerfen && <Bestaetigung titel="Änderungen verwerfen?" text="Deine Änderungen am Plan sind noch nicht gespeichert." ja="Verwerfen" gefahr onJa={() => gehe('training', true)} onClose={() => setVerwerfen(false)} />}
    </div>
  )
}
