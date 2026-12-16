import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { AKZENTE, AKZENT_IDS, AUF_AKZENT, GRUND, THEMEN, TOENE, VERLAUF } from '../src/domain/farben'

const css = readFileSync('src/index.css', 'utf8')
const lies = (block: string) => Object.fromEntries([...block.matchAll(/--color-([a-z0-9]+): (#[0-9a-f]{6});/g)].map((m) => [m[1], m[2]]))
const dunkel = lies(css.slice(css.indexOf('@theme'), css.indexOf('}')))
const block = (kopf: string) => { const i = css.indexOf(kopf); if (i < 0) throw new Error(kopf); return lies(css.slice(i, css.indexOf('}', i))) }
const hell = { ...dunkel, ...block("html[data-thema='hell'] {") }
const bunt = { ...dunkel, ...block("html[data-thema='bunt'] {") }
const rgb = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16))
const misch = (a: string, b: string, p: number) => '#' + rgb(a).map((x, i) => Math.round(x * p + rgb(b)[i] * (1 - p)).toString(16).padStart(2, '0')).join('')
const hellig = (h: string) => { const [r, g, b] = rgb(h).map((x) => { const c = x / 255; return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4 }); return 0.2126 * r + 0.7152 * g + 0.0722 * b }
const kontrast = (a: string, b: string) => { const [x, y] = [hellig(a), hellig(b)].sort((m, n) => n - m); return (x + 0.05) / (y + 0.05) }

describe.each(THEMEN)('Kontraste im Modus %s', (thema) => {
  const f = { hell, dunkel, bunt }[thema]
  const flaechen = { grund: f.grund, karte: f.karte, karte2: f.karte2, blatt: f.blatt }
  const ok = (a: string, b: string, was: string) => expect(kontrast(a, b), was).toBeGreaterThanOrEqual(4.5)
  it('Schrift auf allen Flächen mindestens 4,5:1', () => {
    expect(f.grund).toBe(GRUND[thema])
    for (const [n, b] of Object.entries(flaechen)) for (const s of ['text', 'grau']) ok(f[s], b, `${s} auf ${n}`)
    for (const b of ['karte', 'blatt']) { for (const s of ['gruen', 'bernstein', 'rot']) ok(f[s], f[b], `${s} auf ${b}`); ok(f.rot, misch(f.rot, f[b], 0.1), `rot auf Gefahr-Knopf, ${b}`) }
    for (const s of ['bernstein', 'grau', 'text']) ok(f[s], f.bernsteinkarte, `${s} auf Hinweis`)
    ok(f.text, f.rotkarte, 'Fehlermeldung')
  })
  const farben: Record<string, string>[] = thema === 'bunt' ? TOENE.map((t) => ({ name: t, ...block(`html[data-thema='bunt'] [data-ton='${t}'] {`) })) : AKZENT_IDS.map((a) => ({ name: a, akzent: AKZENTE[a][thema], akzent2: VERLAUF[a][thema] }))
  it.each(farben)('Farbe $name', (e) => {
    const x = e.akzent, karte = e.karte ?? f.karte, f2 = { ...flaechen, karte }
    if (e.akzent2) ok(AUF_AKZENT[thema], e.akzent2, 'Schrift auf Verlauf')
    for (const s of ['text', 'grau', 'gruen', 'bernstein', 'rot']) ok(f[s], misch(x, karte, thema === 'bunt' ? 0.13 : 0), `${s} auf Karte`)
    ok(AUF_AKZENT[thema], x, 'Schrift auf Knopf')
    for (const n of ['grund', 'karte', 'blatt'] as const) ok(x, f2[n], `Akzent auf ${n}`)
    for (const s of [f.grau, f.text]) ok(s, misch(x, karte, 0.1), 'Schrift auf Akzentkarte')
    ok(f.grau, misch(x, karte, 0.2), 'grau auf Trainingskarte')
    ok(f.text, misch(x, f.grund, 0.34), 'Begrüßung auf Landschaft')
  })
})
