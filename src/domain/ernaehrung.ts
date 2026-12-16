// Datensätze der Ernährung. Einträge enthalten eine Kopie der Nährwerte und bleiben dadurch unverändert.
import type { Alltag, Beruf, Ernaehrungsziel, Makros } from './bedarf'
import type { Allergen, Einheit, EintragEinheit, Ernaehrungsform, MahlzeitArt, Naehrwerte, Portion, Vorlieben } from './naehrwerte'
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
/** Zutat einer eigenen Mahlzeit und Inhalt eines Tageseintrags */
export interface Zutat {
  lebensmittelId: string
  /** hand: nur Name und Nährwerte, ohne gespeichertes Lebensmittel */
  quelle: 'openfoodfacts' | 'eigen' | 'hand'
  name: string
  marke: string
  einheit: EintragEinheit
  menge: number
  /** je 100 g oder ml, bei Portionen je Portion */
  pro100: Naehrwerte
}
export interface MahlzeitEintrag extends Zutat, Basis {
  mealId: string
  tag: string
  reihenfolge: number
  /** gesetzt, wenn der Eintrag zu einer eigenen Mahlzeit gehört */
  gruppe?: { id: string; name: string }
}
/** Eigene Mahlzeit, z. B. „Skyr mit Haferflocken und Beeren“ */
export interface EigeneMahlzeit extends Nutzung, Basis { name: string; zutaten: Zutat[] }
/** Ziele, die an diesem Tag galten */
export interface TagesZiel extends Basis { tag: string; ziele: Makros }
