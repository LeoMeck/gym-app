// Lesen und Schreiben der Körpermaße (v4).
import { tagStr } from '../domain/datum'
import { UMFAENGE, UMFANG_GRENZEN, type MassRow, type UmfangWerte } from '../domain/koerperwerte'
import { basis, db } from './db'
import { AppFehler } from './repo'
import { umfangCm } from './schema'

export const ladeMasse = async (): Promise<MassRow[]> => db.body_measurements.orderBy('tag').toArray()

/** Ein Eintrag je Tag; ein zweiter Eintrag am selben Tag ersetzt den ersten. Leere Felder bleiben leer. */
export async function speichereMasse(tag: string, werte: UmfangWerte): Promise<void> {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(tag) || tag > tagStr(new Date())) throw new AppFehler('Bitte wähle einen Tag, der nicht in der Zukunft liegt.')
  if (UMFAENGE.every((u) => werte[u] === null)) throw new AppFehler('Trag mindestens einen Wert ein.')
  for (const u of UMFAENGE) {
    const w = werte[u]
    if (w !== null && !umfangCm.safeParse(w).success) throw new AppFehler(`Umfänge müssen zwischen ${UMFANG_GRENZEN.min} und ${UMFANG_GRENZEN.max} cm liegen.`)
  }
  const id = `mass-${tag}`, alt = await db.body_measurements.get(id)
  const gerundet = Object.fromEntries(UMFAENGE.map((u) => [u, werte[u] === null ? null : Math.round(werte[u]! * 10) / 10])) as UmfangWerte
  await db.body_measurements.put({ ...basis(id), ...(alt ? { createdAt: alt.createdAt } : {}), tag, ...gerundet })
}
export const loescheMasse = (tag: string): Promise<void> => db.body_measurements.delete(`mass-${tag}`)
