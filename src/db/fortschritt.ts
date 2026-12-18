// Lesen und Schreiben von Gewicht, Körperfett, Trainingsverlauf und Ernährungsschnitt.
import type { Makros } from '../domain/bedarf'
import { tagStr } from '../domain/datum'
import type { TrainingDaten } from '../domain/auswertung'
import type { GewichtRow, KoerperfettRow } from '../domain/fortschritt'
import { summe } from '../domain/naehrwerte'
import { UEBUNGEN } from '../data/uebungen'
import { basis, db, jetzt } from './db'
import { werteVon } from './ernaehrung'
import { AppFehler, dauerMs, fertigeSessions, PROFIL_ID } from './repo'
import { gewichtKg, koerperfettProzent } from './schema'

// ---------- Gewicht und Körperfett ----------
export const ladeGewichte = async (): Promise<GewichtRow[]> => db.weight_entries.orderBy('tag').toArray()
export const ladeKoerperfett = async (): Promise<KoerperfettRow[]> => db.body_fat_entries.orderBy('tag').toArray()
const pruefeTag = (tag: string) => { if (!/^\d{4}-\d{2}-\d{2}$/.test(tag) || tag > tagStr(new Date())) throw new AppFehler('Bitte wähle einen Tag, der nicht in der Zukunft liegt.') }
export async function speichereGewicht(tag: string, kg: number): Promise<void> {
  pruefeTag(tag)
  if (!gewichtKg.safeParse(kg).success) throw new AppFehler('Das Gewicht muss zwischen 35 und 300 kg liegen.')
  const id = `gewicht-${tag}`, alt = await db.weight_entries.get(id)
  await db.weight_entries.put({ ...basis(id), ...(alt ? { createdAt: alt.createdAt } : {}), tag, kg })
}
export const loescheGewicht = (tag: string): Promise<void> => db.weight_entries.delete(`gewicht-${tag}`)
/** Die neueste Schätzung steht auch im Profil, damit es nur eine aktuelle Zahl gibt. */
export async function speichereKoerperfett(tag: string, prozent: number): Promise<void> {
  pruefeTag(tag)
  if (!koerperfettProzent.safeParse(prozent).success) throw new AppFehler('Der Körperfettanteil muss zwischen 3 und 65 % liegen.')
  await db.transaction('rw', db.body_fat_entries, db.profile, async () => {
    const id = `fett-${tag}`, alt = await db.body_fat_entries.get(id)
    await db.body_fat_entries.put({ ...basis(id), ...(alt ? { createdAt: alt.createdAt } : {}), tag, prozent })
    if ((await db.body_fat_entries.orderBy('tag').last())?.tag === tag) await db.profile.update(PROFIL_ID, { koerperfett: prozent, updatedAt: jetzt() })
  })
}
export const loescheKoerperfett = (tag: string): Promise<void> => db.body_fat_entries.delete(`fett-${tag}`)
/** Übernimmt ein neues Gewicht für die Berechnung der Ziele. Nur nach Bestätigung aufrufen. */
export async function uebernehmeProfilgewicht(kg: number): Promise<void> {
  if (!gewichtKg.safeParse(kg).success) throw new AppFehler('Das Gewicht muss zwischen 35 und 300 kg liegen.')
  await db.profile.update(PROFIL_ID, { gewichtKg: Math.round(kg * 10) / 10, updatedAt: jetzt() })
}

// ---------- Training ----------
/** Alle beendeten Trainings mit erledigten Sätzen, ältestes zuerst */
export async function ladeTrainingsdaten(): Promise<TrainingDaten[]> {
  const [sessions, ue, saetze] = await Promise.all([fertigeSessions(), db.session_exercises.toArray(), db.session_sets.filter((s) => s.fertig).toArray()])
  const jeUebung = Map.groupBy(saetze, (s) => s.sessionUebungId), jeSession = Map.groupBy(ue, (u) => u.sessionId)
  return sessions.reverse().map((s) => ({
    id: s.id, tag: tagStr(new Date(s.startedAt)), startedAt: s.startedAt, name: s.tagName, minuten: Math.round(dauerMs(s) / 6e4), deload: s.deload,
    ausgelassen: (jeSession.get(s.id) ?? []).flatMap((u) => [
      ...(u.status === 'uebersprungen' && !jeUebung.has(u.id) ? [u.uebungId] : []),
      // Getauschte Übungen sind nur mit Namen gespeichert
      ...(u.ersetztName ? UEBUNGEN.filter((x) => x.name === u.ersetztName).map((x) => x.id) : []),
    ]),
    uebungen: (jeSession.get(s.id) ?? []).sort((a, b) => a.reihenfolge - b.reihenfolge).flatMap((u) => {
      const xs = jeUebung.get(u.id)
      return xs ? [{ uebungId: u.uebungId, name: u.name, zeit: u.zeit, primaer: u.primaer, sekundaer: u.sekundaer, saetze: xs.sort((a, b) => a.reihenfolge - b.reihenfolge).map(({ gewicht, wdh, rir }) => ({ gewicht, wdh, rir })) }] : []
    }),
  })).filter((t) => t.uebungen.length)
}

// ---------- Ernährung ----------
export interface EssenTag { tag: string; summe: Makros; ziele: Makros | null }
/** Tage mit Einträgen und dem Ziel, das damals galt */
export async function ladeEssenstage(von = '0000', bis = '9999'): Promise<EssenTag[]> {
  const [items, ziele] = await Promise.all([db.meal_items.where('tag').between(von, bis, true, true).toArray(), db.daily_nutrition.where('tag').between(von, bis, true, true).toArray()])
  const z = new Map(ziele.map((x) => [x.tag, x.ziele]))
  return [...Map.groupBy(items, (x) => x.tag)].map(([tag, xs]) => ({ tag, summe: summe(xs.map(werteVon)), ziele: z.get(tag) ?? null })).sort((a, b) => a.tag.localeCompare(b.tag))
}
