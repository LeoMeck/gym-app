/**
 * Verschiebt eine Übung innerhalb ihres Tages (Wunsch von Leo: nicht in andere Tage). Das Original bleibt unverändert.
 * null, wenn sich nichts ändert. Plätze außerhalb des Tages landen am Anfang oder Ende.
 */
export function verschiebe<U, T extends { uebungen: U[] }>(tage: T[], tag: number, von: number, nach: number): T[] | null {
  const alt = tage[tag]?.uebungen
  if (!alt || von < 0 || von >= alt.length) return null
  const ziel = Math.max(0, Math.min(nach, alt.length - 1))
  if (ziel === von) return null
  const uebungen = [...alt]
  uebungen.splice(ziel, 0, ...uebungen.splice(von, 1))
  return tage.map((t, i) => (i === tag ? { ...t, uebungen } : t))
}
