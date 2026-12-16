// Erzeugt die PNG-Icons aus public/favicon.svg: node scripts/icons.mjs (nur nötig, wenn sich das Icon ändert).
// Die PNGs sind randlos ohne runde Ecken und ohne Transparenz, weil iOS die Ecken selbst abrundet.
import { readFileSync } from 'node:fs'
import { chromium } from 'playwright-core'
const svg = readFileSync('public/favicon.svg', 'utf8').replace(' rx="114"', '')
const b = await chromium.launch({ channel: 'msedge' })
for (const [g, name] of [[192, 'icon-192'], [512, 'icon-512'], [180, 'apple-touch-icon']]) {
  const p = await b.newPage({ viewport: { width: g, height: g } })
  await p.setContent(`<style>body{margin:0}svg{display:block;width:${g}px;height:${g}px}</style>${svg}`)
  await p.screenshot({ path: `public/${name}.png` })
}
await b.close()
