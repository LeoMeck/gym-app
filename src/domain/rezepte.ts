// Rezepte: Nährwerte immer aus den Zutaten, Vorschläge passend zu den offenen Makros des Tages.
import type { Makros } from './bedarf'
import type { Zutat } from './ernaehrung'
import { fuerEintrag, summe, warnungen, type MahlzeitArt, type Pruefling, type Vorlieben, type Warnung } from './naehrwerte'
import type { Basis } from './types'

export const KATEGORIEN = ['fruehstueck', 'mittag', 'abend', 'snack', 'pre', 'post', 'protein', 'lowfat', 'highcarb', 'kalorienarm'] as const
export type Kategorie = (typeof KATEGORIEN)[number]
export const KATEGORIE_NAME: Record<Kategorie, string> = { fruehstueck: 'Frühstück', mittag: 'Mittagessen', abend: 'Abendessen', snack: 'Snacks', pre: 'Pre-Workout', post: 'Post-Workout', protein: 'High Protein', lowfat: 'Low Fat', highcarb: 'High Carb', kalorienarm: 'Kalorienarm' }

export interface RezeptDaten { name: string; kategorien: Kategorie[]; minuten: number; portionen: number; zubereitung: string[] }
export interface RezeptRow extends RezeptDaten, Basis { /** mitgeliefert */ grundrezept: boolean; favorit: boolean; anzahl: number; zuletztAt: string | null }
export interface RezeptZutat extends Zutat, Basis { recipeId: string; reihenfolge: number }
export interface RezeptVoll extends RezeptRow { zutaten: RezeptZutat[] }
/** Geplante Mahlzeit. name ist eine Kopie, falls das Rezept später gelöscht wird. */
export interface PlanMahlzeit extends Basis { tag: string; art: MahlzeitArt; recipeId: string; name: string; portionen: number; eingetragenAt: string | null }

export const mal = (m: Makros, f: number): Makros => ({ kcal: m.kcal * f, protein: m.protein * f, kh: m.kh * f, fett: m.fett * f })
export const gesamt = (zutaten: Zutat[]): Makros => summe(zutaten.map(fuerEintrag))
export const jePortion = (r: { zutaten: Zutat[]; portionen: number }): Makros => mal(gesamt(r.zutaten), 1 / r.portionen)
/** Zutaten für eine bestimmte Zahl von Portionen */
export const fuerPortionen = (r: { zutaten: Zutat[]; portionen: number }, portionen: number): number[] => r.zutaten.map((z) => Math.max(0.1, Math.round((z.menge * portionen * 100) / r.portionen) / 100))

/**
 * Kategorien, die sich aus den Nährwerten einer Portion ergeben (Praxisregel, siehe quellen.ts).
 */
export function naehrwertKategorien(m: Makros): Kategorie[] {
  if (m.kcal <= 0) return []
  const k: Kategorie[] = []
  if (m.protein >= 25 && (m.protein * 4) / m.kcal >= 0.25) k.push('protein')
  if ((m.fett * 9) / m.kcal <= 0.2) k.push('lowfat')
  if ((m.kh * 4) / m.kcal >= 0.55) k.push('highcarb')
  if (m.kcal <= 400) k.push('kalorienarm')
  return k
}
export const alleKategorien = (r: RezeptVoll): Kategorie[] => KATEGORIEN.filter((k) => r.kategorien.includes(k) || naehrwertKategorien(jePortion(r)).includes(k))

/** Warnungen aller Zutaten ohne Wiederholung. Fehlt bei einer Zutat jede Angabe, steht das einmal da. */
export function rezeptWarnungen(zutaten: Pruefling[], v: Vorlieben): Warnung[] {
  const w = new Map<string, Warnung>()
  for (const z of zutaten) for (const x of warnungen(z, v)) {
    const text = x.art === 'unbekannt' ? 'Zu mindestens einer Zutat gibt es keine Angaben zu Allergenen. Prüfe die Packung.' : `${z.name}: ${x.text}`
    w.set(text, { ...x, text })
  }
  return [...w.values()]
}

// ---------- Vorschläge ----------
export const PORTIONEN = [0.5, 1, 1.5, 2]
/** Ab hier verteilt die App den Rest auf die noch offenen Hauptmahlzeiten. */
const GROSSER_REST = 900
export function zielFuerMahlzeit(rest: Makros, offeneMahlzeiten: number): { ziel: Makros; teiler: number } {
  const teiler = rest.kcal > GROSSER_REST ? Math.max(1, offeneMahlzeiten) : 1
  return { ziel: mal(rest, 1 / teiler), teiler }
}

export interface Vorschlag { rezept: RezeptVoll; portionen: number; werte: Makros; warnungen: Warnung[]; abweichung: number }
const GEWICHTUNG: Makros = { kcal: 2, protein: 1.5, kh: 0.75, fett: 1 }
/** Mindestbezug, damit ein fast leerer Rest (z. B. 2 g Fett) nicht alles bestimmt */
const BEZUG: Makros = { kcal: 200, protein: 20, kh: 30, fett: 12 }
/** Wie weit eine Mahlzeit vom Ziel entfernt ist, 0 = genau passend. Zu viel zählt doppelt. */
export function abweichung(ziel: Makros, m: Makros): number {
  let n = 0
  for (const k of Object.keys(GEWICHTUNG) as (keyof Makros)[]) {
    const d = (m[k] - ziel[k]) / Math.max(BEZUG[k], ziel[k])
    n += GEWICHTUNG[k] * (d > 0 ? 2 * d : -d)
  }
  return n
}
/** Passende Rezepte mit der besten Portionsgröße. Allergien, Ernährungsform und Ungemochtes schließen aus. */
export function schlageVor(ziel: Makros, rezepte: RezeptVoll[], pruefe: (r: RezeptVoll) => Warnung[], max = 5): Vorschlag[] {
  if (ziel.kcal < 100) return []
  return rezepte.flatMap((rezept): Vorschlag[] => {
    const w = pruefe(rezept)
    if (!rezept.zutaten.length || w.some((x) => x.art === 'allergie' || x.art === 'form' || x.art === 'ungemocht')) return []
    const eine = jePortion(rezept)
    const beste = PORTIONEN.map((portionen) => { const werte = mal(eine, portionen); return { rezept, portionen, werte, warnungen: w, abweichung: abweichung(ziel, werte) } })
      .filter((x) => x.werte.kcal <= ziel.kcal * 1.1 && x.werte.kcal >= ziel.kcal * 0.3).sort((a, b) => a.abweichung - b.abweichung)[0]
    return beste ? [beste] : []
  }).sort((a, b) => a.abweichung - b.abweichung || Number(b.rezept.favorit) - Number(a.rezept.favorit)).slice(0, max)
}
