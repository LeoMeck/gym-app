// Körpermaße (v4): eintragen mit Messanleitung, Verlauf als Diagramm.
import { ChevronDown, ChevronRight, Info, Plus, Trash2 } from 'lucide-react'
import { useState } from 'react'
import { ladeMasse, loescheMasse, speichereMasse } from '../db/koerperwerte'
import { useLiveQuery } from '../db/live'
import { ausTag, datumKurz, plusTage, tagAnzeige, tagStr } from '../domain/datum'
import { leereUmfaenge, MESS_REGELN, MESSANLEITUNG, UMFAENGE, UMFANG_GRENZEN, UMFANG_KURZ, UMFANG_NAME, umfangReihe, umfangSatz, type MassRow, type Umfang, type UmfangWerte } from '../domain/koerperwerte'
import { DiagrammKarte, Verlauf, zahl } from './diagramm'
import { Chip, cx, eingabeStil, Karte, Knopf, melde, Sheet, tue, ZahlFeld } from './kit'

function MasseSheet({ tag: start, onClose }: { tag?: string; onClose: () => void }) {
  const heute = tagStr(new Date()), gestern = plusTage(heute, -1)
  const [tag, setTag] = useState(start ?? heute)
  const [neu, setNeu] = useState<{ tag: string; werte: UmfangWerte } | null>(null)
  const [info, setInfo] = useState<Umfang | 'regeln' | null>(null)
  const rows = useLiveQuery(ladeMasse)
  if (!rows) return null
  const da = rows.find((r) => r.tag === tag), davor = rows.filter((r) => r.tag < tag).at(-1)
  const werte: UmfangWerte = neu?.tag === tag ? neu.werte : da ? Object.fromEntries(UMFAENGE.map((u) => [u, da[u]])) as UmfangWerte : leereUmfaenge()
  const setze = (u: Umfang, w: number | null) => setNeu({ tag, werte: { ...werte, [u]: w } })
  const leer = UMFAENGE.every((u) => werte[u] === null)
  const speichern = () => void tue(async () => { await speichereMasse(tag, werte); melde('Maße gespeichert.'); onClose() })
  return (
    <Sheet titel="Umfänge messen" onClose={onClose}>
      <div className="flex flex-wrap items-center justify-center gap-2">
        <Chip an={tag === heute} onClick={() => setTag(heute)}>Heute</Chip><Chip an={tag === gestern} onClick={() => setTag(gestern)}>Gestern</Chip>
        <label className="flex min-h-11 items-center gap-2"><span className="sr-only">Anderer Tag</span><input type="date" aria-label="Anderer Tag" value={tag} max={heute} onChange={(e) => e.target.value && e.target.value <= heute && setTag(e.target.value)} className={`${eingabeStil} !w-auto`} /></label>
      </div>
      <button onClick={() => setInfo(info === 'regeln' ? null : 'regeln')} aria-expanded={info === 'regeln'} className="flex min-h-11 items-center gap-2 text-left text-akzent"><Info size={18} aria-hidden />So werden die Werte vergleichbar{info === 'regeln' ? <ChevronDown size={18} aria-hidden /> : <ChevronRight size={18} aria-hidden />}</button>
      {info === 'regeln' && <ul className="-mt-2 flex list-disc flex-col gap-1 pl-5 text-grau">{MESS_REGELN.map((r) => <li key={r}>{r}</li>)}</ul>}
      <p className="text-[0.95rem] text-grau">{da ? 'Für diesen Tag gibt es schon Werte. Speichern ersetzt sie.' : 'Trag nur ein, was du gemessen hast. Leere Felder bleiben leer.'}</p>
      {UMFAENGE.map((u) => (
        <div key={`${tag}-${da?.updatedAt}-${u}`} className="relative flex flex-col gap-1.5">
          <button onClick={() => setInfo(info === u ? null : u)} aria-expanded={info === u} aria-label={`Wo messen: ${UMFANG_NAME[u]}`} className="absolute -top-2.5 right-0 flex min-h-11 items-center gap-1 text-[0.95rem] text-akzent"><Info size={16} aria-hidden />Wo messen?</button>
          <ZahlFeld optional label={UMFANG_NAME[u]} einheit="cm" wert={werte[u]} min={UMFANG_GRENZEN.min} max={UMFANG_GRENZEN.max} onChange={(w) => setze(u, w)} />
          {info === u && <p className="rounded-2xl bg-karte2 p-3 text-[0.95rem]">{MESSANLEITUNG[u]}</p>}
          {davor?.[u] != null && <p className="text-[0.95rem] text-grau">Zuletzt {zahl(davor[u]!, 1)} cm, {tagAnzeige(davor.tag)}</p>}
        </div>
      ))}
      <Knopf disabled={leer} onClick={speichern}>Speichern</Knopf>
      {da && <Knopf art="gefahr" icon={Trash2} onClick={() => void tue(async () => { await loescheMasse(tag); melde('Messung gelöscht.'); onClose() })}>Messung löschen</Knopf>}
    </Sheet>
  )
}

/** Diagramm, Liste und Knopf für die Umfänge im Teil „Körper“ */
export function Umfaenge({ rows, von, heute }: { rows: MassRow[]; von: string; heute: string }) {
  const [sheet, setSheet] = useState<{ tag?: string } | null>(null)
  const [wahl, setWahl] = useState<Umfang | null>(null)
  const [n, setN] = useState(5)
  const gemessen = UMFAENGE.filter((u) => rows.some((r) => r[u] !== null))
  const u = wahl && gemessen.includes(wahl) ? wahl : gemessen[0]
  const reihe = u ? umfangReihe(rows, u) : [], sicht = reihe.filter((x) => x.tag >= von && x.tag <= heute)
  const neueste = [...rows].reverse()
  return <>
    <DiagrammKarte titel="Umfänge" satz={u ? umfangSatz(sicht.length ? sicht : reihe.slice(-1), UMFANG_NAME[u], tagAnzeige) : 'Miss alle 1 bis 2 Wochen Bauch, Taille und Co. So siehst du Veränderungen, die die Waage nicht zeigt.'}>
      {gemessen.length > 1 && <div role="group" aria-label="Umfang wählen" className="mb-3 flex flex-wrap gap-2">{gemessen.map((x) => <Chip key={x} an={x === u} onClick={() => setWahl(x)}>{UMFANG_KURZ[x]}</Chip>)}</div>}
      {u && sicht.length > 1 && <Verlauf verbinden daten={sicht.map((x) => ({ tag: x.tag, linie: x.cm }))} von={von} bis={heute} einheit="cm" name={UMFANG_NAME[u]} mindest={4} />}
    </DiagrammKarte>
    <Knopf art="neben" icon={Plus} onClick={() => setSheet({})}>Umfänge messen</Knopf>
    {rows.length > 0 && <Karte className="!py-2"><h2 className="pt-1 text-lg font-semibold">Messungen</h2>
      {neueste.slice(0, n).map((r) => {
        const werte = UMFAENGE.filter((x) => r[x] !== null)
        return <button key={r.tag} onClick={() => setSheet({ tag: r.tag })} className="flex min-h-12 w-full items-center justify-between gap-3 border-t border-rand py-1 text-left first-of-type:border-0"><span>{datumKurz(ausTag(r.tag).toISOString())}</span><span className={cx('flex min-w-0 items-center gap-2 text-right text-[0.95rem] text-grau')}>{werte.length === 1 ? `${UMFANG_NAME[werte[0]]} ${zahl(r[werte[0]]!, 1)} cm` : `${werte.length} Werte`}<ChevronRight size={18} aria-hidden /></span></button>
      })}
      {rows.length > n && <button onClick={() => setN(n + 20)} className="min-h-11 text-akzent">Mehr anzeigen</button>}
    </Karte>}
    {sheet && <MasseSheet {...sheet} onClose={() => setSheet(null)} />}
  </>
}
