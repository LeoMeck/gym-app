import { ChevronRight, FileText, Plus, Trophy } from 'lucide-react'
import { useDeferredValue, useMemo, useState } from 'react'
import { UEBUNG } from '../data/uebungen'
import { ladeBerichte } from '../db/bericht'
import { db } from '../db/db'
import { ladeTraining, ladeZiele } from '../db/ernaehrung'
import { ladeEssenstage, ladeGewichte, ladeKoerperfett, ladeTrainingsdaten, uebernehmeProfilgewicht, type EssenTag } from '../db/fortschritt'
import { ladeMasse } from '../db/koerperwerte'
import { useLiveQuery } from '../db/live'
import { aktiverPlan, ladeEinstellungen, ladeProfil } from '../db/repo'
import { vollstaendigeTage } from '../domain/anpassung'
import { hauptuebung, konstanz, kraftTrend, uebungsVerlauf, wochenWerte, type TrainingDaten } from '../domain/auswertung'
import { berechneBedarf, type Makros } from '../domain/bedarf'
import { kcalImZiel } from '../domain/bericht'
import { ausTag, datumKurz, montag, plusTage, tagAnzeige, tagStr, wocheText } from '../domain/datum'
import type { KoerperfettRow } from '../domain/fortschritt'
import { diffText, gewichtSatz, gewichtsReihe, imZeitraum, kgText, schnitt, schnitt7, trend, wochenDiff } from '../domain/gewicht'
import { ganzzahl } from '../domain/naehrwerte'
import { kg } from '../domain/progression'
import { REKORD_NAME } from '../domain/rekorde'
import { mitErnaehrung, type Rekord } from '../domain/types'
import { Balken, DiagrammKarte, Verlauf, zahl } from '../ui/diagramm'
import { KoerperSheet, tagName } from '../ui/gewicht'
import { ladeMuskeln, Muskeln } from '../ui/heatmap'
import { Umfaenge } from '../ui/masse'
import { KalorienKarte, ladeKalorien, Zielverlauf } from '../ui/kalorien'
import { cx, eingabeStil, gehe, Karte, Knopf, Laedt, melde, Segment, Seite, tue, wechsle, ZeilenKarte } from '../ui/kit'

const ZEITRAEUME = { '4w': '4 Wochen', '3m': '3 Monate', alles: 'Alles' } as const
type Zeitraum = keyof typeof ZEITRAEUME
/** Erster Tag des Zeitraums. „Alles“ beginnt mit dem ersten Eintrag, zeigt aber mindestens vier Wochen. */
const startTag = (z: Zeitraum, heute: string, erster?: string): string => {
  const vier = plusTage(heute, -27)
  return z === '3m' ? plusTage(heute, -90) : z === 'alles' && erster && erster < vier ? erster : vier
}
const raumText = (z: Zeitraum) => (z === 'alles' ? 'insgesamt' : `in den letzten ${z === '4w' ? '4 Wochen' : '3 Monaten'}`)

function Kachel({ wert, text, gut }: { wert: string; text: string; gut?: boolean }) {
  return <Karte className="!p-3"><p className={cx('text-xl font-bold leading-tight tabular-nums', gut && 'text-gruen')}>{wert}</p><p className="text-[0.9rem] text-grau">{text}</p></Karte>
}

// ---------- Körper ----------
/** Weicht der Schnitt so viele kg vom Profil ab, passt die Berechnung der Ziele nicht mehr. Geändert wird nur auf Knopfdruck. */
const PROFIL_ABWEICHUNG = 2
async function ladeProfilHinweis(schnittKg: number | null) {
    const p = (await ladeProfil())?.profil, z = await ladeZiele()
    if (!p || schnittKg === null || Math.abs(p.gewichtKg - schnittKg) < PROFIL_ABWEICHUNG) return null
    const neu = z && !z.angaben.eigeneZiele ? berechneBedarf({ koerper: { ...p, gewichtKg: Math.round(schnittKg * 10) / 10 }, ...z.angaben, ...(await ladeTraining(p)) }).ziele.kcal : null
    return { schnittKg, profil: p.gewichtKg, alt: z?.ziele.kcal ?? null, neu }
}
function ProfilHinweis({ d }: { d: NonNullable<Awaited<ReturnType<typeof ladeProfilHinweis>>> }) {
  const { schnittKg } = d
  return (
    <Karte ton="bernstein">
      <p className="font-semibold text-bernstein">Gewicht im Profil ist veraltet</p>
      <p className="mt-1">Im Profil stehen {kgText(d.profil)} kg, dein Schnitt liegt bei {kgText(schnittKg)} kg. {d.neu !== null ? `Übernimmst du den Schnitt, rechnet die App dein Tagesziel neu: ${ganzzahl(d.alt!)} auf ${ganzzahl(d.neu)} kcal.` : d.alt !== null ? 'Deine festgelegten Kalorien bleiben dabei gleich.' : ''}</p>
      <Knopf klein className="mt-3" onClick={() => void tue(async () => { await uebernehmeProfilgewicht(schnittKg); melde('Profil aktualisiert.') })}>Schnitt übernehmen</Knopf>
    </Karte>
  )
}
function fettSatz(alle: KoerperfettRow[], gezeigt: KoerperfettRow[]): string {
  if (!alle.length) return 'Nur deine eigene Schätzung. Die App berechnet hier nichts.'
  const a = gezeigt[0], b = gezeigt.at(-1), l = alle.at(-1)!
  if (!a || !b || a === b) return `Zuletzt ${kgText(l.prozent)} %, von dir geschätzt am ${tagAnzeige(l.tag)}.`
  const d = b.prozent - a.prozent
  return `${d === 0 ? `Deine Schätzung ist seit dem ${tagAnzeige(a.tag)} gleich.` : `Deine Schätzung ist seit dem ${tagAnzeige(a.tag)} um ${kgText(Math.abs(d))} Prozentpunkte ${d > 0 ? 'gestiegen' : 'gesunken'}.`} Schätzungen können einige Punkte danebenliegen.`
}
function Eintraege({ titel, xs, einheit, onWahl }: { titel: string; xs: { tag: string; wert: number }[]; einheit: string; onWahl: (tag: string) => void }) {
  const [n, setN] = useState(7)
  if (!xs.length) return null
  return (
    <Karte className="!py-2"><h2 className="pt-1 text-lg font-semibold">{titel}</h2>
      {xs.slice(0, n).map((x) => <button key={x.tag} onClick={() => onWahl(x.tag)} className="flex min-h-12 w-full items-center justify-between border-t border-rand text-left first-of-type:border-0"><span>{datumKurz(ausTag(x.tag).toISOString())}</span><span className="flex items-center gap-2 tabular-nums">{kgText(x.wert)} {einheit}<ChevronRight size={18} className="text-grau" aria-hidden /></span></button>)}
      {xs.length > n && <button onClick={() => setN(n + 30)} className="min-h-11 text-akzent">Mehr anzeigen</button>}
    </Karte>
  )
}
const ladeKoerper = async () => { const w = await ladeGewichte(); return { w, f: await ladeKoerperfett(), m: await ladeMasse(), richtung: (await ladeZiele())?.bedarf.richtung ?? null, hinweis: await ladeProfilHinweis(schnitt7(w, tagStr(new Date()))) } }
function Koerper({ d, z, heute }: { d: Awaited<ReturnType<typeof ladeKoerper>>; z: Zeitraum; heute: string }) {
  const [sheet, setSheet] = useState<{ art: 'gewicht' | 'fett'; tag?: string } | null>(null)
  const { w, f } = d, von = startTag(z, heute, w[0]?.tag), s = schnitt7(w, heute), diff = wochenDiff(w, heute), t = trend(w, heute, 28), l = w.at(-1)
  const vonF = startTag(z, heute, f[0]?.tag), fett = imZeitraum(f, vonF, heute)
  const reihe = imZeitraum(w, von, heute).length ? gewichtsReihe(w, von, heute).flatMap((p) => (p.kg === null && p.schnitt === null ? [{ tag: p.tag, punkt: null, linie: null }] : [{ tag: p.tag, punkt: p.kg, linie: p.schnitt }])) : []
  return <>
    <Knopf icon={Plus} onClick={() => setSheet({ art: 'gewicht' })}>Gewicht eintragen</Knopf>
    {d.hinweis && <ProfilHinweis d={d.hinweis} />}
    {l && <div className="grid grid-cols-2 gap-3">
      <Kachel wert={`${kgText(l.kg)} kg`} text={tagName(l.tag, heute)} /><Kachel wert={s !== null ? `${kgText(s)} kg` : 'Zu wenig Daten'} text="7-Tage-Schnitt" />
      <Kachel wert={diff !== null ? `${diffText(diff)} kg` : 'Zu wenig Daten'} text="zur Vorwoche" /><Kachel wert={t ? `${diffText(t.proWoche, 2)} kg` : 'Zu wenig Daten'} text="pro Woche im Trend" />
    </div>}
    <DiagrammKarte titel="Körpergewicht" satz={gewichtSatz(w, heute, d.richtung)} legende={[{ art: 'linie', text: '7-Tage-Schnitt' }, { art: 'punkt', text: 'Einzelne Einträge' }]}>
      {reihe.length > 0 && <Verlauf daten={reihe} von={von} bis={heute} einheit="kg" name="Schnitt" namePunkt="Eintrag" mindest={4} />}
    </DiagrammKarte>
    <DiagrammKarte titel="Körperfett" satz={fettSatz(f, fett)}>
      {fett.length > 1 && <Verlauf verbinden daten={fett.map((x) => ({ tag: x.tag, linie: x.prozent }))} von={vonF} bis={heute} einheit="%" name="Schätzung" mindest={6} />}
    </DiagrammKarte>
    <Knopf art="neben" icon={Plus} onClick={() => setSheet({ art: 'fett' })}>Körperfett schätzen</Knopf>
    <Umfaenge rows={d.m} von={startTag(z, heute, d.m[0]?.tag)} heute={heute} />
    <Eintraege titel="Gewichtseinträge" einheit="kg" xs={w.map((x) => ({ tag: x.tag, wert: x.kg })).reverse()} onWahl={(tag) => setSheet({ art: 'gewicht', tag })} />
    <Eintraege titel="Körperfett-Schätzungen" einheit="%" xs={f.map((x) => ({ tag: x.tag, wert: x.prozent })).reverse()} onWahl={(tag) => setSheet({ art: 'fett', tag })} />
    {sheet && <KoerperSheet {...sheet} onClose={() => setSheet(null)} />}
  </>
}

// ---------- Training ----------
type Mass = 'e1rm' | 'volumen' | 'wdh'
function Uebungsverlauf({ ts, z, heute }: { ts: TrainingDaten[]; z: Zeitraum; heute: string }) {
  const [wahl, setWahl] = useState<string | null>(null)
  const [massWahl, setMass] = useState<Mass>('e1rm')
  const namen = new Map(ts.flatMap((t) => t.uebungen.map((u) => [u.uebungId, u.name] as const)))
  const id = wahl ?? hauptuebung(ts, (x) => !!UEBUNG[x]?.mehrgelenkig) ?? [...namen.keys()][0]
  const von = startTag(z, heute, ts[0]?.tag)
  const alle = uebungsVerlauf(ts, id)
  const zeit = ts.some((t) => t.uebungen.some((u) => u.uebungId === id && u.zeit)), hatMax = alle.some((x) => x.e1rm)
  const mass: Mass = hatMax ? massWahl : 'wdh'
  const punkte = alle.filter((x) => x.tag >= von).flatMap((x) => { const w = mass === 'wdh' && zeit ? x.beste : x[mass]; return w ? [{ tag: x.tag, wert: w, deload: x.deload }] : [] })
  const einheit = mass === 'wdh' ? (zeit ? 's' : 'Wdh.') : 'kg', stellen = mass === 'e1rm' ? 1 : 0, viele = mass === 'wdh' && !zeit
  const normal = punkte.filter((x) => !x.deload), a = normal[0], b = normal.at(-1)
  const proz = a && b && a !== b ? (b.wert / a.wert - 1) * 100 : null
  const was = { e1rm: 'Dein geschätztes Maximum', volumen: 'Das Volumen pro Training', wdh: zeit ? 'Deine beste Haltezeit' : 'Deine Wiederholungen pro Training' }[mass]
  const satz = !punkte.length ? 'In diesem Zeitraum gibt es dafür keine Werte.' : proz === null ? 'Ab dem zweiten normalen Training siehst du hier eine Entwicklung.'
    : Math.abs(proz) < 1 ? `${was} ${viele ? 'sind' : 'ist'} seit dem ${tagAnzeige(a.tag)} praktisch gleich geblieben.`
      : `${was} ${viele ? 'sind' : 'ist'} seit dem ${tagAnzeige(a.tag)} um ${zahl(Math.abs(proz), Math.abs(proz) < 10 ? 1 : 0)} % ${proz > 0 ? 'gestiegen' : 'gesunken'}, von ${zahl(a.wert, stellen)} auf ${zahl(b!.wert, stellen)} ${einheit}.${viele && proz < 0 ? ' Das ist normal, wenn du das Gewicht erhöht hast.' : ''}`
  return (
    <DiagrammKarte titel="Entwicklung je Übung" satz={satz}>
      <div className="flex flex-col gap-3">
        <select aria-label="Übung" value={id} onChange={(e) => setWahl(e.target.value)} className={cx(eingabeStil, '!bg-karte2')}>{[...namen].sort((x, y) => x[1].localeCompare(y[1], 'de')).map(([i, n]) => <option key={i} value={i}>{n}</option>)}</select>
        {hatMax && <Segment label="Messwert" wert={mass} optionen={[['e1rm', 'Maximum'], ['volumen', 'Volumen'], ['wdh', 'Wdh.']]} onChange={setMass} />}
        <Verlauf verbinden daten={punkte.map((x) => ({ tag: x.tag, linie: x.wert }))} von={von} bis={heute} einheit={einheit} name={{ e1rm: 'Maximum', volumen: 'Volumen', wdh: zeit ? 'Beste Zeit' : 'Wiederholungen' }[mass]} mindest={mass === 'e1rm' ? 10 : 6} stellen={stellen} />
        {mass === 'e1rm' && <p className="text-[0.9rem] text-grau">Geschätztes 1RM nach Epley aus Sätzen bis 12 Wiederholungen (Praxisregel). Deload-Trainings zählen im Satz oben nicht mit.</p>}
      </div>
    </DiagrammKarte>
  )
}

const rekordText = (r: Rekord) => (r.typ === 'gewicht' ? `${kg(r.gewicht)} kg × ${r.wdh}` : r.typ === 'wdh' ? `${r.wdh}${UEBUNG[r.uebungId]?.zeit ? ' s' : r.gewicht > 0 ? ` × ${kg(r.gewicht)} kg` : ' Wdh.'}` : `${zahl(r.wert, r.typ === 'e1rm' ? 1 : 0)} kg`)
function Rekorde({ rs, z, heute }: { rs: Rekord[]; z: Zeitraum; heute: string }) {
  const [n, setN] = useState(6)
  // Je Übung und Art nur der jeweils beste Wert
  const beste = [...Map.groupBy(rs, (r) => `${r.uebungId} ${r.typ}`).values()].map((x) => x.reduce((a, b) => (b.wert > a.wert ? b : a)))
  const von = startTag(z, heute), xs = beste.filter((r) => z === 'alles' || tagStr(new Date(r.datum)) >= von).sort((a, b) => b.datum.localeCompare(a.datum))
  return (
    <Karte className="!py-3"><h2 className="flex items-center gap-2 text-lg font-semibold"><Trophy size={20} className="text-bernstein" aria-hidden />Persönliche Rekorde</h2>
      <p className="text-grau">{xs.length ? `${xs.length} ${xs.length === 1 ? 'Bestwert' : 'Bestwerte'} ${raumText(z)}.` : z === 'alles' ? 'Rekorde erscheinen ab dem zweiten Training einer Übung.' : 'In diesem Zeitraum gab es keinen neuen Rekord.'}</p>
      {xs.slice(0, n).map((r) => <div key={r.id} className="flex items-center justify-between gap-3 border-t border-rand py-2 first-of-type:mt-1"><span className="min-w-0"><span className="block truncate">{r.uebungName}</span><span className="text-[0.95rem] text-grau">{REKORD_NAME[r.typ]} · {tagAnzeige(tagStr(new Date(r.datum)))}</span></span><span className="shrink-0 font-semibold tabular-nums">{rekordText(r)}</span></div>)}
      {xs.length > n && <button onClick={() => setN(n + 20)} className="min-h-11 text-akzent">Mehr anzeigen</button>}
    </Karte>
  )
}
type WochenMass = 'volumen' | 'trainings' | 'wdh'
const ladeTrainingTeil = async () => ({ ts: await ladeTrainingsdaten(), soll: (await aktiverPlan())?.tage.length ?? (await ladeProfil())?.profil.tageProWoche ?? 3, rekorde: await db.personal_records.filter((r) => !r.ausgangswert).toArray() })
function Training({ d, z, heute }: { d: Awaited<ReturnType<typeof ladeTrainingTeil>>; z: Zeitraum; heute: string }) {
  const [mass, setMass] = useState<WochenMass>('volumen')
  const { ts, soll } = d
  if (!ts.length) return <Karte><p className="text-lg font-semibold">Noch kein Training</p><p className="mt-1 text-grau">Nach deinem ersten beendeten Training siehst du hier Kraft, Volumen, Rekorde und wie regelmäßig du trainierst.</p></Karte>
  // Nur ganze Wochen. Wochen vor dem allerersten Training zählen nicht als verpasst.
  const grenze = startTag(z, heute, ts[0].tag), erster = montag(ausTag(ts[0].tag)), ab = montag(ausTag(grenze)) > erster ? montag(ausTag(grenze)) : erster
  const alle = wochenWerte(ts, ab, heute), k = konstanz(alle, soll, heute), kraft = kraftTrend(ts, ab, heute), n = imZeitraum(ts, ab, heute).length
  const fertig = alle.filter((w) => w.montag < montag(ausTag(heute))), werte = fertig.filter((w) => !w.deload && w.trainings).map((w) => w[mass])
  const letzte = werte.at(-1), mittel = schnitt(werte.slice(0, -1)), anteil = letzte && mittel ? letzte / mittel - 1 : null, wort = mass === 'volumen' ? 'kg' : 'Wiederholungen'
  const satz = mass === 'trainings' ? (fertig.length ? `Du trainierst im Schnitt ${zahl(schnitt(fertig.map((w) => w.trainings))!, 1)}-mal pro Woche, geplant sind ${soll} Trainings.` : 'Nach deiner ersten vollen Woche steht hier dein Schnitt.')
    : anteil === null ? 'Nach zwei vollen Trainingswochen vergleicht die App sie hier.'
      : Math.abs(anteil) < 0.05 ? `Deine letzte volle Trainingswoche lag mit ${zahl(letzte!)} ${wort} im üblichen Bereich.` : `Deine letzte volle Trainingswoche lag mit ${zahl(letzte!)} ${wort} ${zahl(Math.abs(anteil) * 100)} % ${anteil > 0 ? 'über' : 'unter'} dem Schnitt davor.`
  return <>
    <div className="grid grid-cols-2 gap-3">
      <Kachel wert={String(n)} text={n === 1 ? 'Training' : 'Trainings'} /><Kachel wert={k.wochen ? `${k.geschafft} von ${k.wochen}` : 'Läuft noch'} text={k.wochen ? 'Wochen geschafft' : 'Erste Woche'} />
      <Kachel wert={kraft ? `${diffText(kraft.prozent)} %` : 'Zu wenig Daten'} text="Kraft im Mittel" gut={!!kraft && kraft.prozent >= 1} /><Kachel wert={`${k.serie} ${k.serie === 1 ? 'Woche' : 'Wochen'}`} text="in Folge geschafft" />
    </div>
    {(kraft || k.wochen > 0) && <p className="text-grau">{kraft && `Dein geschätztes Maximum hat sich ${raumText(z)} im Mittel aus ${kraft.uebungen} ${kraft.uebungen === 1 ? 'Übung' : 'Übungen'} ${Math.abs(kraft.prozent) < 1 ? 'kaum verändert' : `um ${zahl(Math.abs(kraft.prozent), 1)} % ${kraft.prozent > 0 ? 'verbessert' : 'verschlechtert'}`}. `}{k.wochen > 0 && (k.geschafft === k.wochen ? `Du hast jede Woche alle ${soll} geplanten Trainings geschafft.` : `In ${k.geschafft} von ${k.wochen} Wochen hast du alle ${soll} geplanten Trainings geschafft.`)}</p>}
    <Uebungsverlauf ts={ts} z={z} heute={heute} />
    <DiagrammKarte titel="Pro Woche" satz={satz} legende={mass === 'trainings' ? [{ art: 'ziel', text: `Geplant: ${soll}` }] : undefined}>
      <div className="flex flex-col gap-3">
        <Segment label="Wert pro Woche" wert={mass} optionen={[['volumen', 'Volumen'], ['trainings', 'Trainings'], ['wdh', 'Wdh.']]} onChange={setMass} />
        <Balken woche daten={alle.map((w) => ({ tag: w.montag, wert: w[mass], zusatz: w.deload ? 'Deload' : undefined }))} name={{ volumen: 'Volumen', trainings: 'Trainings', wdh: 'Wiederholungen' }[mass]} einheit={{ volumen: 'kg', trainings: 'Trainings', wdh: 'Wdh.' }[mass]} ziel={mass === 'trainings' ? soll : undefined} />
        <p className="text-[0.9rem] text-grau">{mass === 'volumen' && 'Volumen ist Gewicht mal Wiederholungen. '}Der letzte Balken ist die laufende Woche.</p>
      </div>
    </DiagrammKarte>
    <Rekorde rs={d.rekorde} z={z} heute={heute} />
  </>
}

// ---------- Ernährung ----------
const MAKRO: [keyof Makros, string, string][] = [['kcal', 'Kalorien', 'kcal'], ['protein', 'Protein', 'g'], ['kh', 'Kohlenhydrate', 'g'], ['fett', 'Fett', 'g']]
const ladeEssen = async () => ({ tage: await ladeEssenstage(), ziele: await ladeZiele(), kalorien: await ladeKalorien() })
function Essen({ d, z, heute }: { d: Awaited<ReturnType<typeof ladeEssen>>; z: Zeitraum; heute: string }) {
  const [was, setWas] = useState<keyof Makros>('kcal')
  if (!d.ziele) return <Karte><p className="text-lg font-semibold">Ernährung ist noch nicht eingerichtet</p><p className="mb-3 mt-1 text-grau">Danach vergleicht die App hier, was du isst, mit deinen Zielen.</p><Knopf onClick={() => gehe('ernaehrung')}>Einrichten</Knopf></Karte>
  const jetzt = d.ziele.ziele, ziel = (t: EssenTag) => t.ziele ?? jetzt
  // Der laufende Tag ist noch nicht fertig und zählt deshalb nicht mit
  const alle = imZeitraum(d.tage, startTag(z, heute, d.tage[0]?.tag), plusTage(heute, -1)), voll = alle.filter((t) => vollstaendigeTage([t.summe], ziel(t).kcal).length), offen = alle.length - voll.length
  const ist = (k: keyof Makros, xs = voll) => schnitt(xs.map((t) => t.summe[k]))!, soll = (k: keyof Makros) => schnitt(voll.map((t) => ziel(t)[k]))!
  const kcalOk = voll.filter((t) => kcalImZiel(t.summe.kcal, ziel(t).kcal)).length, protOk = voll.filter((t) => t.summe.protein >= ziel(t).protein * 0.9).length
  const diff = voll.length ? ist('kcal') - soll('kcal') : 0
  const [, name, einheit] = MAKRO.find((m) => m[0] === was)!
  const balken = z === '4w' ? voll.map((t) => ({ tag: t.tag, wert: t.summe[was] })) : [...Map.groupBy(voll, (t) => montag(ausTag(t.tag)))].map(([tag, xs]) => ({ tag, wert: ist(was, xs), zusatz: `Schnitt aus ${xs.length} ${xs.length === 1 ? 'Tag' : 'Tagen'}` }))
  const offenText = offen > 0 && `${offen} ${offen === 1 ? 'Tag enthält' : 'Tage enthalten'} weniger als die Hälfte des Kalorienziels und ${offen === 1 ? 'zählt' : 'zählen'} nicht mit.`
  return <>
    {!voll.length ? <Karte><p className="text-lg font-semibold">Noch keine vollständigen Tage</p><p className="mt-1 text-grau">Hast du einen ganzen Tag eingetragen, erscheint er hier am nächsten Tag. {offenText}</p></Karte> : <>
      <Karte className="!py-3"><h2 className="text-lg font-semibold">Schnitt pro Tag</h2>
        <p className="mb-1 text-grau">{voll.length < 3 ? `Bisher ${voll.length === 1 ? 'nur ein vollständiger Tag' : 'nur zwei vollständige Tage'}, das sagt noch wenig aus.` : `Du isst im Schnitt ${Math.abs(diff) < 50 ? 'so viel wie geplant' : `${ganzzahl(Math.abs(diff))} kcal ${diff > 0 ? 'mehr' : 'weniger'} als geplant`}. Das Kalorienziel hast du an ${kcalOk} von ${voll.length} Tagen getroffen, das Proteinziel an ${protOk}.`}</p>
        {MAKRO.map(([k, n, e]) => <div key={k} className="flex justify-between gap-3 border-t border-rand py-2"><span>{n}</span><span className="tabular-nums"><span className="font-semibold">{ganzzahl(ist(k))}</span><span className="text-grau"> von {ganzzahl(soll(k))} {e}</span></span></div>)}
        {offenText && <p className="border-t border-rand pt-2 text-[0.95rem] text-grau">{offenText}</p>}
      </Karte>
      <DiagrammKarte titel={z === '4w' ? `${name} pro Tag` : `${name}, Schnitt je Woche`} legende={[{ art: 'ziel', text: `Aktuelles Ziel: ${ganzzahl(jetzt[was])} ${einheit}` }]}>
        <div className="flex flex-col gap-3">
          <Segment label="Nährwert" wert={was} optionen={[['kcal', 'kcal'], ['protein', 'Protein'], ['kh', 'Kohlenh.'], ['fett', 'Fett']]} onChange={setWas} />
          <Balken woche={z !== '4w'} daten={balken} name={name} einheit={einheit} ziel={jetzt[was]} />
        </div>
      </DiagrammKarte>
    </>}
    <KalorienKarte d={d.kalorien.anpassung} />
    <Zielverlauf d={d.kalorien} />
  </>
}

const TEILE = { koerper: 'Körper', training: 'Training', muskeln: 'Muskeln', ernaehrung: 'Ernährung' } as const
type Teil = keyof typeof TEILE
/** Bleibt beim Wechsel zwischen Teilen und Seiten erhalten, bis die App neu startet */
let letzterZeitraum: Zeitraum = '4w'
export default function Fortschritt({ teil }: { teil?: string }) {
  const nutzung = useLiveQuery(async () => (await ladeEinstellungen()).nutzung)
  const teile = (Object.entries(TEILE) as [Teil, string][]).filter(([x]) => x !== 'ernaehrung' || !nutzung || mitErnaehrung(nutzung))
  const t: Teil = teil && teile.some(([x]) => x === teil) ? (teil as Teil) : 'koerper'
  const [z, setZ] = useState<Zeitraum>(letzterZeitraum)
  const b = useLiveQuery(async () => (await ladeBerichte())[0] ?? null)
  // Alle drei Teile liegen bereit, damit der Wechsel ohne Ladepause und ohne nachrutschende Karten geht
  const koerper = useLiveQuery(ladeKoerper), training = useLiveQuery(ladeTrainingTeil), muskeln = useLiveQuery(() => ladeMuskeln()), essen = useLiveQuery(ladeEssen)
  const heute = tagStr(new Date()), neu = b && !b.gelesen
  // Der angetippte Knopf reagiert sofort, die Diagramme zeichnet React direkt danach
  const zt = useDeferredValue(t), zz = useDeferredValue(z)
  const inhalt = useMemo(() => (zt === 'koerper' ? koerper && <Koerper d={koerper} z={zz} heute={heute} /> : zt === 'training' ? training && <Training d={training} z={zz} heute={heute} /> : zt === 'muskeln' ? muskeln && <Muskeln d={muskeln} /> : essen && <Essen d={essen} z={zz} heute={heute} />), [zt, zz, heute, koerper, training, muskeln, essen])
  if (b === undefined || nutzung === undefined) return <Laedt />
  return (
    <Seite titel="Fortschritt">
      <ZeilenKarte icon={FileText} ton={neu ? 'akzent' : undefined} ober={neu ? 'Neuer Wochenbericht' : 'Wochenberichte'} titel={b ? wocheText(b.montag) : 'Noch keiner'} text={b ? undefined : 'Erscheint montags, wenn die Woche davor Einträge hat'} onClick={() => gehe(neu ? `bericht/${b.montag}` : 'berichte')} />
      <Segment label="Bereich" wert={t} optionen={teile} onChange={(x) => wechsle(`fortschritt/${x}`)} />
      {t !== 'muskeln' && <Segment label="Zeitraum" wert={z} optionen={Object.entries(ZEITRAEUME) as [Zeitraum, string][]} onChange={(x) => { letzterZeitraum = x; setZ(x) }} />}
      {inhalt ? <div key={zt} className="blende flex flex-col gap-4">{inhalt}</div> : <Laedt />}
    </Seite>
  )
}
