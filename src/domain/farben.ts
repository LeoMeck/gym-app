// Hell/Dunkel und Akzentfarbe. Die Grundfarben stehen in index.css, hier nur die Akzente.
// Jeder Akzent hat je Modus einen eigenen Ton, damit Text und Knöpfe lesbar bleiben (geprüft in tests/farben.test.ts).
export const THEMEN = ['dunkel', 'hell', 'bunt'] as const
export type Thema = (typeof THEMEN)[number]
/** Farbtöne des bunten Modus. Werte in index.css, dort gesetzt über data-ton. Die wählbare Akzentfarbe gilt nur in Dunkel und Hell. */
export const TOENE = ['lila', 'orange', 'gruen', 'blau', 'gelb', 'pink'] as const
export type Ton = (typeof TOENE)[number]
export const AKZENTE = {
  lavendel: { name: 'Lavendel', dunkel: '#9d8cff', hell: '#6547d9' },
  blau: { name: 'Blau', dunkel: '#74b4ff', hell: '#1d5fc0' },
  tuerkis: { name: 'Türkis', dunkel: '#55d3c6', hell: '#0a6f66' },
  rosa: { name: 'Rosa', dunkel: '#ff94c9', hell: '#ad2b74' },
  silber: { name: 'Silber', dunkel: '#d3d3e0', hell: '#4a4a5c' },
} as const
/** Zweite Farbe für den Verlauf auf Knöpfen und Balken */
export const VERLAUF: Record<Akzent, { dunkel: string; hell: string }> = {
  lavendel: { dunkel: '#dc9bff', hell: '#a03cc0' },
  blau: { dunkel: '#74e4f0', hell: '#5b4fd0' },
  tuerkis: { dunkel: '#8fe88f', hell: '#1c6696' },
  rosa: { dunkel: '#ffb48a', hell: '#8440c0' },
  silber: { dunkel: '#a9b6dc', hell: '#5b6488' },
}
export type Akzent = keyof typeof AKZENTE
export const AKZENT_IDS = Object.keys(AKZENTE) as [Akzent, ...Akzent[]]
/** Schrift auf der Akzentfarbe */
export const AUF_AKZENT: Record<Thema, string> = { dunkel: '#0b0b10', hell: '#ffffff', bunt: '#130d26' }
export const GRUND: Record<Thema, string> = { dunkel: '#16161b', hell: '#f3f3f8', bunt: '#15112b' }
