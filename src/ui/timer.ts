// Pausentimer: speichert nur den Endzeitpunkt, deshalb stimmt er auch nach Sperrbildschirm oder Neuladen.
import { useEffect, useRef, useState } from 'react'

const SCHLUESSEL = 'pausentimer'
const lies = (): number | null => { const n = Number(localStorage.getItem(SCHLUESSEL)); return n > Date.now() - 6e4 ? n : null }

let audio: AudioContext | null = null
/** iOS erlaubt Ton nur, wenn der Kontext durch ein Antippen gestartet wurde. */
export const tonVorbereiten = () => { try { audio ??= new AudioContext(); void audio.resume() } catch { audio = null } }
function piep() {
  if (!audio) return
  for (const [i, f] of [880, 880, 1175].entries()) {
    const o = audio.createOscillator(), g = audio.createGain(), t = audio.currentTime + i * 0.22
    o.frequency.value = f
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.4, t + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.18)
    o.connect(g).connect(audio.destination); o.start(t); o.stop(t + 0.2)
  }
}
export const kannVibrieren = typeof navigator !== 'undefined' && 'vibrate' in navigator

export function usePausentimer(opt: { ton: boolean; vibration: boolean }) {
  const [ende, setEnde] = useState<number | null>(lies)
  const [, tick] = useState(0)
  const o = useRef(opt)
  o.current = opt
  const setze = (n: number | null) => { if (n) localStorage.setItem(SCHLUESSEL, String(n)); else localStorage.removeItem(SCHLUESSEL); setEnde(n) }
  useEffect(() => {
    if (!ende) return
    let gemeldet = ende <= Date.now()
    const i = setInterval(() => {
      tick((x) => x + 1)
      if (!gemeldet && Date.now() >= ende) {
        gemeldet = true
        if (o.current.ton) piep()
        if (o.current.vibration && kannVibrieren) navigator.vibrate([200, 100, 200])
      }
      if (Date.now() > ende + 6e4) setze(null)
    }, 250)
    return () => clearInterval(i)
  }, [ende])
  return {
    rest: ende === null ? null : Math.max(0, Math.ceil((ende - Date.now()) / 1000)),
    starte: (sek: number) => { if (sek > 0) setze(Date.now() + sek * 1000) },
    plus: (sek: number) => ende && setze(Math.max(Date.now(), Math.max(ende, Date.now()) + sek * 1000)),
    stopp: () => setze(null),
  }
}
export const uhr = (sek: number) => { const h = Math.floor(sek / 3600), m = Math.floor((sek % 3600) / 60), s = String(Math.floor(sek % 60)).padStart(2, '0'); return h ? `${h}:${String(m).padStart(2, '0')}:${s}` : `${m}:${s}` }

/** Hält den Bildschirm im Training an, wenn das Gerät es unterstützt. */
export function useBildschirmAn(aktiv: boolean) {
  useEffect(() => {
    if (!aktiv || !('wakeLock' in navigator)) return
    let sperre: WakeLockSentinel | null = null, zu = false
    const hole = () => { if (document.visibilityState === 'visible') navigator.wakeLock.request('screen').then((s) => { if (zu) void s.release(); else sperre = s }, () => {}) }
    hole()
    document.addEventListener('visibilitychange', hole)
    return () => { zu = true; document.removeEventListener('visibilitychange', hole); void sperre?.release() }
  }, [aktiv])
}
