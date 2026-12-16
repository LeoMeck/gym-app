import { ChevronLeft, Info, TriangleAlert } from 'lucide-react'
import type { Makros } from '../domain/bedarf'
import type { Ton } from '../domain/farben'
import { ganzzahl, type Warnung } from '../domain/naehrwerte'
import { cx, Ring } from './kit'

function Balken({ name, ist, ziel, farbe }: { name: string; ist: number; ziel: number; farbe: Ton }) {
  const anteil = ziel > 0 ? Math.min(1, ist / ziel) : 0
  return (
    <div data-ton={farbe} className="min-w-0 flex-1">
      <p className="truncate text-[0.9rem] text-grau">{name}</p>
      <p className="whitespace-nowrap font-semibold tabular-nums">{ganzzahl(ist)}<span className="text-[0.85rem] font-normal text-grau"> / {ganzzahl(ziel)} g</span></p>
      <div role="progressbar" aria-label={name} aria-valuemin={0} aria-valuemax={ziel} aria-valuenow={Math.round(ist)} className="mt-1.5 h-2 overflow-hidden rounded-full bg-karte2"><div className="h-full rounded-full bg-akzent transition-[width] duration-500" style={{ width: `${anteil * 100}%` }} /></div>
    </div>
  )
}
export const restText = (ist: number, ziel: number) => { const r = Math.round(ziel) - Math.round(ist); return r >= 0 ? `Noch ${ganzzahl(r)} kcal` : `${ganzzahl(-r)} kcal über dem Ziel` }

/** Kalorien als Ring, Makros als Balken. Wird im Tab und auf dem Dashboard benutzt. */
export function Tagesstand({ summe, ziele, ober, klein }: { summe: Makros; ziele: Makros; ober: string; klein?: boolean }) {
  const anteil = ziele.kcal ? summe.kcal / ziele.kcal : 0
  return (
    <div className={cx('flex flex-col', klein ? 'gap-2.5' : 'gap-4')}>
      <div className="flex items-center gap-4">
        <div className="min-w-0 flex-1">
          <p className="text-[0.95rem] text-grau">{ober}</p>
          <p className={cx('font-bold leading-tight', klein ? 'text-xl' : 'text-[1.7rem]')}>{restText(summe.kcal, ziele.kcal)}</p>
          <p className="text-[0.95rem] text-grau">{ganzzahl(summe.kcal)} von {ganzzahl(ziele.kcal)} gegessen</p>
        </div>
        <Ring anteil={anteil} text={`${Math.round(anteil * 100)} %`} label={`${Math.round(anteil * 100)} Prozent des Kalorienziels`} groesse={klein ? 60 : 92} />
      </div>
      <div className="flex gap-4"><Balken farbe="blau" name="Protein" ist={summe.protein} ziel={ziele.protein} /><Balken farbe="gelb" name="Kohlenh." ist={summe.kh} ziel={ziele.kh} /><Balken farbe="pink" name="Fett" ist={summe.fett} ziel={ziele.fett} /></div>
    </div>
  )
}

export const ZurueckKnopf = ({ onClick, text }: { onClick: () => void; text: string }) => <button onClick={onClick} className="-mb-2 -ml-2 flex min-h-11 items-center gap-1 self-start pr-4 text-akzent"><ChevronLeft size={22} aria-hidden />{text}</button>
export const makroText = (m: Makros) => `${ganzzahl(m.protein)} g P · ${ganzzahl(m.kh)} g KH · ${ganzzahl(m.fett)} g F`
export function WarnListe({ warnungen, hinweise }: { warnungen: Warnung[]; hinweise?: string[] }) {
  return <>
    {warnungen.length > 0 && <ul className={cx('flex flex-col gap-1.5 rounded-2xl border p-3', warnungen.some((w) => w.art === 'allergie') ? 'border-rot/50 bg-rotkarte' : 'border-bernstein/35 bg-bernsteinkarte')}>{warnungen.map((w) => <li key={w.text} className="flex gap-2"><TriangleAlert size={19} className={cx('mt-0.5 shrink-0', w.art === 'allergie' ? 'text-rot' : 'text-bernstein')} aria-hidden />{w.text}</li>)}</ul>}
    {!!hinweise?.length && <ul className="flex flex-col gap-1.5 rounded-2xl border border-bernstein/35 bg-bernsteinkarte p-3">{hinweise.map((h) => <li key={h} className="flex gap-2"><Info size={19} className="mt-0.5 shrink-0 text-bernstein" aria-hidden />{h}</li>)}<li className="text-[0.9rem] text-grau">Vergleiche die Werte mit der Packung.</li></ul>}
  </>
}
