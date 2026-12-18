// Muskel-Heatmap (v4): Körper von vorn und hinten, gefärbt nach dokumentierten Sätzen pro Woche.
import { Star } from 'lucide-react'
import { useState } from 'react'
import { ladeTrainingsdaten } from '../db/fortschritt'
import { aktiverPlan, ladeProfil, planEingabe } from '../db/repo'
import { tagAnzeige, plusTage, tagStr } from '../domain/datum'
import { intensitaet, muskelStand, muskelWochen, SCHNITT_WOCHEN, uebungenFuer, GEWICHT_SEKUNDAER, type MuskelStand } from '../domain/heatmap'
import { wochenZiel, type Bereich } from '../domain/planer'
import { MUSKEL_NAME, MUSKELN, type Muskel, type MuskelAlle } from '../domain/types'
import { Balken, zahl } from './diagramm'
import { cx, Karte, Segment, Sheet } from './kit'
import { Koerper, type Aussehen } from './koerper'
import { QuellenLinks } from './uebung'

const WOCHEN = 8

export async function ladeMuskeln(heute = tagStr(new Date())) {
  const [trainings, p, plan] = await Promise.all([ladeTrainingsdaten(), ladeProfil(), aktiverPlan()])
  const bereiche = p ? wochenZiel(planEingabe(p), plan?.tage.length ?? p.profil.tageProWoche) : null
  const wochen = muskelWochen(trainings, heute, WOCHEN)
  return { heute, trainings, wochen, bereiche, stand: Object.fromEntries(muskelStand(wochen, heute, bereiche).map((s) => [s.muskel, s])) as Record<MuskelAlle, MuskelStand> }
}
type Daten = Awaited<ReturnType<typeof ladeMuskeln>>

const BEWERTUNG: Record<MuskelStand['bewertung'], { text: string; klasse: string }> = {
  unter: { text: 'eher zu wenig', klasse: 'text-bernstein' },
  im: { text: 'im Zielbereich', klasse: 'text-text' },
  ueber: { text: 'eher zu viel', klasse: 'text-bernstein' },
  neutral: { text: 'ohne Zielbereich', klasse: 'text-grau' },
  offen: { text: 'noch zu wenig Daten', klasse: 'text-grau' },
}
const bereichText = (b: Bereich) => `${b.min} bis ${b.max}`
const saetze = (n: number) => `${zahl(n, 1)} ${n === 1 ? 'Satz' : 'Sätze'}`

/** Farbe: je mehr Sätze im Verhältnis zum Ziel, desto kräftiger die Akzentfarbe. Rand: unter dem Bereich gestrichelt, darüber durchgezogen. */
function aussehen(s: MuskelStand, wert: number, b: Bereich | null): Aussehen {
  const i = intensitaet(wert, b?.ziel || null)
  const fill = wert > 0 ? `color-mix(in srgb, var(--color-akzent) ${Math.round(25 + 70 * i)}%, var(--koerper-dunkel))` : 'var(--koerper-dunkel)'
  if (s.bewertung === 'unter') return { fill, stroke: 'var(--color-bernstein)', strich: '3 2.5' }
  if (s.bewertung === 'ueber') return { fill, stroke: 'var(--color-bernstein)' }
  return { fill }
}

function MuskelSheet({ d, m, onClose }: { d: Daten; m: MuskelAlle; onClose: () => void }) {
  const s = d.stand[m], b = (MUSKELN as readonly string[]).includes(m) ? d.bereiche?.[m as Muskel] ?? null : null
  const von = d.wochen[0].montag, ue = uebungenFuer(d.trainings, m, plusTage(d.heute, -7 * SCHNITT_WOCHEN), d.heute)
  const satz = s.schnitt === null ? 'Noch keine abgeschlossene Trainingswoche. Nach der ersten Woche siehst du hier den Schnitt.'
    : `Im Schnitt ${saetze(s.schnitt)} pro Woche in ${s.wochen} ${s.wochen === 1 ? 'Woche' : 'Wochen'}, ${s.frequenz ? `${zahl(s.frequenz, 1)}-mal pro Woche als Hauptmuskel` : 'nie als Hauptmuskel'}.`
  return (
    <Sheet titel={MUSKEL_NAME[m]} onClose={onClose}>
      <div className="grid grid-cols-2 gap-3">
        <div className="rounded-2xl bg-karte2 p-3"><p className="text-2xl font-bold tabular-nums">{zahl(s.dieseWoche, 1)}</p><p className="text-[0.95rem] text-grau">Sätze diese Woche</p></div>
        <div className="rounded-2xl bg-karte2 p-3"><p className="text-2xl font-bold tabular-nums">{b?.ziel ? bereichText(b) : '–'}</p><p className="text-[0.95rem] text-grau">Zielbereich pro Woche</p></div>
      </div>
      <p>{satz} <span className={BEWERTUNG[s.bewertung].klasse}>{s.bewertung === 'neutral' || s.bewertung === 'offen' ? '' : `Das ist ${BEWERTUNG[s.bewertung].text}.`}</span></p>
      {b && b.prio === 'aus' && <p className="text-grau">Für diesen Muskel hast du keine gezielten Übungen gewählt.</p>}
      {b && b.prio === 'weniger' && <p className="text-grau">Diesen Muskel trainierst du auf Erhaltung. Mehr ist hier kein Problem.</p>}
      <div>
        <h3 className="font-semibold">Verlauf</h3>
        <Balken woche name={`Sätze ${MUSKEL_NAME[m]}`} einheit="Sätze" ziel={b?.ziel || undefined} daten={d.wochen.map((w) => ({ tag: w.montag, wert: w.saetze[m], zusatz: w.deload ? 'Deload-Woche' : w.montag === d.wochen.at(-1)!.montag ? 'laufende Woche' : undefined }))} />
        {b?.ziel ? <p className="text-[0.9rem] text-grau">Gestrichelte Linie: Ziel aus deinem Plan ({b.ziel} Sätze). Seit {tagAnzeige(von)}.</p> : null}
      </div>
      <div>
        <h3 className="font-semibold">Übungen der letzten {SCHNITT_WOCHEN} Wochen</h3>
        {ue.length ? ue.map((u) => <p key={u.uebungId} className="flex min-h-11 items-center justify-between gap-3 border-t border-rand first-of-type:border-0"><span>{u.name}{u.rolle === 'neben' && <span className="text-grau"> · mitarbeitend</span>}</span><span className="shrink-0 tabular-nums text-grau">{saetze(u.saetze)}</span></p>) : <p className="text-grau">Keine.</p>}
      </div>
    </Sheet>
  )
}

export function Muskeln({ d }: { d: Daten }) {
  const hatSchnitt = Object.values(d.stand).some((s) => s.schnitt !== null)
  const [quelle, setQuelle] = useState<'schnitt' | 'woche'>(hatSchnitt ? 'schnitt' : 'woche')
  const [m, setM] = useState<MuskelAlle | null>(null)
  const wert = (x: MuskelAlle) => (quelle === 'schnitt' ? d.stand[x].schnitt ?? 0 : d.stand[x].dieseWoche)
  const bereich = (x: Muskel) => d.bereiche?.[x] ?? null
  const auffaellig = MUSKELN.filter((x) => d.stand[x].bewertung === 'unter' || d.stand[x].bewertung === 'ueber')
  return <>
    <Karte>
      <h2 className="text-lg font-semibold">Muskeln</h2>
      <p className="mb-3 text-grau">{!d.trainings.length ? 'Nach deinem ersten Training siehst du hier, welche Muskeln wie viel gearbeitet haben.' : auffaellig.length ? (['unter', 'ueber'] as const).flatMap((b) => { const xs = auffaellig.filter((x) => d.stand[x].bewertung === b); return xs.length ? [`${b === 'unter' ? 'Eher zu wenig' : 'Eher zu viel'}: ${xs.map((x) => MUSKEL_NAME[x]).join(', ')}.`] : [] }).join(' ') : hatSchnitt && MUSKELN.some((x) => d.stand[x].bewertung === 'im') ? 'Alle Muskeln mit Ziel liegen in ihrem Bereich oder werden bewusst nicht bewertet.' : 'Tippe einen Muskel an für Sätze, Übungen und Verlauf.'}</p>
      <Segment label="Färbung" wert={quelle} optionen={[['schnitt', `Schnitt ${SCHNITT_WOCHEN} Wochen`], ['woche', 'Diese Woche']]} onChange={setQuelle} />
      <div className="mt-3"><Koerper gewaehlt={null} onWahl={setM} aussehen={(x) => aussehen(d.stand[x], wert(x), bereich(x))} sagt={(x) => `${saetze(wert(x))} pro Woche, ${BEWERTUNG[d.stand[x].bewertung].text}`} /></div>
      <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-[0.9rem] text-grau">
        <span className="flex items-center gap-1.5"><span className="h-3 w-10 rounded-full bg-[linear-gradient(90deg,var(--koerper-dunkel),var(--color-akzent))]" aria-hidden />wenig → viel</span>
        <span className="flex items-center gap-1.5"><span className="size-3 rounded-full border-2 border-dashed border-bernstein" aria-hidden />zu wenig</span>
        <span className="flex items-center gap-1.5"><span className="size-3 rounded-full border-2 border-bernstein" aria-hidden />zu viel</span>
      </div>
    </Karte>
    <Karte className="!py-2">
      <h2 className="pt-1 text-lg font-semibold">Sätze pro Woche</h2>
      <p className="text-[0.95rem] text-grau">{quelle === 'schnitt' ? `Schnitt der letzten ${SCHNITT_WOCHEN} vollen Trainingswochen ohne Deload` : 'Laufende Woche bis heute'}</p>
      {MUSKELN.map((x) => {
        const b = bereich(x), w = wert(x), s = d.stand[x], max = Math.max(24, w)
        return (
          <button key={x} onClick={() => setM(x)} className="flex min-h-14 w-full flex-col justify-center gap-1 border-t border-rand py-2 text-left first-of-type:border-0">
            <span className="flex w-full items-center justify-between gap-2"><span className="flex items-center gap-1.5 font-semibold">{MUSKEL_NAME[x]}{b?.prio === 'prioritaet' && <Star size={15} className="fill-akzent text-akzent" aria-label="hohe Priorität" />}</span><span className={cx('text-[0.95rem]', quelle === 'schnitt' ? BEWERTUNG[s.bewertung].klasse : 'text-grau')}>{zahl(w, 1)}{b?.ziel ? ` / ${bereichText(b)}` : ''}</span></span>
            <span className="relative h-2 w-full overflow-hidden rounded-full bg-leer" aria-hidden>
              {b?.ziel ? <span className="absolute inset-y-0 bg-text/15" style={{ left: `${(b.min / max) * 100}%`, width: `${((b.max - b.min) / max) * 100}%` }} /> : null}
              <span className="absolute inset-y-0 left-0 rounded-full bg-akzent" style={{ width: `${Math.min(100, (w / max) * 100)}%` }} />
            </span>
          </button>
        )
      })}
    </Karte>
    <Karte>
      <p className="text-grau">Die Karte zeigt, wie viel du laut deinen Trainings belastet hast, nicht wie viel ein Muskel tatsächlich gewachsen ist. Wachstum hängt auch von Anstrengung, Ernährung, Schlaf und Veranlagung ab und lässt sich so nicht messen.</p>
      <p className="mt-2 text-[0.95rem] text-grau">Zählweise (Praxisregel): Jeder erledigte Satz zählt für den Hauptmuskel voll, für mitarbeitende Muskeln {zahl(GEWICHT_SEKUNDAER, 1)}. Zielbereiche stammen aus deiner Planerstellung.</p>
      <QuellenLinks ids={['pelland2026', 'bazvalle2022', 'schoenfeld2017']} />
    </Karte>
    {m && <MuskelSheet d={d} m={m} onClose={() => setM(null)} />}
  </>
}
