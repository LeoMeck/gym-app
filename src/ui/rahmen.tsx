// App-Rahmen: Nicht das Fenster scrollt, sondern nur dieser Bereich. #root ist durch `transform` der Bezugsrahmen
// für alles mit `position: fixed`. Damit hängen Navigation und Leisten nicht mehr am iOS-Viewport, der nach dem
// erneuten Öffnen einer Web-App kurzzeitig falsch berechnet sein kann (Höhe siehe --app-h in index.css).
import { useEffect, useLayoutEffect, useRef, type ReactNode } from 'react'

const ID = 'rollbereich'
export const nachOben = () => document.getElementById(ID)?.scrollTo(0, 0)
/** Hält den Inhalt fest, solange ein Dialog offen ist. Gibt die Funktion zum Lösen zurück. */
export function sperreRollen(): () => void {
  const r = document.getElementById(ID)
  if (!r) return () => {}
  const alt = r.style.overflowY
  r.style.overflowY = 'hidden'
  return () => { r.style.overflowY = alt }
}

export function Rahmen({ route, children }: { route: string; children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => { ref.current?.scrollTo(0, 0) }, [route])
  useEffect(() => {
    // iOS schiebt das Fenster für die Tastatur hoch und setzt es danach nicht immer zurück
    const richten = () => {
      const a = document.activeElement
      if (a instanceof HTMLInputElement || a instanceof HTMLTextAreaElement) return
      if (scrollX || scrollY) scrollTo(0, 0)
    }
    const spaeter = () => { richten(); setTimeout(richten, 120); setTimeout(richten, 500) }
    const sichtbar = () => { if (document.visibilityState === 'visible') spaeter() }
    addEventListener('pageshow', spaeter)
    addEventListener('focusout', spaeter)
    addEventListener('resize', spaeter)
    document.addEventListener('visibilitychange', sichtbar)
    return () => { removeEventListener('pageshow', spaeter); removeEventListener('focusout', spaeter); removeEventListener('resize', spaeter); document.removeEventListener('visibilitychange', sichtbar) }
  }, [])
  return (
    <>
      <div id={ID} ref={ref} className="h-full overflow-x-hidden overflow-y-auto overscroll-y-contain">{children}</div>
      <div className="statusschleier" aria-hidden />
    </>
  )
}
