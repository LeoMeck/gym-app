// Alle Lese- und Schreibvorgänge der App. Jede Änderung wird sofort gespeichert.
import { STANDARD_GERAETE } from '../data/geraete'
import { UEBUNG } from '../data/uebungen'
import { montag } from '../domain/datum'
import { blockInfo, deloadVorgabe, type BlockInfo } from '../domain/deload'
import { DELOAD_NACH_WOCHEN, type EntwurfTag, type PlanEingabe } from '../domain/planer'
import { empfehle, vergleiche, volumen, type Leistung, type Trend } from '../domain/progression'
import { neueRekorde } from '../domain/rekorde'
import { rm10, type Rm10 } from '../domain/rm'
import {
  ZIELE, type DeloadAnpassung, type Einstellungen, type Level, type Plan, type PlanTag, type PlanUebung, type Profil, type ProfilDaten, type Rekord, type RekordTyp, type Session, type SessionSatz, type SessionUebung, type Vorgabe, type Ziel,
} from '../domain/types'
import { basis, db, jetzt, setzeMeta } from './db'
import { planUebungWerte, profilDaten, satzWerte } from './schema'

/** Fehler mit Text, der so angezeigt werden darf. */
export class AppFehler extends Error {}

// ---------- Profil, Ziele, Geräte, Einstellungen ----------
export const PROFIL_ID = 'profil'
export const STANDARD_EINSTELLUNGEN = { pausentimer: false, timerAutostart: true, timerTon: true, timerVibration: true }

export async function speichereProfil(daten: ProfilDaten, ziele: Ziel[], geraete: string[]): Promise<void> {
  const ok = profilDaten.safeParse(daten)
  if (!ok.success) throw new AppFehler(`Bitte prüfe deine Angaben: ${ok.error.issues[0].path.join(' ')}`)
  await db.transaction('rw', db.profile, db.goals, db.user_equipment, async () => {
    const alt = await db.profile.get(PROFIL_ID)
    await db.profile.put({ ...(ok.data as ProfilDaten), ...basis(PROFIL_ID), ...(alt ? { createdAt: alt.createdAt } : {}) })
    const alteZiele = await db.goals.toArray()
    for (const z of new Set([...alteZiele.map((x) => x.ziel), ...ziele])) {
      const a = alteZiele.find((x) => x.ziel === z)
      const aktiv = ziele.includes(z)
      if (!a || a.aktiv !== aktiv) await db.goals.put({ ...basis(`ziel-${z}`), ...(a ? { createdAt: a.createdAt } : {}), ziel: z, aktiv })
    }
    const alteG = await db.user_equipment.toArray()
    for (const g of new Set([...alteG.map((x) => x.geraetId), ...geraete])) {
      const a = alteG.find((x) => x.geraetId === g)
      const vorhanden = geraete.includes(g)
      if (!a || a.vorhanden !== vorhanden) await db.user_equipment.put({ ...basis(`geraet-${g}`), ...(a ? { createdAt: a.createdAt } : {}), geraetId: g, vorhanden })
    }
  })
}

export interface ProfilVoll { profil: Profil; ziele: Ziel[]; geraete: string[] }
export async function ladeProfil(): Promise<ProfilVoll | null> {
  const profil = await db.profile.get(PROFIL_ID)
  if (!profil) return null
  const g = await db.user_equipment.toArray()
  return {
    profil,
    ziele: (await db.goals.toArray()).filter((z) => z.aktiv).map((z) => z.ziel).sort((a, b) => ZIELE.indexOf(a) - ZIELE.indexOf(b)),
    geraete: g.length ? g.filter((x) => x.vorhanden).map((x) => x.geraetId) : STANDARD_GERAETE,
  }
}
export const planEingabe = ({ profil: p, ziele, geraete }: { profil: ProfilDaten; ziele: Ziel[]; geraete: string[] }): PlanEingabe => ({
  level: p.level, ziele, minuten: p.minutenProEinheit, geraete, prioritaeten: p.prioritaeten, verletzungen: p.verletzungen,
  gemieden: p.gemieden, bevorzugt: p.bevorzugt, erfahrungMaschinen: p.erfahrungMaschinen, erfahrungFrei: p.erfahrungFrei,
})

export async function ladeEinstellungen(): Promise<Einstellungen> {
  return { ...basis('einstellungen'), ...STANDARD_EINSTELLUNGEN, ...(await db.settings.get('einstellungen')) }
}
export async function aendereEinstellungen(x: Partial<typeof STANDARD_EINSTELLUNGEN>): Promise<void> {
  await db.transaction('rw', db.settings, async () => { await db.settings.put({ ...(await ladeEinstellungen()), ...x, updatedAt: jetzt() }) })
}
export async function ladeStufe(uebungId: string): Promise<number> {
  return (await db.exercise_settings.get(`stufe-${uebungId}`))?.stufe ?? UEBUNG[uebungId]?.stufe ?? 2.5
}
export async function setzeStufe(uebungId: string, stufe: number): Promise<void> {
  if (!(stufe >= 0.25 && stufe <= 50)) throw new AppFehler('Die Gewichtsstufe muss zwischen 0,25 und 50 kg liegen.')
  await db.exercise_settings.put({ ...basis(`stufe-${uebungId}`), uebungId, stufe })
}

// ---------- Plan ----------
export interface PlanVoll { plan: Plan; tage: (PlanTag & { uebungen: PlanUebung[] })[] }

export async function ladePlan(id: string): Promise<PlanVoll | null> {
  const plan = await db.plans.get(id)
  if (!plan) return null
  const tage = (await db.plan_days.where('planId').equals(id).toArray()).sort((a, b) => a.reihenfolge - b.reihenfolge)
  const ue = (await db.plan_exercises.where('planId').equals(id).toArray()).sort((a, b) => a.reihenfolge - b.reihenfolge)
  return { plan, tage: tage.map((t) => ({ ...t, uebungen: ue.filter((u) => u.planTagId === t.id) })) }
}
export async function aktiverPlan(): Promise<PlanVoll | null> {
  const p = (await db.plans.where('status').equals('aktiv').toArray()).sort((a, b) => b.createdAt.localeCompare(a.createdAt))[0]
  return p ? ladePlan(p.id) : null
}

/** Legt einen neuen Plan oder eine neue Version an. Alte Versionen bleiben unverändert im Archiv. */
export async function speicherePlan(
  p: { name: string; splitId: string; tage: EntwurfTag[]; level: Level }, vorgaenger: Plan | null = null, heute = new Date(),
): Promise<string> {
  if (!p.tage.length || p.tage.some((t) => !t.uebungen.length)) throw new AppFehler('Jeder Trainingstag braucht mindestens eine Übung.')
  for (const t of p.tage) for (const u of t.uebungen) {
    const ok = planUebungWerte.safeParse(u)
    if (!ok.success) throw new AppFehler(`${UEBUNG[u.uebungId]?.name ?? 'Übung'}: ${ok.error.issues[0].message}`)
  }
  const b = basis()
  const plan: Plan = {
    ...b, gruppeId: vorgaenger?.gruppeId ?? b.id, version: (vorgaenger?.version ?? 0) + 1, name: p.name, splitId: p.splitId, status: 'aktiv',
    blockStart: vorgaenger?.blockStart ?? montag(heute), aufbauWochen: vorgaenger?.aufbauWochen ?? DELOAD_NACH_WOCHEN[p.level], deloadAnpassung: vorgaenger?.deloadAnpassung ?? {},
  }
  await db.transaction('rw', db.plans, db.plan_days, db.plan_exercises, async () => {
    await db.plans.where('status').equals('aktiv').modify({ status: 'archiviert', updatedAt: b.createdAt })
    await db.plans.add(plan)
    for (const [i, t] of p.tage.entries()) {
      const tag: PlanTag = { ...basis(), planId: plan.id, reihenfolge: i, name: t.name.trim() || `Tag ${i + 1}`, muskeln: t.muskeln }
      await db.plan_days.add(tag)
      await db.plan_exercises.bulkAdd(t.uebungen.map((u, j): PlanUebung => ({
        ...basis(), planId: plan.id, planTagId: tag.id, reihenfolge: j, uebungId: u.uebungId, saetze: u.saetze, wdhMin: u.wdhMin, wdhMax: u.wdhMax, rir: u.rir, pauseSek: u.pauseSek,
      })))
    }
  })
  return plan.id
}

export async function passeDeloadAn(planId: string, deloadMontag: string, art: DeloadAnpassung | null): Promise<void> {
  await db.transaction('rw', db.plans, async () => {
    const p = await db.plans.get(planId)
    if (!p) return
    const deloadAnpassung = { ...p.deloadAnpassung }
    if (art) deloadAnpassung[deloadMontag] = art
    else delete deloadAnpassung[deloadMontag]
    await db.plans.put({ ...p, deloadAnpassung, updatedAt: jetzt() })
  })
}

export async function fertigeSessions(): Promise<Session[]> {
  return (await db.sessions.where('status').equals('fertig').toArray()).sort((a, b) => b.startedAt.localeCompare(a.startedAt))
}
export async function ladeBlock(plan: Plan, heute = new Date()): Promise<BlockInfo> {
  return blockInfo(plan, (await fertigeSessions()).map((s) => new Date(s.startedAt)), heute)
}
/** Der Tag nach dem zuletzt beendeten Training dieses Plans. */
export async function naechsterTagIndex(p: PlanVoll): Promise<number> {
  const letzte = (await fertigeSessions()).find((s) => s.planGruppeId === p.plan.gruppeId)
  return letzte ? (letzte.tagIndex + 1) % p.tage.length : 0
}

// ---------- Verlauf ----------
export interface VerlaufEintrag extends Leistung { session: Session; uebung: SessionUebung; saetze: SessionSatz[] }
/** Beendete Trainings einer Übung mit erledigten Sätzen, neuestes zuerst. */
export async function ladeVerlauf(uebungId: string, ohneSession?: string): Promise<VerlaufEintrag[]> {
  const ue = await db.session_exercises.where('uebungId').equals(uebungId).toArray()
  const saetze = await db.session_sets.where('uebungId').equals(uebungId).toArray()
  const sessions = new Map((await db.sessions.bulkGet([...new Set(ue.map((u) => u.sessionId))])).filter((s) => !!s).map((s) => [s.id, s]))
  return ue.flatMap((u) => {
    const session = sessions.get(u.sessionId)
    const xs = saetze.filter((s) => s.sessionUebungId === u.id && s.fertig).sort((a, b) => a.reihenfolge - b.reihenfolge)
    if (!session || session.status !== 'fertig' || session.id === ohneSession || !xs.length) return []
    return [{ session, uebung: u, saetze: xs, deload: session.deload, technik: u.technik }]
  }).sort((a, b) => b.session.startedAt.localeCompare(a.session.startedAt))
}

/** Geschätztes 10RM aus allen beendeten Trainings. Nicht für Zeitübungen und Übungen mit dem eigenen Körpergewicht. */
export const kannRm10 = (uebungId: string): boolean => !!UEBUNG[uebungId] && !UEBUNG[uebungId].zeit && UEBUNG[uebungId].art !== 'koerper'
export const ladeRm10 = async (uebungId: string, heute = new Date()): Promise<Rm10 | null> =>
  kannRm10(uebungId) ? rm10((await ladeVerlauf(uebungId)).map((v) => ({ ...v, datum: v.session.startedAt })), heute) : null

// ---------- Live-Training ----------
export async function laufendeSession(): Promise<Session | null> {
  return (await db.sessions.where('status').equals('laufend').toArray()).sort((a, b) => b.startedAt.localeCompare(a.startedAt))[0] ?? null
}

async function baueUebung(sessionId: string, reihenfolge: number, uebungId: string, ziel: Vorgabe, opt: { deload: boolean; deloadNaechsteWoche: boolean; ersetztName?: string }) {
  const u = UEBUNG[uebungId]
  const stufe = await ladeStufe(uebungId)
  const e = empfehle(await ladeVerlauf(uebungId, sessionId), ziel, stufe, { ...opt, zeit: u.zeit })
  const uebung: SessionUebung = {
    ...basis(), sessionId, reihenfolge, uebungId, name: u.name, primaer: u.primaer, sekundaer: u.sekundaer, ziel, stufe, zeit: u.zeit,
    status: 'offen', ersetztName: opt.ersetztName ?? null, notiz: '', technik: null, vorschlagKg: e.vorschlagKg, hinweis: e.grund,
  }
  const saetze = e.wdh.map((wdh, i): SessionSatz => ({
    ...basis(), sessionId, sessionUebungId: uebung.id, uebungId, reihenfolge: i, gewicht: e.gewicht ?? 0, wdh, rir: null, fertig: false, fertigAt: null,
  }))
  return { uebung, saetze }
}

export async function starteTraining(p: PlanVoll, tagIndex: number, heute = new Date()): Promise<string> {
  const tag = p.tage[tagIndex]
  if (!tag) throw new AppFehler('Dieser Trainingstag existiert nicht mehr.')
  const block = await ladeBlock(p.plan, heute)
  const deload = block.phase === 'deload'
  return db.transaction('rw', [db.sessions, db.session_exercises, db.session_sets, db.exercise_settings], async () => {
    if (await laufendeSession()) throw new AppFehler('Es läuft schon ein Training. Beende es zuerst.')
    const s: Session = {
      ...basis(), planId: p.plan.id, planGruppeId: p.plan.gruppeId, planVersion: p.plan.version, planName: p.plan.name, tagIndex, tagName: tag.name,
      status: 'laufend', startedAt: heute.toISOString(), finishedAt: null, pausiertSeit: null, pausiertMs: 0, deload, aktuelleUebung: 0,
    }
    await db.sessions.add(s)
    for (const [i, u] of tag.uebungen.entries()) {
      const v: Vorgabe = { saetze: u.saetze, wdhMin: u.wdhMin, wdhMax: u.wdhMax, rir: u.rir, pauseSek: u.pauseSek }
      const x = await baueUebung(s.id, i, u.uebungId, deload ? deloadVorgabe(v) : v, { deload, deloadNaechsteWoche: block.wochenBisDeload === 1 })
      await db.session_exercises.add(x.uebung)
      await db.session_sets.bulkAdd(x.saetze)
    }
    return s.id
  })
}

export interface SessionVoll { session: Session; uebungen: (SessionUebung & { saetze: SessionSatz[] })[] }
export async function ladeSession(id: string): Promise<SessionVoll | null> {
  const session = await db.sessions.get(id)
  if (!session) return null
  const saetze = (await db.session_sets.where('sessionId').equals(id).toArray()).sort((a, b) => a.reihenfolge - b.reihenfolge)
  const ue = (await db.session_exercises.where('sessionId').equals(id).toArray()).sort((a, b) => a.reihenfolge - b.reihenfolge)
  return { session, uebungen: ue.map((u) => ({ ...u, saetze: saetze.filter((s) => s.sessionUebungId === u.id) })) }
}

async function aendere<T extends { updatedAt: string }>(t: { update(id: string, x: Partial<T>): PromiseLike<number> }, id: string, x: Partial<T>) {
  if (!(await t.update(id, { ...x, updatedAt: jetzt() }))) throw new AppFehler('Der Eintrag wurde nicht gefunden. Bitte lade die App neu.')
}

export type SatzWerte = Pick<SessionSatz, 'gewicht' | 'wdh' | 'rir'>
/** Ändert einen Satz. Folgesätze, die noch offen sind und gleich vorbelegt waren, übernehmen Gewicht und Wiederholungen. */
export async function aendereSatz(id: string, x: Partial<SatzWerte>): Promise<void> {
  await db.transaction('rw', db.session_sets, async () => {
    const s = await db.session_sets.get(id)
    if (!s) throw new AppFehler('Der Satz wurde nicht gefunden. Bitte lade die App neu.')
    const ok = satzWerte.safeParse({ gewicht: s.gewicht, wdh: s.wdh, rir: s.rir, ...x })
    if (!ok.success) throw new AppFehler('Dieser Wert ist nicht möglich. Das Gewicht muss zwischen 0 und 600 kg liegen.')
    await db.session_sets.update(id, { ...x, updatedAt: jetzt() })
    if (s.fertig) return
    const folgende = () => db.session_sets.where('sessionUebungId').equals(s.sessionUebungId).filter((f) => !f.fertig && f.reihenfolge > s.reihenfolge)
    for (const feld of ['gewicht', 'wdh'] as const) {
      const wert = x[feld]
      if (wert !== undefined && wert !== s[feld]) await folgende().and((f) => f[feld] === s[feld]).modify({ [feld]: wert, updatedAt: jetzt() })
    }
  })
}
export async function setzeFertig(id: string, fertig: boolean): Promise<void> {
  const s = await db.session_sets.get(id)
  if (fertig && s && s.wdh < 1) throw new AppFehler('Trag mindestens eine Wiederholung ein.')
  await aendere<SessionSatz>(db.session_sets, id, { fertig, fertigAt: fertig ? jetzt() : null })
}
export async function ergaenzeSatz(sessionUebungId: string): Promise<void> {
  await db.transaction('rw', db.session_exercises, db.session_sets, async () => {
    const u = await db.session_exercises.get(sessionUebungId)
    if (!u) return
    const xs = (await db.session_sets.where('sessionUebungId').equals(u.id).toArray()).sort((a, b) => a.reihenfolge - b.reihenfolge)
    const l = xs[xs.length - 1]
    await db.session_sets.add({
      ...basis(), sessionId: u.sessionId, sessionUebungId: u.id, uebungId: u.uebungId, reihenfolge: (l?.reihenfolge ?? -1) + 1,
      gewicht: l?.gewicht ?? 0, wdh: l?.wdh ?? u.ziel.wdhMin, rir: null, fertig: false, fertigAt: null,
    })
  })
}
export const entferneSatz = (id: string) => db.session_sets.delete(id)
export const aendereSessionUebung = (id: string, x: Partial<Pick<SessionUebung, 'notiz' | 'technik' | 'status'>>) => aendere<SessionUebung>(db.session_exercises, id, x)
export const setzeAktuelleUebung = (id: string, i: number) => aendere<Session>(db.sessions, id, { aktuelleUebung: i })

export async function beantworteVorschlag(sessionUebungId: string, annehmen: boolean): Promise<void> {
  await db.transaction('rw', db.session_exercises, db.session_sets, async () => {
    const u = await db.session_exercises.get(sessionUebungId)
    if (!u || u.vorschlagKg === null) return
    const gewicht = u.vorschlagKg
    if (annehmen) await db.session_sets.where('sessionUebungId').equals(u.id).filter((s) => !s.fertig).modify({ gewicht, wdh: u.ziel.wdhMin, updatedAt: jetzt() })
    await db.session_exercises.update(u.id, { vorschlagKg: null, updatedAt: jetzt() })
  })
}

/** Tauscht eine Übung. Schon erledigte Sätze der alten Übung bleiben erhalten; die neue kommt dann direkt dahinter. */
export async function tauscheUebung(sessionUebungId: string, neueUebungId: string): Promise<void> {
  await db.transaction('rw', [db.sessions, db.session_exercises, db.session_sets, db.exercise_settings], async () => {
    const alt = await db.session_exercises.get(sessionUebungId)
    if (!alt) return
    const session = (await db.sessions.get(alt.sessionId))!
    const saetze = await db.session_sets.where('sessionUebungId').equals(alt.id).toArray()
    const erledigt = saetze.filter((s) => s.fertig).length
    const u = UEBUNG[neueUebungId]
    const ziel: Vorgabe = u.zeit !== alt.zeit ? { ...u.standard, saetze: alt.ziel.saetze } : { ...alt.ziel }
    ziel.saetze = Math.max(1, ziel.saetze - erledigt)
    const x = await baueUebung(alt.sessionId, erledigt ? alt.reihenfolge + 1 : alt.reihenfolge, neueUebungId, ziel, { deload: session.deload, deloadNaechsteWoche: false, ersetztName: alt.name })
    await db.session_sets.bulkDelete(saetze.filter((s) => !s.fertig).map((s) => s.id))
    if (erledigt) {
      await db.session_exercises.where('sessionId').equals(alt.sessionId).filter((y) => y.reihenfolge > alt.reihenfolge).modify((y) => { y.reihenfolge++ })
      await db.sessions.update(session.id, { aktuelleUebung: alt.reihenfolge + 1, updatedAt: jetzt() })
    } else await db.session_exercises.delete(alt.id)
    await db.session_exercises.add(x.uebung)
    await db.session_sets.bulkAdd(x.saetze)
  })
}

export async function pausiere(id: string): Promise<void> {
  const s = await db.sessions.get(id)
  if (s && !s.pausiertSeit) await aendere<Session>(db.sessions, id, { pausiertSeit: jetzt() })
}
export async function setzeFort(id: string): Promise<void> {
  const s = await db.sessions.get(id)
  if (s?.pausiertSeit) await aendere<Session>(db.sessions, id, { pausiertSeit: null, pausiertMs: s.pausiertMs + Math.max(0, Date.now() - Date.parse(s.pausiertSeit)) })
}
export function dauerMs(s: Session, bis = Date.now()): number {
  const ende = s.finishedAt ? Date.parse(s.finishedAt) : s.pausiertSeit ? Date.parse(s.pausiertSeit) : bis
  return Math.max(0, ende - Date.parse(s.startedAt) - s.pausiertMs)
}

export async function beendeTraining(id: string): Promise<void> {
  await setzeFort(id)
  await db.transaction('rw', db.sessions, db.session_exercises, db.session_sets, db.personal_records, async () => {
    const saetze = await db.session_sets.where('sessionId').equals(id).filter((s) => s.fertig).toArray()
    if (!saetze.length) throw new AppFehler('Noch kein Satz abgehakt. Du kannst das Training verwerfen oder weitermachen.')
    await aendere<Session>(db.sessions, id, { status: 'fertig', finishedAt: jetzt() })
    for (const u of new Set(saetze.map((s) => s.uebungId))) await berechneRekorde(u)
  })
}

/** Löscht ein Training vollständig. Nur nach Bestätigung aufrufen. */
export async function loescheTraining(id: string): Promise<void> {
  await db.transaction('rw', db.sessions, db.session_exercises, db.session_sets, db.personal_records, async () => {
    const ue = await db.session_exercises.where('sessionId').equals(id).toArray()
    await db.session_sets.where('sessionId').equals(id).delete()
    await db.session_exercises.where('sessionId').equals(id).delete()
    await db.personal_records.where('sessionId').equals(id).delete()
    await db.sessions.delete(id)
    for (const u of new Set(ue.map((x) => x.uebungId))) await berechneRekorde(u)
  })
}

/** Baut die Rekorde einer Übung aus allen beendeten Trainings neu auf. Feste IDs verhindern Duplikate. */
export async function berechneRekorde(uebungId: string): Promise<void> {
  const verlauf = (await ladeVerlauf(uebungId)).reverse()
  const stand: Partial<Record<RekordTyp, number>> = {}
  const rows: Rekord[] = []
  for (const v of verlauf) {
    for (const r of neueRekorde(stand, v.saetze, v.uebung.zeit)) {
      stand[r.typ] = r.wert
      const datum = v.session.finishedAt ?? v.session.startedAt
      rows.push({ ...r, id: `${v.uebung.id}-${r.typ}`, createdAt: datum, updatedAt: v.session.updatedAt, uebungId, uebungName: v.uebung.name, sessionId: v.session.id, datum })
    }
  }
  await db.personal_records.where('uebungId').equals(uebungId).delete()
  await db.personal_records.bulkPut(rows)
}

/** Korrigiert einen Satz in einem beendeten Training und rechnet die Rekorde neu. */
export async function korrigiereSatz(id: string, x: SatzWerte): Promise<void> {
  await db.transaction('rw', db.sessions, db.session_exercises, db.session_sets, db.personal_records, async () => {
    await aendereSatz(id, x)
    const s = await db.session_sets.get(id)
    if (s) await berechneRekorde(s.uebungId)
  })
}

// ---------- Auswertung ----------
export interface UebungAuswertung { uebung: SessionUebung & { saetze: SessionSatz[] }; vergleich: { trend: Trend; text: string } | null; rekorde: Rekord[] }
export interface Auswertung {
  session: Session; dauerMin: number; saetze: number; wdh: number; volumen: number; volumenVorher: number | null
  uebungen: UebungAuswertung[]; rekorde: Rekord[]; bewertet: number; besser: number
  /** Übungen, von denen geplante Sätze fehlen. erledigt = 0 heißt ausgelassen. */
  offen: { id: string; name: string; erledigt: number; geplant: number }[]
}
export async function werteAus(id: string): Promise<Auswertung | null> {
  const v = await ladeSession(id)
  if (!v) return null
  const rek = (await db.personal_records.where('sessionId').equals(id).toArray()).filter((r) => !r.ausgangswert)
  const uebungen: UebungAuswertung[] = []
  for (const u of v.uebungen) {
    const saetze = u.saetze.filter((s) => s.fertig)
    if (!saetze.length) continue
    const vorher = (await ladeVerlauf(u.uebungId, id)).find((x) => x.session.startedAt < v.session.startedAt && !x.deload)
    uebungen.push({ uebung: { ...u, saetze }, vergleich: vorher && !v.session.deload ? vergleiche(vorher.saetze, saetze) : null, rekorde: rek.filter((r) => r.uebungId === u.uebungId) })
  }
  const alle = uebungen.flatMap((u) => u.uebung.saetze)
  const gleicherTag = (await fertigeSessions()).find((s) => s.id !== id && s.startedAt < v.session.startedAt && s.planGruppeId === v.session.planGruppeId && s.tagIndex === v.session.tagIndex && !s.deload)
  const vorSaetze = gleicherTag && !v.session.deload ? await db.session_sets.where('sessionId').equals(gleicherTag.id).filter((s) => s.fertig).toArray() : null
  const mitZeit = new Set(v.uebungen.filter((u) => u.zeit).map((u) => u.uebungId))
  const zaehlt = (s: SessionSatz) => !mitZeit.has(s.uebungId)
  return {
    session: v.session, dauerMin: Math.round(dauerMs(v.session) / 6e4), saetze: alle.length, wdh: alle.filter(zaehlt).reduce((n, s) => n + s.wdh, 0),
    volumen: volumen(alle.filter(zaehlt)), volumenVorher: vorSaetze ? volumen(vorSaetze.filter((s) => !UEBUNG[s.uebungId]?.zeit)) : null, uebungen, rekorde: rek,
    offen: v.uebungen.map((u) => ({ id: u.id, name: u.name, erledigt: u.saetze.filter((s) => s.fertig).length, geplant: u.saetze.length })).filter((u) => u.erledigt < u.geplant),
    bewertet: uebungen.filter((u) => u.vergleich).length, besser: uebungen.filter((u) => u.vergleich?.trend === 'besser').length,
  }
}

// ---------- Alles löschen ----------
export async function loescheAlles(): Promise<void> {
  await db.transaction('rw', db.tables, async () => { for (const t of db.tables) if (t.name !== 'equipment' && t.name !== 'exercises') await t.clear() })
  const s = `${db.name}-sicherung`
  await new Promise<void>((ok) => { const r = indexedDB.deleteDatabase(s); r.onsuccess = r.onerror = r.onblocked = () => ok() })
}
export const merkeExport = () => setzeMeta('letzter_export', jetzt())
