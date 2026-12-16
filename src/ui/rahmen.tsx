// App-Rahmen: Nicht das Fenster scrollt, sondern nur dieser Bereich. #root ist durch `transform` der Bezugsrahmen
// für alles mit `position: fixed`. Damit hängen Navigation und Leisten nicht mehr am iOS-Viewport, der nach dem
// erneuten Öffnen einer Web-App kurzzeitig falsch berechnet sein kann (Höhe siehe --app-h in index.css).
import { useEffect, useLayoutEffect, useRef, type ReactNode } from 'react'

const ID = 'rollbereich'
export const nachOben = () => document.getElementById(ID)?.scrollTo(0, 0)
let offen = 0
/**
 * Hält den Inhalt fest, solange mindestens ein Dialog offen ist. Gibt die Funktion zum Lösen zurück.
 * Gezählt statt gemerkt, weil mehrere Dialoge in beliebiger Reihenfolge schließen können.
 */
export function sperreRollen(): () => void {
  const setze = () => document.documentElement.toggleAttribute('data-dialog', offen > 0)
  let aktiv = true
  offen++; setze()
  return () => { if (aktiv) { aktiv = false; offen--; setze() } }
}

const tippt = () => { const a = document.activeElement; return a instanceof HTMLInputElement || a instanceof HTMLTextAreaElement }
/**
 * Hält die App am Bildschirm fest: passt die Höhe an den sichtbaren Teil an und nimmt Verschiebungen zurück,
 * die iOS nach Tastatur oder Rückkehr in die App stehen lässt. Solange getippt wird, bleibt alles unverändert.
 */
function haltefest(): () => void {
  const h = document.documentElement
  const installiert = matchMedia('(display-mode: standalone), (display-mode: fullscreen)').matches || (navigator as { standalone?: boolean }).standalone === true
  const richten = () => {
    if (tippt()) return
    if (installiert) {
      h.style.setProperty('--app-h', `${innerHeight}px`)
      h.toggleAttribute('data-kurz', innerHeight > innerWidth && screen.height - innerHeight > 20)
    }
    if (scrollX || scrollY || visualViewport?.offsetTop) scrollTo(0, 0)
    for (const e of [h, document.body, document.getElementById('root')]) if (e?.scrollTop) e.scrollTop = 0
  }
  let uhren: ReturnType<typeof setTimeout>[] = []
  const spaeter = () => { uhren.forEach(clearTimeout); richten(); uhren = [120, 500, 1200].map((ms) => setTimeout(richten, ms)) }
  const sichtbar = () => { if (document.visibilityState === 'visible') spaeter() }
  const fenster = ['pageshow', 'focusout', 'resize', 'orientationchange'] as const
  fenster.forEach((x) => addEventListener(x, spaeter))
  addEventListener('scroll', richten)
  visualViewport?.addEventListener('resize', spaeter)
  document.addEventListener('visibilitychange', sichtbar)
  spaeter()
  return () => {
    uhren.forEach(clearTimeout)
    fenster.forEach((x) => removeEventListener(x, spaeter))
    removeEventListener('scroll', richten)
    visualViewport?.removeEventListener('resize', spaeter)
    document.removeEventListener('visibilitychange', sichtbar)
  }
}

export function Rahmen({ route, children }: { route: string; children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => { ref.current?.scrollTo(0, 0) }, [route])
  useEffect(haltefest, [])
  return (
    <>
      <div id={ID} ref={ref} className="h-full overflow-x-hidden overflow-y-auto overscroll-y-contain">{children}</div>
      <div className="statusschleier" aria-hidden />
    </>
  )
}
