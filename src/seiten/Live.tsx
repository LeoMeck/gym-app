import { useLiveQuery } from '../db/live'
import { Check, ChevronLeft, Flag, Info, Pause, Play, Plus, Replace, SkipForward, StickyNote, Timer, Trash2, TrendingDown, TrendingUp, X } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { UEBUNG } from '../data/uebungen'
import * as repo from '../db/repo'
import { datumKurz } from '../domain/datum'
import { kg } from '../domain/progression'
import { mitCoach, type SessionSatz } from '../domain/types'
import { Bestaetigung, cx, eingabeStil, gehe, Karte, Knopf, Laedt, melde, Segment, Sheet, Stepper, tue } from '../ui/kit'
import { nachOben } from '../ui/rahmen'
import { tonVorbereiten, uhr, useBildschirmAn, usePausentimer } from '../ui/timer'
import { bereich, saetzeText, satzText, UebungInfo, UebungWaehlen } from '../ui/uebung'

type Dialog = 'ende' | 'verwerfen' | 'tausch' | 'info' | 'notiz' | 'pruefen' | null

function Dauer({ s }: { s: Parameters<typeof repo.dauerMs>[0] }) {
  const [, t] = useState(0)
  useEffect(() => { const i = setInterval(() => t((x) => x + 1), 1000); return () => clearInterval(i) }, [])
  return <span className="tabular-nums">{uhr(repo.dauerMs(s) / 1000)}</span>
}

export default function Live() {
  const laufend = useLiveQuery(async () => { const s = await repo.laufendeSession(); return s ? repo.ladeSession(s.id) : null })
  const profil = useLiveQuery(repo.ladeProfil)
  const einst = useLiveQuery(repo.ladeEinstellungen)
  const index = laufend ? Math.min(laufend.session.aktuelleUebung, laufend.uebungen.length - 1) : 0
  const u = laufend?.uebungen[index]
  const verlauf = useLiveQuery(async () => (u ? { id: u.uebungId, v: await repo.ladeVerlauf(u.uebungId, u.sessionId) } : null), [u?.uebungId, u?.sessionId])
  const rm = useLiveQuery(async () => (u ? { id: u.uebungId, w: await repo.ladeRm10(u.uebungId) } : null), [u?.uebungId])
  const [timerGross, setTimerGross] = useState(false)
  const [gewaehlt, setGewaehlt] = useState<string | null>(null)
  const [dialog, setDialog] = useState<Dialog>(null)
  const [gesperrt, setGesperrt] = useState(false)
  const werte = useRef<{ id: string; w: repo.SatzWerte } | null>(null)
  const timer = usePausentimer({ ton: !!einst?.timerTon, vibration: !!einst?.timerVibration })
  const zuEnde = useRef(false)
  useBildschirmAn(!!laufend && !laufend.session.pausiertSeit)
  useEffect(() => { if (laufend === null && !zuEnde.current) gehe('dashboard', true) }, [laufend])

  if (!laufend || !u || !einst || !profil) return <Laedt />
  const s = laufend.session
  const offen = u.saetze.find((x) => !x.fertig)
  const satz = u.saetze.find((x) => x.id === gewaehlt) ?? offen ?? null
  const nummer = satz ? u.saetze.indexOf(satz) + 1 : 0
  const letztes = verlauf?.id === u.uebungId ? verlauf.v[0] : undefined
  const alleFertig = laufend.uebungen.every((x) => x.status === 'uebersprungen' || x.saetze.every((y) => y.fertig))
  const naechste = [...laufend.uebungen.keys()].map((i) => (index + 1 + i) % laufend.uebungen.length).find((i) => i !== index && laufend.uebungen[i].status === 'offen' && laufend.uebungen[i].saetze.some((x) => !x.fertig))
  const wechsle = (i: number) => { setGewaehlt(null); werte.current = null; void tue(() => repo.setzeAktuelleUebung(s.id, i)); nachOben() }
  const zeitWort = u.zeit ? 'Sekunden' : 'Wiederholungen'

  const aktuell = (x: SessionSatz): repo.SatzWerte => (werte.current?.id === x.id ? werte.current.w : { gewicht: x.gewicht, wdh: x.wdh, rir: x.rir })
  const setze = (x: SessionSatz, w: Partial<repo.SatzWerte>) => { werte.current = { id: x.id, w: { ...aktuell(x), ...w } }; void tue(() => repo.aendereSatz(x.id, w)) }
  const hakeAb = async (geprueft = false) => {
    if (!satz || gesperrt) return
    const w = { ...aktuell(satz) }
    const bisher = Math.max(0, ...(letztes?.saetze ?? []).map((x) => x.gewicht))
    const ohneGewicht = w.gewicht === 0 && UEBUNG[u.uebungId].art !== 'koerper'
    if (!geprueft && !satz.fertig && (ohneGewicht || (bisher > 0 ? w.gewicht > bisher * 1.5 && w.gewicht - bisher > 20 : w.gewicht > 250))) { setDialog('pruefen'); return }
    tonVorbereiten()
    setGesperrt(true)
    const neu = !satz.fertig
    if (neu) w.rir = null
    const ok = await tue(async () => { await repo.aendereSatz(satz.id, w); if (neu) await repo.setzeFertig(satz.id, true) })
    setGesperrt(false)
    if (!ok) return
    werte.current = null
    setGewaehlt(null)
    if (neu && einst.pausentimer && einst.timerAutostart) timer.starte(u.ziel.pauseSek)
  }
  const beende = () => void tue(async () => {
    zuEnde.current = true
    try { await repo.beendeTraining(s.id) } catch (e) { zuEnde.current = false; throw e }
    timer.stopp()
    gehe(`fertig/${s.id}`, true)
  })

  if (s.pausiertSeit) return (
    <div className="mx-auto flex min-h-(--app-h) max-w-xl flex-col justify-end gap-4 px-5 pb-[calc(var(--unten)+2rem)]">
      <div className="mb-auto mt-[28dvh] text-center"><p className="text-grau">{s.tagName}</p><h1 className="text-4xl font-bold">Pausiert</h1><p className="mt-2 text-2xl text-grau"><Dauer s={s} /></p></div>
      <Knopf icon={Play} onClick={() => void tue(() => repo.setzeFort(s.id))}>Weiter trainieren</Knopf>
      <Knopf art="neben" onClick={() => gehe('dashboard')}>Zum Dashboard</Knopf>
    </div>
  )

  const rmText = !repo.kannRm10(u.uebungId) || rm?.id !== u.uebungId ? null : rm.w ? `10RM ${rm.w.sicher ? 'ca.' : 'grob'} ${kg(rm.w.kg)}` : '10RM: Daten fehlen'
  // Kompakter Timer: Antippen startet die Pause oder vergrößert die Anzeige
  const pille = !einst.pausentimer || (timerGross && timer.rest !== null) ? null : timer.rest === null
    ? <button className="flex min-h-11 items-center gap-1.5 px-2 text-[0.95rem] text-grau" aria-label={`Pause starten, ${uhr(u.ziel.pauseSek)}`} onClick={() => { tonVorbereiten(); timer.starte(u.ziel.pauseSek) }}><Timer size={17} aria-hidden />{uhr(u.ziel.pauseSek)}</button>
    : <button role="timer" aria-label={timer.rest === 0 ? 'Pause vorbei' : `Pause, noch ${uhr(timer.rest)}`} className="flex min-h-11 items-center" onClick={() => (timer.rest === 0 ? timer.stopp() : setTimerGross(true))}><span className={cx('flex items-center gap-1.5 rounded-full px-3 py-1 font-semibold tabular-nums', timer.rest === 0 ? 'bg-gruen/15 text-gruen' : 'bg-karte2')}><Timer size={16} aria-hidden />{timer.rest === 0 ? 'Weiter' : uhr(timer.rest)}</span></button>
  const erledigt = laufend.uebungen.reduce((n, x) => n + x.saetze.filter((y) => y.fertig).length, 0)
  const kopfKnopf = 'grid size-11 shrink-0 place-items-center rounded-full bg-karte2'
  return (
    <div className="mx-auto max-w-xl px-4 pb-[21rem]">
      <header className="sticky top-0 z-10 -mx-4 bg-grund/95 px-4 pb-2 pt-(--oben) backdrop-blur">
        <div className="flex items-center gap-2">
          <button className={kopfKnopf} aria-label="Zum Dashboard, Training läuft weiter" onClick={() => gehe('dashboard')}><ChevronLeft size={22} /></button>
          <div className="min-w-0 flex-1 text-center"><p className="truncate font-semibold leading-tight">{s.tagName}{s.deload && <span className="text-bernstein"> · Deload</span>}</p><p className="text-grau"><Dauer s={s} /></p></div>
          <button className={kopfKnopf} aria-label="Training pausieren" onClick={() => void tue(() => repo.pausiere(s.id))}><Pause size={20} /></button>
          <button className={kopfKnopf} aria-label="Training beenden" onClick={() => setDialog('ende')}><Flag size={20} /></button>
        </div>
        <nav aria-label="Übungen" className="mt-1 flex">
          {laufend.uebungen.map((x, i) => {
            const f = x.saetze.length ? x.saetze.filter((y) => y.fertig).length / x.saetze.length : 0
            return <button key={x.id} aria-label={`${x.name}${x.status === 'uebersprungen' ? ', übersprungen' : f === 1 ? ', fertig' : ''}`} aria-current={i === index} onClick={() => wechsle(i)} className="flex min-h-11 flex-1 items-center px-0.5"><span className={cx('h-2 w-full overflow-hidden rounded-full', x.status === 'uebersprungen' ? 'bg-rand' : 'bg-karte2', i === index && 'ring-2 ring-text/80')}><span className="block h-full bg-akzent" style={{ width: `${f * 100}%` }} /></span></button>
          })}
        </nav>
      </header>

      <div key={u.id} className="auf flex flex-col gap-3 pt-1">
        <div className="flex items-start gap-2">
          <div className="min-w-0 flex-1"><p className="text-grau">Übung {index + 1} von {laufend.uebungen.length}{u.ersetztName && ` · statt ${u.ersetztName}`}</p><h1 className="text-2xl font-bold leading-tight">{u.name}</h1></div>
          <button className={kopfKnopf} aria-label="Anleitung" onClick={() => setDialog('info')}><Info size={20} /></button>
          <button className={cx(kopfKnopf, (u.notiz || u.technik) && 'text-akzent')} aria-label="Notiz und Technik" onClick={() => setDialog('notiz')}><StickyNote size={20} /></button>
        </div>
        <p className="text-lg"><span className="font-semibold">{u.ziel.saetze} × {bereich(u.ziel, u.zeit)}</span><span className="text-grau"> · Pause {uhr(u.ziel.pauseSek)}</span></p>
        {letztes && <p className="text-grau">Letztes Mal ({datumKurz(letztes.session.startedAt)}): <span className="text-text">{saetzeText(letztes.saetze, u.zeit)}</span>{letztes.uebung.notiz && <span className="block">„{letztes.uebung.notiz}“</span>}</p>}

        {/* Als reiner Trainingsbegleiter keine Steigerungsvorschläge: Die Werte vom letzten Mal bleiben vorbelegt */}
        {!mitCoach(einst.nutzung) ? null : u.vorschlagKg !== null && offen ? (
          <Karte ton="akzent" className="!p-3">
            <p className="flex items-center gap-2 text-lg font-semibold">{u.vorschlagKg > (u.saetze[0]?.gewicht ?? 0) ? <TrendingUp size={20} className="text-gruen" aria-hidden /> : <TrendingDown size={20} className="text-bernstein" aria-hidden />}Vorschlag: {kg(u.vorschlagKg)} kg</p>
            <p className="mb-3 text-[0.95rem] text-grau">{u.hinweis}</p>
            <div className="grid grid-cols-2 gap-2"><Knopf klein onClick={() => { werte.current = null; void tue(() => repo.beantworteVorschlag(u.id, true)) }}>Übernehmen</Knopf><Knopf klein art="neben" onClick={() => void tue(() => repo.beantworteVorschlag(u.id, false))}>Gewicht halten</Knopf></div>
          </Karte>
        ) : <p className="text-[0.95rem] text-grau">{u.hinweis}</p>}

        {u.status === 'uebersprungen' ? <Karte><p className="mb-3">Übersprungen.</p><Knopf klein art="neben" onClick={() => void tue(() => repo.aendereSessionUebung(u.id, { status: 'offen' }))}>Doch machen</Knopf></Karte> : (
          <div className="flex flex-col gap-2">
            {u.saetze.map((x, i) => (
              <button key={x.id} onClick={() => { werte.current = null; setGewaehlt(x.id) }} aria-label={`Satz ${i + 1}${x.fertig ? ', erledigt' : ''}: ${satzText(x, u.zeit)}`} className={cx('flex min-h-13 items-center gap-3 rounded-2xl border px-3 text-left', x.id === satz?.id ? 'border-akzent bg-akzent/10' : 'border-rand bg-karte')}>
                <span className={cx('grid size-8 place-items-center rounded-full font-semibold', x.fertig ? 'bg-akzent text-auf-akzent' : 'bg-karte2 text-grau')}>{x.fertig ? <Check size={18} strokeWidth={3} /> : i + 1}</span>
                <span className={cx('flex-1 text-lg tabular-nums', x.fertig ? 'font-semibold' : 'text-grau')}>{satzText(x, u.zeit)}</span>
              </button>
            ))}
          </div>
        )}
        <div className="grid grid-cols-3 gap-2">
          <Knopf klein art="neben" className="!px-1" icon={Plus} onClick={() => void tue(() => repo.ergaenzeSatz(u.id))}>Satz</Knopf>
          <Knopf klein art="neben" className="!px-1" icon={Replace} onClick={() => setDialog('tausch')}>Tauschen</Knopf>
          <Knopf klein art="neben" className="!px-1" icon={SkipForward} disabled={u.status === 'uebersprungen'} onClick={() => void tue(async () => { await repo.aendereSessionUebung(u.id, { status: 'uebersprungen' }); if (naechste !== undefined) wechsle(naechste) })}>Auslassen</Knopf>
        </div>
      </div>

      <div className="fixed inset-x-0 bottom-0 z-20 border-t border-rand bg-blatt px-4 pb-[calc(var(--unten)+0.75rem)] pt-2">
        <div className="mx-auto flex max-w-xl flex-col gap-2">
          {einst.pausentimer && timerGross && timer.rest !== null && (
            <div className="flex items-center gap-1 rounded-2xl bg-karte2 px-1">
              <Knopf klein art="text" aria-label="15 Sekunden weniger" className="!px-3" onClick={() => timer.plus(-15)}>−15</Knopf>
              <button className="min-h-14 flex-1 text-center text-3xl font-bold tabular-nums" aria-label="Timer verkleinern" onClick={() => setTimerGross(false)}>{uhr(timer.rest)}</button>
              <Knopf klein art="text" aria-label="15 Sekunden mehr" className="!px-3" onClick={() => timer.plus(15)}>+15</Knopf>
              <button aria-label="Timer stoppen" className="grid size-11 place-items-center text-grau" onClick={() => { timer.stopp(); setTimerGross(false) }}><X size={20} /></button>
            </div>
          )}
          {satz && u.status === 'offen' ? <>
            <div className="flex items-center gap-2"><p className="flex-1 font-semibold">Satz {nummer} von {u.saetze.length}{satz.fertig && ' ändern'}</p>{pille}{u.saetze.length > 1 && <button aria-label="Satz entfernen" className="-mr-2 grid size-11 place-items-center text-grau" onClick={() => void tue(async () => { await repo.entferneSatz(satz.id); setGewaehlt(null); werte.current = null; melde('Satz entfernt.') })}><Trash2 size={18} /></button>}</div>
            <div key={`${satz.id}-${u.vorschlagKg === null}`} className="grid grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)] gap-3">
              <div><p className="flex min-h-7 items-center justify-center gap-2 text-grau">kg{rmText && <span className="truncate rounded-full bg-karte2 px-2 py-0.5 text-[0.8rem]">{rmText}</span>}</p><Stepper gross label="Gewicht in kg" wert={satz.gewicht} stufe={u.stufe} min={0} max={600} onChange={(gewicht) => setze(satz, { gewicht })} /></div>
              <div><p className="flex min-h-7 items-center justify-center text-grau">{zeitWort}</p><Stepper gross ganz label={zeitWort} wert={satz.wdh} stufe={u.zeit ? 5 : 1} min={1} max={u.zeit ? 3600 : 200} onChange={(wdh) => setze(satz, { wdh })} /></div>
            </div>
            <Knopf icon={Check} disabled={gesperrt} onClick={() => void hakeAb()}>{satz.fertig ? 'Änderung übernehmen' : 'Satz abhaken'}</Knopf>
          </> : <>{pille && <div className="flex justify-end">{pille}</div>}{naechste !== undefined ? <Knopf onClick={() => wechsle(naechste)}>Weiter: {laufend.uebungen[naechste].name}</Knopf> : <Knopf icon={Flag} onClick={() => setDialog('ende')}>Training beenden</Knopf>}</>}
        </div>
      </div>

      {dialog === 'ende' && <Sheet titel="Training beenden?" onClose={() => setDialog(null)}>
        <p className="text-grau">{!erledigt ? 'Du hast noch keinen Satz abgehakt. Es gibt nichts zu speichern.' : alleFertig && laufend.uebungen.every((x) => x.status === 'offen') ? 'Alle Sätze sind erledigt.' : 'Gespeichert werden nur die abgehakten Sätze. Der Rest zählt nicht als erledigt.'}</p>
        <div>{laufend.uebungen.map((x) => { const f = x.saetze.filter((y) => y.fertig).length; return <p key={x.id} className="flex items-center justify-between gap-3 border-t border-rand py-2 first:border-0"><span className={f ? undefined : 'text-grau'}>{x.name}</span><span className="flex shrink-0 items-center gap-1 text-grau">{f === x.saetze.length && <Check size={16} className="text-gruen" aria-hidden />}{f ? `${f} von ${x.saetze.length}` : 'ausgelassen'}</span></p> })}</div>
        {erledigt > 0 && <Knopf icon={Flag} onClick={() => { setDialog(null); beende() }}>Beenden und speichern</Knopf>}
        <Knopf art="neben" onClick={() => setDialog(null)}>Weiter trainieren</Knopf>
        <Knopf art="gefahr" onClick={() => setDialog('verwerfen')}>Training verwerfen</Knopf>
      </Sheet>}
      {dialog === 'verwerfen' && <Bestaetigung gefahr titel="Wirklich verwerfen?" text="Alle Sätze dieses Trainings werden endgültig gelöscht." ja="Endgültig löschen" onClose={() => setDialog(null)} onJa={() => void tue(async () => { zuEnde.current = true; await repo.loescheTraining(s.id); timer.stopp(); gehe('dashboard', true) })} />}
      {dialog === 'pruefen' && satz && <Bestaetigung titel={aktuell(satz).gewicht === 0 ? 'Ohne Gewicht abhaken?' : `${kg(aktuell(satz).gewicht)} kg, stimmt das?`} text={aktuell(satz).gewicht === 0 ? 'Du hast noch kein Gewicht eingetragen. Ohne Gewicht kann die App keine Steigerung vorschlagen.' : 'Das ist ungewöhnlich viel. Prüfe kurz, ob du dich vertippt hast.'} ja={aktuell(satz).gewicht === 0 ? 'Trotzdem abhaken' : 'Ja, stimmt'} onClose={() => setDialog(null)} onJa={() => void hakeAb(true)} />}
      {dialog === 'info' && <UebungInfo id={u.uebungId} kontext={repo.planEingabe(profil)} onClose={() => setDialog(null)} />}
      {dialog === 'tausch' && <UebungWaehlen titel={`${u.name} tauschen`} ersatzFuer={u.uebungId} kontext={repo.planEingabe(profil)} ohne={laufend.uebungen.map((x) => x.uebungId)} onClose={() => setDialog(null)} onWahl={(id) => void tue(async () => { await repo.tauscheUebung(u.id, id); setDialog(null); setGewaehlt(null); werte.current = null })} />}
      {dialog === 'notiz' && <Notiz u={u} onClose={() => setDialog(null)} />}
    </div>
  )
}

function Notiz({ u, onClose }: { u: repo.SessionVoll['uebungen'][number]; onClose: () => void }) {
  const [t, setT] = useState(u.notiz)
  return (
    <Sheet titel="Notiz und Technik" onClose={onClose}>
      <Segment label="Technik" wert={u.technik ?? 'ohne'} optionen={[['sauber', 'Sauber'], ['unsauber', 'Unsauber'], ['ohne', 'Ohne Angabe']]} onChange={(x) => void tue(() => repo.aendereSessionUebung(u.id, { technik: x === 'ohne' ? null : (x as 'sauber') }))} />
      <p className="text-grau">Bei „Unsauber“ schlägt die App beim nächsten Mal keine Steigerung vor.</p>
      <textarea aria-label="Notiz" rows={3} maxLength={5000} className={cx(eingabeStil, 'py-3')} placeholder="Zum Beispiel Sitzhöhe 4, Griff weit" value={t} onChange={(e) => { setT(e.target.value); void tue(() => repo.aendereSessionUebung(u.id, { notiz: e.target.value })) }} />
      <Knopf onClick={onClose}>Fertig</Knopf>
    </Sheet>
  )
}
