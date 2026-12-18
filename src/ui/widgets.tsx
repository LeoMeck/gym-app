// Bearbeitungsansicht des Dashboards: Karten per × entfernen, am Griff oder nach kurzem Halten verschieben.
import { ArrowUpDown, Plus, X } from 'lucide-react'
import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent as ReactPointerEvent, type ReactNode } from 'react'
import { umsortiert, WIDGET_NAME, WIDGETS, zielplatz, type Widget } from '../domain/widgets'
import { cx, Karte, Knopf } from './kit'

const HALTEN_MS = 220
const ABSTAND = 16
/** Nähe zum Rand, ab der beim Ziehen gescrollt wird. Unten liegt noch die Knopfleiste. */
const RAND = { oben: 100, unten: 170 }
interface Zug { von: number; nach: number; dy: number; hoehe: number }

export function WidgetEditor({ liste, onChange, inhalt, onFertig, erlaubt = WIDGETS }: { liste: Widget[]; onChange: (l: Widget[]) => void; inhalt: (w: Widget) => ReactNode; onFertig: () => void; erlaubt?: readonly Widget[] }) {
  const [zug, setZug] = useState<Zug | null>(null)
  const huelle = useRef<HTMLDivElement>(null)
  const live = useRef<Zug | null>(null)
  const ende = useRef<(() => void) | null>(null)
  const zeige = (z: Zug | null) => { live.current = z; setZug(z) }

  // Muss von Anfang an und nicht passiv zuhören, sonst scrollt iOS während des Ziehens
  useEffect(() => {
    const h = huelle.current!
    const halt = (x: TouchEvent) => { if (live.current && x.cancelable) x.preventDefault() }
    h.addEventListener('touchmove', halt, { passive: false })
    return () => { h.removeEventListener('touchmove', halt); ende.current?.() }
  }, [])

  const starte = (von: number, y0: number) => {
    ende.current?.()
    const karten = [...huelle.current!.querySelectorAll<HTMLElement>('[data-widget]')].map((k) => ({ oben: k.offsetTop, hoehe: k.offsetHeight }))
    const rolle = document.getElementById('rollbereich')!, s0 = rolle.scrollTop
    let y = y0, bild = 0
    const folge = () => { const dy = y - y0 + rolle.scrollTop - s0; zeige({ von, nach: zielplatz(karten, von, dy), dy, hoehe: karten[von].hoehe }) }
    const takt = () => {
      const zieh = y < RAND.oben ? y - RAND.oben : y > innerHeight - RAND.unten ? y - (innerHeight - RAND.unten) : 0
      if (zieh) { const vor = rolle.scrollTop; rolle.scrollTop += Math.max(-12, Math.min(12, zieh / 6)); if (rolle.scrollTop !== vor) folge() }
      bild = requestAnimationFrame(takt)
    }
    const bewege = (x: PointerEvent) => { y = x.clientY; folge() }
    const los = () => { const z = live.current; ende.current?.(); if (z && z.nach !== z.von) onChange(umsortiert(liste, z.von, z.nach)) }
    const ab = () => ende.current?.()
    addEventListener('pointermove', bewege); addEventListener('pointerup', los); addEventListener('pointercancel', ab)
    ende.current = () => {
      cancelAnimationFrame(bild)
      removeEventListener('pointermove', bewege); removeEventListener('pointerup', los); removeEventListener('pointercancel', ab)
      ende.current = null
      zeige(null)
    }
    folge()
    bild = requestAnimationFrame(takt)
  }
  /** Kurzes Halten auf der Karte: Bewegt sich der Finger vorher, wird normal gescrollt. */
  const druecke = (i: number) => (x: ReactPointerEvent) => {
    if (x.button || ende.current) return
    const x0 = x.clientX, y0 = x.clientY
    const weg = () => { clearTimeout(uhr); removeEventListener('pointermove', pruefe); removeEventListener('pointerup', weg); removeEventListener('pointercancel', weg) }
    const pruefe = (m: PointerEvent) => { if (Math.hypot(m.clientX - x0, m.clientY - y0) > 8) weg() }
    const uhr = setTimeout(() => { weg(); starte(i, y0) }, HALTEN_MS)
    addEventListener('pointermove', pruefe); addEventListener('pointerup', weg); addEventListener('pointercancel', weg)
  }
  const taste = (i: number) => (x: KeyboardEvent) => {
    const r = x.key === 'ArrowUp' ? -1 : x.key === 'ArrowDown' ? 1 : 0
    if (!r || i + r < 0 || i + r >= liste.length) return
    x.preventDefault()
    onChange(umsortiert(liste, i, i + r))
  }
  const schub = (i: number) => {
    if (!zug) return 0
    if (i === zug.von) return zug.dy
    if (i > zug.von && i <= zug.nach) return -(zug.hoehe + ABSTAND)
    if (i < zug.von && i >= zug.nach) return zug.hoehe + ABSTAND
    return 0
  }
  const fehlend = erlaubt.filter((w) => !liste.includes(w))
  return <>
    <p className="text-grau">Zum Verschieben an den Pfeilen ziehen oder die Karte kurz halten.</p>
    <div ref={huelle} className="relative flex flex-col" style={{ gap: ABSTAND }}>
      {liste.map((w, i) => (
        <div key={w} data-widget={w} onContextMenu={(c) => c.preventDefault()} style={{ transform: zug ? `translateY(${schub(i)}px)` : undefined }}
          className={cx('relative flex select-none items-stretch [-webkit-touch-callout:none]', zug && (i === zug.von ? 'z-10 opacity-90' : 'transition-transform duration-150'))}>
          <div className="min-w-0 flex-1" onPointerDown={druecke(i)}><div inert className={cx('pointer-events-none rounded-[1.375rem]', zug?.von === i && 'shadow-2xl ring-2 ring-akzent')}>{inhalt(w)}</div></div>
          <button aria-label={`${WIDGET_NAME[w]} verschieben`} onPointerDown={(p) => { if (!p.button) starte(i, p.clientY) }} onKeyDown={taste(i)} className="-mr-3 grid w-11 shrink-0 touch-none place-items-center text-grau"><ArrowUpDown size={24} aria-hidden /></button>
          <button aria-label={`${WIDGET_NAME[w]} entfernen`} onClick={() => onChange(liste.filter((y) => y !== w))} className="absolute -left-4 -top-4 grid size-11 place-items-center"><span className="grid size-7 place-items-center rounded-full bg-[#c9252d] text-white shadow-lg"><X size={17} strokeWidth={3} aria-hidden /></span></button>
        </div>
      ))}
    </div>
    {!liste.length && <p className="text-grau">Dein Dashboard ist leer. Füge unten wieder etwas hinzu.</p>}
    {fehlend.length > 0 && <Karte className="!py-2"><h2 className="pt-1 font-semibold">Hinzufügen</h2>{fehlend.map((w) => <button key={w} aria-label={`${WIDGET_NAME[w]} hinzufügen`} onClick={() => onChange([...liste, w])} className="flex min-h-13 w-full items-center gap-3 border-t border-rand text-left first-of-type:border-0"><Plus size={20} className="shrink-0 text-akzent" aria-hidden />{WIDGET_NAME[w]}</button>)}</Karte>}
    <div className="fixed inset-x-0 bottom-0 z-20 border-t border-rand bg-grund px-4 pb-[calc(var(--unten)+0.75rem)] pt-3"><div className="mx-auto max-w-xl"><Knopf onClick={onFertig}>Fertig</Knopf></div></div>
  </>
}
