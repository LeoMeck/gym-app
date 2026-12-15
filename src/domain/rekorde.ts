import { e1rm, volumen, type Satz } from './progression'
import type { RekordTyp } from './types'

export interface RekordWert { typ: RekordTyp; wert: number; gewicht: number; wdh: number }
export const REKORD_NAME: Record<RekordTyp, string> = {
  gewicht: 'Höchstes Gewicht', e1rm: 'Geschätztes Maximum', wdh: 'Meiste Wiederholungen', volumen: 'Höchstes Volumen',
}

/** Bestwerte einer Übung in einem Training. Ohne Zusatzgewicht zählen nur die Wiederholungen. */
export function bestwerte(saetze: Satz[], zeit = false): RekordWert[] {
  const gueltig = saetze.filter((s) => s.wdh > 0)
  if (!gueltig.length) return []
  const out: RekordWert[] = []
  const mitLast = gueltig.filter((s) => s.gewicht > 0)
  if (!mitLast.length) {
    const b = gueltig.reduce((a, s) => (s.wdh > a.wdh ? s : a))
    return [{ typ: 'wdh', wert: b.wdh, gewicht: 0, wdh: b.wdh }]
  }
  const g = mitLast.reduce((a, s) => (s.gewicht > a.gewicht || (s.gewicht === a.gewicht && s.wdh > a.wdh) ? s : a))
  out.push({ typ: 'gewicht', wert: g.gewicht, gewicht: g.gewicht, wdh: g.wdh })
  if (zeit) return out
  const kurz = mitLast.filter((s) => s.wdh <= 12)
  if (kurz.length) {
    const b = kurz.reduce((a, s) => (e1rm(s.gewicht, s.wdh) > e1rm(a.gewicht, a.wdh) ? s : a))
    out.push({ typ: 'e1rm', wert: Math.round(e1rm(b.gewicht, b.wdh) * 10) / 10, gewicht: b.gewicht, wdh: b.wdh })
  }
  out.push({ typ: 'volumen', wert: Math.round(volumen(mitLast) * 10) / 10, gewicht: g.gewicht, wdh: g.wdh })
  return out
}

/** Neue Bestwerte gegenüber dem bisherigen Stand. Der erste Wert ist nur ein Ausgangswert. */
export function neueRekorde(bisher: Partial<Record<RekordTyp, number>>, saetze: Satz[], zeit = false): (RekordWert & { ausgangswert: boolean })[] {
  return bestwerte(saetze, zeit)
    .filter((r) => bisher[r.typ] === undefined || r.wert > bisher[r.typ]!)
    .map((r) => ({ ...r, ausgangswert: bisher[r.typ] === undefined }))
}
