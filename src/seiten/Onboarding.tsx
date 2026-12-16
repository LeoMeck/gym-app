import { Dumbbell, Upload } from 'lucide-react'
import { useEffect, useState } from 'react'
import { db, setzeMeta } from '../db/db'
import { speichereProfil } from '../db/repo'
import { gehe, Knopf, Laedt, tue } from '../ui/kit'
import { nachOben } from '../ui/rahmen'
import { ABSCHNITTE, alsDaten, LEER, type Entwurf } from './Angaben'
import { ImportDialog } from './Backup'

interface Stand { schritt: number; entwurf: Entwurf }
export default function Onboarding() {
  const [stand, setStand] = useState<Stand | null | undefined>(undefined)
  const [importieren, setImportieren] = useState(false)
  useEffect(() => { void tue(async () => { const s = (await db.meta.get('onboarding'))?.wert as Stand | undefined; setStand(s ? { schritt: Math.min(s.schritt, ABSCHNITTE.length - 1), entwurf: { ...LEER, ...s.entwurf } } : null) }) }, [])
  // Eingaben laufend sichern, damit nach dem Schließen nichts fehlt
  useEffect(() => { if (stand) void tue(() => setzeMeta('onboarding', stand)) }, [stand])

  if (stand === undefined) return <Laedt />
  if (stand === null) return (
    <div className="mx-auto flex min-h-(--app-h) max-w-xl flex-col justify-end gap-4 bg-[radial-gradient(ellipse_at_50%_15%,color-mix(in_srgb,var(--color-akzent)_28%,var(--color-grund))_0%,transparent_60%)] px-5 pb-[calc(env(safe-area-inset-bottom)+2rem)]">
      <div className="mb-auto mt-[24dvh] grid size-20 place-items-center rounded-3xl bg-akzent text-auf-akzent"><Dumbbell size={40} /></div>
      <h1 className="text-4xl font-bold">Dein Trainingsplan, Satz für Satz.</h1>
      <p className="mb-4 text-lg text-grau">Alles bleibt auf diesem Gerät. Kein Konto, keine Cloud.</p>
      <Knopf onClick={() => setStand({ schritt: 0, entwurf: LEER })}>Neu starten</Knopf>
      <Knopf art="neben" icon={Upload} onClick={() => setImportieren(true)}>Backup importieren</Knopf>
      {importieren && <ImportDialog onClose={() => setImportieren(false)} />}
    </div>
  )
  const { schritt, entwurf } = stand
  const a = ABSCHNITTE[schritt]
  const letzter = schritt === ABSCHNITTE.length - 1
  const weiter = async () => {
    if (!letzter) { setStand({ ...stand, schritt: schritt + 1 }); nachOben(); return }
    const d = alsDaten(entwurf)
    if (await tue(() => speichereProfil(d.daten, d.ziele))) { await db.meta.delete('onboarding'); gehe('plan-wahl', true) }
  }
  return (
    <div className="mx-auto min-h-(--app-h) max-w-xl px-4 pb-36 pt-[calc(env(safe-area-inset-top)+1.25rem)]">
      <div className="mb-5 h-1.5 overflow-hidden rounded-full bg-karte2" role="progressbar" aria-label="Fortschritt" aria-valuemin={1} aria-valuemax={ABSCHNITTE.length} aria-valuenow={schritt + 1}><div className="h-full rounded-full bg-akzent transition-all" style={{ width: `${((schritt + 1) / ABSCHNITTE.length) * 100}%` }} /></div>
      <p className="text-grau">Schritt {schritt + 1} von {ABSCHNITTE.length}</p>
      <h1 className="mb-5 text-3xl font-bold">{a.titel}</h1>
      <div key={a.id} className="auf flex flex-col gap-5"><a.C e={entwurf} set={(x) => setStand((s) => s && { ...s, entwurf: { ...s.entwurf, ...x } })} /></div>
      <div className="fixed inset-x-0 bottom-0 border-t border-rand bg-grund/95 px-4 pb-[calc(env(safe-area-inset-bottom)+0.75rem)] pt-3 backdrop-blur">
        <div className="mx-auto flex max-w-xl gap-3">
          <Knopf art="neben" className="!w-auto" onClick={() => setStand(schritt ? { ...stand, schritt: schritt - 1 } : null)}>Zurück</Knopf>
          <Knopf disabled={!a.ok(entwurf)} onClick={() => void weiter()}>{letzter ? 'Pläne ansehen' : 'Weiter'}</Knopf>
        </div>
      </div>
    </div>
  )
}
