// Coach (v4): Hinweise aus den Daten ableiten, speichern, annehmen oder ablehnen.
import { UEBUNG } from '../data/uebungen'
import { coachHinweise, nochRuhig, RANG, type Aktion, type CoachRow } from '../domain/coach'
import { montag, tagStr } from '../domain/datum'
import { muskelStand, muskelWochen } from '../domain/heatmap'
import { wochenZiel, type EntwurfTag } from '../domain/planer'
import { mitCoach, type MuskelAlle } from '../domain/types'
import { basis, db, jetzt } from './db'
import { ladeTrainingsdaten } from './fortschritt'
import { aktiverPlan, AppFehler, ladeBlock, ladeEinstellungen, ladeProfil, planEingabe, speicherePlan, type PlanVoll } from './repo'

async function eingabe(heute: Date) {
  const tag = tagStr(heute)
  const [trainings, p, plan] = await Promise.all([ladeTrainingsdaten(), ladeProfil(), aktiverPlan()])
  if (!p) return null
  const bereiche = wochenZiel(planEingabe(p), plan?.tage.length ?? p.profil.tageProWoche)
  const stand = Object.fromEntries(muskelStand(muskelWochen(trainings, tag, 8), tag, bereiche).map((s) => [s.muskel, s])) as Record<MuskelAlle, ReturnType<typeof muskelStand>[number]>
  return {
    heute: tag, trainings, stand, bereiche, block: plan ? await ladeBlock(plan.plan, heute) : null, deloadAn: p.profil.deload !== false,
    verletzungen: p.profil.verletzungen, gemieden: p.profil.gemieden,
    plan: plan ? { tage: plan.tage.map((t) => ({ name: t.name, uebungen: t.uebungen.map((u) => ({ uebungId: u.uebungId, saetze: u.saetze })) })) } : null,
  }
}

/** Gleicht die gespeicherten offenen Hinweise mit den aktuellen Daten ab. Beantwortete bleiben als Verlauf erhalten. */
export async function pruefeCoach(heute = new Date()): Promise<void> {
  if (!mitCoach((await ladeEinstellungen()).nutzung)) return
  const e = await eingabe(heute)
  if (!e) return
  const neu = coachHinweise(e)
  await db.transaction('rw', db.coach_hints, async () => {
    const alle = await db.coach_hints.toArray()
    const offen = new Map(alle.filter((h) => h.status === 'offen').map((h) => [h.schluessel, h]))
    const gueltig = neu.filter((h) => !nochRuhig(h.schluessel, alle, e.heute))
    for (const h of gueltig) {
      const alt = offen.get(h.schluessel)
      if (alt && JSON.stringify({ ...alt, ...h }) === JSON.stringify(alt)) continue
      await db.coach_hints.put({ ...basis(alt?.id), ...(alt ? { createdAt: alt.createdAt, tag: alt.tag } : { tag: e.heute }), ...h, status: 'offen', beantwortetAt: null })
    }
    // Was nicht mehr zutrifft, verschwindet, solange es nicht beantwortet wurde
    const bleibt = new Set(gueltig.map((h) => h.schluessel))
    await db.coach_hints.bulkDelete([...offen.values()].filter((h) => !bleibt.has(h.schluessel)).map((h) => h.id))
  })
}

const sortiert = (xs: CoachRow[]) => xs.sort((a, b) => RANG[a.regel] - RANG[b.regel] || b.createdAt.localeCompare(a.createdAt))
export async function ladeOffeneHinweise(): Promise<CoachRow[]> {
  if (!mitCoach((await ladeEinstellungen()).nutzung)) return []
  return sortiert(await db.coach_hints.where('status').equals('offen').toArray())
}
export const ladeBeantwortete = async (): Promise<CoachRow[]> => (await db.coach_hints.filter((h) => h.status !== 'offen').toArray()).sort((a, b) => (b.beantwortetAt ?? '').localeCompare(a.beantwortetAt ?? ''))
export const ladeHinweis = async (id: string): Promise<CoachRow | null> => (await db.coach_hints.get(id)) ?? null

/** Der aktive Plan als Entwurf, um daraus eine neue Version zu speichern */
const alsEntwurf = (p: PlanVoll): EntwurfTag[] => p.tage.map((t) => ({ name: t.name, muskeln: t.muskeln, uebungen: t.uebungen.map(({ uebungId, saetze, wdhMin, wdhMax, rir, pauseSek }) => ({ uebungId, saetze, wdhMin, wdhMax, rir, pauseSek })) }))
const GEAENDERT = 'Dein Plan hat sich seit diesem Hinweis geändert. Die App prüft ihn neu, öffne die Übersicht gleich noch einmal.'

/** Wendet eine Aktion auf den aktiven Plan an. Es entsteht eine neue Planversion; alte Trainings bleiben unverändert. */
async function wendeAn(a: Aktion, heute: Date): Promise<void> {
  const [plan, p] = await Promise.all([aktiverPlan(), ladeProfil()])
  if (!plan || !p) throw new AppFehler('Es gibt keinen aktiven Plan.')
  if (a.art === 'deload') {
    const mo = montag(heute)
    await db.plans.update(plan.plan.id, { deloadSofort: [...new Set([...(plan.plan.deloadSofort ?? []), mo])], updatedAt: jetzt() })
    return
  }
  const tage = alsEntwurf(plan)
  if (a.art === 'saetze') {
    for (const x of a.aenderungen) {
      const u = tage.find((t) => t.name === x.tagName)?.uebungen.find((y) => y.uebungId === x.uebungId && y.saetze === x.von)
      if (!u) throw new AppFehler(GEAENDERT)
      u.saetze = x.nach
    }
  } else {
    const neu = UEBUNG[a.neuId]
    if (!neu || !tage.some((t) => t.uebungen.some((u) => u.uebungId === a.uebungId))) throw new AppFehler(GEAENDERT)
    for (const t of tage) {
      if (t.uebungen.some((u) => u.uebungId === a.neuId)) { t.uebungen = t.uebungen.filter((u) => u.uebungId !== a.uebungId); continue }
      t.uebungen = t.uebungen.map((u) => (u.uebungId !== a.uebungId ? u : neu.zeit !== UEBUNG[a.uebungId]?.zeit ? { ...neu.standard, saetze: u.saetze, uebungId: a.neuId } : { ...u, uebungId: a.neuId }))
    }
  }
  await speicherePlan({ name: plan.plan.name, splitId: plan.plan.splitId, tage, level: p.profil.level }, plan.plan, heute)
}

/** Annehmen ändert den Plan (nach Bestätigung in der Oberfläche), Ablehnen nur den Status. */
export async function beantworteHinweis(id: string, annehmen: boolean, heute = new Date()): Promise<void> {
  const h = await db.coach_hints.get(id)
  if (!h || h.status !== 'offen') throw new AppFehler('Dieser Hinweis ist nicht mehr aktuell.')
  await db.transaction('rw', [db.coach_hints, db.plans, db.plan_days, db.plan_exercises, db.profile, db.goals, db.sessions], async () => {
    if (annehmen && h.aktion) await wendeAn(h.aktion, heute)
    await db.coach_hints.update(id, { status: annehmen ? 'angenommen' : 'abgelehnt', beantwortetAt: heute.toISOString(), updatedAt: jetzt() })
  })
}
