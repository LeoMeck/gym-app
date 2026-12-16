// Trainingstage eines Plans bearbeiten: antippen zum Ändern, lange drücken oder Griff ziehen zum Verschieben.
// Wird vor der Übernahme eines Vorschlags (PlanWahl) und für den laufenden Plan (PlanBearbeiten) genutzt.
import { GripVertical, Info, Plus, Replace, Trash2 } from 'lucide-react'
import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { UEBUNG } from '../data/uebungen'
import { tagMinuten, vorgabeFuer, type EntwurfTag, type EntwurfUebung, type PlanEingabe } from '../domain/planer'
import { verschiebe } from '../domain/verschieben'
import { cx, eingabeStil, Karte, Knopf, melde, Sheet, Stepper } from './kit'
import { bereich, UebungInfo, UebungWaehlen } from './uebung'

const HALTEN_MS = 350
/** Nähe zum Rand, ab der beim Ziehen gescrollt wird. Unten liegt noch die Knopfleiste. */
const RAND = { oben: 110, unten: 170 }

interface Zug { t: number; u: number; tage: EntwurfTag[] }

export function PlanEditor({ tage, onChange, e }: { tage: EntwurfTag[]; onChange: (t: EntwurfTag[]) => void; e: PlanEingabe }) {
  const [edit, setEdit] = useState<[number, number] | null>(null)
  const [wahl, setWahl] = useState<{ t: number; u: number | null } | null>(null)
  const [info, setInfo] = useState<string | null>(null)
  const [zug, setZug] = useState<Zug | null>(null)
  const huelle = useRef<HTMLDivElement>(null)
  const schwebt = useRef<HTMLDivElement>(null)
  const live = useRef<Zug | null>(null)
  const finger = useRef({ y: 0, versatz: 0 })
  const klickSperre = useRef(false)
  const ende = useRef<(() => void) | null>(null)

  const setze = (f: (x: EntwurfTag[]) => void) => { const n = structuredClone(tage); f(n); onChange(n) }
  const aendere = (t: number, u: number, x: Partial<EntwurfUebung>) => setze((n) => { Object.assign(n[t].uebungen[u], x) })
  const zeige = (z: Zug | null) => { live.current = z; setZug(z) }

  // Nachbarzeilen gleiten an ihren neuen Platz
  const orte = useRef(new Map<string, number>())
  useLayoutEffect(() => {
    const neu = new Map<string, number>()
    huelle.current?.querySelectorAll<HTMLElement>('[data-zeile]').forEach((z) => {
      const k = z.dataset.zeile!, alt = orte.current.get(k)
      neu.set(k, z.offsetTop)
      if (zug && alt !== undefined && alt !== z.offsetTop && !matchMedia('(prefers-reduced-motion: reduce)').matches) z.animate([{ transform: `translateY(${alt - z.offsetTop}px)` }, { transform: 'none' }], { duration: 160, easing: 'ease-out' })
    })
    orte.current = neu
  })

  // Muss von Anfang an und nicht passiv zuhören, sonst scrollt iOS während des Ziehens
  useEffect(() => {
    const h = huelle.current!
    const halt = (x: TouchEvent) => { if (live.current && x.cancelable) x.preventDefault() }
    h.addEventListener('touchmove', halt, { passive: false })
    return () => { h.removeEventListener('touchmove', halt); ende.current?.() }
  }, [])

  const folge = () => {
    const h = huelle.current, z = live.current
    if (!h || !z) return
    const oben = h.getBoundingClientRect().top
    if (schwebt.current) schwebt.current.style.top = `${finger.current.y - oben - finger.current.versatz}px`
    const y = finger.current.y - oben
    const karten = [...h.querySelectorAll<HTMLElement>('[data-tag]')]
    let t = karten.findIndex((k) => y < k.offsetTop + k.offsetHeight)
    if (t < 0) t = karten.length - 1
    const u = [...karten[t].querySelectorAll<HTMLElement>('[data-zeile]')].filter((x, i) => !(t === z.t && i === z.u) && x.offsetTop + x.offsetHeight / 2 < y).length
    const neu = verschiebe(z.tage, [z.t, z.u], [t, u])
    if (neu) zeige({ t, u, tage: neu })
  }

  const starte = (t: number, u: number, y: number, zeile: HTMLElement) => {
    ende.current?.()
    finger.current = { y, versatz: y - zeile.getBoundingClientRect().top }
    klickSperre.current = true
    zeige({ t, u, tage })
    const rolle = document.getElementById('rollbereich')
    let bild = 0
    const takt = () => {
      const f = finger.current.y
      const zieh = f < RAND.oben ? f - RAND.oben : f > innerHeight - RAND.unten ? f - (innerHeight - RAND.unten) : 0
      if (zieh && rolle) { rolle.scrollTop += Math.max(-12, Math.min(12, zieh / 6)); folge() }
      bild = requestAnimationFrame(takt)
    }
    bild = requestAnimationFrame(takt)
    const bewege = (x: PointerEvent) => { finger.current.y = x.clientY; folge() }
    const schluss = (uebernehmen: boolean) => {
      const z = live.current
      ende.current?.()
      if (uebernehmen && z && z.tage !== tage) onChange(z.tage)
    }
    const los = () => schluss(true), ab = () => schluss(false)
    const taste = (x: KeyboardEvent) => { if (x.key === 'Escape') ab() }
    addEventListener('pointermove', bewege); addEventListener('pointerup', los); addEventListener('pointercancel', ab); addEventListener('keydown', taste)
    ende.current = () => {
      cancelAnimationFrame(bild)
      removeEventListener('pointermove', bewege); removeEventListener('pointerup', los); removeEventListener('pointercancel', ab); removeEventListener('keydown', taste)
      ende.current = null
      zeige(null)
      setTimeout(() => { klickSperre.current = false }, 50)
    }
  }

  /** Langes Drücken: Bewegt sich der Finger vorher, wird normal gescrollt. */
  const druecke = (t: number, u: number) => (x: React.PointerEvent<HTMLElement>) => {
    if (x.button || ende.current) return
    const zeile = x.currentTarget.closest<HTMLElement>('[data-zeile]')!, x0 = x.clientX, y0 = x.clientY
    const weg = () => { clearTimeout(uhr); removeEventListener('pointermove', pruefe); removeEventListener('pointerup', weg); removeEventListener('pointercancel', weg) }
    const pruefe = (m: PointerEvent) => { if (Math.hypot(m.clientX - x0, m.clientY - y0) > 8) weg() }
    const uhr = setTimeout(() => { weg(); starte(t, u, y0, zeile) }, HALTEN_MS)
    addEventListener('pointermove', pruefe); addEventListener('pointerup', weg); addEventListener('pointercancel', weg)
  }
  const taste = (t: number, u: number) => (x: React.KeyboardEvent) => {
    const r = x.key === 'ArrowUp' ? -1 : x.key === 'ArrowDown' ? 1 : 0
    if (!r) return
    x.preventDefault()
    const neu = verschiebe(tage, [t, u], [t, u + r])
    if (neu) onChange(neu)
  }

  const zeilen = zug?.tage ?? tage
  const u = edit && tage[edit[0]]?.uebungen[edit[1]]
  const inhalt = (x: EntwurfUebung) => <><span>{UEBUNG[x.uebungId].name}</span><span className="shrink-0 text-[0.95rem] text-grau">{x.saetze} × {bereich(x, UEBUNG[x.uebungId].zeit)}</span></>
  return (
    <div ref={huelle} className="relative flex flex-col gap-4">
      <p className="-mb-1 text-[0.95rem] text-grau">Antippen zum Ändern oder Tauschen. Zum Verschieben lange drücken und ziehen, auch in einen anderen Tag.</p>
      {zeilen.map((t, ti) => (
        <div key={ti} data-tag>
          <Karte>
            <div className="mb-2 flex items-center gap-3"><input aria-label={`Name von Tag ${ti + 1}`} className={eingabeStil + ' font-semibold'} maxLength={60} value={t.name} onChange={(x) => setze((n) => { n[ti].name = x.target.value })} /><span className="shrink-0 text-grau">{tagMinuten(t.uebungen)} min</span></div>
            {t.uebungen.map((x, ui) => (
              <div key={x.uebungId} data-zeile={`${ti}-${x.uebungId}`} className={cx('flex items-center border-t border-rand [-webkit-touch-callout:none]', zug && zug.t === ti && zug.u === ui && 'opacity-25')}>
                <button className="flex min-h-13 min-w-0 flex-1 items-center justify-between gap-3 py-2 text-left" onPointerDown={druecke(ti, ui)} onContextMenu={(c) => c.preventDefault()} onClick={() => { if (!klickSperre.current) setEdit([ti, ui]) }}>{inhalt(x)}</button>
                <button aria-label={`${UEBUNG[x.uebungId].name} verschieben`} className="-mr-3 grid h-13 w-11 shrink-0 touch-none place-items-center text-grau" onPointerDown={(p) => { if (!p.button) starte(ti, ui, p.clientY, p.currentTarget.closest<HTMLElement>('[data-zeile]')!) }} onKeyDown={taste(ti, ui)}><GripVertical size={20} aria-hidden /></button>
              </div>
            ))}
            <Knopf klein art="text" icon={Plus} className="mt-1 !px-0" onClick={() => setWahl({ t: ti, u: null })}>Übung hinzufügen</Knopf>
          </Karte>
        </div>
      ))}
      {zug && <div ref={(n) => { schwebt.current = n; if (n) n.style.top = `${finger.current.y - huelle.current!.getBoundingClientRect().top - finger.current.versatz}px` }} aria-hidden className="pointer-events-none absolute inset-x-2 z-20 flex min-h-13 items-center justify-between gap-3 rounded-2xl border border-akzent bg-karte2 px-3 py-2 shadow-2xl">{inhalt(zug.tage[zug.t].uebungen[zug.u])}</div>}

      {edit && u && <Sheet titel={UEBUNG[u.uebungId].name} onClose={() => setEdit(null)}>
        <div key={u.uebungId} className="flex flex-col gap-3">
          {([['Sätze', 'saetze', 1, 1, 10], [UEBUNG[u.uebungId].zeit ? 'Sekunden von' : 'Wiederholungen von', 'wdhMin', UEBUNG[u.uebungId].zeit ? 5 : 1, 1, 300], ['bis', 'wdhMax', UEBUNG[u.uebungId].zeit ? 5 : 1, 1, 300], ['Pause in Sekunden', 'pauseSek', 15, 0, 600]] as const).map(([l, f, stufe, min, max]) => (
            <div key={f} className="grid grid-cols-[1fr_11rem] items-center gap-3"><span>{l}</span><Stepper ganz label={l} wert={u[f]} stufe={stufe} min={min} max={max} onChange={(w) => aendere(edit[0], edit[1], { [f]: w })} /></div>
          ))}
          {u.wdhMin > u.wdhMax && <p role="alert" className="text-rot">Der untere Wert darf nicht größer sein als der obere.</p>}
        </div>
        <div className="grid grid-cols-2 gap-2">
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
          melde(`${UEBUNG[id].name} eingefügt.`)
          setWahl(null)
        }} />}
      {info && <UebungInfo id={info} kontext={e} onClose={() => setInfo(null)} />}
    </div>
  )
}
