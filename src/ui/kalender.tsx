import { ChevronLeft, ChevronRight } from 'lucide-react'
import { useState } from 'react'
import { tageMitEintrag } from '../db/ernaehrung'
import { useLiveQuery } from '../db/live'
import { ausTag, monatsTage } from '../domain/datum'
import { cx, Knopf, Sheet } from './kit'

/** Monatskalender zum Springen auf einen Tag. Tage mit Einträgen haben einen Punkt, künftige Tage sind gesperrt. */
export function KalenderSheet({ tag, heute, onWahl, onClose }: { tag: string; heute: string; onWahl: (tag: string) => void; onClose: () => void }) {
  const [monat, setMonat] = useState(tag.slice(0, 7))
  const { leer, tage } = monatsTage(monat)
  const voll = new Set(useLiveQuery(() => tageMitEintrag(tage[0], tage.at(-1)!), [monat]))
  const springe = (n: number) => { const [j, m] = monat.split('-').map(Number), i = j * 12 + m - 1 + n; setMonat(`${Math.floor(i / 12)}-${String((i % 12) + 1).padStart(2, '0')}`) }
  const rund = 'grid size-12 place-items-center rounded-full bg-karte2 disabled:opacity-30'
  return (
    <Sheet titel="Tag auswählen" onClose={onClose}>
      <div className="flex items-center justify-between"><button aria-label="Vorheriger Monat" className={rund} onClick={() => springe(-1)}><ChevronLeft size={22} /></button><p className="text-lg font-semibold" aria-live="polite">{ausTag(tage[0]).toLocaleDateString('de-DE', { month: 'long', year: 'numeric' })}</p><button aria-label="Nächster Monat" className={rund} disabled={monat >= heute.slice(0, 7)} onClick={() => springe(1)}><ChevronRight size={22} /></button></div>
      <div className="grid min-h-[21.5rem] grid-cols-7 content-start gap-y-1 text-center">
        {['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So'].map((t) => <span key={t} className="pb-1 text-[0.9rem] text-grau" aria-hidden>{t}</span>)}
        {tage.map((t, i) => (
          <button key={t} disabled={t > heute} aria-current={t === tag ? 'date' : undefined} style={i ? undefined : { gridColumnStart: leer + 1 }} onClick={() => onWahl(t)}
            aria-label={`${ausTag(t).toLocaleDateString('de-DE', { day: 'numeric', month: 'long' })}${voll.has(t) ? ', mit Einträgen' : ''}`}
            className={cx('relative mx-auto grid size-12 place-items-center rounded-full text-lg tabular-nums disabled:opacity-30', t === tag ? 'bg-akzent font-semibold text-auf-akzent' : t === heute && 'border-2 border-akzent')}>
            {i + 1}{voll.has(t) && <span className={cx('absolute bottom-1.5 size-1.5 rounded-full', t === tag ? 'bg-auf-akzent' : 'bg-akzent')} aria-hidden />}
          </button>
        ))}
      </div>
      <p className="text-[0.95rem] text-grau">Ein Punkt zeigt Tage, an denen du etwas eingetragen hast.</p>
      <Knopf art="neben" onClick={() => onWahl(heute)}>Zu heute</Knopf>
    </Sheet>
  )
}
