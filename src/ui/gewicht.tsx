// Gewicht und Körperfett eintragen, dazu die beiden Dashboard-Karten.
import { Plus, Scale, Trash2, TrendingUp } from 'lucide-react'
import { useState } from 'react'
import { UEBUNG } from '../data/uebungen'
import { ladeGewichte, ladeKoerperfett, ladeTrainingsdaten, loescheGewicht, loescheKoerperfett, speichereGewicht, speichereKoerperfett } from '../db/fortschritt'
import { useLiveQuery } from '../db/live'
import { ladeProfil } from '../db/repo'
import { hauptuebung, uebungsVerlauf, wochenWerte } from '../domain/auswertung'
import { plusTage, tagAnzeige, tagStr } from '../domain/datum'
import { diffText, kgText, schnitt7, wochenDiff } from '../domain/gewicht'
import { ganzzahl } from '../domain/naehrwerte'
import { Chip, eingabeStil, gehe, IconKreis, Karte, Knopf, melde, Sheet, Stepper, tue, ZeilenKarte } from './kit'

/** Ab dieser Abweichung zum letzten Eintrag fragt die App nach */
const AUFFAELLIG = 4
export const tagName = (t: string, heute: string) => (t === heute ? 'Heute' : t === plusTage(heute, -1) ? 'Gestern' : tagAnzeige(t))

/** Ein Wert für einen Tag. Vorbelegt mit dem letzten Eintrag, damit meist zwei Tipper reichen. */
export function KoerperSheet({ art, tag: start, onClose }: { art: 'gewicht' | 'fett'; tag?: string; onClose: () => void }) {
  const heute = tagStr(new Date()), gestern = plusTage(heute, -1)
  const [tag, setTag] = useState(start ?? heute)
  const [neu, setNeu] = useState<{ tag: string; wert: number } | null>(null)
  const kgArt = art === 'gewicht'
  const d = useLiveQuery(async () => {
    const p = (await ladeProfil())?.profil
    return { werte: kgArt ? (await ladeGewichte()).map((x) => ({ tag: x.tag, wert: x.kg })) : (await ladeKoerperfett()).map((x) => ({ tag: x.tag, wert: x.prozent })), profil: kgArt ? p?.gewichtKg : p?.koerperfett }
  })
  if (!d) return null
  const da = d.werte.find((x) => x.tag === tag)
  const davor = d.werte.filter((x) => x.tag < tag).at(-1)
  const vor = da?.wert ?? davor?.wert ?? d.werte[0]?.wert ?? d.profil ?? (kgArt ? 75 : 20)
  const wert = neu?.tag === tag ? neu.wert : vor
  const frage = kgArt && davor && Math.abs(wert - davor.wert) > AUFFAELLIG
  const speichern = () => void tue(async () => { await (kgArt ? speichereGewicht : speichereKoerperfett)(tag, wert); melde(`${kgText(wert)} ${kgArt ? 'kg' : '%'} gespeichert.`); onClose() })
  return (
    <Sheet titel={kgArt ? 'Gewicht eintragen' : 'Körperfett schätzen'} onClose={onClose}>
      <div><p className="text-center text-grau">{kgArt ? 'Gewicht in kg' : 'Körperfett in %'}</p><Stepper key={`${tag}${da?.wert}`} gross label={kgArt ? 'Körpergewicht' : 'Körperfett'} wert={vor} stufe={kgArt ? 0.1 : 0.5} min={kgArt ? 35 : 3} max={kgArt ? 300 : 65} onChange={(w) => setNeu({ tag, wert: Math.round(w * 10) / 10 })} /></div>
      <p className="-mt-2 text-center text-[0.95rem] text-grau">{da ? 'Für diesen Tag gibt es schon einen Eintrag. Speichern ersetzt ihn.' : davor ? `Zuletzt ${kgText(davor.wert)} ${kgArt ? 'kg' : '%'}, ${tagName(davor.tag, heute)}` : kgArt ? 'Am besten morgens nach dem Aufstehen, vor dem Frühstück.' : 'Deine eigene Schätzung. Die App berechnet hier nichts.'}</p>
      <div className="flex flex-wrap items-center justify-center gap-2">
        <Chip an={tag === heute} onClick={() => setTag(heute)}>Heute</Chip><Chip an={tag === gestern} onClick={() => setTag(gestern)}>Gestern</Chip>
        <label className="flex min-h-11 items-center gap-2"><span className="sr-only">Anderer Tag</span><input type="date" aria-label="Anderer Tag" value={tag} max={heute} onChange={(e) => e.target.value && e.target.value <= heute && setTag(e.target.value)} className={`${eingabeStil} !w-auto`} /></label>
      </div>
      {frage && <p role="alert" className="text-bernstein">Das sind {kgText(Math.abs(wert - davor.wert))} kg {wert > davor.wert ? 'mehr' : 'weniger'} als beim letzten Eintrag. Stimmt das?</p>}
      <Knopf onClick={speichern}>{frage ? 'Ja, speichern' : 'Speichern'}</Knopf>
      {da && <Knopf art="gefahr" icon={Trash2} onClick={() => void tue(async () => { await (kgArt ? loescheGewicht : loescheKoerperfett)(tag); melde('Eintrag gelöscht.'); onClose() })}>Eintrag löschen</Knopf>}
    </Sheet>
  )
}

export function GewichtKarte() {
  const [offen, setOffen] = useState(false)
  const w = useLiveQuery(ladeGewichte)
  if (!w) return null
  const heute = tagStr(new Date()), l = w.at(-1), s = schnitt7(w, heute), diff = wochenDiff(w, heute)
  return <>
    <Karte className="!p-0">
      <div className="flex items-center gap-2 pr-3">
        <button onClick={() => (l ? gehe('fortschritt/koerper') : setOffen(true))} className="flex min-h-19 min-w-0 flex-1 items-center gap-3 py-3 pl-4 text-left">
          <IconKreis icon={Scale} />
          <span className="min-w-0 flex-1"><span className="block text-[0.9rem] text-grau">Körpergewicht{l && ` · ${tagName(l.tag, heute)}`}</span><span className="block text-lg font-semibold leading-snug">{l ? `${kgText(l.kg)} kg` : 'Noch kein Eintrag'}</span>
            <span className="block text-[0.95rem] text-grau">{s !== null ? `7-Tage-Schnitt ${kgText(s)} kg${diff !== null ? ` (${diffText(diff)})` : ''}` : l ? 'Schnitt ab drei Einträgen in einer Woche' : 'Einmal am Tag wiegen genügt'}</span></span>
        </button>
        <button aria-label="Gewicht eintragen" onClick={() => setOffen(true)} className="grid size-12 shrink-0 place-items-center rounded-full bg-akzent/15 text-akzent"><Plus size={24} /></button>
      </div>
    </Karte>
    {offen && <KoerperSheet art="gewicht" onClose={() => setOffen(false)} />}
  </>
}

/** Kraft der Hauptübung in den letzten vier Wochen, sonst das Volumen der Woche. zeigeLeer: Platzhalter beim Bearbeiten. */
export function FortschrittKarte({ zeigeLeer }: { zeigeLeer: boolean }) {
  const ts = useLiveQuery(ladeTrainingsdaten)
  if (!ts) return null
  const heute = tagStr(new Date())
  if (!ts.length) return zeigeLeer ? <ZeilenKarte icon={TrendingUp} ober="Trainingsfortschritt" titel="Noch keine Daten" text="Erscheint nach deinem ersten Training" /> : null
  const id = hauptuebung(ts.filter((t) => t.tag >= plusTage(heute, -55)), (x) => !!UEBUNG[x]?.mehrgelenkig)
  const p = id ? uebungsVerlauf(ts, id).filter((x) => x.e1rm && !x.deload && x.tag >= plusTage(heute, -55)) : []
  const woche = wochenWerte(ts, heute, heute)[0]
  const vol = `Diese Woche ${ganzzahl(woche.volumen)} kg bewegt`
  const diff = p.length > 1 ? p.at(-1)!.e1rm! - p[0].e1rm! : null
  return <ZeilenKarte icon={TrendingUp} ober={p.length ? `${ts.flatMap((t) => t.uebungen).findLast((u) => u.uebungId === id)!.name}` : 'Trainingsfortschritt'} onClick={() => gehe('fortschritt/training')}
    titel={p.length ? `${kgText(p.at(-1)!.e1rm!)} kg geschätztes 1RM` : vol}
    text={p.length ? <>{diff !== null && <span className={diff > 0 ? 'block text-gruen' : 'block'}>{diffText(diff)} kg seit {tagAnzeige(p[0].tag)}</span>}{vol}</> : `${woche.trainings} ${woche.trainings === 1 ? 'Training' : 'Trainings'} diese Woche`} />
}
