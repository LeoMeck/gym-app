import { Check, ChevronRight, Minus, Play, Plus, X, type LucideIcon } from 'lucide-react'
import { useEffect, useId, useRef, useState, useSyncExternalStore, type ButtonHTMLAttributes, type ReactNode } from 'react'
import { AppFehler } from '../db/repo'
import { kg } from '../domain/progression'
import { nachOben, sperreRollen } from './rahmen'

export const cx = (...x: (string | false | null | undefined)[]) => x.filter(Boolean).join(' ')

// ---------- Navigation über den Hash, damit Zurück-Geste und GitHub Pages funktionieren ----------
const abo = (f: () => void) => { addEventListener('hashchange', f); return () => removeEventListener('hashchange', f) }
export const useRoute = () => useSyncExternalStore(abo, () => location.hash.replace(/^#\/?/, '') || 'dashboard')
/** Wechselt einen Teil derselben Seite: ohne neuen Verlaufseintrag und ohne nach oben zu springen */
export const wechsle = (r: string) => location.replace(`#/${r}`)
export const gehe = (r: string, ersetzen = false) => { if (ersetzen) location.replace(`#/${r}`); else location.hash = `/${r}`; nachOben() }

// ---------- Meldungen ----------
interface Meldung { id: number; text: string; art: 'fehler' | 'ok' }
let meldungen: Meldung[] = []
const hoerer = new Set<() => void>()
const setze = (m: Meldung[]) => { meldungen = m; hoerer.forEach((h) => h()) }
export function melde(text: string, art: Meldung['art'] = 'ok') {
  const id = Date.now() + Math.random()
  setze([...meldungen.slice(-1), { id, text, art }])
  setTimeout(() => setze(meldungen.filter((m) => m.id !== id)), art === 'fehler' ? 8000 : 2500)
}
export function fehlerText(e: unknown): string {
  if (e instanceof AppFehler) return e.message
  const t = `${(e as Error)?.name} ${(e as Error)?.message}`
  if (/quota/i.test(t)) return 'Der Speicher auf dem Gerät ist voll. Gib Speicher frei und sichere deine Daten unter Profil › Backup.'
  if (/InvalidState|DatabaseClosed|OpenFailed|MissingAPI/i.test(t)) return 'Der Speicher ist gerade nicht erreichbar. Schließe die App ganz und öffne sie neu.'
  return 'Das hat nicht geklappt. Versuch es noch einmal. Wenn es wieder passiert, sichere deine Daten unter Profil › Backup.'
}
/** Führt eine Aktion aus und zeigt Fehler verständlich an. */
export async function tue(f: () => Promise<unknown> | void): Promise<boolean> {
  try { await f(); return true } catch (e) { console.error(e); melde(fehlerText(e), 'fehler'); return false }
}
export function Meldungen() {
  const m = useSyncExternalStore((f) => { hoerer.add(f); return () => hoerer.delete(f) }, () => meldungen)
  return (
    <div className="pointer-events-none fixed inset-x-0 top-0 z-50 flex flex-col items-center gap-2 px-4 pt-(--oben)" role="status" aria-live="polite">
      {m.map((x) => <div key={x.id} className={cx('auf max-w-md rounded-2xl border px-4 py-3 shadow-xl', x.art === 'fehler' ? 'border-rot/50 bg-rotkarte' : 'border-rand bg-karte2')}>{x.text}</div>)}
    </div>
  )
}

// ---------- Bausteine ----------
export function Seite({ titel, ober, rechts, children, zurueck }: { titel: string; ober?: string; rechts?: ReactNode; children: ReactNode; zurueck?: string }) {
  return (
    <div className="auf mx-auto max-w-xl px-4 pb-32 pt-(--oben)">
      {zurueck && <button onClick={() => gehe(zurueck)} className="-ml-2 flex min-h-11 items-center gap-1 pr-4 text-akzent"><ChevronRight className="rotate-180" size={22} />Zurück</button>}
      <header className="mb-5 flex items-end justify-between gap-3">
        <div className="min-w-0">{ober && <p className="text-grau">{ober}</p>}<h1 className="text-3xl font-bold leading-tight">{titel}</h1></div>
        {rechts}
      </header>
      <div className="flex flex-col gap-4">{children}</div>
    </div>
  )
}
export function Karte({ children, onClick, ton, className, label }: { children: ReactNode; onClick?: () => void; ton?: 'bernstein' | 'akzent'; className?: string; label?: string }) {
  const c = cx('block w-full rounded-[1.375rem] border p-4 text-left', ton === 'bernstein' ? 'border-bernstein/35 bg-bernsteinkarte' : ton === 'akzent' ? 'border-akzent/40 bg-akzentkarte' : 'border-rand bg-karte', onClick && 'transition active:scale-[0.985]', className)
  return onClick ? <button className={c} onClick={onClick} aria-label={label}>{children}</button> : <section className={c}>{children}</section>
}
export function IconKreis({ icon: I, ton }: { icon: LucideIcon; ton?: 'bernstein' | 'akzent' }) {
  return <span className={cx('grid size-12 shrink-0 place-items-center rounded-full', ton === 'bernstein' ? 'bg-bernstein/12 text-bernstein' : ton === 'akzent' ? 'bg-akzent/15 text-akzent' : 'iconkreis bg-karte2')}><I size={22} strokeWidth={1.8} aria-hidden /></span>
}
export function ZeilenKarte({ icon, titel, text, ober, onClick, ton, rechts }: { icon: LucideIcon; titel: string; ober?: string; text?: ReactNode; onClick?: () => void; ton?: 'bernstein' | 'akzent'; rechts?: ReactNode }) {
  return (
    <Karte onClick={onClick} ton={ton}>
      <span className="flex items-center gap-3">
        <IconKreis icon={icon} ton={ton} />
        <span className="min-w-0 flex-1">
          {ober && <span className="block text-[0.9rem] text-grau">{ober}</span>}
          <span className={cx('block text-lg font-semibold leading-snug', ton === 'bernstein' && 'text-bernstein')}>{titel}</span>
          {text && <span className="block text-[0.95rem] text-grau">{text}</span>}
        </span>
        {rechts}
        {onClick && <ChevronRight className="shrink-0 text-grau" size={22} aria-hidden />}
      </span>
    </Karte>
  )
}
export function Knopf({ art = 'haupt', icon: I, klein, className, children, ...p }: ButtonHTMLAttributes<HTMLButtonElement> & { art?: 'haupt' | 'neben' | 'text' | 'gefahr'; icon?: LucideIcon; klein?: boolean }) {
  return (
    <button {...p} className={cx('flex items-center justify-center gap-2 rounded-full font-semibold transition active:scale-[0.98] disabled:opacity-40', klein ? 'min-h-11 px-4' : 'min-h-14 w-full px-6 text-lg',
      { haupt: 'bg-akzent text-auf-akzent', neben: 'border border-rand bg-karte2', text: 'text-akzent', gefahr: 'border border-rot/40 bg-rot/10 text-rot' }[art], className)}>
      {I && <I size={klein ? 18 : 20} fill={I === Play ? 'currentColor' : 'none'} aria-hidden />}{children}
    </button>
  )
}
export function Ring({ anteil, text, label, groesse = 84 }: { anteil: number; text: string; label: string; groesse?: number }) {
  const r = 42, u = 2 * Math.PI * r, a = Math.max(0, Math.min(1, anteil))
  return (
    <div className="relative shrink-0" style={{ width: groesse, height: groesse }} role="img" aria-label={label}>
      <svg viewBox="0 0 100 100" className="-rotate-90"><circle cx="50" cy="50" r={r} fill="none" stroke="var(--color-karte2)" strokeWidth="9" />
        {a > 0 && <circle cx="50" cy="50" r={r} fill="none" stroke="var(--color-akzent)" strokeWidth="9" strokeLinecap="round" strokeDasharray={`${u * a} ${u}`} style={{ transition: 'stroke-dasharray .5s' }} />}</svg>
      <span className="absolute inset-0 grid place-items-center font-semibold" aria-hidden>{text}</span>
    </div>
  )
}
export function Chip({ an, onClick, children }: { an: boolean; onClick: () => void; children: ReactNode }) {
  return <button aria-pressed={an} onClick={onClick} className={cx('flex min-h-11 items-center gap-1.5 rounded-full border px-4 text-left transition', an ? 'border-akzent bg-akzent/20 font-semibold' : 'border-rand bg-karte')}>{an && <Check size={16} className="shrink-0 text-akzent" aria-hidden />}{children}</button>
}
export function Segment<T extends string | number>({ wert, optionen, onChange, label }: { wert: T | null; optionen: [T, string][]; onChange: (x: T) => void; label: string }) {
  return (
    <div role="radiogroup" aria-label={label} className="flex rounded-2xl border border-rand bg-karte p-1">
      {optionen.map(([v, t]) => <button key={v} role="radio" aria-checked={v === wert} onClick={() => onChange(v)} className={cx('min-h-11 min-w-0 flex-1 rounded-xl px-1.5 leading-tight transition', v === wert ? 'bg-akzent font-semibold text-auf-akzent' : 'text-grau')}>{t}</button>)}
    </div>
  )
}
export function Schalter({ an, onChange, titel, text }: { an: boolean; onChange: (x: boolean) => void; titel: string; text?: string }) {
  return (
    <button role="switch" aria-checked={an} onClick={() => onChange(!an)} className="flex min-h-12 w-full items-center gap-3 text-left">
      <span className="flex-1"><span className="block">{titel}</span>{text && <span className="block text-[0.9rem] text-grau">{text}</span>}</span>
      <span className={cx('h-8 w-13 shrink-0 rounded-full p-1 transition', an ? 'bg-akzent' : 'bg-rand')}><span className={cx('block size-6 rounded-full bg-white transition', an && 'translate-x-5')} /></span>
    </button>
  )
}
export function Feld({ label, hinweis, fehler, children }: { label: string; hinweis?: string; fehler?: string | null; children: ReactNode }) {
  return <div className="flex flex-col gap-2"><p className="font-semibold">{label}</p>{hinweis && <p className="-mt-1 text-[0.95rem] text-grau">{hinweis}</p>}{children}{fehler && <p role="alert" className="text-[0.95rem] text-rot">{fehler}</p>}</div>
}
export const eingabeStil = 'min-h-12 w-full rounded-2xl border border-rand bg-karte px-4 outline-none focus:border-akzent'

export const alsZahl = (s: string): number | null => { const t = s.trim().replace(',', '.'); return /^\d+(\.\d*)?$/.test(t) ? Number(t) : null }
/** Zahlenfeld mit Einheit. Meldet null bei leerer oder ungültiger Eingabe. */
export function ZahlFeld({ wert, onChange, einheit, min, max, label, ganz, optional }: { wert: number | null; onChange: (x: number | null) => void; einheit: string; min: number; max: number; label: string; ganz?: boolean; optional?: boolean }) {
  const [t, setT] = useState(wert === null ? '' : kg(wert))
  const z = alsZahl(t)
  const ok = t === '' ? !!optional : z !== null && z >= min && z <= max && (!ganz || Number.isInteger(z))
  return (
    <Feld label={label} fehler={ok || t === '' ? null : `Bitte ${ganz ? 'eine ganze Zahl' : 'einen Wert'} von ${min} bis ${max} eingeben.`}>
      <div className={cx(eingabeStil, 'flex items-center focus-within:border-akzent', !ok && t !== '' && 'border-rot')}>
        <input aria-label={label} aria-invalid={!ok} inputMode={ganz ? 'numeric' : 'decimal'} value={t} placeholder={optional ? 'optional' : ''} className="min-h-12 w-full min-w-0 bg-transparent outline-none"
          onChange={(e) => { setT(e.target.value); const n = alsZahl(e.target.value); onChange(n !== null && n >= min && n <= max && (!ganz || Number.isInteger(n)) ? n : null) }} />
        <span className="shrink-0 pl-1 text-grau">{einheit}</span>
      </div>
    </Feld>
  )
}
/** Große Plus/Minus-Eingabe. Hält den Wert lokal, damit schnelles Tippen nichts verschluckt. */
export function Stepper({ wert, stufe, min, max, onChange, label, ganz, gross }: { wert: number; stufe: number; min: number; max: number; onChange: (x: number) => void; label: string; ganz?: boolean; gross?: boolean }) {
  const [v, setV] = useState(wert)
  const [text, setText] = useState<string | null>(null)
  const ref = useRef(wert)
  const setzeWert = (n: number) => { const x = Math.max(min, Math.min(max, Math.round(n * 100) / 100)); ref.current = x; setV(x); onChange(x) }
  const zeigt = text ?? kg(v)
  // Breite der Zahl in em, damit auch „102,5“ ganz zu sehen ist
  const em = [...zeigt].reduce((n, z) => n + (/\d/.test(z) ? 0.64 : 0.32), 0.15)
  const k = cx('grid shrink-0 place-items-center rounded-full bg-karte2 active:bg-rand', gross ? 'size-[clamp(44px,13vw,56px)]' : 'size-11')
  return (
    <div className="flex items-center justify-between">
      <button className={k} aria-label={`${label} verringern`} onClick={() => setzeWert(ref.current - stufe)}><Minus size={gross ? 26 : 20} /></button>
      <span className="w-0 flex-1 [container-type:inline-size]"><input aria-label={label} inputMode={ganz ? 'numeric' : 'decimal'} value={zeigt} style={{ fontSize: `max(16px, min(${gross ? '2rem' : '1.25rem'}, ${100 / em}cqw))` }} onFocus={(e) => { setText(kg(v)); const t = e.target; requestAnimationFrame(() => { if (document.activeElement === t) t.select() }) }}
        onChange={(e) => { setText(e.target.value); const n = alsZahl(e.target.value); if (n !== null && n >= min && n <= max && (!ganz || Number.isInteger(n))) setzeWert(n) }}
        onBlur={() => { const n = text === null ? null : alsZahl(text); if (n !== null && (n < min || n > max)) melde(`${label}: ${kg(min)} bis ${kg(max)} möglich.`, 'fehler'); setText(null) }}
        onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()}
        className="block min-h-11 w-full rounded-xl bg-transparent text-center font-bold tabular-nums outline-none focus:bg-karte2" /></span>
      <button className={k} aria-label={`${label} erhöhen`} onClick={() => setzeWert(ref.current + stufe)}><Plus size={gross ? 26 : 20} /></button>
    </div>
  )
}

/** hoch: feste Höhe, damit ein Suchfeld oben bleibt und nicht hinter der Tastatur verschwindet */
export function Sheet({ titel, onClose, children, hoch }: { titel: string; onClose: () => void; children: ReactNode; hoch?: boolean }) {
  const id = useId()
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const vorher = document.activeElement as HTMLElement | null
    ref.current?.focus({ preventScroll: true })
    const loese = sperreRollen()
    const k = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    addEventListener('keydown', k)
    return () => { loese(); removeEventListener('keydown', k); vorher?.focus?.({ preventScroll: true }) }
    // eslint-disable-next-line
  }, [])
  return (
    <div className="fixed inset-0 z-40 flex flex-col justify-end bg-black/65" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div ref={ref} tabIndex={-1} role="dialog" aria-modal aria-labelledby={id} className={cx('hoch mx-auto flex w-full max-w-xl flex-col rounded-t-[1.75rem] border border-b-0 border-rand bg-blatt outline-none', hoch ? 'h-[86%]' : 'max-h-[86%]')}>
        <div className="flex items-center justify-between gap-3 px-5 pb-2 pt-4"><h2 id={id} className="text-xl font-bold">{titel}</h2><button aria-label="Schließen" onClick={onClose} className="grid size-11 shrink-0 place-items-center rounded-full bg-karte2"><X size={20} /></button></div>
        <div className="flex flex-col gap-4 overflow-y-auto overscroll-contain px-5 pb-[calc(var(--unten)+1.25rem)] pt-2">{children}</div>
      </div>
    </div>
  )
}
export function Bestaetigung({ titel, text, ja, gefahr, onJa, onClose }: { titel: string; text: ReactNode; ja: string; gefahr?: boolean; onJa: () => void; onClose: () => void }) {
  return <Sheet titel={titel} onClose={onClose}><div className="text-grau">{text}</div><Knopf art={gefahr ? 'gefahr' : 'haupt'} onClick={() => { onClose(); onJa() }}>{ja}</Knopf><Knopf art="neben" onClick={onClose}>Abbrechen</Knopf></Sheet>
}
export const Laedt = () => <div className="grid min-h-[60dvh] place-items-center text-grau" role="status">Lädt …</div>
