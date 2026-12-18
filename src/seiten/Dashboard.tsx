import { useLiveQuery } from '../db/live'
import { Apple, Lightbulb, LayoutDashboard, CalendarClock, Check, ChevronRight, CircleCheck, Clock, Database, Dumbbell, FileText, Flame, Layers, Play, Target, TrendingUp, type LucideIcon } from 'lucide-react'
import { Fragment, useState, type ReactNode } from 'react'
import { backupStatus } from '../db/backup'
import { ladeAnpassung, ladeBerichte } from '../db/bericht'
import { ladeTag } from '../db/ernaehrung'
import { aendereEinstellungen, aktiverPlan, fertigeSessions, ladeBlock, ladeEinstellungen, ladeProfil, laufendeSession, naechsterTagIndex, passeDeloadAn, werteAus } from '../db/repo'
import { ausTag, datumKurz, gruss, montag, naechsterTermin, plusTage, tagAnzeige, tagStr, vorTagen, WOCHENTAGE, wocheText, wochentag } from '../domain/datum'
import type { BlockInfo } from '../domain/deload'
import { tagMinuten } from '../domain/planer'
import { MUSKEL_NAME, ZIEL_NAME, type Plan } from '../domain/types'
import { WIDGET_TON, WIDGETS, widgetErlaubt, type Widget } from '../domain/widgets'
import { Tagesstand } from '../ui/ernaehrung'
import { FortschrittKarte, GewichtKarte } from '../ui/gewicht'
import { cx, gehe, Karte, IconKreis, Knopf, Laedt, melde, Ring, Sheet, tue, ZeilenKarte } from '../ui/kit'
import { WidgetEditor } from '../ui/widgets'
import { useTrainingStart } from '../ui/start'
import { HantelMotiv, Landschaft } from '../ui/motive'
import { QuellenLinks } from '../ui/uebung'
import { ExportKnopf } from './Backup'
import { HinweisZeile } from './Coach'
import { ladeOffeneHinweise } from '../db/coach'

export function DeloadSheet({ plan, block, onClose }: { plan: Plan; block: BlockInfo; onClose: () => void }) {
  const jetzt = block.phase === 'deload'
  const passe = (art: 'verschoben' | 'uebersprungen') => void tue(async () => {
    await passeDeloadAn(plan.id, block.deloadMontag, art)
    melde(art === 'verschoben' ? 'Deload um eine Woche verschoben.' : 'Deload übersprungen. Der nächste Block beginnt.')
    onClose()
  })
  return (
    <Sheet titel={jetzt ? 'Deload-Woche' : 'Deload steht an'} onClose={onClose}>
      <p>{jetzt ? 'Diese Woche trainierst du leichter.' : `Ab Montag, ${tagAnzeige(block.deloadMontag)}, ist eine leichtere Woche geplant.`} Gleiche Übungen und Tage, aber halbe Satzzahl, etwa 10 % weniger Gewicht und nicht bis zum Muskelversagen.</p>
      <p className="text-grau">Warum: Nach {plan.aufbauWochen} Aufbauwochen hat sich Ermüdung angesammelt. Kraftsportler planen im Schnitt alle 5 bis 6 Wochen eine solche Woche ein. Das beruht auf einer Umfrage, ein klarer Vorteil ist nicht belegt. Wenn du dich frisch fühlst, darfst du verschieben oder überspringen.</p>
      <QuellenLinks ids={['rogerson2024', 'coleman2024']} />
      <Knopf art="neben" onClick={() => passe('verschoben')}>Um eine Woche verschieben</Knopf>
      <Knopf art="neben" onClick={() => passe('uebersprungen')}>Überspringen</Knopf>
    </Sheet>
  )
}

/** Schmale, dezente Hinweiszeile. gut: eine Neuigkeit, sonst etwas zum Erledigen */
function Hinweis({ icon: I, titel, text, gut, onClick }: { icon: LucideIcon; titel: string; text: string; gut?: boolean; onClick: () => void }) {
  return <button onClick={onClick} className={cx('flex min-h-12 w-full items-center gap-2.5 rounded-2xl border px-4 py-2 text-left', gut ? 'border-akzent/40 bg-akzentkarte' : 'border-bernstein/30 bg-bernsteinkarte')}><I size={18} className={cx('shrink-0', gut ? 'text-akzent' : 'text-bernstein')} aria-hidden /><span className="min-w-0 flex-1 leading-tight"><span className={cx('font-semibold', gut ? 'text-akzent' : 'text-bernstein')}>{titel}</span> <span className="text-[0.9rem] text-grau">{text}</span></span><ChevronRight size={18} className="shrink-0 text-grau" aria-hidden /></button>
}

/** Höchstens zwei offene Hinweise, der Rest in der Übersicht */
function CoachKarte({ bearbeiten }: { bearbeiten: boolean }) {
  const hs = useLiveQuery(ladeOffeneHinweise)
  if (!hs) return null
  if (!hs.length) return <ZeilenKarte icon={Lightbulb} ober="Coach" titel="Keine offenen Hinweise" onClick={bearbeiten ? undefined : () => gehe('coach')} />
  return (
    <Karte className="!py-2">
      <p className="flex items-center gap-1.5 pt-1 text-[0.95rem] text-grau"><Lightbulb size={16} aria-hidden />Coach</p>
      {hs.slice(0, 2).map((h) => <HinweisZeile key={h.id} h={h} onClick={() => gehe(`coach/${h.id}`)} />)}
      {hs.length > 2 && <button onClick={() => gehe('coach')} className="min-h-11 w-full border-t border-rand text-left text-akzent">{hs.length - 2} weitere Hinweise</button>}
    </Karte>
  )
}

export default function Dashboard() {
  const d = useLiveQuery(async () => {
    const [profil, plan, laufend, fertig, backup, essen, e] = await Promise.all([ladeProfil(), aktiverPlan(), laufendeSession(), fertigeSessions(), backupStatus(), ladeTag(tagStr(new Date())), ladeEinstellungen()])
    return {
      profil, plan, laufend, fertig, backup, essen, sichtbar: e.dashboard.filter((w) => widgetErlaubt(w, e.nutzung)),
      versteckt: e.dashboard.filter((w) => !widgetErlaubt(w, e.nutzung)), erlaubt: WIDGETS.filter((w) => widgetErlaubt(w, e.nutzung)),
      block: plan ? await ladeBlock(plan.plan) : null,
      index: plan ? await naechsterTagIndex(plan) : 0,
      letztes: fertig[0] ? await werteAus(fertig[0].id) : null,
    }
  })
  const neu = useLiveQuery(async () => { const b = (await ladeBerichte())[0], a = await ladeAnpassung(); return { bericht: b && !b.gelesen ? b.montag : null, kalorien: a?.pruefung.nachher ? a.pruefung.titel : null } })
  const [starte, startFrage] = useTrainingStart(d?.fertig ?? [])
  const [deload, setDeload] = useState(false)
  const [backup, setBackup] = useState(false)
  /** Reihenfolge während des Bearbeitens, sonst null. Jede Änderung wird sofort gespeichert. */
  const [entwurf, setEntwurf] = useState<Widget[] | null>(null)
  if (!d?.profil) return <Laedt />
  const { profil: { profil, ziele }, plan, laufend, fertig, block, letztes } = d
  const mo = montag(new Date())
  const woche = Array.from({ length: 7 }, (_, i) => plusTage(mo, i))
  const tage = new Set(fertig.map((s) => tagStr(new Date(s.startedAt))))
  const erledigt = fertig.filter((s) => tagStr(new Date(s.startedAt)) >= mo).length
  const soll = plan?.tage.length ?? profil.tageProWoche
  const heute = tagStr(new Date())
  const tag = plan?.tage[d.index]
  const termin = naechsterTermin(profil.wochentage, new Date(), tage.has(heute))
  const wann = termin && (termin === plusTage(heute, 1) ? 'morgen' : WOCHENTAGE[wochentag(ausTag(termin))])
  const karten: Record<Widget, ReactNode> = {
    training: laufend ? (
          <Karte ton="akzent">
            <p className="text-grau">Training läuft</p><p className="mb-4 text-2xl font-bold">{laufend.tagName}</p>
            <Knopf icon={Play} onClick={() => gehe('live')}>Training fortsetzen</Knopf>
          </Karte>
        ) : plan && tag ? (
          <Karte className="relative overflow-hidden !border-akzent/40 bg-[radial-gradient(ellipse_at_100%_0%,color-mix(in_srgb,var(--color-akzent)_20%,var(--color-karte))_0%,var(--color-karte)_70%)]">
            <HantelMotiv />
            <div className="relative flex gap-3">
              <IconKreis icon={Dumbbell} />
              <div className="min-w-0"><p className="text-[0.95rem] text-grau">{tage.has(heute) ? `Heute erledigt. Als Nächstes${wann ? `, ${wann}` : ''}` : !termin || termin === heute ? 'Heute auf dem Plan' : `Nächstes Training, ${wann}`}</p><p className="text-2xl font-bold leading-tight">{tag.name}</p>{tag.muskeln.length <= 5 && <p className="text-[0.95rem] text-grau">{tag.muskeln.map((m) => MUSKEL_NAME[m]).join(' · ')}</p>}</div>
            </div>
            <p className="relative my-3 flex flex-wrap gap-x-5"><span className="flex items-center gap-1.5"><Clock size={17} aria-hidden />ca. {tagMinuten(tag.uebungen)} min</span><span className="flex items-center gap-1.5"><Layers size={17} aria-hidden />{tag.uebungen.reduce((n, u) => n + u.saetze, 0)} Sätze</span>{block?.phase === 'deload' && <span className="text-bernstein">Deload: etwa halb so viel</span>}</p>
            <Knopf icon={Play} onClick={() => starte(plan, d.index)}>Training starten</Knopf>
          </Karte>
        ) : <Karte><p className="mb-3 text-xl font-bold">Noch kein Plan</p><Knopf onClick={() => gehe('plan-wahl')}>Plan auswählen</Knopf></Karte>,
    ernaehrung: d.essen ? <Karte className="!py-3" onClick={() => gehe('ernaehrung')}><Tagesstand klein summe={d.essen.summe} ziele={d.essen.ziele} ober="Ernährung heute" /></Karte>
          : <ZeilenKarte icon={Apple} titel="Ernährung einrichten" text="Kalorien und Makros berechnen lassen" onClick={() => gehe('ernaehrung')} />,
    coach: <CoachKarte bearbeiten={!!entwurf} />,
    gewicht: <GewichtKarte />,
    fortschritt: <FortschrittKarte zeigeLeer={!!entwurf} />,
    ziel: <Karte className="!py-3">
          <div className="flex items-center gap-3">
            <IconKreis icon={Target} />
            <div className="min-w-0 flex-1"><p className="text-[0.95rem] text-grau">{ziele.length > 1 ? 'Deine Ziele' : 'Dein Ziel'}</p><p className="text-xl font-bold leading-tight">{ziele[0] ? ZIEL_NAME[ziele[0]] : 'Noch keins gewählt'}</p>{ziele.length > 1 && <p className="text-[0.95rem] text-grau">+ {ziele.slice(1).map((z) => ZIEL_NAME[z]).join(', ')}</p>}</div>
            <Ring anteil={erledigt / soll} text={`${erledigt}/${soll}`} label={`${erledigt} von ${soll} Trainings diese Woche`} groesse={60} />
          </div>
          <div className="mt-2.5 grid grid-cols-7 text-center" aria-label="Trainingstage dieser Woche">
            {woche.map((t, i) => <div key={t} className="flex flex-col items-center gap-1"><span className={cx('text-[0.85rem]', t === heute ? 'font-bold text-text' : 'text-grau')}>{['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So'][i]}</span><span className={cx('grid size-7 place-items-center rounded-full', tage.has(t) ? 'bg-akzent text-auf-akzent' : cx('border-2', t === heute ? 'border-akzent' : 'border-rand'))}>{tage.has(t) && <Check size={16} strokeWidth={3} aria-label="trainiert" />}{!tage.has(t) && profil.wochentage.includes(i) && <span className="size-2 rounded-full bg-akzent" role="img" aria-label="geplant" />}</span></div>)}
          </div>
        </Karte>,
    letztes: letztes ? <ZeilenKarte icon={CircleCheck} ober="Letztes Training" titel={letztes.session.tagName} text={<>{datumKurz(letztes.session.startedAt)} · {letztes.dauerMin} min · {letztes.saetze} {letztes.saetze === 1 ? 'Satz' : 'Sätze'}{letztes.besser > 0 && <span className="flex items-center gap-1 text-gruen"><TrendingUp size={16} aria-hidden />{letztes.besser} von {letztes.bewertet} Übungen besser</span>}</>} onClick={() => gehe(`verlauf/${letztes.session.id}`)} /> : entwurf && <ZeilenKarte icon={CircleCheck} ober="Letztes Training" titel="Noch keins" text="Erscheint nach deinem ersten Training" />,
  }
  const mitTon = (w: Widget) => karten[w] && <div data-ton={WIDGET_TON[w]} className="empty:hidden">{karten[w]}</div>
  return (
    <div className="auf mx-auto max-w-xl pb-28">
      <header className="relative overflow-hidden px-5 pb-4 pt-(--oben)">
        <Landschaft />
        <p className="relative text-lg">{gruss()}</p>
        <h1 className="relative text-4xl font-bold leading-tight">{profil.name || 'Sportler'}</h1>
      </header>
      <div className="flex flex-col gap-3 px-4">
        {entwurf ? <WidgetEditor liste={entwurf} erlaubt={d.erlaubt} inhalt={mitTon} onFertig={() => setEntwurf(null)} onChange={(l) => { setEntwurf(l); void tue(() => aendereEinstellungen({ dashboard: [...l, ...d.versteckt] })) }} /> : <>
        {laufend && !d.sichtbar.includes('training') && mitTon('training')}
        {d.sichtbar.map((w) => <Fragment key={w}>{mitTon(w)}</Fragment>)}
        {block && (block.phase === 'deload' || block.wochenBisDeload === 1) && <Hinweis icon={CalendarClock} titel={block.phase === 'deload' ? 'Deload-Woche' : 'Deload steht an'} text={block.phase === 'deload' ? 'Diese Woche leichter trainieren.' : `Ab Montag, ${tagAnzeige(block.deloadMontag)}`} onClick={() => setDeload(true)} />}
        {neu?.bericht && <Hinweis gut icon={FileText} titel="Wochenbericht" text={wocheText(neu.bericht)} onClick={() => gehe(`bericht/${neu.bericht}`)} />}
        {neu?.kalorien && <Hinweis gut icon={Flame} titel="Kalorien anpassen?" text={neu.kalorien} onClick={() => gehe('fortschritt/ernaehrung')} />}
        {d.backup.faellig && <Hinweis icon={Database} titel="Backup fällig" text={d.backup.letzter ? `zuletzt ${vorTagen(d.backup.letzter)}` : 'noch nie gesichert'} onClick={() => setBackup(true)} />}
        <Knopf klein art="text" icon={LayoutDashboard} onClick={() => { setEntwurf(d.sichtbar) }}>Dashboard bearbeiten</Knopf>
        </>}
      </div>
      {startFrage}
      {deload && plan && block && <DeloadSheet plan={plan.plan} block={block} onClose={() => setDeload(false)} />}
      {backup && <Sheet titel="Backup erstellen" onClose={() => setBackup(false)}><p className="text-grau">Deine Trainings liegen nur auf diesem Gerät. Speichere die Datei in „Dateien“ oder iCloud Drive, dann geht bei einem Gerätewechsel nichts verloren.</p><ExportKnopf /></Sheet>}
    </div>
  )
}
