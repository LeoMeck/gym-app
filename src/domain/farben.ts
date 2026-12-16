// Hell/Dunkel und Akzentfarbe. Die Grundfarben stehen in index.css, hier nur die Akzente.
// Jeder Akzent hat je Modus einen eigenen Ton, damit Text und Knöpfe lesbar bleiben (geprüft in tests/farben.test.ts).
export const THEMEN = ['dunkel', 'hell'] as const
export type Thema = (typeof THEMEN)[number]
export const AKZENTE = {
  lavendel: { name: 'Lavendel', dunkel: '#9d8cff', hell: '#6547d9' },
  blau: { name: 'Blau', dunkel: '#74b4ff', hell: '#1d5fc0' },
  tuerkis: { name: 'Türkis', dunkel: '#55d3c6', hell: '#0a6f66' },
  rosa: { name: 'Rosa', dunkel: '#ff94c9', hell: '#ad2b74' },
  silber: { name: 'Silber', dunkel: '#d3d3e0', hell: '#4a4a5c' },
} as const
export type Akzent = keyof typeof AKZENTE
export const AKZENT_IDS = Object.keys(AKZENTE) as [Akzent, ...Akzent[]]
/** Schrift auf der Akzentfarbe */
export const AUF_AKZENT: Record<Thema, string> = { dunkel: '#0b0b10', hell: '#ffffff' }
export const GRUND: Record<Thema, string> = { dunkel: '#07070b', hell: '#f3f3f8' }
