// Auswahl, wie die App genutzt wird. Beim ersten Start und in den Einstellungen.
import { Check, Dumbbell, Footprints, Sparkles, type LucideIcon } from 'lucide-react'
import { NUTZUNG_INFO, NUTZUNGEN, type Nutzung } from '../domain/types'
import { cx } from './kit'

const ICON: Record<Nutzung, LucideIcon> = { komplett: Sparkles, training: Dumbbell, begleiter: Footprints }

export function NutzungWahl({ wert, onChange }: { wert: Nutzung | null; onChange: (n: Nutzung) => void }) {
  return (
    <div role="radiogroup" aria-label="Nutzung der App" className="flex flex-col gap-2.5">
      {NUTZUNGEN.map((n) => {
        const I = ICON[n], an = wert === n
        return (
          <button key={n} role="radio" aria-checked={an} onClick={() => onChange(n)} className={cx('flex min-h-16 w-full items-start gap-3 rounded-3xl border p-4 text-left', an ? 'border-akzent bg-akzentkarte' : 'border-rand bg-karte')}>
            <span className={cx('grid size-11 shrink-0 place-items-center rounded-full', an ? 'bg-akzent text-auf-akzent' : 'bg-karte2 text-text')}>{an ? <Check size={22} strokeWidth={3} aria-hidden /> : <I size={22} aria-hidden />}</span>
            <span className="min-w-0"><span className="block text-lg font-semibold">{NUTZUNG_INFO[n].name}</span><span className="block text-[0.95rem] text-grau">{NUTZUNG_INFO[n].text}</span></span>
          </button>
        )
      })}
    </div>
  )
}
