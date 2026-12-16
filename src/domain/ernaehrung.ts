// Datensätze der Ernährung. Einträge enthalten eine Kopie der Nährwerte und bleiben dadurch unverändert.
import type { Alltag, Beruf, Ernaehrungsziel, Makros } from './bedarf'
import type { Allergen, Einheit, Ernaehrungsform, MahlzeitArt, Naehrwerte, Portion, Vorlieben } from './naehrwerte'
import type { Basis } from './types'

export interface ErnaehrungDaten extends Vorlieben {
  beruf: Beruf
  alltag: Alltag
  schritte: number
  ziel: Ernaehrungsziel
  zielKg: number | null
  form: Ernaehrungsform
  allergien: Allergen[]
  /** selbst eingegebene Ziele; null = berechnete Ziele */
  eigeneZiele: Makros | null
}
export interface ErnaehrungRow extends ErnaehrungDaten, Basis {}

export interface LebensmittelDaten {
  name: string
  marke: string
  einheit: Einheit
  pro100: Naehrwerte
  portionen: Portion[]
  zutaten: string
  allergene: string[]
  spuren: string[]
  angabenVorhanden: boolean
  vegetarisch: boolean | null
  vegan: boolean | null
}
interface Nutzung { favorit: boolean; anzahl: number; zuletztAt: string | null }
export interface ProduktRow extends LebensmittelDaten, Nutzung, Basis { quelle: 'openfoodfacts'; code: string; abgerufenAt: string; hinweise: string[] }
export interface EigenesRow extends LebensmittelDaten, Nutzung, Basis {}

export interface Mahlzeit extends Basis { tag: string; art: MahlzeitArt }
export interface MahlzeitEintrag extends Basis {
  mealId: string
  tag: string
  reihenfolge: number
  lebensmittelId: string
  quelle: 'openfoodfacts' | 'eigen'
  name: string
  marke: string
  einheit: Einheit
  menge: number
  pro100: Naehrwerte
}
/** Ziele, die an diesem Tag galten */
export interface TagesZiel extends Basis { tag: string; ziele: Makros }
