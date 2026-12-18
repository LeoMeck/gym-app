// Wochenberichte und Vorschläge zu den Kalorien: Daten zusammentragen, speichern, beantworten.
import { pruefeKalorien, TAGE, type Anpassung } from '../domain/anpassung'
import type { Makros } from '../domain/bedarf'
import { erstelleBericht, hatDaten } from '../domain/bericht'
import { montag, plusTage, tagStr } from '../domain/datum'
import { kraftTrend } from '../domain/auswertung'
import type { BerichtRow, EmpfehlungRow } from '../domain/fortschritt'
import { basis, db, jetzt } from './db'
import { aktualisiereHeute, ladeZiele } from './ernaehrung'
import { ladeEssenstage, ladeGewichte, ladeTrainingsdaten } from './fortschritt'
import { mitErnaehrung } from '../domain/types'
import { aktiverPlan, AppFehler, ladeBlock, ladeEinstellungen, ladeProfil } from './repo'

// ---------- Wochenbericht ----------
const berichtId = (mo: string) => `bericht-${mo}`
/** So viele Wochen holt die App höchstens nach */
const NACHHOLEN = 12

async function berichtDaten() {
  const [gewichte, trainings, alleEssen, profil, plan, alleZiele, rekorde, einst] = await Promise.all([ladeGewichte(), ladeTrainingsdaten(), ladeEssenstage(), ladeProfil(), aktiverPlan(), ladeZiele(), db.personal_records.filter((r) => !r.ausgangswert).toArray(), ladeEinstellungen()])
  if (!profil) return null
  const genutzt = mitErnaehrung(einst.nutzung), essen = genutzt ? alleEssen : [], ziele = genutzt ? alleZiele : null
  return {
    plan, basis: {
      gewichte, trainings, essen, trainingsSoll: plan?.tage.length ?? profil.profil.tageProWoche, ernaehrungAn: !!ziele, ernaehrungGenutzt: genutzt, richtung: ziele?.bedarf.richtung ?? null, level: profil.profil.level,
      rekorde: rekorde.map((r) => ({ uebungName: r.uebungName, tag: tagStr(new Date(r.datum)) })),
    },
  }
}
type Daten = NonNullable<Awaited<ReturnType<typeof berichtDaten>>>
async function schreibe(d: Daten, mo: string, heute: Date, gelesen: boolean): Promise<void> {
  const naechste = plusTage(mo, 7)
  // Ob ein Deload ansteht, lässt sich nur für die laufende Woche sagen
  const deloadKommt = !!d.plan && naechste === montag(heute) && (await ladeBlock(d.plan.plan, heute))?.phase === 'deload'
  const alt = await db.weekly_reports.get(berichtId(mo))
  await db.weekly_reports.put({ ...basis(berichtId(mo)), ...(alt ? { createdAt: alt.createdAt } : {}), montag: mo, gelesen, ...erstelleBericht({ ...d.basis, montag: mo, deloadKommt }) })
}
/** Legt fehlende Berichte für abgeschlossene Wochen an. Vorhandene bleiben unverändert. Nur der neueste gilt als ungelesen. */
export async function erstelleFaelligeBerichte(heute = new Date()): Promise<string[]> {
  const letzte = plusTage(montag(heute), -7)
  if (await db.weekly_reports.get(berichtId(letzte))) return []
  const d = await berichtDaten()
  if (!d) return []
  const neu: string[] = []
  for (let i = NACHHOLEN - 1; i >= 0; i--) {
    const mo = plusTage(letzte, -7 * i)
    if (!hatDaten(d.basis, mo) || (await db.weekly_reports.get(berichtId(mo)))) continue
    await schreibe(d, mo, heute, i > 0)
    neu.push(mo)
  }
  return neu
}
/** Rechnet einen Bericht mit dem heutigen Stand neu, z. B. nach nachgetragenen Werten. */
export async function erneuereBericht(mo: string, heute = new Date()): Promise<void> {
  const d = await berichtDaten()
  if (!d) throw new AppFehler('Es fehlen noch Angaben im Profil.')
  await schreibe(d, mo, heute, true)
}
export const ladeBerichte = async (): Promise<BerichtRow[]> => (await db.weekly_reports.toArray()).sort((a, b) => b.montag.localeCompare(a.montag))
export const ladeBericht = async (mo: string): Promise<BerichtRow | null> => (await db.weekly_reports.get(berichtId(mo))) ?? null
export async function markiereGelesen(mo: string): Promise<void> {
  const b = await ladeBericht(mo)
  if (b && !b.gelesen) await db.weekly_reports.update(b.id, { gelesen: true, updatedAt: jetzt() })
}

// ---------- Kalorien ----------
export async function ladeAnpassung(heute = tagStr(new Date())): Promise<{ pruefung: Anpassung; ziele: Makros } | null> {
  const [z, p, plan, e] = await Promise.all([ladeZiele(), ladeProfil(), aktiverPlan(), ladeEinstellungen()])
  if (!z || !p || !mitErnaehrung(e.nutzung)) return null
  const von = plusTage(heute, -(TAGE - 1))
  const [gewichte, essen, trainings, verlauf, antworten] = await Promise.all([ladeGewichte(), ladeEssenstage(plusTage(von, -1), heute), ladeTrainingsdaten(), db.daily_nutrition.where('tag').between(von, heute, true, true).toArray(), ladeEmpfehlungen()])
  const { profil } = p
  const letzte = antworten[0]
  return {
    ziele: z.ziele, pruefung: pruefeKalorien({
      heute, richtung: z.bedarf.richtung, level: profil.level, geschuetzt: profil.alter < 18 || profil.gewichtKg / (profil.groesseCm / 100) ** 2 < 18.5,
      gewichte, essen: essen.map((x) => ({ tag: x.tag, kcal: x.summe.kcal })), ziele: z.ziele, zielVerlauf: verlauf.map((x) => ({ tag: x.tag, kcal: x.ziele.kcal })), bmr: z.bedarf.bmr,
      kraft: kraftTrend(trainings, von, heute)?.prozent ?? null, trainings: { ist: trainings.filter((t) => t.tag >= von && t.tag <= heute).length, soll: (plan?.tage.length ?? profil.tageProWoche) * 3 },
      abgelehntAm: letzte?.status === 'abgelehnt' ? letzte.tag : null,
    }),
  }
}
export const ladeEmpfehlungen = async (): Promise<EmpfehlungRow[]> => (await db.recommendations.toArray()).sort((a, b) => b.createdAt.localeCompare(a.createdAt))
/** Speichert die Antwort. Nur beim Annehmen ändern sich die Ziele. Gerechnet wird mit dem aktuellen Stand, nicht mit dem angezeigten. */
export async function beantworteAnpassung(angenommen: boolean, gezeigt: Makros, heute = tagStr(new Date())): Promise<void> {
  const a = await ladeAnpassung(heute)
  if (!a?.pruefung.nachher || a.pruefung.nachher.kcal !== gezeigt.kcal) throw new AppFehler('Der Vorschlag hat sich inzwischen geändert. Bitte sieh ihn dir noch einmal an.')
  const { nachher, richtung, gruende, quellen } = a.pruefung
  await db.transaction('rw', db.recommendations, db.nutrition_goals, async () => {
    await db.recommendations.add({ ...basis(), art: 'kalorien', tag: heute, richtung: richtung!, vorher: a.ziele, nachher, begruendung: gruende, quellen, status: angenommen ? 'angenommen' : 'abgelehnt' })
    if (angenommen) await db.nutrition_goals.toCollection().modify({ eigeneZiele: nachher, updatedAt: jetzt() })
  })
  if (angenommen) await aktualisiereHeute(nachher)
}
export interface ZielAbschnitt { von: string; bis: string; ziele: Makros }
/** Welche Ziele wann galten, neueste zuerst. Grundlage sind Tage mit Einträgen. */
export async function ladeZielverlauf(): Promise<ZielAbschnitt[]> {
  const out: ZielAbschnitt[] = []
  for (const t of await db.daily_nutrition.orderBy('tag').toArray()) {
    const l = out.at(-1)
    if (l && (['kcal', 'protein', 'kh', 'fett'] as const).every((k) => l.ziele[k] === t.ziele[k])) l.bis = t.tag
    else out.push({ von: t.tag, bis: t.tag, ziele: t.ziele })
  }
  return out.reverse()
}
