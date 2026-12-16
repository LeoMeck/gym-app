import { Trash2 } from 'lucide-react'
import { useEffect, useRef, useState, type PointerEvent, type ReactNode } from 'react'
import { cx } from './kit'

const BREITE = 76
/**
 * Zeile, die beim Wischen nach links einen Mülleimer freilegt. Gelöscht wird beim Antippen des Mülleimers
 * oder wenn die Zeile über die Hälfte hinaus geschoben und losgelassen wird.
 * Senkrechtes Wischen bleibt beim Browser (touch-action), damit die Seite normal scrollt.
 */
export function Wischzeile({ name, onLoeschen, className, children }: { name: string; /** meldet, ob es geklappt hat */ onLoeschen: () => Promise<boolean>; className?: string; children: ReactNode }) {
  const [x, setX] = useState(0)
  const [zieht, setZieht] = useState(false)
  const ref = useRef<HTMLDivElement>(null)
  const zug = useRef<{ x: number; y: number; von: number; an: boolean } | null>(null)
  const klickSperre = useRef(false)
  const breite = () => ref.current?.offsetWidth ?? 320
  const loesche = () => { setX(-breite()); setTimeout(() => void onLoeschen().then((ok) => { if (!ok) setX(0) }), 180) }
  const auf = x < 0 && !zieht
  // Tippen an eine andere Stelle schließt die Zeile wieder
  useEffect(() => {
    if (!auf) return
    const zu = (e: Event) => { if (!ref.current?.contains(e.target as Node)) setX(0) }
    document.addEventListener('pointerdown', zu)
    return () => document.removeEventListener('pointerdown', zu)
  }, [auf])
  const bewege = (e: PointerEvent) => {
    const z = zug.current
    if (!z) return
    const dx = e.clientX - z.x
    if (!z.an) {
      if (Math.abs(e.clientY - z.y) > 10) { zug.current = null; return }
      if (Math.abs(dx) < 10) return
      z.an = true; klickSperre.current = true; setZieht(true)
      e.currentTarget.setPointerCapture(e.pointerId)
    }
    setX(Math.max(-breite(), Math.min(0, z.von + dx)))
  }
  const ende = (e: PointerEvent) => {
    const z = zug.current
    zug.current = null
    if (!z?.an) return
    setZieht(false)
    const w = e.type === 'pointercancel' ? 0 : z.von + e.clientX - z.x
    if (w < -breite() / 2) loesche()
    else setX(w < -BREITE / 2 ? -BREITE : 0)
  }
  return (
    <div ref={ref} className={cx('relative overflow-hidden', className)}>
      {x < 0 && <button aria-label={`${name} löschen`} onClick={loesche} style={{ width: Math.max(BREITE, -x) - 8 }} className={cx('absolute inset-y-1 right-0 grid place-items-center rounded-xl transition-colors', x < -breite() / 2 ? 'bg-[#c9252d] text-white' : 'bg-rot/15 text-rot')}><Trash2 size={22} /></button>}
      <div className={cx('relative touch-pan-y', x < 0 && 'bg-karte', !zieht && 'transition-transform duration-200')} style={{ transform: x ? `translateX(${x}px)` : undefined }}
        onPointerDown={(e) => { klickSperre.current = false; if (e.isPrimary && e.button === 0) zug.current = { x: e.clientX, y: e.clientY, von: x, an: false } }}
        onPointerMove={bewege} onPointerUp={ende} onPointerCancel={ende}
        onClickCapture={(e) => { if (klickSperre.current || x < 0) { e.stopPropagation(); e.preventDefault(); if (!klickSperre.current) setX(0); klickSperre.current = false } }}>
        {children}
      </div>
    </div>
  )
}
