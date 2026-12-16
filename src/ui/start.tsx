import { useState, type ReactNode } from 'react'
import { starteTraining, type PlanVoll } from '../db/repo'
import { tagStr } from '../domain/datum'
import type { Session } from '../domain/types'
import { Bestaetigung, gehe, tue } from './kit'

/** Startet ein Training. Wurde heute schon eins beendet, fragt die App vorher nach. */
export function useTrainingStart(fertig: Session[]): [starte: (plan: PlanVoll, tag: number) => void, dialog: ReactNode] {
  const [frage, setFrage] = useState<{ plan: PlanVoll; tag: number; name: string } | null>(null)
  const los = (plan: PlanVoll, tag: number) => void tue(async () => { await starteTraining(plan, tag); gehe('live') })
  const starte = (plan: PlanVoll, tag: number) => {
    const heute = tagStr(new Date())
    const schon = fertig.find((s) => tagStr(new Date(s.startedAt)) === heute)
    if (schon) setFrage({ plan, tag, name: schon.tagName }); else los(plan, tag)
  }
  return [starte, frage && <Bestaetigung titel="Heute schon trainiert" text={`Du hast heute „${frage.name}“ beendet. Möchtest du trotzdem „${frage.plan.tage[frage.tag].name}“ starten?`} ja="Trotzdem starten" onJa={() => los(frage.plan, frage.tag)} onClose={() => setFrage(null)} />]
}
