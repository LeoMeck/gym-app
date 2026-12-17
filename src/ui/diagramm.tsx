// Diagramme mit Recharts im Look der App: eine Achse, dünne Linien, Werte beim Antippen. Nur die Seite „Fortschritt“ lädt Recharts.
import type { ReactNode } from 'react'
import { Bar, BarChart, CartesianGrid, ComposedChart, Line, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { ausTag, plusTage } from '../domain/datum'
import { abstand } from '../domain/gewicht'
import { Karte } from './kit'

const HOEHE = 210
const schrift = { fontSize: 13, fill: 'var(--color-grau)' }
const achse = { tick: schrift, tickLine: false, axisLine: false } as const
const xAchse = { ...achse, tickMargin: 8, height: 32 }
const gitter = <CartesianGrid vertical={false} stroke="var(--color-rand)" strokeOpacity={0.6} />
export const zahl = (n: number, stellen = 0) => n.toLocaleString('de-DE', { maximumFractionDigits: stellen })
const kurz = (t: string) => ausTag(t).toLocaleDateString('de-DE', { day: 'numeric', month: 'numeric' })
const lang = (t: string) => ausTag(t).toLocaleDateString('de-DE', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' })

/** Karte mit Überschrift, einordnendem Satz und Diagramm */
export function DiagrammKarte({ titel, satz, legende, children }: { titel: string; satz?: ReactNode; legende?: { text: string; art: 'punkt' | 'linie' | 'ziel' }[]; children?: ReactNode }) {
  return (
    <Karte>
      <h2 className="text-lg font-semibold">{titel}</h2>
      {satz && <p className="mt-0.5 text-grau">{satz}</p>}
      {children && <>
        {legende && <p className="mt-2 flex flex-wrap gap-x-4 text-[0.9rem] text-grau">{legende.map((l) => <span key={l.text} className="flex items-center gap-1.5">{l.art === 'punkt' ? <span className="size-2 rounded-full bg-grau" /> : <span className={l.art === 'linie' ? 'h-0.5 w-4 rounded bg-akzent' : 'w-4 border-t-2 border-dashed border-text'} />}{l.text}</span>)}</p>}
        <div className="mt-3 select-none">{children}</div>
      </>}
    </Karte>
  )
}

interface TipProps { active?: boolean; payload?: readonly { payload?: unknown }[] }
/** Kästchen mit den Werten des angetippten Punkts */
function Tip<T>({ active, payload, zeilen }: TipProps & { zeilen: (p: T) => string[] }) {
  const p = payload?.[0]?.payload as T | undefined
  if (!active || !p) return null
  const [kopf, ...rest] = zeilen(p)
  return <div className="rounded-xl border border-rand bg-karte2 px-3 py-2 text-[0.9rem] shadow-xl"><p className="text-grau">{kopf}</p>{rest.map((z) => <p key={z} className="font-semibold tabular-nums">{z}</p>)}</div>
}
/** Vier gleichmäßig verteilte Beschriftungen von der ersten bis zur letzten Stelle */
function marken(von: string, bis: string, n = 4): number[] {
  const d = abstand(von, bis), k = Math.min(n - 1, d)
  return k < 1 ? [0] : [...new Set(Array.from({ length: k + 1 }, (_, i) => Math.round((i * d) / k)))]
}
const breite = (max: number) => 14 + zahl(max).length * 8
/** Fünf gleichmäßige, ganze Werte für die y-Achse, mit etwas Luft und einer Mindestspanne, damit kleine Schwankungen nicht riesig wirken */
function stufen(werte: number[], mindest: number): number[] {
  const lo = Math.min(...werte), hi = Math.max(...werte), luft = Math.max((hi - lo) * 0.15, (mindest - (hi - lo)) / 2, 0)
  const unten = Math.max(0, Math.floor(lo - luft)), s = Math.max(1, Math.ceil((hi + luft - unten) / 4))
  return [0, 1, 2, 3, 4].map((i) => unten + i * s)
}

export interface VerlaufWert { tag: string; punkt?: number | null; linie: number | null }
/** Verlauf über Kalendertage. punkt: Einzelwerte, linie: Schnitt oder verbundene Werte. */
export function Verlauf({ daten, von, bis, einheit, name, namePunkt, mindest, stellen = 1, verbinden }: { daten: VerlaufWert[]; von: string; bis: string; einheit: string; name: string; namePunkt?: string; mindest: number; stellen?: number; verbinden?: boolean }) {
  const werte = daten.flatMap((d) => [d.punkt, d.linie]).filter((x): x is number => typeof x === 'number')
  if (!werte.length) return null
  const g = stufen(werte, mindest), x = daten.map((d) => ({ ...d, x: abstand(von, d.tag) })), m = marken(von, bis)
  const t = (w: number) => `${zahl(w, stellen)} ${einheit}`
  return (
    <div role="img" aria-label={`${name}: von ${t(werte[0])} bis ${t(werte.at(-1)!)}`}>
      <ResponsiveContainer width="100%" height={HOEHE}>
        <ComposedChart data={x} margin={{ top: 8, right: 14, bottom: 0, left: 0 }} accessibilityLayer={false}>
          {gitter}
          <XAxis {...xAchse} type="number" dataKey="x" domain={[0, Math.max(1, m.at(-1)!)]} ticks={m} tickFormatter={(n: number) => kurz(plusTage(von, n))} interval="preserveStartEnd" />
          <YAxis {...achse} domain={[g[0], g[4]]} ticks={g} interval={0} width={breite(g[4])} tickFormatter={(n: number) => zahl(n)} />
          <Tooltip cursor={{ stroke: 'var(--color-grau)', strokeOpacity: 0.5 }} isAnimationActive={false} content={<Tip<VerlaufWert> zeilen={(p) => [lang(p.tag), ...(typeof p.punkt === 'number' ? [`${namePunkt} ${t(p.punkt)}`] : []), ...(p.linie !== null ? [`${name} ${t(p.linie)}`] : [])]} />} />
          {namePunkt && <Line dataKey="punkt" stroke="none" dot={{ r: daten.length > 120 ? 1.5 : 2.5, fill: 'var(--color-grau)', fillOpacity: 0.75, stroke: 'none' }} activeDot={{ r: 5, fill: 'var(--color-grau)', stroke: 'var(--color-karte)' }} isAnimationActive={false} />}
          <Line dataKey="linie" type="linear" stroke="var(--color-akzent)" strokeWidth={2.5} strokeLinecap="round" strokeLinejoin="round" connectNulls={!!verbinden} isAnimationActive={false}
            dot={namePunkt || daten.length > 40 ? false : { r: 4, fill: 'var(--color-akzent)', stroke: 'var(--color-karte)', strokeWidth: 2 }} activeDot={{ r: 6, fill: 'var(--color-akzent)', stroke: 'var(--color-karte)', strokeWidth: 2 }} />
        </ComposedChart>
      </ResponsiveContainer>
    </div>
  )
}

export interface BalkenWert { /** Montag der Woche oder der Tag */ tag: string; wert: number; zusatz?: string }
export function Balken({ daten, name, einheit, ziel, woche }: { daten: BalkenWert[]; name: string; einheit: string; ziel?: number; woche?: boolean }) {
  const max = Math.max(...daten.map((d) => d.wert), ziel ?? 0, 1)
  return (
    <div role="img" aria-label={`${name}, ${daten.length} ${woche ? 'Wochen' : 'Tage'}, zuletzt ${zahl(daten.at(-1)?.wert ?? 0)} ${einheit}`}>
      <ResponsiveContainer width="100%" height={HOEHE}>
        <BarChart data={daten} margin={{ top: 8, right: 4, bottom: 0, left: 0 }} barCategoryGap={daten.length > 30 ? 1 : 2} accessibilityLayer={false}>
          {gitter}
          <XAxis {...xAchse} dataKey="tag" tickFormatter={kurz} interval="preserveStartEnd" minTickGap={36} />
          <YAxis {...achse} domain={[0, 'auto']} width={breite(max * 1.1)} tickCount={5} allowDecimals={false} tickFormatter={(n: number) => zahl(n)} />
          <Tooltip cursor={{ fill: 'var(--color-text)', fillOpacity: 0.07 }} isAnimationActive={false} content={<Tip<BalkenWert> zeilen={(p) => [woche ? `Woche ab ${lang(p.tag)}` : lang(p.tag), `${zahl(p.wert)} ${einheit}`, ...(p.zusatz ? [p.zusatz] : [])]} />} />
          <Bar dataKey="wert" fill="var(--color-akzent)" radius={[4, 4, 0, 0]} maxBarSize={28} isAnimationActive={false} />
          {ziel !== undefined && <ReferenceLine y={ziel} stroke="var(--color-text)" strokeWidth={1.5} strokeDasharray="5 4" ifOverflow="extendDomain" />}
        </BarChart>
      </ResponsiveContainer>
    </div>
  )
}
