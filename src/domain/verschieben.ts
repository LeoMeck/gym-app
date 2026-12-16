/**
 * Verschiebt eine Übung innerhalb eines Tages oder in einen anderen. Das Original bleibt unverändert.
 * null, wenn sich nichts ändert oder es nicht geht: Ein Tag darf nicht leer werden und keine Übung doppelt enthalten.
 */
export function verschiebe<U extends { uebungId: string }, T extends { uebungen: U[] }>(tage: T[], [vt, vu]: [number, number], [nt, nu]: [number, number]): T[] | null {
  const x = tage[vt]?.uebungen[vu]
  if (!x || !tage[nt]) return null
  if (vt !== nt && (tage[vt].uebungen.length === 1 || tage[nt].uebungen.some((y) => y.uebungId === x.uebungId))) return null
  const neu = tage.map((t) => ({ ...t, uebungen: [...t.uebungen] }))
  neu[vt].uebungen.splice(vu, 1)
  const ziel = Math.max(0, Math.min(nu, neu[nt].uebungen.length))
  if (vt === nt && ziel === vu) return null
  neu[nt].uebungen.splice(ziel, 0, x)
  return neu
}
