import { NutzungWahl } from '../ui/nutzung'
import { useLiveQuery } from '../db/live'
import { Apple, BookOpen, CalendarDays, Check, ChevronRight, GraduationCap, HeartPulse, Scale, Settings, ShieldCheck, SlidersHorizontal, Star, Target, Trash2, type LucideIcon } from 'lucide-react'
import { useState } from 'react'
import { PRAXISREGELN, QUELLEN } from '../data/quellen'
import { UEBUNG } from '../data/uebungen'
import { db } from '../db/db'
import { ladeZiele } from '../db/ernaehrung'
import { aendereEinstellungen, aktiverPlan, ladeEinstellungen, ladeProfil, loescheAlles, setzeStufe, speichereProfil } from '../db/repo'
import { schreibeGrundrezepte } from '../db/rezepte'
import { ERNAEHRUNGSZIEL_NAME } from '../domain/bedarf'
import { WOCHENTAGE } from '../domain/datum'
import { AKZENTE, AKZENT_IDS } from '../domain/farben'
import { kg } from '../domain/progression'
import { LEVEL_NAME, MUSKELN, REGION_NAME, ZIEL_NAME } from '../domain/types'
import { cx, eingabeStil, Feld, gehe, IconKreis, Karte, Knopf, Laedt, melde, Schalter, Segment, Seite, Sheet, Stepper, tue } from '../ui/kit'
import { kannVibrieren } from '../ui/timer'
import { ABSCHNITTE, alsDaten, type Entwurf } from './Angaben'
import { BackupBereich, ExportKnopf } from './Backup'

export default function Profil() {
  const p = useLiveQuery(ladeProfil)
  const essen = useLiveQuery(ladeZiele)
  const [loeschen, setLoeschen] = useState(false)
  if (!p) return <Laedt />
  const { profil: x, ziele } = p
  const zahl = (p: typeof x.prioritaeten.brust) => MUSKELN.filter((m) => x.prioritaeten[m] === p).length
  const gewichtung = [[zahl('prioritaet'), 'hoch'], [zahl('weniger'), 'Erhalt'], [zahl('aus'), 'aus']].filter(([n]) => n).map(([n, t]) => `${n}× ${t}`).join(', ')
  const text: Record<string, [LucideIcon, string]> = {
    koerper: [Scale, `${x.alter} Jahre · ${kg(x.groesseCm)} cm · ${kg(x.gewichtKg)} kg`],
    erfahrung: [GraduationCap, LEVEL_NAME[x.level]],
    ziele: [Target, ziele.map((z) => ZIEL_NAME[z]).join(', ')],
    zeit: [CalendarDays, `${x.tageProWoche} Tage · ${x.minutenProEinheit} min${x.wochentage.length ? ` · ${x.wochentage.map((t) => WOCHENTAGE[t].slice(0, 2)).join(', ')}` : ''}`],
    prioritaeten: [SlidersHorizontal, gewichtung || 'Alle gleich'],
    einschraenkungen: [HeartPulse, x.verletzungen.map((r) => REGION_NAME[r]).join(', ') || 'Keine'],
    vorlieben: [Star, `${x.bevorzugt.length} Lieblingsübungen, ${x.gemieden.length} vermieden`],
  }
  const zeile = (I: LucideIcon, titel: string, t: string, ziel: string) => <button key={ziel} onClick={() => gehe(ziel)} className="flex min-h-16 w-full items-center gap-3 border-t border-rand py-2 text-left first:border-0"><IconKreis icon={I} /><span className="min-w-0 flex-1"><span className="block font-semibold">{titel}</span><span className="block truncate text-[0.95rem] text-grau">{t}</span></span><ChevronRight size={20} className="text-grau" aria-hidden /></button>
  return (
    <Seite titel={x.name || 'Profil'} ober="Profil">
      <Karte className="!py-1">{ABSCHNITTE.map((a) => zeile(text[a.id][0], a.titel, text[a.id][1], `profil/${a.id}`))}{zeile(Apple, 'Ernährung', essen ? `${ERNAEHRUNGSZIEL_NAME[essen.angaben.ziel]} · ${essen.ziele.kcal.toLocaleString('de-DE')} kcal` : 'Noch nicht eingerichtet', 'ernaehrung-ziele')}</Karte>
      <BackupBereich />
      <Karte className="!py-1">{zeile(Settings, 'Einstellungen', 'Farben, Pausentimer, Gewichtsstufen', 'einstellungen')}{zeile(BookOpen, 'Quellen und Praxisregeln', `${QUELLEN.length} Studien`, 'quellen')}{zeile(ShieldCheck, 'Datenschutz', 'Was das Gerät verlässt', 'datenschutz')}</Karte>
      <Knopf art="gefahr" icon={Trash2} onClick={() => setLoeschen(true)}>Alle Daten löschen</Knopf>
      {loeschen && <AllesLoeschen onClose={() => setLoeschen(false)} />}
    </Seite>
  )
}

function AllesLoeschen({ onClose }: { onClose: () => void }) {
  const [zwei, setZwei] = useState(false)
  const [t, setT] = useState('')
  return (
    <Sheet titel={zwei ? 'Letzte Bestätigung' : 'Alle Daten löschen?'} onClose={onClose}>
      {!zwei ? <>
        <p className="text-grau">Profil, Pläne, Trainings, Rekorde, Gewicht, Ernährung, eigene Rezepte und Wochenberichte werden von diesem Gerät gelöscht. Das lässt sich nicht rückgängig machen. Erstelle vorher ein Backup.</p>
        <ExportKnopf /><Knopf art="gefahr" onClick={() => setZwei(true)}>Weiter zum Löschen</Knopf>
      </> : <>
        <p className="text-grau">Tippe LÖSCHEN ein, um alles endgültig zu entfernen.</p>
        <input aria-label="LÖSCHEN eintippen" className={eingabeStil} value={t} autoCapitalize="characters" autoCorrect="off" onChange={(e) => setT(e.target.value)} />
        <Knopf art="gefahr" disabled={t.trim().toUpperCase() !== 'LÖSCHEN'} onClick={() => void tue(async () => { await loescheAlles(); await schreibeGrundrezepte(); localStorage.clear(); gehe('dashboard', true) })}>Endgültig löschen</Knopf>
      </>}
      <Knopf art="neben" onClick={onClose}>Abbrechen</Knopf>
    </Sheet>
  )
}

/** Änderungen daran wirken sofort und brauchen keinen neuen Plan. */
const OHNE_PLANFOLGE = ['wochentage', 'deload', 'verletzungText']
/** Ein Abschnitt der Angaben. Gespeichert wird erst mit „Speichern“. */
export function ProfilAbschnitt({ id }: { id: string }) {
  const a = ABSCHNITTE.find((x) => x.id === id)
  const geladen = useLiveQuery(async () => { const p = await ladeProfil(); return p && { ...p.profil, ziele: p.ziele } })
  const [aend, setAend] = useState<Partial<Entwurf>>({})
  const [fertig, setFertig] = useState(false)
  if (!a || !geladen) return <Laedt />
  const e: Entwurf = { ...geladen, ...aend }
  const speichern = () => void tue(async () => {
    const d = alsDaten(e)
    await speichereProfil(d.daten, d.ziele)
    if (a.id !== 'koerper' && Object.keys(aend).some((k) => !OHNE_PLANFOLGE.includes(k)) && (await aktiverPlan())) setFertig(true)
    else { melde('Gespeichert.'); gehe('profil', true) }
  })
  return (
    <div className="pb-20">
      <Seite titel={a.titel}><a.C e={e} set={(x) => setAend((y) => ({ ...y, ...x }))} /></Seite>
      <div className="fixed inset-x-0 bottom-0 z-10 border-t border-rand bg-grund/95 px-4 pb-[calc(var(--unten)+0.75rem)] pt-3 backdrop-blur"><div className="mx-auto flex max-w-xl gap-3"><Knopf art="neben" className="!w-auto" onClick={() => gehe('profil', true)}>Abbrechen</Knopf><Knopf disabled={!a.ok(e) || !Object.keys(aend).length} onClick={speichern}>Speichern</Knopf></div></div>
      {fertig && <Sheet titel="Gespeichert" onClose={() => gehe('profil', true)}><p className="text-grau">Dein aktueller Plan bleibt, wie er ist. Soll die App mit den neuen Angaben neue Pläne vorschlagen?</p><Knopf onClick={() => gehe('plan-wahl', true)}>Neue Pläne ansehen</Knopf><Knopf art="neben" onClick={() => gehe('profil', true)}>Plan behalten</Knopf></Sheet>}
    </div>
  )
}

export function EinstellungenSeite() {
  const e = useLiveQuery(ladeEinstellungen)
  const stufen = useLiveQuery(async () => {
    const p = await aktiverPlan()
    const eigene = new Map((await db.exercise_settings.toArray()).map((x) => [x.uebungId, x.stufe]))
    return [...new Set([...(p?.tage.flatMap((t) => t.uebungen.map((u) => u.uebungId)) ?? []), ...eigene.keys()])].map((id) => ({ id, stufe: eigene.get(id) ?? UEBUNG[id].stufe })).sort((a, b) => UEBUNG[a.id].name.localeCompare(UEBUNG[b.id].name, 'de'))
  })
  if (!e || !stufen) return <Laedt />
  const s = (x: Parameters<typeof aendereEinstellungen>[0]) => void tue(() => aendereEinstellungen(x))
  return (
    <Seite titel="Einstellungen" zurueck="profil">
      <Karte>
        <h2 className="text-lg font-semibold">Nutzung der App</h2><p className="mb-3 text-grau">Ausgeblendete Bereiche behalten ihre Daten. Das Backup enthält immer alles.</p>
        <NutzungWahl wert={e.nutzung} onChange={(nutzung) => s({ nutzung })} />
      </Karte>
      <Karte className="flex flex-col gap-4">
        <Feld label="Aussehen"><Segment label="Aussehen" wert={e.thema} optionen={[['dunkel', 'Dunkel'], ['hell', 'Hell'], ['bunt', 'Bunt']]} onChange={(thema) => s({ thema })} /></Feld>
        {e.thema === 'bunt' ? <p className="text-grau">Jeder Bereich hat seine eigene Farbe. Eine Akzentfarbe wählst du in „Dunkel“ und „Hell“.</p> : <Feld label="Akzentfarbe">
          <div role="radiogroup" aria-label="Akzentfarbe" className="grid grid-cols-5">
            {AKZENT_IDS.map((a) => <button key={a} role="radio" aria-checked={e.akzent === a} onClick={() => s({ akzent: a })} className={cx('flex min-h-16 flex-col items-center gap-1.5 text-[0.85rem]', e.akzent === a ? 'font-semibold' : 'text-grau')}><span className={cx('grid size-11 place-items-center rounded-full border-2', e.akzent === a ? 'border-text' : 'border-transparent')}><span className="grid size-8 place-items-center rounded-full text-auf-akzent" style={{ background: AKZENTE[a][e.thema === 'hell' ? 'hell' : 'dunkel'] }}>{e.akzent === a && <Check size={18} strokeWidth={3} aria-hidden />}</span></span>{AKZENTE[a].name}</button>)}
          </div>
        </Feld>}
      </Karte>
      <Karte className="flex flex-col gap-2">
        <Schalter titel="Pausentimer" text="Zeigt im Training die verbleibende Pause." an={e.pausentimer} onChange={(pausentimer) => s({ pausentimer })} />
        {e.pausentimer && <>
          <Schalter titel="Automatisch starten" text="Nach jedem abgehakten Satz." an={e.timerAutostart} onChange={(timerAutostart) => s({ timerAutostart })} />
          <Schalter titel="Ton am Ende" text="Nur solange die App offen ist." an={e.timerTon} onChange={(timerTon) => s({ timerTon })} />
          {kannVibrieren ? <Schalter titel="Vibration am Ende" an={e.timerVibration} onChange={(timerVibration) => s({ timerVibration })} /> : <p className="text-[0.95rem] text-grau">Vibration bietet dieser Browser nicht an. Auf dem iPhone ist das in Web-Apps so.</p>}
        </>}
      </Karte>
      <Karte>
        <h2 className="text-lg font-semibold">Gewichtsstufen</h2><p className="mb-3 text-grau">Um so viel kg steigert die App pro Übung, und so weit springen die Plus- und Minus-Knöpfe.</p>
        {stufen.map((x) => <div key={x.id} className="grid grid-cols-[1fr_10rem] items-center gap-3 border-t border-rand py-2"><span>{UEBUNG[x.id].name}</span><Stepper label={`Stufe ${UEBUNG[x.id].name}`} wert={x.stufe} stufe={0.5} min={0.5} max={25} onChange={(n) => void tue(() => setzeStufe(x.id, n))} /></div>)}
      </Karte>
    </Seite>
  )
}

export function QuellenSeite() {
  return (
    <Seite titel="Quellen" zurueck="profil">
      <p className="text-grau">Titel, Autoren, Jahr und DOI sind geprüft. Ausgewertet wurden die Zusammenfassungen, nicht die vollständigen Texte.</p>
      {QUELLEN.map((q) => <Karte key={q.id}><p className="font-semibold">{q.aussage}</p><p className="mt-2 text-[0.95rem] text-grau">{q.autoren} ({q.jahr}). {q.titel}. {q.journal}.</p><a className="mt-1 inline-flex min-h-11 items-center break-all text-akzent underline underline-offset-2" href={`https://doi.org/${q.doi}`} target="_blank" rel="noreferrer">doi.org/{q.doi}</a></Karte>)}
      <h2 className="mt-2 text-2xl font-bold">Lebensmitteldaten</h2>
      <Karte><p>Die Produktdaten stammen von Open Food Facts, einer freien Datenbank, die Freiwillige pflegen. Sie steht unter der Open Database License (ODbL).</p>{[['openfoodfacts.org', 'https://world.openfoodfacts.org/'], ['Lizenz ODbL 1.0', 'https://opendatacommons.org/licenses/odbl/1-0/']].map(([t, u]) => <a key={u} className="mr-5 inline-flex min-h-11 items-center text-akzent underline underline-offset-2" href={u} target="_blank" rel="noreferrer">{t}</a>)}</Karte>
      <Karte><p>Die Nährwerte unverpackter Grundzutaten und damit der mitgelieferten Rezepte stammen aus USDA FoodData Central (SR Legacy), einer gemeinfreien Datenbank des US-Landwirtschaftsministeriums. Sie liegen fest in der App.</p><a className="inline-flex min-h-11 items-center text-akzent underline underline-offset-2" href="https://fdc.nal.usda.gov/" target="_blank" rel="noreferrer">fdc.nal.usda.gov</a></Karte>
      <h2 className="mt-2 text-2xl font-bold">Praxisregeln</h2>
      <p className="-mt-2 text-grau">Sinnvolle Werte ohne direkten Studienbeleg.</p>
      {PRAXISREGELN.map((r) => <Karte key={r.titel}><p className="font-semibold">{r.titel}</p><p className="mt-1 text-grau">{r.text}</p></Karte>)}
    </Seite>
  )
}

export function Datenschutz() {
  const n = useLiveQuery(() => navigator.storage?.persisted?.().catch(() => false) ?? Promise.resolve(false))
  return (
    <Seite titel="Datenschutz" zurueck="profil">
      <Karte><h2 className="text-lg font-semibold">Deine Daten</h2><p className="mt-1 text-grau">Alles liegt nur auf diesem Gerät. Es gibt kein Konto, keine Cloud, keine Werbung und keine Auswertung deines Verhaltens. Daten verlassen das Gerät nur, wenn du selbst ein Backup teilst oder nach Lebensmitteln suchst.</p></Karte>
      <Karte><h2 className="text-lg font-semibold">Externe Verbindungen</h2><p className="mt-1 text-grau">Die App lädt ihre eigenen Dateien von der Adresse, unter der du sie installiert hast, und prüft dort auf Updates. Links zu Studien öffnen doi.org, aber nur wenn du sie antippst.</p><p className="mt-2 text-grau">Für Lebensmittel fragt sie Open Food Facts (search.openfoodfacts.org und world.openfoodfacts.org), aber nur wenn du auf „Suchen“ tippst oder einen Treffer öffnest. Übertragen werden der Suchbegriff oder die Produktnummer und, wie bei jeder Internetverbindung, deine IP-Adresse. Dein Profil und deine Mahlzeiten werden nicht übertragen. Weitere Verbindungen gibt es nicht.</p></Karte>
      <Karte><h2 className="text-lg font-semibold">Speicherschutz</h2><p className="mt-1 text-grau">{n === undefined ? 'Wird geprüft …' : n ? 'Das Gerät hat zugesagt, die Daten nicht automatisch zu löschen.' : 'Das Gerät hat keinen festen Speicher zugesagt. Erstelle regelmäßig ein Backup.'}</p></Karte>
    </Seite>
  )
}
