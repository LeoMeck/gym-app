import { useLiveQuery } from './db/live'
import { Apple, ChartLine, Dumbbell, House, RefreshCw, UserRound } from 'lucide-react'
import { Component, lazy, Suspense, useEffect, useLayoutEffect, useState, type ReactNode } from 'react'
import { useRegisterSW } from 'virtual:pwa-register/react'
import { erstelleFaelligeBerichte } from './db/bericht'
import { pruefeCoach } from './db/coach'
import { db, NeuereDatenError, oeffneDb, rohKopie, schreibeKatalog } from './db/db'
import { aktualisiereHeute, ladeZiele } from './db/ernaehrung'
import { ladeEinstellungen } from './db/repo'
import { schreibeGrundrezepte } from './db/rezepte'
import { mitErnaehrung } from './domain/types'
import { setzeFarben } from './ui/farben'
import { Rahmen } from './ui/rahmen'
import { cx, gehe, Karte, Knopf, Laedt, melde, Meldungen, tue, useRoute } from './ui/kit'
import { dateiName, teileDatei } from './seiten/Backup'
import { Bericht, Berichte } from './seiten/Berichte'
import Coach, { CoachHinweisSeite } from './seiten/Coach'
import Dashboard from './seiten/Dashboard'
import Ernaehrung from './seiten/Ernaehrung'
import { ErnaehrungAngaben, ErnaehrungZiele } from './seiten/ErnaehrungAngaben'
import Live from './seiten/Live'
import Onboarding from './seiten/Onboarding'
import PlanBearbeiten from './seiten/PlanBearbeiten'
import PlanWahl from './seiten/PlanWahl'
import Profil, { Datenschutz, EinstellungenSeite, ProfilAbschnitt, QuellenSeite } from './seiten/Profil'
import { Mahlzeitenplan, Rezept, RezeptBearbeiten, Rezepte } from './seiten/Rezepte'
import Training, { TrainingDetail } from './seiten/Training'

/** Eigene Datei, weil nur diese Seite die Diagramme braucht. Der Service Worker speichert sie trotzdem für offline. */
const Fortschritt = lazy(() => import('./seiten/Fortschritt'))

/** Hauptbereiche. Spätere Stufen ergänzen hier ihren Eintrag. */
const BEREICHE = [
  { id: 'dashboard', name: 'Dashboard', icon: House, ton: 'lila', unter: ['coach'] as string[] },
  { id: 'training', name: 'Training', icon: Dumbbell, ton: 'orange', unter: ['verlauf'] },
  { id: 'ernaehrung', name: 'Ernährung', icon: Apple, ton: 'gruen', unter: ['ernaehrung-ziele', 'rezepte', 'rezept', 'mahlzeitenplan'] },
  { id: 'fortschritt', name: 'Fortschritt', icon: ChartLine, ton: 'pink', unter: ['berichte', 'bericht'] },
  { id: 'profil', name: 'Profil', icon: UserRound, ton: 'blau', unter: ['einstellungen', 'quellen', 'datenschutz'] },
]

async function rohExport() {
  const k = await rohKopie()
  if (!k) { melde('Es sind keine Daten gespeichert.', 'fehler'); return }
  await teileDatei(JSON.stringify(k), dateiName().replace('backup', 'notfallkopie'))
}
function FehlerSeite({ titel, text }: { titel: string; text: string }) {
  return (
    <div className="mx-auto flex min-h-(--app-h) max-w-xl flex-col justify-center gap-4 px-5">
      <h1 className="text-3xl font-bold">{titel}</h1><p className="text-grau">{text}</p>
      <Knopf icon={RefreshCw} onClick={() => location.reload()}>App neu laden</Knopf>
      <Knopf art="neben" onClick={() => void tue(rohExport)}>Notfallkopie der Daten sichern</Knopf>
    </div>
  )
}
/** Die Teile von „Fortschritt“ gehören zu einer Seite: Kopf, Auswahl und Scrollstand bleiben beim Wechsel stehen. */
const seiteVon = (route: string) => (route.split('/')[0] === 'fortschritt' ? 'fortschritt' : route)
class Grenze extends Component<{ children: ReactNode; ganz?: boolean; route?: string }, { fehler: boolean }> {
  state = { fehler: false }
  // Ein Fehler in einem Teil der Seite darf nach dem Wechsel nicht stehen bleiben
  componentDidUpdate(vorher: { route?: string }) { if (this.state.fehler && vorher.route !== this.props.route) this.setState({ fehler: false }) }
  static getDerivedStateFromError() { return { fehler: true } }
  componentDidCatch(e: unknown) { console.error(e) }
  render() {
    if (!this.state.fehler) return this.props.children
    if (this.props.ganz) return <FehlerSeite titel="Da ist etwas schiefgelaufen" text="Deine gespeicherten Daten sind noch da. Lade die App neu." />
    return <div className="mx-auto max-w-xl px-4 pt-(--oben)"><Karte ton="bernstein"><h1 className="text-xl font-bold">Dieser Bereich lässt sich gerade nicht anzeigen</h1><p className="my-3 text-grau">Deine Daten sind gespeichert. Versuch es noch einmal oder nutze einen anderen Bereich.</p><Knopf onClick={() => this.setState({ fehler: false })}>Noch einmal versuchen</Knopf></Karte></div>
  }
}

function Inhalt({ route }: { route: string }) {
  const [a, b, c, d, e] = route.split('/')
  switch (a) {
    case 'training': return <Training />
    case 'verlauf': return <TrainingDetail id={b ?? ''} neu={false} />
    case 'fertig': return <TrainingDetail id={b ?? ''} neu />
    case 'plan': return <PlanBearbeiten />
    case 'plan-wahl': return <PlanWahl />
    case 'live': return <Live />
    case 'ernaehrung': return <Ernaehrung />
    case 'ernaehrung-ziele': return <ErnaehrungZiele />
    case 'ernaehrung-angaben': return <ErnaehrungAngaben />
    case 'rezepte': return <Rezepte art={b} tag={c} />
    case 'rezept': return <Rezept id={b ?? ''} portionen={c} art={d} tag={e} />
    case 'rezept-bearbeiten': return b === 'aus' ? <RezeptBearbeiten ausId={c} /> : <RezeptBearbeiten id={b} />
    case 'mahlzeitenplan': return <Mahlzeitenplan />
    case 'fortschritt': return <Suspense fallback={<Laedt />}><Fortschritt teil={b} /></Suspense>
    case 'coach': return b ? <CoachHinweisSeite id={b} /> : <Coach />
    case 'berichte': return <Berichte />
    case 'bericht': return <Bericht montag={b ?? ''} />
    case 'profil': return b ? <ProfilAbschnitt key={b} id={b} /> : <Profil />
    case 'einstellungen': return <EinstellungenSeite />
    case 'quellen': return <QuellenSeite />
    case 'datenschutz': return <Datenschutz />
    default: return <Dashboard />
  }
}

function Update() {
  const { needRefresh: [neu], updateServiceWorker } = useRegisterSW({ onRegisteredSW: (_, r) => { if (r) document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && navigator.onLine) void r.update().catch(() => {}) }) } })
  const route = useRoute()
  if (!neu || route === 'live') return null
  return <div className="mx-auto max-w-xl px-4 pt-(--oben)"><Karte ton="akzent"><p className="mb-3 font-semibold">Eine neue Version der App ist bereit.</p><Knopf klein onClick={() => void updateServiceWorker(true)}>Jetzt aktualisieren</Knopf></Karte></div>
}

/** Überträgt die gespeicherten Farben auf die App, auch nach Import oder Löschen. */
function Farben() {
  const e = useLiveQuery(ladeEinstellungen)
  const a = useRoute().split('/')[0]
  useLayoutEffect(() => {
    // Dashboard und Live-Training haben einen eigenen Kopf, dort stört der Farbschein im Hintergrund
    document.documentElement.toggleAttribute('data-schlicht', a === 'dashboard' || a === 'live')
    document.documentElement.dataset.ton = BEREICHE.find((x) => x.id === a || x.unter.includes(a))?.ton ?? (/^(ernaehrung|rezept)/.test(a) ? 'gruen' : 'orange')
  }, [a])
  useEffect(() => { if (e) setzeFarben(e.thema, e.akzent) }, [e])
  return null
}

/** Ändern sich Profil, Plan oder Angaben, gilt das neue Ziel auch für den schon begonnenen Tag. */
function ZielWaechter() {
  const z = useLiveQuery(ladeZiele)
  useEffect(() => { if (z) void aktualisiereHeute(z.ziele).catch(console.error) }, [z])
  return null
}

/** Erstellt fehlende Wochenberichte beim Start und bei jeder Rückkehr in die App. */
function BerichtWaechter() {
  useEffect(() => {
    const f = () => { if (document.visibilityState === 'visible') void erstelleFaelligeBerichte().catch(console.error) }
    f()
    document.addEventListener('visibilitychange', f)
    return () => document.removeEventListener('visibilitychange', f)
  }, [])
  return null
}

/** Prüft die Coach-Regeln beim Start, bei jeder Rückkehr in die App und beim Öffnen des Dashboards (z. B. nach einem Training). */
function CoachWaechter() {
  const a = useRoute().split('/')[0]
  const n = useLiveQuery(async () => (await ladeEinstellungen()).nutzung)
  useEffect(() => {
    if (a !== 'dashboard' || !n) return
    void pruefeCoach().catch(console.error)
  }, [a, n])
  useEffect(() => {
    const f = () => { if (document.visibilityState === 'visible') void pruefeCoach().catch(console.error) }
    document.addEventListener('visibilitychange', f)
    return () => document.removeEventListener('visibilitychange', f)
  }, [])
  return null
}

function Haupt() {
  const route = useRoute()
  const ohneErnaehrung = useLiveQuery(async () => (await db.nutrition_goals.count()) === 0)
  const nutzung = useLiveQuery(async () => (await ladeEinstellungen()).nutzung)
  const profil = useLiveQuery(async () => (await db.profile.count()) > 0)
  if (profil === undefined) return <Laedt />
  if (!profil) return <Onboarding />
  const [a, b] = route.split('/')
  const bereich = BEREICHE.find((x) => x.id === a || x.unter.includes(a))
  return <>
    <Grenze key={seiteVon(route)} route={route}><main><Inhalt route={route} /></main></Grenze>
    {bereich && !(a === 'profil' && b) && !(a.startsWith('ernaehrung') && ohneErnaehrung !== false) && (
      <nav aria-label="Hauptnavigation" className="fixed inset-x-0 bottom-0 z-10 border-t border-rand bg-grund/95 pb-[var(--unten)] backdrop-blur">
        <div className="mx-auto flex max-w-xl">{BEREICHE.filter((x) => x.id !== 'ernaehrung' || !nutzung || mitErnaehrung(nutzung)).map(({ id, name, icon: I }) => { const an = bereich.id === id; return <button key={id} aria-current={an ? 'page' : undefined} onClick={() => gehe(id)} className={cx('flex min-h-16 min-w-0 flex-1 flex-col items-center justify-center gap-0.5 text-[min(0.85rem,3.5vw)]', an ? 'font-semibold text-akzent' : 'text-grau')}><I size={24} strokeWidth={an ? 2.3 : 1.8} aria-hidden />{name}</button> })}</div>
      </nav>
    )}
  </>
}

export default function App() {
  const route = useRoute()
  const [stand, setStand] = useState<'laedt' | 'bereit' | 'neuer' | 'fehler'>('laedt')
  useEffect(() => {
    void (async () => {
      try {
        await oeffneDb()
        await schreibeKatalog()
        await schreibeGrundrezepte()
        setStand('bereit')
        void navigator.storage?.persist?.().catch(() => false)
      } catch (e) { console.error(e); setStand(e instanceof NeuereDatenError ? 'neuer' : 'fehler') }
    })()
  }, [])
  return (
    <Grenze ganz>
      <Meldungen />
      <Rahmen route={seiteVon(route)}>
      {stand === 'bereit' && <><Farben /><ZielWaechter /><BerichtWaechter /><CoachWaechter /><Update /><Haupt /></>}
      {stand === 'laedt' && <Laedt />}
      {stand === 'neuer' && <FehlerSeite titel="App ist veraltet" text="Deine Daten stammen aus einer neueren Version der App. Lade die App neu, damit sie sich aktualisiert. Deine Daten wurden nicht verändert." />}
      {stand === 'fehler' && <FehlerSeite titel="Speicher nicht erreichbar" text="Die App kann deine gespeicherten Daten gerade nicht öffnen. Schließe sie ganz und öffne sie neu. Prüfe auch, ob auf dem Gerät noch Speicher frei ist und ob du nicht im privaten Modus bist. Deine Daten wurden nicht verändert." />}
      </Rahmen>
    </Grenze>
  )
}
