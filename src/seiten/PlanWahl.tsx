import { useLiveQuery } from 'dexie-react-hooks'
import { Clock, Plus, Repeat, Trash2 } from 'lucide-react'
import { useMemo, useState } from 'react'
import type { Split } from '../data/splits'
import { UEBUNG } from '../data/uebungen'
import { aktiverPlan, ladeProfil, planEingabe, speicherePlan } from '../db/repo'
import { bewerte, erstellePlan, frequenz, planVarianten, tagMinuten, wochenVolumen, type Bereich, type Bereiche, type Bewertung, type PlanEntwurf } from '../domain/planer'
import { kg } from '../domain/progression'
import { MUSKEL_NAME, MUSKELN, type Muskel } from '../domain/types'
import { Bestaetigung, Chip, cx, eingabeStil, gehe, Karte, Knopf, Laedt, melde, Segment, Seite, Sheet, tue } from '../ui/kit'
import { nachOben } from '../ui/rahmen'
import { bereich, QuellenLinks, UebungInfo } from '../ui/uebung'

const dauer = (p: PlanEntwurf) => { const m = p.tage.map((t) => tagMinuten(t.uebungen)); const a = Math.min(...m), b = Math.max(...m); return a === b ? `${a} min` : `${a}–${b} min` }

const TEXT: Record<Bewertung, string> = { im: 'text-gruen', unter: 'text-rot', ueber: 'text-rot', neutral: 'text-grau' }
const BALKEN: Record<Bewertung, string> = { im: 'bg-gruen/70', unter: 'bg-rot/70', ueber: 'bg-rot/70', neutral: 'bg-grau/60' }
const SAGT: Record<Bewertung, string> = { im: 'im Zielbereich', unter: 'unter dem Zielbereich', ueber: 'über dem Zielbereich', neutral: 'ohne Bewertung' }
const zielText = (b: Bereich) => (b.ziel ? `${b.min}–${b.max}` : 'aus')
/** Sätze pro Muskel im Verhältnis zum Zielbereich (hellerer Abschnitt im Balken). */
export function VolumenTabelle({ tage, ziel }: { tage: PlanEntwurf['tage']; ziel: Bereiche }) {
  const v = wochenVolumen(tage), f = frequenz(tage)
  return (
    <div className="flex flex-col gap-2.5">
      {MUSKELN.map((m) => (
        <Zeile key={m} name={MUSKEL_NAME[m]} wert={v[m]} freq={f[m]} b={ziel[m]} />
      ))}
      <p className="text-[0.9rem] text-grau">Sätze pro Woche, daneben der Zielbereich für dein Level, deine Ziele, Prioritäten und Zeit. Grün: im Bereich. Rot: außerhalb. „2×“ heißt: zweimal pro Woche direkt trainiert. Mittrainierte Muskeln zählen halb.</p>
    </div>
  )
}

function Zeile({ name, wert, freq, b }: { name: string; wert: number; freq: number; b: Bereich }) {
  const w = bewerte(wert, b), skala = Math.max(b.max * 1.2, wert, 1), p = (n: number) => `${(n / skala) * 100}%`
  return (
    <div>
      <div className="flex justify-between gap-2 text-[0.95rem]"><span>{name} <span className="text-grau">{freq}×</span></span><span className="tabular-nums"><span className={TEXT[w]}>{kg(wert)}</span><span className="sr-only"> {SAGT[w]}</span> <span className="text-grau">/ {zielText(b)}</span></span></div>
      <div className="relative mt-1 h-1.5 overflow-hidden rounded-full bg-karte2">
        {b.ziel > 0 && <div className="absolute inset-y-0 bg-rand" style={{ left: p(b.min), width: p(b.max - b.min) }} />}
        <div className={cx('absolute inset-y-0 left-0 rounded-full', BALKEN[w])} style={{ width: p(wert) }} />
      </div>
    </div>
  )
}

function Vergleich({ plaene, onWahl }: { plaene: PlanEntwurf[]; onWahl: (p: PlanEntwurf) => void }) {
  const d = plaene.map((p) => ({ p, v: wochenVolumen(p.tage), f: frequenz(p.tage) }))
  return (
    <Karte className="overflow-x-auto !p-0">
      <table className="w-full border-collapse text-[0.95rem]">
        <caption className="sr-only">Vergleich der Aufteilungen</caption>
        <thead><tr><th className="sticky left-0 bg-karte p-3" />{d.map(({ p }) => <th key={p.splitId} className="min-w-29 p-1 align-bottom"><button className="min-h-11 w-full rounded-xl p-2 text-left font-semibold leading-tight text-akzent" onClick={() => onWahl(p)}>{p.name}</button></th>)}</tr></thead>
        <tbody>
          <tr className="border-t border-rand"><th className="sticky left-0 bg-karte p-3 text-left font-normal text-grau">Dauer</th>{d.map(({ p }) => <td key={p.splitId} className="p-3">{dauer(p)}</td>)}</tr>
          {MUSKELN.map((m) => <tr key={m} className="border-t border-rand"><th className="sticky left-0 bg-karte p-3 text-left font-normal text-grau">{MUSKEL_NAME[m]}</th>{d.map(({ p, v, f }) => <td key={p.splitId} className="p-3 tabular-nums"><span className={TEXT[bewerte(v[m], p.ziel[m])]}>{kg(v[m])}</span> <span className="text-grau">· {f[m]}×</span></td>)}</tr>)}
        </tbody>
      </table>
    </Karte>
  )
}

function Eigene({ tage, onFertig, onClose }: { tage: number; onFertig: (s: Split) => void; onClose: () => void }) {
  const [xs, setXs] = useState<{ name: string; muskeln: Muskel[] }[]>(() => Array.from({ length: tage }, (_, i) => ({ name: `Tag ${i + 1}`, muskeln: [] })))
  const set = (i: number, x: Partial<(typeof xs)[number]>) => setXs(xs.map((t, j) => (j === i ? { ...t, ...x } : t)))
  const fehlt = MUSKELN.filter((m) => !xs.some((t) => t.muskeln.includes(m)))
  return (
    <Sheet titel="Eigene Aufteilung" onClose={onClose}>
      <p className="text-grau">Wähle für jeden Tag die Muskeln. Die Übungen schlägt die App vor, du kannst sie danach ändern.</p>
      {xs.map((t, i) => (
        <Karte key={i}>
          <div className="mb-3 flex gap-2"><input aria-label={`Name Tag ${i + 1}`} className={eingabeStil} value={t.name} maxLength={60} onChange={(e) => set(i, { name: e.target.value })} />{xs.length > 2 && <button aria-label={`${t.name} entfernen`} className="grid size-12 shrink-0 place-items-center text-grau" onClick={() => setXs(xs.filter((_, j) => j !== i))}><Trash2 size={20} /></button>}</div>
          <div className="flex flex-wrap gap-2">{MUSKELN.map((m) => <Chip key={m} an={t.muskeln.includes(m)} onClick={() => set(i, { muskeln: t.muskeln.includes(m) ? t.muskeln.filter((x) => x !== m) : [...t.muskeln, m] })}>{MUSKEL_NAME[m]}</Chip>)}</div>
        </Karte>
      ))}
      {xs.length < 6 && <Knopf art="neben" icon={Plus} onClick={() => setXs([...xs, { name: `Tag ${xs.length + 1}`, muskeln: [] }])}>Tag hinzufügen</Knopf>}
      {fehlt.length > 0 && <p className="text-bernstein">Noch keinem Tag zugeordnet: {fehlt.map((m) => MUSKEL_NAME[m]).join(', ')}.</p>}
      <Knopf disabled={xs.some((t) => !t.muskeln.length)} onClick={() => onFertig({ id: 'eigene', name: 'Eigene Aufteilung', tage: xs.map((t, i) => ({ ...t, name: t.name.trim() || `Tag ${i + 1}` })), begruendung: 'Von dir zusammengestellt. Satzzahlen und Übungen folgen denselben Regeln wie bei den Vorlagen.', quellen: ['ramos2024', 'pelland2026'] })}>Plan erstellen</Knopf>
    </Sheet>
  )
}

export default function PlanWahl() {
  const p = useLiveQuery(async () => ({ profil: await ladeProfil(), aktiv: await aktiverPlan() }))
  const [tage, setTage] = useState<number | null>(null)
  const [wahl, setWahl] = useState<PlanEntwurf | null>(null)
  const [eigene, setEigene] = useState(false)
  const [frage, setFrage] = useState(false)
  const [info, setInfo] = useState<string | null>(null)
  const e = useMemo(() => (p?.profil ? planEingabe(p.profil) : null), [p])
  const n = tage ?? p?.profil?.profil.tageProWoche ?? 3
  const plaene = useMemo(() => (e ? planVarianten(n, e) : []), [e, n])
  if (!p || !e) return <Laedt />
  const nimm = () => void tue(async () => {
    await speicherePlan({ name: wahl!.name, splitId: wahl!.splitId, tage: wahl!.tage, level: e.level })
    melde('Plan gespeichert.')
    gehe('dashboard', true)
  })
  if (wahl) return (
    <div className="auf mx-auto max-w-xl px-4 pb-40 pt-[calc(env(safe-area-inset-top)+1.25rem)]">
      <p className="text-grau">{wahl.tage.length} Tage pro Woche · {dauer(wahl)}</p>
      <h1 className="mb-4 text-3xl font-bold leading-tight">{wahl.name}</h1>
      <div className="flex flex-col gap-4">
        <Karte><h2 className="mb-1 font-semibold">Warum so?</h2><p className="text-grau">{wahl.begruendung}</p><QuellenLinks ids={wahl.quellen} /></Karte>
        {wahl.hinweise.map((h) => <Karte key={h.text} ton={h.typ === 'warnung' ? 'bernstein' : undefined}><p>{h.text}</p></Karte>)}
        {wahl.ersetzt.length > 0 && <Karte><h2 className="mb-2 font-semibold">Angepasst für dich</h2><ul className="space-y-2">{wahl.ersetzt.map((x) => <li key={x.von}>{UEBUNG[x.von].name} <span className="text-grau">→ {x.nach ? UEBUNG[x.nach].name : 'andere Bewegung'} ({x.grund})</span></li>)}</ul></Karte>}
        {wahl.tage.map((t) => (
          <Karte key={t.name}>
            <div className="mb-2 flex items-baseline justify-between"><h2 className="text-xl font-bold">{t.name}</h2><span className="text-grau">{tagMinuten(t.uebungen)} min</span></div>
            {t.uebungen.map((u) => <button key={u.uebungId} onClick={() => setInfo(u.uebungId)} className="flex min-h-12 w-full items-center justify-between gap-3 border-t border-rand py-2 text-left"><span>{UEBUNG[u.uebungId].name}</span><span className="shrink-0 text-[0.95rem] text-grau">{u.saetze} × {bereich(u, UEBUNG[u.uebungId].zeit)}</span></button>)}
          </Karte>
        ))}
        <Karte><h2 className="mb-3 font-semibold">Wochensätze</h2><VolumenTabelle tage={wahl.tage} ziel={wahl.ziel} /></Karte>
      </div>
      <div className="fixed inset-x-0 bottom-0 z-10 border-t border-rand bg-grund/95 px-4 pb-[calc(env(safe-area-inset-bottom)+0.75rem)] pt-3 backdrop-blur"><div className="mx-auto flex max-w-xl gap-3"><Knopf art="neben" className="!w-auto" onClick={() => { setWahl(null); nachOben() }}>Zurück</Knopf><Knopf onClick={() => (p.aktiv ? setFrage(true) : nimm())}>Diesen Plan nehmen</Knopf></div></div>
      {frage && <Bestaetigung titel="Plan wechseln?" text={`„${p.aktiv!.plan.name}“ kommt ins Archiv. Deine bisherigen Trainings bleiben unverändert.`} ja="Plan wechseln" onJa={nimm} onClose={() => setFrage(false)} />}
      {info && <UebungInfo id={info} kontext={e} onClose={() => setInfo(null)} />}
    </div>
  )
  const zeige = (x: PlanEntwurf) => { setWahl(x); nachOben() }
  return (
    <Seite titel="Wähle deinen Plan" ober="Passend zu deinen Angaben" zurueck={p.aktiv ? 'training' : undefined}>
      <Segment label="Trainingstage" wert={n} optionen={[2, 3, 4, 5, 6].map((x) => [x, `${x} T.`])} onChange={setTage} />
      {plaene.map((x, i) => (
        <Karte key={x.splitId} onClick={() => zeige(x)} ton={i === 0 ? 'akzent' : undefined}>
          {i === 0 && <span className="mb-1 block font-semibold text-akzent">Empfehlung</span>}
          <span className="block text-xl font-bold leading-tight">{x.name}</span>
          <span className="mt-1 block text-grau">{x.begruendung}</span>
          <span className="mt-3 flex flex-wrap gap-x-5 gap-y-1"><span className="flex items-center gap-1.5"><Clock size={17} aria-hidden />{dauer(x)}</span><span className="flex items-center gap-1.5"><Repeat size={17} aria-hidden />Brust {frequenz(x.tage).brust}× pro Woche</span></span>
          {x.hinweise.some((h) => h.typ === 'warnung') && <span className="mt-2 block text-[0.95rem] text-bernstein">{x.hinweise.find((h) => h.typ === 'warnung')!.text}</span>}
        </Karte>
      ))}
      <h2 className="mt-2 text-xl font-bold">Vergleich</h2>
      <p className="-mt-3 text-grau">Sätze pro Muskel und Woche, dahinter wie oft er direkt drankommt. Grün liegt im Zielbereich, Rot außerhalb.</p>
      <Vergleich plaene={plaene} onWahl={zeige} />
      <Knopf art="neben" icon={Plus} onClick={() => setEigene(true)}>Eigene Aufteilung</Knopf>
      {eigene && <Eigene tage={n} onClose={() => setEigene(false)} onFertig={(s) => { setEigene(false); zeige(erstellePlan(s, e)) }} />}
    </Seite>
  )
}
