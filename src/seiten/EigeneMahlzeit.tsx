import { CookingPot, Pencil, Search, Trash2 } from 'lucide-react'
import { useState } from 'react'
import { loescheMahlzeit, speichereMahlzeit, werteVon, zutatVonHand } from '../db/ernaehrung'
import { makroKcal, type Makros } from '../domain/bedarf'
import type { Zutat } from '../domain/ernaehrung'
import { ganzzahl, summe } from '../domain/naehrwerte'
import { makroText, ZurueckKnopf } from '../ui/ernaehrung'
import { Bestaetigung, eingabeStil, Feld, gehe, Karte, Knopf, melde, Schalter, tue, ZahlFeld } from '../ui/kit'

// ---------- Nur Name und Makros ----------
export function VonHand({ vor, merkbar, knopf, onFertig, onZurueck }: { vor?: Zutat; merkbar?: boolean; knopf: string; onFertig: (z: Zutat, merken: boolean) => Promise<unknown> | void; onZurueck: () => void }) {
  const [name, setName] = useState(vor?.name ?? '')
  const [w, setW] = useState<{ [k in keyof Makros]: number | null }>(vor ? { kcal: vor.pro100.kcal, protein: vor.pro100.protein, kh: vor.pro100.kh, fett: vor.pro100.fett } : { kcal: null, protein: null, kh: null, fett: null })
  const [merken, setMerken] = useState(true)
  const feld = (k: keyof Makros, l: string) => <ZahlFeld label={l} einheit={k === 'kcal' ? 'kcal' : 'g'} min={0} max={k === 'kcal' ? 5000 : 1000} optional={k === 'kcal'} wert={w[k]} onChange={(x) => setW((y) => ({ ...y, [k]: x }))} />
  const { protein, kh, fett } = w
  const m = protein !== null && kh !== null && fett !== null ? { protein, kh, fett } : null
  return <>
    <ZurueckKnopf onClick={onZurueck} text="Zurück" />
    <Feld label="Name"><input aria-label="Name" className={eingabeStil} value={name} maxLength={100} placeholder="z. B. Skyr mit Beeren" onChange={(e) => setName(e.target.value)} /></Feld>
    <p className="-mb-1 text-grau">Werte für die ganze Portion</p>
    <div className="grid grid-cols-2 gap-3">{feld('protein', 'Protein')}{feld('kh', 'Kohlenhydrate')}{feld('fett', 'Fett')}{feld('kcal', 'Kalorien')}</div>
    {m && <p aria-live="polite" className="text-grau">{w.kcal === null ? `Aus den Makros berechnet: ${ganzzahl(makroKcal(m))} kcal` : Math.abs(makroKcal(m) - w.kcal) > Math.max(50, w.kcal * 0.2) ? <span className="text-bernstein">Die Makros ergeben etwa {ganzzahl(makroKcal(m))} kcal. Bitte prüfe die Werte.</span> : null}</p>}
    {merkbar && <Schalter an={merken} onChange={setMerken} titel="Als eigene Mahlzeit speichern" text="Dann kannst du sie später mit einem Tippen eintragen." />}
    <Knopf disabled={!name.trim() || !m} onClick={() => void tue(async () => { if (m) await onFertig(zutatVonHand(name, { ...m, kcal: w.kcal }, vor?.lebensmittelId), merken) })}>{knopf}</Knopf>
  </>
}

// ---------- Mahlzeit aus Zutaten ----------
/** Menge ist null, solange das Feld leer oder ungültig ist */
export interface Entwurf { id?: string; name: string; zutaten: { key: string; z: Zutat; menge: number | null }[]; geaendert: boolean }
export const entwurfZutat = (z: Zutat) => ({ key: crypto.randomUUID() as string, z, menge: z.menge as number | null })

/** Zutaten mit Mengenfeld, Bearbeiten (nur von Hand) und Entfernen */
export function ZutatenListe({ zutaten, onChange, onHand }: { zutaten: Entwurf['zutaten']; onChange: (x: Entwurf['zutaten']) => void; onHand: (key: string) => void }) {
  const rund = 'grid size-12 shrink-0 place-items-center rounded-full bg-karte2'
  return zutaten.map((x) => (
    <Karte key={x.key}>
      <div className="flex items-end gap-2">
        <div className="min-w-0 flex-1 [overflow-wrap:anywhere]"><ZahlFeld label={x.z.name} einheit={x.z.einheit === 'portion' ? 'Portion' : x.z.einheit} min={0.1} max={5000} wert={x.menge} onChange={(menge) => onChange(zutaten.map((y) => (y.key === x.key ? { ...y, menge } : y)))} /></div>
        {x.z.quelle === 'hand' && <button aria-label={`${x.z.name} bearbeiten`} className={rund} onClick={() => onHand(x.key)}><Pencil size={20} /></button>}
        <button aria-label={`${x.z.name} entfernen`} className={rund} onClick={() => onChange(zutaten.filter((y) => y.key !== x.key))}><Trash2 size={20} /></button>
      </div>
      {x.menge !== null && <p className="mt-2 text-[0.95rem] text-grau">{ganzzahl(werteVon({ ...x.z, menge: x.menge }).kcal)} kcal{x.z.marke && ` · ${x.z.marke}`}</p>}
    </Karte>
  ))
}

export function MahlzeitEditor({ e, setE, onSuchen, onHand, onGespeichert, onZurueck }: { e: Entwurf; setE: (e: Entwurf) => void; onSuchen: () => void; onHand: (key?: string) => void; onGespeichert: (id: string | null, eintragen: boolean) => Promise<unknown> | void; onZurueck: () => void }) {
  const [weg, setWeg] = useState(false)
  const aendere = (x: Partial<Entwurf>) => setE({ ...e, ...x, geaendert: true })
  const fertig = e.zutaten.flatMap((x) => (x.menge === null ? [] : [{ ...x.z, menge: x.menge }]))
  const s = summe(fertig.map(werteVon))
  const ok = !!e.name.trim() && fertig.length > 0 && fertig.length === e.zutaten.length
  const speichern = (eintragen: boolean) => void tue(async () => onGespeichert(await speichereMahlzeit(e.name, fertig, e.id), eintragen))
  return <>
    <ZurueckKnopf onClick={onZurueck} text="Zurück" />
    <Feld label="Name der Mahlzeit"><input aria-label="Name der Mahlzeit" className={eingabeStil} value={e.name} maxLength={100} placeholder="z. B. Skyr mit Haferflocken" onChange={(x) => aendere({ name: x.target.value })} /></Feld>
    <h3 className="-mb-1 font-semibold">Zutaten</h3>
    {!e.zutaten.length && <p className="text-grau">Wähle die Lebensmittel aus, die in die Mahlzeit gehören. Es sind dieselben wie beim einzelnen Eintragen.</p>}
    <ZutatenListe zutaten={e.zutaten} onChange={(zutaten) => aendere({ zutaten })} onHand={onHand} />
    <Knopf art={fertig.length ? 'neben' : 'haupt'} icon={Search} onClick={onSuchen}>Lebensmittel auswählen</Knopf>
    <button onClick={() => onHand()} className="-mt-2 min-h-11 text-akzent">Oder Zutat von Hand eintragen</button>
    {fertig.length > 0 && <div className="text-center" aria-live="polite"><p className="text-3xl font-bold">{ganzzahl(s.kcal)} kcal</p><p className="text-grau">{makroText(s)}</p></div>}
    <Knopf disabled={!ok} onClick={() => speichern(true)}>Speichern und eintragen</Knopf>
    <Knopf art="neben" disabled={!ok} onClick={() => speichern(false)}>Nur speichern</Knopf>
    {e.id && !e.geaendert && <Knopf art="neben" icon={CookingPot} onClick={() => gehe(`rezept-bearbeiten/aus/${e.id}`)}>Als Rezept übernehmen</Knopf>}
    {e.id && <Knopf art="gefahr" icon={Trash2} onClick={() => setWeg(true)}>Mahlzeit löschen</Knopf>}
    {weg && <Bestaetigung titel="Mahlzeit löschen?" text="Schon eingetragene Tage bleiben unverändert." ja="Löschen" gefahr onJa={() => void tue(async () => { await loescheMahlzeit(e.id!); melde('Gelöscht.'); await onGespeichert(null, false) })} onClose={() => setWeg(false)} />}
  </>
}
