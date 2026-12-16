import { useLiveQuery } from 'dexie-react-hooks'
import { Search } from 'lucide-react'
import { useState } from 'react'
import { GERAET_NAME } from '../data/geraete'
import { QUELLE } from '../data/quellen'
import { UEBUNG, UEBUNGEN } from '../data/uebungen'
import { db } from '../db/db'
import { kannRm10, ladeRm10, ladeVerlauf } from '../db/repo'
import { datumKurz } from '../domain/datum'
import { alternativen, sperrgrund, type PlanEingabe } from '../domain/planer'
import { kg } from '../domain/progression'
import { REKORD_NAME } from '../domain/rekorde'
import { MUSKEL_NAME, MUSTER_NAME, type MuskelAlle, type SessionSatz, type Uebung } from '../domain/types'
import { eingabeStil, Karte, Sheet } from './kit'

export const muskelText = (m: MuskelAlle[]) => m.map((x) => MUSKEL_NAME[x]).join(', ')
export const satzText = (s: Pick<SessionSatz, 'gewicht' | 'wdh' | 'rir'>, zeit = false) =>
  `${s.gewicht > 0 ? `${kg(s.gewicht)} kg × ` : ''}${s.wdh}${zeit ? ' s' : s.gewicht > 0 ? '' : ' Wdh.'}`
/** Kurzform wie "60 kg: 10 / 9 / 8" */
export function saetzeText(xs: Pick<SessionSatz, 'gewicht' | 'wdh' | 'rir'>[], zeit = false): string {
  if (!xs.length) return 'keine Sätze'
  return xs.every((s) => s.gewicht === xs[0].gewicht)
    ? `${xs[0].gewicht > 0 ? `${kg(xs[0].gewicht)} kg: ` : ''}${xs.map((s) => s.wdh).join(' / ')}${zeit ? ' s' : ' Wdh.'}`
    : xs.map((s) => satzText(s, zeit)).join(' · ')
}
export const bereich = (v: { wdhMin: number; wdhMax: number }, zeit = false) => `${v.wdhMin === v.wdhMax ? v.wdhMin : `${v.wdhMin}–${v.wdhMax}`} ${zeit ? 's' : 'Wdh.'}`

export function QuellenLinks({ ids }: { ids: string[] }) {
  return <p className="text-[0.9rem] text-grau">Quellen: {ids.map((id, i) => <span key={id}>{i > 0 && ', '}<a className="inline-block py-1 text-akzent underline underline-offset-2" href={`https://doi.org/${QUELLE[id].doi}`} target="_blank" rel="noreferrer">{QUELLE[id].autoren.split(' ')[0].replace(',', '')} {QUELLE[id].jahr}</a></span>)}</p>
}

export function UebungInfo({ id, onClose, kontext }: { id: string; onClose: () => void; kontext?: PlanEingabe | null }) {
  const u = UEBUNG[id]
  const verlauf = useLiveQuery(() => ladeVerlauf(id), [id])
  const rekorde = useLiveQuery(() => db.personal_records.where('uebungId').equals(id).toArray(), [id])
  const rm = useLiveQuery(async () => ({ w: await ladeRm10(id) }), [id])
  const beste = Object.values(Object.fromEntries((rekorde ?? []).sort((a, b) => a.wert - b.wert).map((r) => [r.typ, r])))
  return (
    <Sheet titel={u.name} onClose={onClose}>
      <p className="text-grau">{muskelText(u.primaer)}{u.sekundaer.length > 0 && `, dazu ${muskelText(u.sekundaer)}`}<br />{MUSTER_NAME[u.muster]} · {['leicht zu lernen', 'mittel', 'anspruchsvoll'][u.schwierigkeit - 1]}<br />{u.geraete.length ? u.geraete.map((g) => GERAET_NAME[g]).join(', ') : 'Kein Gerät nötig'}</p>
      <Karte><h3 className="mb-2 font-semibold">Ausführung</h3><ol className="list-decimal space-y-1 pl-5">{u.ausfuehrung.map((s) => <li key={s}>{s}</li>)}</ol></Karte>
      <Karte><h3 className="mb-2 font-semibold">Typische Fehler</h3><ul className="list-disc space-y-1 pl-5">{u.fehler.map((s) => <li key={s}>{s}</li>)}</ul></Karte>
      {kannRm10(id) && rm && <Karte><h3 className="mb-1 font-semibold">Geschätztes 10RM</h3>{rm.w ? <><p className="text-2xl font-bold">ca. {kg(rm.w.kg)} kg</p><p className="text-[0.95rem] text-grau">Damit schaffst du voraussichtlich 10 Wiederholungen. Berechnet aus {kg(rm.w.aus.gewicht)} kg × {rm.w.aus.wdh} am {datumKurz(rm.w.aus.datum)}, nicht gemessen.{rm.w.grund && ` Noch unsicher: ${rm.w.grund}.`}</p></> : <p className="text-[0.95rem] text-grau">Noch zu wenig Daten. Nach dem ersten Training mit 3 bis 20 Wiederholungen erscheint hier ein Wert.</p>}<QuellenLinks ids={['nuzzo2024']} /></Karte>}
      {beste.length > 0 && <Karte><h3 className="mb-2 font-semibold">Bestwerte</h3>{beste.map((r) => <p key={r.id} className="flex justify-between gap-3"><span className="text-grau">{REKORD_NAME[r.typ]}</span><span>{kg(r.wert)} {r.typ === 'wdh' ? (u.zeit ? 's' : 'Wdh.') : 'kg'}</span></p>)}</Karte>}
      {!!verlauf?.length && <Karte><h3 className="mb-2 font-semibold">Letzte Trainings</h3>{verlauf.slice(0, 6).map((v) => <div key={v.uebung.id} className="border-t border-rand py-2 first-of-type:border-0"><p className="text-[0.9rem] text-grau">{datumKurz(v.session.startedAt)}{v.session.deload && ' · Deload'}</p><p>{saetzeText(v.saetze, u.zeit)}</p>{v.uebung.notiz && <p className="text-[0.95rem] text-grau">„{v.uebung.notiz}“</p>}</div>)}</Karte>}
      {kontext && <Karte><h3 className="mb-2 font-semibold">Alternativen</h3><p className="text-grau">{alternativen(id, kontext).slice(0, 5).map((a) => a.name).join(' · ') || 'Mit deinen Angaben keine passende.'}</p></Karte>}
    </Sheet>
  )
}

const einfach = (s: string) => s.toLowerCase().replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue').replace(/ß/g, 'ss').replace(/[^a-z0-9 ]/g, '')
const ART = { langhantel: 'Langhantel', kurzhantel: 'Kurzhantel', maschine: 'Maschine', kabel: 'Kabel', koerper: 'Körpergewicht' }
const suchtext = Object.fromEntries(UEBUNGEN.map((u) => [u.id, einfach([u.name, muskelText(u.primaer), ART[u.art], MUSTER_NAME[u.muster], ...u.geraete.map((g) => GERAET_NAME[g])].join(' '))]))
/** Alle Wörter müssen vorkommen: im Namen, Muskel, Gerät oder in der Bewegung. */
export const passtZurSuche = (u: Uebung, q: string): boolean => q.split(/[\s,-]+/).map(einfach).filter(Boolean).every((w) => suchtext[u.id].includes(w))

/** Auswahl einer Übung. Beim Tauschen nur Übungen, die die alte sinnvoll ersetzen, sonst alle. */
export function UebungWaehlen({ titel, ersatzFuer, kontext, ohne, onWahl, onClose }: { titel: string; ersatzFuer?: string; kontext: PlanEingabe; ohne: string[]; onWahl: (id: string) => void; onClose: () => void }) {
  const [q, setQ] = useState('')
  const such = q.trim()
  const basis: Uebung[] = ersatzFuer ? alternativen(ersatzFuer, kontext, ohne) : UEBUNGEN.filter((u) => !sperrgrund(u, kontext) && !ohne.includes(u.id))
  const liste = such ? (ersatzFuer ? alternativen(ersatzFuer, kontext, ohne, true) : UEBUNGEN.filter((u) => !ohne.includes(u.id))).filter((u) => passtZurSuche(u, such)) : basis
  return (
    <Sheet titel={titel} onClose={onClose} hoch>
      <label className={`${eingabeStil} flex items-center gap-2`}><Search size={18} className="text-grau" aria-hidden /><input aria-label="Übung suchen" value={q} onChange={(e) => setQ(e.target.value)} placeholder={ersatzFuer ? 'Name oder Gerät, z. B. Kabel' : 'Name, Muskel oder Gerät'} className="min-h-12 w-full bg-transparent outline-none" /></label>
      {!such && ersatzFuer && <p className="text-grau">{liste.length} Übungen, die {UEBUNG[ersatzFuer].name} sinnvoll ersetzen. Die ähnlichsten zuerst.</p>}
      <div className="flex flex-col gap-2">
        {liste.map((u) => { const g = sperrgrund(u, kontext); return <Karte key={u.id} onClick={() => onWahl(u.id)} className="!p-3"><span className="block font-semibold">{u.name}</span><span className="block text-[0.95rem] text-grau">{muskelText(u.primaer)} · {u.geraete.length ? u.geraete.map((x) => GERAET_NAME[x]).join(', ') : 'ohne Gerät'}</span>{g && <span className="block text-[0.95rem] text-bernstein">{g[0].toUpperCase() + g.slice(1)}</span>}</Karte> })}
        {!liste.length && <p className="text-grau">{ersatzFuer ? 'Keine passende Übung gefunden. Es erscheinen nur Übungen, die denselben Muskel ähnlich belasten.' : 'Keine Übung gefunden.'}</p>}
      </div>
    </Sheet>
  )
}
