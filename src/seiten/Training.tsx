import { useLiveQuery } from 'dexie-react-hooks'
import { CalendarClock, ChevronRight, Pencil, Play, Repeat, Trash2, Trophy } from 'lucide-react'
import { useState } from 'react'
import { UEBUNG } from '../data/uebungen'
import { db } from '../db/db'
import { aktiverPlan, dauerMs, fertigeSessions, korrigiereSatz, ladeBlock, ladeProfil, laufendeSession, loescheTraining, naechsterTagIndex, planEingabe, werteAus } from '../db/repo'
import { datumKurz, datumLang, tagAnzeige } from '../domain/datum'
import { tagMinuten, wochenZiel } from '../domain/planer'
import { kg } from '../domain/progression'
import { REKORD_NAME } from '../domain/rekorde'
import type { SessionSatz } from '../domain/types'
import { Bestaetigung, cx, gehe, Karte, Knopf, Laedt, melde, Seite, Sheet, Stepper, tue, ZeilenKarte } from '../ui/kit'
import { bereich, satzText, UebungInfo } from '../ui/uebung'
import { DeloadSheet } from './Dashboard'
import { useTrainingStart } from '../ui/start'
import { Haeufigkeit } from './PlanWahl'

export default function Training() {
  const d = useLiveQuery(async () => {
    const plan = await aktiverPlan()
    const fertig = (await fertigeSessions())
    const ids = fertig.slice(0, 30).map((s) => s.id)
    const saetze = await db.session_sets.where('sessionId').anyOf(ids).filter((s) => s.fertig).toArray()
    return { plan, fertig, profil: await ladeProfil(), laufend: await laufendeSession(), block: plan ? await ladeBlock(plan.plan) : null, index: plan ? await naechsterTagIndex(plan) : 0, zahl: (id: string) => saetze.filter((s) => s.sessionId === id).length }
  })
  const [starte, startFrage] = useTrainingStart(d?.fertig ?? [])
  const [offen, setOffen] = useState<number | null>(null)
  const [deload, setDeload] = useState(false)
  const [mehr, setMehr] = useState(8)
  const [info, setInfo] = useState<string | null>(null)
  if (!d) return <Laedt />
  const { plan, block, laufend } = d
  const tag = offen !== null ? plan?.tage[offen] : null
  const e = d.profil ? planEingabe(d.profil) : null
  return (
    <Seite titel="Training" ober={plan ? `${plan.plan.name} · Version ${plan.plan.version}` : undefined}>
      {laufend && <Karte ton="akzent"><p className="text-grau">Training läuft</p><p className="mb-3 text-xl font-bold">{laufend.tagName}</p><Knopf icon={Play} onClick={() => gehe('live')}>Fortsetzen</Knopf></Karte>}
      {!plan && <Knopf onClick={() => gehe('plan-wahl')}>Plan auswählen</Knopf>}
      {plan && <>
        {block && <ZeilenKarte icon={CalendarClock} ton={block.phase === 'deload' ? 'bernstein' : undefined} titel={block.phase === 'deload' ? 'Deload-Woche' : `Aufbauwoche ${block.woche}${block.woche <= block.aufbauWochen ? ` von ${block.aufbauWochen}` : ''}`} text={block.phase === 'deload' ? 'Halbe Sätze, weniger Gewicht' : `Deload ab ${tagAnzeige(block.deloadMontag)}`} onClick={() => setDeload(true)} />}
        <div className="flex flex-col gap-3">
          {plan.tage.map((t, i) => (
            <Karte key={t.id} onClick={() => setOffen(i)} ton={i === d.index ? 'akzent' : undefined}>
              <span className="flex items-center justify-between gap-3"><span><span className="block text-lg font-semibold">{t.name}</span><span className="text-grau">{t.uebungen.length} Übungen · ca. {tagMinuten(t.uebungen)} min</span></span><span className="flex items-center gap-1 text-akzent">{i === d.index && 'Als Nächstes'}<ChevronRight size={20} className="text-grau" aria-hidden /></span></span>
            </Karte>
          ))}
        </div>
        <div className="grid grid-cols-2 gap-3"><Knopf art="neben" icon={Pencil} className="!px-2 !text-base" onClick={() => gehe('plan')}>Bearbeiten</Knopf><Knopf art="neben" icon={Repeat} className="!px-2 !text-base" onClick={() => gehe('plan-wahl')}>Wechseln</Knopf></div>
        {e && <Haeufigkeit tage={plan.tage} ziel={wochenZiel(e, plan.tage.length)} />}
      </>}
      <h2 className="mt-2 text-xl font-bold">Verlauf</h2>
      {!d.fertig.length && <p className="text-grau">Hier erscheinen deine beendeten Trainings.</p>}
      {d.fertig.slice(0, mehr).map((s) => <Karte key={s.id} onClick={() => gehe(`verlauf/${s.id}`)} className="!p-3"><span className="flex items-center justify-between gap-3"><span><span className="block font-semibold">{s.tagName}{s.deload && <span className="font-normal text-bernstein"> · Deload</span>}</span><span className="text-[0.95rem] text-grau">{datumKurz(s.startedAt)} · {Math.round(dauerMs(s) / 6e4)} min{d.zahl(s.id) > 0 && ` · ${d.zahl(s.id)} Sätze`}</span></span><ChevronRight className="text-grau" size={20} aria-hidden /></span></Karte>)}
      {d.fertig.length > mehr && <Knopf art="neben" onClick={() => setMehr(mehr + 20)}>Ältere anzeigen</Knopf>}
      {tag && plan && <Sheet titel={tag.name} onClose={() => setOffen(null)}>
        <div>{tag.uebungen.map((u) => <button key={u.id} className="flex min-h-13 w-full items-center justify-between gap-3 border-b border-rand py-2 text-left" onClick={() => setInfo(u.uebungId)}><span>{UEBUNG[u.uebungId].name}</span><span className="shrink-0 text-[0.95rem] text-grau">{u.saetze} × {bereich(u, UEBUNG[u.uebungId].zeit)}</span></button>)}</div>
        {laufend ? <p className="text-grau">Beende zuerst das laufende Training.</p> : <Knopf icon={Play} onClick={() => starte(plan!, offen!)}>Dieses Training starten</Knopf>}
      </Sheet>}
      {startFrage}
      {info && <UebungInfo id={info} kontext={e} onClose={() => setInfo(null)} />}
      {deload && plan && block && <DeloadSheet plan={plan.plan} block={block} onClose={() => setDeload(false)} />}
    </Seite>
  )
}

const FARBE = { besser: 'text-gruen', gleich: 'text-grau', schlechter: 'text-bernstein' }

/** Zusammenfassung direkt nach dem Training und später im Verlauf. */
export function TrainingDetail({ id, neu }: { id: string; neu: boolean }) {
  const a = useLiveQuery(() => werteAus(id), [id])
  const [satz, setSatz] = useState<{ s: SessionSatz; name: string; zeit: boolean } | null>(null)
  const [weg, setWeg] = useState(false)
  if (a === undefined) return <Laedt />
  if (!a) return <Seite titel="Nicht gefunden" zurueck="training"><p className="text-grau">Dieses Training gibt es nicht mehr.</p></Seite>
  const diff = a.volumenVorher ? Math.round((a.volumen / a.volumenVorher - 1) * 1000) / 10 : null
  const ausgelassen = a.offen.filter((x) => !x.erledigt), teilweise = a.offen.filter((x) => x.erledigt)
  const w = (t: string, v: string) => <Karte className="!p-3"><p className="text-[0.95rem] text-grau">{t}</p><p className="text-2xl font-bold tabular-nums">{v}</p></Karte>
  return (
    <Seite titel={neu ? (a.offen.length ? 'Training gespeichert' : 'Training geschafft') : a.session.tagName} ober={neu ? a.session.tagName : datumLang(a.session.startedAt)} zurueck={neu ? undefined : 'training'}>
      <div className="grid grid-cols-2 gap-3">{w('Dauer', `${a.dauerMin} min`)}{w('Volumen', `${Math.round(a.volumen).toLocaleString('de-DE')} kg`)}{w('Sätze', String(a.saetze))}{w('Wiederholungen', String(a.wdh))}</div>
      {a.session.deload && <p className="text-bernstein">Deload-Woche: bewusst leichter, deshalb kein Vergleich.</p>}
      {diff !== null && !a.offen.length && <p className={diff > 0 ? 'text-gruen' : 'text-grau'}>{diff === 0 ? 'Gleiches Volumen wie beim letzten Mal.' : `${diff > 0 ? '+' : '−'}${kg(Math.abs(diff))} % Volumen gegenüber dem letzten ${a.session.tagName}.`}</p>}
      {a.rekorde.length > 0 && <Karte ton="akzent"><h2 className="mb-2 flex items-center gap-2 text-lg font-semibold"><Trophy size={20} className="text-akzent" aria-hidden />{a.rekorde.length === 1 ? 'Neuer Rekord' : `${a.rekorde.length} neue Rekorde`}</h2>{a.rekorde.map((r) => <p key={r.id} className="flex justify-between gap-3 py-1"><span>{r.uebungName}<span className="block text-[0.9rem] text-grau">{REKORD_NAME[r.typ]}</span></span><span className="shrink-0 font-semibold">{kg(r.wert)} {r.typ === 'wdh' ? (UEBUNG[r.uebungId]?.zeit ? 's' : 'Wdh.') : 'kg'}</span></p>)}</Karte>}
      {a.uebungen.map(({ uebung: u, vergleich: v }) => (
        <Karte key={u.id}>
          <h2 className="text-lg font-semibold">{u.name}</h2>
          {v && <p className={cx('text-[0.95rem]', FARBE[v.trend])}>{v.text}</p>}
          <div className="mt-2 flex flex-wrap gap-2">{u.saetze.map((s, i) => <button key={s.id} aria-label={`Satz ${i + 1} korrigieren: ${satzText(s, u.zeit)}`} className="min-h-11 rounded-xl bg-karte2 px-3 tabular-nums" onClick={() => setSatz({ s, name: `${u.name}, Satz ${i + 1}`, zeit: u.zeit })}>{satzText(s, u.zeit)}{s.rir !== null && <span className="text-grau"> · RIR {s.rir}</span>}</button>)}</div>
          {(u.notiz || u.technik === 'unsauber') && <p className="mt-2 text-grau">{u.technik === 'unsauber' && 'Technik unsauber. '}{u.notiz && `„${u.notiz}“`}</p>}
        </Karte>
      ))}
      {a.offen.length > 0 && <Karte>
        <h2 className="text-lg font-semibold">Nicht absolviert</h2><p className="mb-2 text-[0.95rem] text-grau">Zählt nicht als erledigt.</p>
        {teilweise.map((x) => <p key={x.id} className="flex justify-between gap-3 border-t border-rand py-2"><span>{x.name}</span><span className="shrink-0 text-grau">{x.erledigt} von {x.geplant} Sätzen</span></p>)}
        {ausgelassen.map((x) => <p key={x.id} className="flex justify-between gap-3 border-t border-rand py-2"><span>{x.name}</span><span className="shrink-0 text-grau">ausgelassen</span></p>)}
      </Karte>}
      {neu ? <Knopf onClick={() => gehe('dashboard', true)}>Fertig</Knopf> : <Knopf art="gefahr" icon={Trash2} onClick={() => setWeg(true)}>Training löschen</Knopf>}
      {satz && <SatzKorrektur {...satz} onClose={() => setSatz(null)} />}
      {weg && <Bestaetigung titel="Training löschen?" gefahr text="Alle Sätze dieses Trainings werden endgültig gelöscht und die Rekorde neu berechnet. Mit einem Backup kannst du es vorher sichern (Profil › Backup)." ja="Endgültig löschen" onJa={() => void tue(async () => { await loescheTraining(id); melde('Training gelöscht.'); gehe('training', true) })} onClose={() => setWeg(false)} />}
    </Seite>
  )
}
function SatzKorrektur({ s, name, zeit, onClose }: { s: SessionSatz; name: string; zeit: boolean; onClose: () => void }) {
  const [x, setX] = useState({ gewicht: s.gewicht, wdh: s.wdh, rir: s.rir })
  return (
    <Sheet titel={name} onClose={onClose}>
      <p className="text-grau">Gewicht in kg</p><Stepper gross label="Gewicht" wert={x.gewicht} stufe={2.5} min={0} max={600} onChange={(gewicht) => setX((y) => ({ ...y, gewicht }))} />
      <p className="text-grau">{zeit ? 'Sekunden' : 'Wiederholungen'}</p><Stepper gross ganz label={zeit ? 'Sekunden' : 'Wiederholungen'} wert={x.wdh} stufe={zeit ? 5 : 1} min={1} max={zeit ? 3600 : 200} onChange={(wdh) => setX((y) => ({ ...y, wdh }))} />
      <Knopf onClick={() => void tue(async () => { await korrigiereSatz(s.id, x); melde('Satz korrigiert.'); onClose() })}>Speichern</Knopf>
    </Sheet>
  )
}
