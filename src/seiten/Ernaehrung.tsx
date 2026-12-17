import { useLiveQuery } from '../db/live'
import { CalendarDays, ChevronLeft, ChevronRight, CookingPot, Globe, Heart, Pencil, Plus, Repeat, Search, SlidersHorizontal, Trash2 } from 'lucide-react'
import { useEffect, useState } from 'react'
import {
  aendereMenge, eigeneMahlzeiten, fuegeHinzu, haeufigeMahlzeiten, ladeLebensmittel, ladeTag, letzteMenge, loescheEintrag, loescheGruppe, loescheLebensmittel, lokaleLebensmittel, merkeProdukt, produktId, setzeFavorit, speichereEigenes, speichereMahlzeit, trageEigeneEin, trageEin, trageMahlzeitEin, werteVon, zutatAus, type Lebensmittel, type Tag, type Ziele,
} from '../db/ernaehrung'
import { ladeProdukt, suche, type Fund } from '../db/off'
import { ladePlanung, ladePruefer, ladeRezepte, planGegessen, trageRezeptEin } from '../db/rezepte'
import type { Makros } from '../domain/bedarf'
import { ausTag, plusTage, tagAnzeige, tagStr } from '../domain/datum'
import type { Ton } from '../domain/farben'
import type { LebensmittelDaten, MahlzeitEintrag, Zutat } from '../domain/ernaehrung'
import { fuerEintrag, ganzzahl, istVollstaendig, MAHLZEIT_NAME, mengeText, pruefeNaehrwerte, summe, warnungen, type Einheit, type EintragEinheit, type MahlzeitArt, type Pruefling, type Unvollstaendig, type Vorlieben } from '../domain/naehrwerte'
import { kg } from '../domain/progression'
import { jePortion, schlageVor, zielFuerMahlzeit } from '../domain/rezepte'
import { makroText, Tagesstand, WarnListe, ZurueckKnopf } from '../ui/ernaehrung'
import { Bestaetigung, Chip, cx, eingabeStil, Feld, fehlerText, gehe, Karte, Knopf, Laedt, melde, Segment, Sheet, Stepper, tue, ZahlFeld } from '../ui/kit'
import { entwurfZutat, MahlzeitEditor, VonHand, type Entwurf } from './EigeneMahlzeit'
import { KalenderSheet } from '../ui/kalender'
import { Wischzeile } from '../ui/wischen'
import { ErnaehrungAngaben } from './ErnaehrungAngaben'

/** Datum von heute. Zieht nach, wenn die App am nächsten Tag wieder geöffnet wird. */
function useHeute(): string {
  const [h, setH] = useState(() => tagStr(new Date()))
  useEffect(() => {
    const f = () => setH(tagStr(new Date()))
    document.addEventListener('visibilitychange', f)
    return () => document.removeEventListener('visibilitychange', f)
  }, [])
  return h
}

/** Lebensmittel, dessen Nährwerte noch Lücken haben dürfen */
type Offen = Omit<LebensmittelDaten, 'pro100'> & { pro100: Unvollstaendig }

// ---------- Menge ----------
function MengeWahl({ einheit, portionen, menge, setMenge, pro100 }: { einheit: EintragEinheit; portionen: LebensmittelDaten['portionen']; menge: number; setMenge: (n: number) => void; pro100: Makros }) {
  const [n, setN] = useState(0)
  const w = fuerEintrag({ pro100, menge, einheit })
  const stueck = einheit === 'portion'
  const titel = stueck ? 'Portionen' : `Menge in ${einheit}`
  const waehle = (m: number) => { setMenge(m); setN((x) => x + 1) }
  const wahl = stueck ? [0.5, 1, 2].map((m) => ({ name: '', menge: m })) : [...portionen, ...(portionen.some((p) => p.menge === 100) ? [] : [{ name: '', menge: 100 }])]
  return <>
    <div><p className="text-center text-grau">{titel}</p><Stepper key={n} gross label={titel} wert={menge} stufe={stueck ? 0.5 : 10} min={stueck ? 0.5 : 1} max={stueck ? 50 : 5000} onChange={setMenge} /></div>
    <div className="flex flex-wrap justify-center gap-2">{wahl.map((p) => <Chip key={`${p.name}${p.menge}`} an={menge === p.menge} onClick={() => waehle(p.menge)}>{p.name ? `${p.name} (${mengeText(p.menge, einheit)})` : mengeText(p.menge, einheit)}</Chip>)}</div>
    <div className="text-center" aria-live="polite"><p className="text-3xl font-bold">{ganzzahl(w.kcal)} kcal</p><p className="text-grau">{makroText(w)}</p></div>
  </>
}

function Produktangaben({ l }: { l: Offen }) {
  const p = l.pro100
  const z = (t: string, w: number | null, e = 'g') => <p className="flex justify-between gap-3 border-t border-rand py-1.5 first-of-type:border-0"><span className="text-grau">{t}</span><span>{w === null ? 'keine Angabe' : `${kg(Math.round(w * 10) / 10)} ${e}`}</span></p>
  return (
    <Karte>
      <h3 className="mb-1 font-semibold">Je 100 {l.einheit}</h3>
      {z('Kalorien', p.kcal, 'kcal')}{z('Protein', p.protein)}{z('Kohlenhydrate', p.kh)}{z('davon Zucker', p.zucker)}{z('Fett', p.fett)}{z('davon gesättigt', p.gesaettigt)}{z('Ballaststoffe', p.ballaststoffe)}{z('Salz', p.salz)}
      {l.zutaten && <p className="mt-2 text-[0.95rem] text-grau">Zutaten: {l.zutaten}</p>}
    </Karte>
  )
}

// ---------- Lebensmittel ansehen und eintragen ----------
type Auswahl = { fund: Fund } | { lokal: Lebensmittel }
interface Vorlage { l?: Offen; name?: string; id?: string }
function Detail({ a, v, tag, art, onZutat, zutatText = 'Zur Mahlzeit hinzufügen', onFertig, onAnpassen, onZurueck }: { a: Auswahl; v: Vorlieben; tag: string; art: MahlzeitArt; /** gesetzt: nicht eintragen, sondern als Zutat übernehmen */ onZutat?: (z: Zutat) => void; zutatText?: string; onFertig: () => void; onAnpassen: (l: Vorlage) => void; onZurueck: () => void }) {
  const lokal = 'lokal' in a ? a.lokal : null
  const [fund, setFund] = useState('fund' in a ? a.fund : null)
  const [laedt, setLaedt] = useState('fund' in a)
  const [luecke, setLuecke] = useState(false)
  const [menge, setMenge] = useState<number | null>(null)
  const [weg, setWeg] = useState(false)
  const id = 'fund' in a ? produktId(a.fund.code) : a.lokal.id
  const gespeichert = useLiveQuery(() => ladeLebensmittel(id), [id])
  const l: Offen = fund ?? gespeichert ?? lokal!
  useEffect(() => {
    void letzteMenge(id).then((m) => setMenge(m ?? l.portionen.find((p) => p.name === '1 Portion')?.menge ?? 100), () => setMenge(100))
    if (!('fund' in a)) return
    let da = true
    ladeProdukt(a.fund.code)
      .then((f) => { if (da && f) setFund({ ...f, scans: a.fund.scans }); else if (da) setLuecke(true) }, () => { if (da) setLuecke(true) })
      .finally(() => { if (da) setLaedt(false) })
    return () => { da = false }
    // eslint-disable-next-line
  }, [])
  const eigen = !!lokal?.eigen
  const hinweise = fund ? fund.hinweise : lokal && !lokal.eigen ? lokal.hinweise : pruefeNaehrwerte(l.pro100)
  const sichern = async () => (fund ? merkeProdukt(fund) : id)
  const voll = istVollstaendig(l.pro100)
  return <>
    <ZurueckKnopf onClick={onZurueck} text="Zurück zur Auswahl" />
    <div className="flex items-start gap-3">
      <div className="min-w-0 flex-1"><h3 className="text-2xl font-bold leading-tight [overflow-wrap:anywhere]">{l.name}</h3><p className="text-grau">{l.marke || (eigen ? 'Eigenes Lebensmittel' : 'Ohne Markenangabe')}</p></div>
      {voll && <button aria-label="Favorit" aria-pressed={!!gespeichert?.favorit} onClick={() => void tue(async () => setzeFavorit(await sichern(), !gespeichert?.favorit))} className="grid size-12 shrink-0 place-items-center rounded-full bg-karte2"><Heart size={22} className={gespeichert?.favorit ? 'text-akzent' : ''} fill={gespeichert?.favorit ? 'currentColor' : 'none'} /></button>}
    </div>
    <WarnListe warnungen={warnungen(l, v)} hinweise={hinweise} />
    {laedt && <p className="text-[0.95rem] text-grau" role="status">Allergene und Zutaten werden geprüft …</p>}
    {luecke && <p className="text-[0.95rem] text-bernstein">Die vollständigen Angaben zu Allergenen und Spuren ließen sich nicht laden. Prüfe bei Allergien die Packung.</p>}
    {istVollstaendig(l.pro100) ? menge !== null && <>
      <MengeWahl einheit={l.einheit} portionen={l.portionen} menge={menge} setMenge={setMenge} pro100={l.pro100} />
      <Knopf icon={Plus} onClick={() => void tue(async () => { if (onZutat) return onZutat(await zutatAus(await sichern(), menge)); await trageEin(tag, art, await sichern(), menge); melde(`${l.name} eingetragen.`); onFertig() })}>{onZutat ? zutatText : 'Eintragen'}</Knopf>
    </> : <p className="text-grau">Damit kann die App nicht rechnen. Ergänze die fehlenden Werte von der Packung, dann wird daraus ein eigenes Lebensmittel.</p>}
    <Knopf art={voll ? 'neben' : 'haupt'} icon={Pencil} onClick={() => onAnpassen({ l, id: eigen ? lokal!.id : undefined })}>{!voll ? 'Werte ergänzen' : eigen ? 'Lebensmittel bearbeiten' : 'Werte korrigieren'}</Knopf>
    <Produktangaben l={l} />
    {!eigen && <p className="text-[0.9rem] text-grau">Daten: <a className="inline-block py-1 text-akzent underline underline-offset-2" href={`https://world.openfoodfacts.org/product/${id.slice(4)}`} target="_blank" rel="noreferrer">Open Food Facts</a>, Lizenz ODbL. Die Angaben stammen von Freiwilligen.</p>}
    {lokal && <Knopf art="gefahr" icon={Trash2} onClick={() => setWeg(true)}>Von der Liste entfernen</Knopf>}
    {weg && <Bestaetigung titel="Lebensmittel entfernen?" text="Schon eingetragene Mahlzeiten bleiben unverändert." ja="Entfernen" gefahr onJa={() => void tue(async () => { await loescheLebensmittel(id); onZurueck() })} onClose={() => setWeg(false)} />}
  </>
}

// ---------- Eigenes Lebensmittel ----------
const LEER: Unvollstaendig = { kcal: null, protein: null, kh: null, fett: null, zucker: null, gesaettigt: null, ballaststoffe: null, salz: null }
function Eigenes({ vor, onFertig, onZurueck }: { vor: Vorlage; onFertig: (l: Lebensmittel) => void; onZurueck: () => void }) {
  const alt = vor.l?.portionen[0]
  const [name, setName] = useState(vor.l?.name ?? vor.name ?? '')
  const [marke, setMarke] = useState(vor.l?.marke ?? '')
  const [einheit, setEinheit] = useState<Einheit>(vor.l?.einheit ?? 'g')
  const [p, setP] = useState<Unvollstaendig>(vor.l?.pro100 ?? LEER)
  const [portion, setPortion] = useState(alt?.menge ?? null)
  const feld = (k: keyof Unvollstaendig, l: string, max = 100, e = 'g') => <ZahlFeld label={l} einheit={e} min={0} max={max} wert={p[k]} onChange={(x) => setP((y) => ({ ...y, [k]: x }))} />
  const voll = istVollstaendig(p)
  const speichern = () => void tue(async () => {
    if (!istVollstaendig(p)) return
    const portionen = [...(portion ? [{ name: alt?.name ?? '1 Portion', menge: portion }] : []), ...(vor.l?.portionen.slice(1) ?? [])]
    const { zutaten, allergene, spuren, angabenVorhanden, vegetarisch, vegan } = vor.l ?? { zutaten: '', allergene: [], spuren: [], angabenVorhanden: false, vegetarisch: null, vegan: null }
    const id = await speichereEigenes({ name, marke, einheit, pro100: p, portionen, zutaten, allergene, spuren, angabenVorhanden, vegetarisch, vegan }, vor.id)
    onFertig((await ladeLebensmittel(id))!)
  })
  return <>
    <ZurueckKnopf onClick={onZurueck} text="Zurück" />
    <Feld label="Name"><input aria-label="Name" className={eingabeStil} value={name} maxLength={200} onChange={(e) => setName(e.target.value)} /></Feld>
    <Feld label="Marke (optional)"><input aria-label="Marke" className={eingabeStil} value={marke} maxLength={200} onChange={(e) => setMarke(e.target.value)} /></Feld>
    <Feld label="Nährwerte je 100"><Segment label="Einheit" wert={einheit} optionen={[['g', 'Gramm'], ['ml', 'Milliliter']]} onChange={setEinheit} /></Feld>
    <div className="grid grid-cols-2 gap-3">{feld('kcal', 'Kalorien', 900, 'kcal')}{feld('protein', 'Protein')}{feld('kh', 'Kohlenhydrate')}{feld('fett', 'Fett')}</div>
    <ZahlFeld label={`${alt?.name ?? '1 Portion'} (optional)`} einheit={einheit} optional min={1} max={5000} wert={portion} onChange={setPortion} />
    {voll && pruefeNaehrwerte(p).map((h) => <p key={h} className="text-bernstein">{h} Bitte prüfe die Packung.</p>)}
    <Knopf disabled={!name.trim() || !voll} onClick={speichern}>Speichern</Knopf>
  </>
}

// ---------- Hinzufügen ----------
function Zeile({ name, marke, text, warn, onClick }: { name: string; marke: string; text: string; warn: 'rot' | 'bernstein' | null; onClick: () => void }) {
  return (
    <button onClick={onClick} className="flex min-h-14 w-full items-center gap-3 border-t border-rand py-2 text-left first-of-type:border-0">
      <span className="min-w-0 flex-1"><span className="block truncate font-semibold">{name}</span><span className="block truncate text-[0.95rem] text-grau">{marke && `${marke} · `}{text}</span></span>
      {warn && <span className={cx('shrink-0 text-[0.9rem]', warn === 'rot' ? 'text-rot' : 'text-bernstein')}>{warn === 'rot' ? 'Allergie' : 'Hinweis'}</span>}
      <ChevronRight size={20} className="shrink-0 text-grau" aria-hidden />
    </button>
  )
}
/** Mit onZutat wird nichts eingetragen, sondern eine Zutat für ein Rezept ausgewählt. */
export function Hinzufuegen({ tag, art, v, onZutat, onClose }: { tag: string; art: MahlzeitArt; v: Vorlieben; onZutat?: (z: Zutat) => void; onClose: () => void }) {
  const [q, setQ] = useState('')
  const [wahl, setWahl] = useState<Auswahl | null>(null)
  const [eigen, setEigen] = useState<Vorlage | null>(null)
  const [netz, setNetz] = useState<{ q: string; funde?: Fund[]; fehler?: string } | null>(null)
  const lokal = useLiveQuery(() => lokaleLebensmittel(q), [q])
  // Was nur aus einer eigenen Mahlzeit besteht, steht schon dort
  const haeufig = useLiveQuery(() => haeufigeMahlzeiten(art, tag), [art, tag])?.filter((h) => !h.eintraege[0].gruppe || h.eintraege.some((e) => e.gruppe?.id !== h.eintraege[0].gruppe!.id))
  const eigene = useLiveQuery(() => eigeneMahlzeiten(q), [q])
  // Ohne Suche nur Lieblingsrezepte, damit die Liste kurz bleibt
  const rezepte = useLiveQuery(async () => { const w = q.trim().toLowerCase(), p = await ladePruefer(v); return (await ladeRezepte()).filter((r) => (w ? r.name.toLowerCase().includes(w) : r.favorit)).slice(0, 5).map((r) => ({ r, warn: p(r).some((x) => x.art === 'allergie' || x.art === 'form' || x.art === 'ungemocht') })) }, [q, v])
  const [entwurf, setEntwurf] = useState<Entwurf | null>(null)
  /** Suche läuft gerade für eine Zutat der eigenen Mahlzeit */
  const [zutat, setZutat] = useState(!!onZutat)
  const [hand, setHand] = useState<{ key?: string } | null>(null)
  const [verwerfen, setVerwerfen] = useState<(() => void) | null>(null)
  const frage = (f: () => void) => (entwurf?.geaendert ? setVerwerfen(() => f) : f())
  const neueSuche = () => { setQ(''); setNetz(null) }
  const nimm = (z: Zutat, key?: string) => {
    if (onZutat) return onZutat(z)
    setEntwurf((e) => e && { ...e, geaendert: true, zutaten: key ? e.zutaten.map((x) => (x.key === key ? { ...x, z } : x)) : [...e.zutaten, entwurfZutat(z)] })
    setWahl(null); setHand(null); setZutat(false); neueSuche()
  }
  const eintragen = async (id: string, name: string) => { await trageEigeneEin(tag, art, id); melde(`${name} eingetragen.`); onClose() }
  const vonHand = async (z: Zutat, merken: boolean) => {
    if (merken) return eintragen(await speichereMahlzeit(z.name, [z]), z.name)
    await fuegeHinzu(tag, art, [z]); melde(`${z.name} eingetragen.`); onClose()
  }
  const such = q.trim()
  const sucht = !!netz && !netz.funde && !netz.fehler
  const starte = async () => {
    if (such.length < 2 || sucht) return
    ;(document.activeElement as HTMLElement | null)?.blur()
    setNetz({ q: such })
    const ende = (x: { funde?: Fund[]; fehler?: string }) => setNetz((n) => (n?.q === such ? { q: such, ...x } : n))
    try { ende({ funde: await suche(such) }) } catch (e) { ende({ fehler: fehlerText(e) }) }
  }
  const warn = (l: Pruefling, hinweise: string[]) => {
    const w = warnungen(l, v).filter((x) => x.art !== 'unbekannt')
    return w.some((x) => x.art === 'allergie') ? 'rot' as const : w.length || hinweise.length ? 'bernstein' as const : null
  }
  const kcal = (l: Offen) => (istVollstaendig(l.pro100) ? `${ganzzahl(l.pro100.kcal)} kcal je 100 ${l.einheit}` : 'Nährwerte unvollständig')
  return (
    <Sheet titel={eigen ? (eigen.id ? 'Bearbeiten' : 'Eigenes Lebensmittel') : hand ? 'Von Hand eintragen' : zutat ? 'Zutat hinzufügen' : entwurf ? 'Eigene Mahlzeit' : MAHLZEIT_NAME[art]} onClose={() => frage(onClose)} hoch>
      {verwerfen && <Bestaetigung titel="Änderungen verwerfen?" text="Die eigene Mahlzeit ist noch nicht gespeichert." ja="Verwerfen" gefahr onJa={verwerfen} onClose={() => setVerwerfen(null)} />}
      {eigen ? <Eigenes vor={eigen} onZurueck={() => setEigen(null)} onFertig={(l) => { setEigen(null); setWahl({ lokal: l }) }} />
        : hand ? <VonHand vor={entwurf?.zutaten.find((x) => x.key === hand.key)?.z} merkbar={!entwurf} knopf={!entwurf ? 'Eintragen' : hand.key ? 'Übernehmen' : 'Zur Mahlzeit hinzufügen'} onZurueck={() => setHand(null)} onFertig={(z, merken) => (entwurf ? nimm(z, hand.key) : vonHand(z, merken))} />
        : wahl ? <Detail onZutat={zutat ? (z) => nimm(z) : undefined} zutatText={onZutat && 'Zum Rezept hinzufügen'} key={'fund' in wahl ? wahl.fund.code : wahl.lokal.id} a={wahl} v={v} tag={tag} art={art} onFertig={onClose} onAnpassen={setEigen} onZurueck={() => setWahl(null)} />
        : entwurf && !zutat ? <MahlzeitEditor e={entwurf} setE={setEntwurf} onSuchen={() => { neueSuche(); setZutat(true) }} onHand={(key) => setHand({ key })} onZurueck={() => frage(() => setEntwurf(null))}
          onGespeichert={(id, sofort) => { if (id && sofort) return eintragen(id, entwurf.name.trim()); if (id) melde('Mahlzeit gespeichert.'); setEntwurf(null) }} />
        : <>
          {zutat && !onZutat && <ZurueckKnopf onClick={() => { neueSuche(); setZutat(false) }} text="Zurück zur Mahlzeit" />}
          <form onSubmit={(e) => { e.preventDefault(); void starte() }} className="flex gap-2" role="search">
            <label className={cx(eingabeStil, 'flex min-w-0 flex-1 items-center gap-2')}><Search size={18} className="shrink-0 text-grau" aria-hidden /><input aria-label="Lebensmittel suchen" enterKeyHint="search" autoCorrect="off" value={q} onChange={(e) => { setQ(e.target.value); setNetz(null) }} placeholder="z. B. Magerquark" className="min-h-12 w-full min-w-0 bg-transparent outline-none" /></label>
            <button type="submit" disabled={such.length < 2 || sucht} className="min-h-12 shrink-0 rounded-2xl bg-akzent px-4 font-semibold text-auf-akzent disabled:opacity-40">Suchen</button>
          </form>
          {!zutat && !!eigene?.length && (
            <Karte className="!py-2"><h3 className="pt-1 font-semibold">Eigene Mahlzeiten</h3>
              {eigene.map((m) => (
                <div key={m.id} className="flex items-center gap-1 border-t border-rand first-of-type:border-0">
                  <button aria-label={`${m.name} eintragen`} onClick={() => void tue(() => eintragen(m.id, m.name))} className="flex min-h-14 min-w-0 flex-1 items-center gap-3 py-2 text-left"><Plus size={20} className="shrink-0 text-akzent" aria-hidden /><span className="min-w-0 flex-1"><span className="block truncate font-semibold">{m.name}</span><span className="block truncate text-[0.95rem] text-grau">{ganzzahl(summe(m.zutaten.map(werteVon)).kcal)} kcal · {makroText(summe(m.zutaten.map(werteVon)))}</span></span></button>
                  <button aria-label={`${m.name} bearbeiten`} onClick={() => setEntwurf({ id: m.id, name: m.name, zutaten: m.zutaten.map(entwurfZutat), geaendert: false })} className="grid size-12 shrink-0 place-items-center text-grau"><Pencil size={20} /></button>
                </div>
              ))}
            </Karte>
          )}
          {!zutat && !!rezepte?.length && (
            <Karte className="!py-2"><h3 className="pt-1 font-semibold">{such ? 'Rezepte' : 'Lieblingsrezepte'}</h3>
              {rezepte.map(({ r, warn: w }) => (
                <div key={r.id} className="flex items-center gap-1 border-t border-rand first-of-type:border-0">
                  <button aria-label={`${r.name}, 1 Portion eintragen`} onClick={() => void tue(async () => { await trageRezeptEin(tag, art, r.id, 1); melde(`${r.name} eingetragen.`); onClose() })} className="flex min-h-14 min-w-0 flex-1 items-center gap-3 py-2 text-left"><Plus size={20} className="shrink-0 text-akzent" aria-hidden /><span className="min-w-0 flex-1"><span className="block truncate font-semibold">{r.name}</span><span className={cx('block truncate text-[0.95rem]', w ? 'text-bernstein' : 'text-grau')}>{w ? 'Passt nicht zu deinen Angaben' : `1 Portion · ${ganzzahl(jePortion(r).kcal)} kcal · ${ganzzahl(jePortion(r).protein)} g Protein`}</span></span></button>
                  <button aria-label={`${r.name} ansehen`} onClick={() => gehe(`rezept/${r.id}/1/${art}/${tag}`)} className="grid size-12 shrink-0 place-items-center text-grau"><ChevronRight size={20} /></button>
                </div>
              ))}
            </Karte>
          )}
          {!zutat && !such && !!haeufig?.length && (
            <Karte className="!py-2"><h3 className="pt-1 font-semibold">Wieder eintragen</h3>
              {haeufig.map((h) => <button key={h.schluessel} onClick={() => void tue(async () => { await trageMahlzeitEin(tag, art, h); melde('Mahlzeit eingetragen.'); onClose() })} className="flex min-h-14 w-full items-center gap-3 border-t border-rand py-2 text-left first-of-type:border-0"><Repeat size={20} className="shrink-0 text-akzent" aria-hidden /><span className="min-w-0 flex-1"><span className="block truncate">{h.eintraege.map((e) => e.name).join(', ')}</span><span className="block text-[0.95rem] text-grau">{ganzzahl(h.summe.kcal)} kcal{h.anzahl > 1 && ` · ${h.anzahl}× gegessen`}</span></span></button>)}
            </Karte>
          )}
          {!!lokal?.length && <Karte className="!py-2"><h3 className="pt-1 font-semibold">{such ? 'Auf diesem Gerät' : 'Häufig und zuletzt'}</h3>{lokal.slice(0, such ? 8 : 25).map((l) => <Zeile key={l.id} name={l.name} marke={l.marke} text={kcal(l)} warn={warn(l, l.eigen ? [] : l.hinweise)} onClick={() => setWahl({ lokal: l })} />)}</Karte>}
          {sucht && <p role="status" className="text-center text-grau">Suche läuft …</p>}
          {netz?.fehler && <p role="alert" className="rounded-2xl border border-bernstein/35 bg-bernsteinkarte p-4">{netz.fehler}</p>}
          {!!netz?.funde?.length && (
            <Karte className="!py-2"><h3 className="flex items-center gap-2 pt-1 font-semibold"><Globe size={18} aria-hidden />Open Food Facts</h3>
              {netz.funde.map((f) => <Zeile key={f.code} name={f.name} marke={f.marke} text={kcal(f)} warn={warn(f, istVollstaendig(f.pro100) ? f.hinweise : [])} onClick={() => setWahl({ fund: f })} />)}
              <p className="border-t border-rand py-2 text-[0.9rem] text-grau">Daten von openfoodfacts.org, Lizenz ODbL</p>
            </Karte>
          )}
          {netz?.funde?.length === 0 && <p className="text-grau">Nichts gefunden. Versuch einen kürzeren Namen oder lege das Lebensmittel selbst an.</p>}
          {!netz && such.length > 1 && <p className="text-[0.95rem] text-grau">Tippe auf „Suchen“, um bei Open Food Facts nachzusehen.</p>}
          {!such && lokal?.length === 0 && <p className="text-grau">Suche nach einem Lebensmittel oder lege ein eigenes an. Was du einmal einträgst, bleibt auf dem Gerät und ist auch ohne Internet da.</p>}
          {!zutat && <Knopf art="neben" icon={CookingPot} onClick={() => gehe(`rezepte/${art}/${tag}`)}>Rezept auswählen</Knopf>}
          {!zutat && <Knopf art="neben" icon={Plus} onClick={() => setEntwurf({ name: such, zutaten: [], geaendert: false })}>Eigene Mahlzeit anlegen</Knopf>}
          {!zutat && <Knopf art="neben" icon={Pencil} onClick={() => setHand({})}>Von Hand eintragen</Knopf>}
          <Knopf art="neben" icon={Plus} onClick={() => setEigen({ name: such })}>Eigenes Lebensmittel anlegen</Knopf>
        </>}
    </Sheet>
  )
}

function EintragSheet({ e, onClose }: { e: MahlzeitEintrag; onClose: () => void }) {
  const [menge, setMenge] = useState(e.menge)
  const [weg, setWeg] = useState(false)
  const l = useLiveQuery(() => ladeLebensmittel(e.lebensmittelId), [e.lebensmittelId])
  if (weg) return <Bestaetigung titel="Eintrag löschen?" text={`${e.name}, ${mengeText(e.menge, e.einheit)}`} ja="Löschen" gefahr onJa={() => void tue(async () => { await loescheEintrag(e.id); melde('Gelöscht.') })} onClose={onClose} />
  return (
    <Sheet titel={e.name} onClose={onClose}>
      {e.marke && <p className="-mt-3 text-grau">{e.marke}</p>}
      <MengeWahl einheit={e.einheit} portionen={l?.portionen ?? []} menge={menge} setMenge={setMenge} pro100={e.pro100} />
      <Knopf disabled={menge === e.menge} onClick={() => void tue(async () => { await aendereMenge(e.id, menge); melde('Gespeichert.'); onClose() })}>Speichern</Knopf>
      <Knopf art="gefahr" icon={Trash2} onClick={() => setWeg(true)}>Eintrag löschen</Knopf>
    </Sheet>
  )
}

function GruppeSheet({ es, onEintrag, onClose }: { es: MahlzeitEintrag[]; onEintrag: (e: MahlzeitEintrag) => void; onClose: () => void }) {
  const [weg, setWeg] = useState(false)
  const g = es[0].gruppe!, s = summe(es.map(werteVon))
  if (weg) return <Bestaetigung titel="Mahlzeit löschen?" text={`${g.name} wird aus diesem Tag entfernt. Die gespeicherte Mahlzeit bleibt erhalten.`} ja="Löschen" gefahr onJa={() => void tue(async () => { await loescheGruppe(es[0].mealId, g.id); melde('Gelöscht.') })} onClose={onClose} />
  return (
    <Sheet titel={g.name} onClose={onClose}>
      <div className="text-center"><p className="text-3xl font-bold">{ganzzahl(s.kcal)} kcal</p><p className="text-grau">{makroText(s)}</p></div>
      <Karte className="!py-2">{es.map((e) => <EintragZeile key={e.id} e={e} onClick={() => onEintrag(e)} />)}</Karte>
      <p className="text-[0.95rem] text-grau">Tippe auf eine Zutat, um die Menge nur für diesen Tag zu ändern.</p>
      <Knopf art="gefahr" icon={Trash2} onClick={() => setWeg(true)}>Ganze Mahlzeit löschen</Knopf>
    </Sheet>
  )
}

// ---------- Tagesübersicht ----------
/** Farbton je Mahlzeit im bunten Modus */
const MAHLZEIT_TON: Record<MahlzeitArt, Ton> = { fruehstueck: 'gelb', mittag: 'orange', abend: 'lila', snack: 'pink' }
const TagZeile = ({ name, text, kcal, onClick, loesche }: { name: string; text: string; kcal: number; onClick: () => void; loesche: () => Promise<unknown> }) => <Wischzeile name={name} className="border-t border-rand first:border-0" onLoeschen={() => tue(async () => { await loesche(); melde(`${name} gelöscht.`) })}><button onClick={onClick} className="flex min-h-13 w-full touch-pan-y items-center gap-3 py-1.5 text-left"><span className="min-w-0 flex-1"><span className="block truncate">{name}</span><span className="block truncate text-[0.95rem] text-grau">{text}</span></span><span className="shrink-0 tabular-nums">{ganzzahl(kcal)} kcal</span></button></Wischzeile>
const EintragZeile = ({ e, onClick }: { e: MahlzeitEintrag; onClick: () => void }) => <TagZeile name={e.name} text={`${mengeText(e.menge, e.einheit)}${e.marke && ` · ${e.marke}`}`} kcal={werteVon(e).kcal} onClick={onClick} loesche={() => loescheEintrag(e.id)} />
/** Einträge einer eigenen Mahlzeit stehen zusammen in einer Zeile. */
function Eintraege({ es, onEintrag, onGruppe }: { es: MahlzeitEintrag[]; onEintrag: (e: MahlzeitEintrag) => void; onGruppe: (id: string) => void }) {
  const inGruppe = (id: string) => es.filter((e) => e.gruppe?.id === id)
  return <div className="mt-2 border-t border-rand">{es.map((e) => {
    if (!e.gruppe) return <EintragZeile key={e.id} e={e} onClick={() => onEintrag(e)} />
    const g = inGruppe(e.gruppe.id)
    if (g[0].id !== e.id) return null
    return <TagZeile key={e.id} name={e.gruppe.name} text={g.length === 1 && e.name === e.gruppe.name ? mengeText(e.menge, e.einheit) : g.map((x) => x.name).join(', ')} kcal={summe(g.map(werteVon)).kcal} onClick={() => onGruppe(e.gruppe!.id)} loesche={() => loescheGruppe(e.mealId, e.gruppe!.id)} />
  })}</div>
}
/** Rezepte, die zu den noch offenen Makros von heute passen */
function Vorschlaege({ t }: { t: Tag & { z: Ziele } }) {
  const rest: Makros = { kcal: t.ziele.kcal - t.summe.kcal, protein: Math.max(0, t.ziele.protein - t.summe.protein), kh: Math.max(0, t.ziele.kh - t.summe.kh), fett: Math.max(0, t.ziele.fett - t.summe.fett) }
  const leer = t.mahlzeiten.filter((m) => m.art !== 'snack' && !m.eintraege.length).map((m) => m.art)
  // Vergangene Mahlzeiten ohne Eintrag wurden wahrscheinlich ausgelassen
  const h = new Date().getHours(), offen = leer.filter((a) => a === 'abend' || (a === 'mittag' ? h < 16 : h < 11)), art = offen[0] ?? 'snack'
  const { ziel, teiler } = zielFuerMahlzeit(rest, offen.length)
  const [mehr, setMehr] = useState(false)
  const v = useLiveQuery(async () => schlageVor(ziel, await ladeRezepte(), await ladePruefer(t.z.angaben)), [ziel.kcal, ziel.protein, ziel.kh, ziel.fett, t.z.angaben])
  if (!v?.length) return null
  return (
    <Karte className="!py-3"><h2 className="text-lg font-semibold">Passt zu deinen offenen Makros</h2>
      <p className="text-[0.95rem] text-grau">{teiler > 1 ? `Für ${MAHLZEIT_NAME[art]} etwa ${ganzzahl(ziel.kcal)} kcal. Der Rest des Tages ist auf ${teiler} Mahlzeiten verteilt.` : `Noch offen: ${ganzzahl(rest.kcal)} kcal, ${makroText(rest)}`}</p>
      {v.slice(0, mehr ? 5 : 2).map((x) => <button key={x.rezept.id} onClick={() => gehe(`rezept/${x.rezept.id}/${x.portionen}/${art}`)} className="flex min-h-14 w-full items-center gap-3 border-t border-rand py-2 text-left first-of-type:mt-2"><span className="min-w-0 flex-1"><span className="block font-semibold">{x.rezept.name}</span><span className="block text-[0.95rem] text-grau">{mengeText(x.portionen, 'portion')} · {ganzzahl(x.werte.kcal)} kcal · {makroText(x.werte)}</span></span><ChevronRight size={20} className="shrink-0 text-grau" aria-hidden /></button>)}
      {!mehr && v.length > 2 && <button onClick={() => setMehr(true)} className="min-h-11 text-akzent">Mehr Vorschläge</button>}
    </Karte>
  )
}

export default function Ernaehrung() {
  const heute = useHeute()
  const [gewaehlt, setGewaehlt] = useState<string | null>(null)
  const tag = gewaehlt ?? heute
  const t = useLiveQuery(() => ladeTag(tag, heute), [tag, heute])
  const plan = useLiveQuery(() => ladePlanung(tag, 1), [tag])
  const [neu, setNeu] = useState<MahlzeitArt | null>(null)
  const [eintrag, setEintrag] = useState<MahlzeitEintrag | null>(null)
  const [gruppe, setGruppe] = useState<string | null>(null)
  const [kalender, setKalender] = useState(false)
  if (t === undefined) return <Laedt />
  if (!t) return <ErnaehrungAngaben />
  const springe = (n: number) => { const x = plusTage(tag, n); setGewaehlt(x >= heute ? null : x) }
  const name = tag === heute ? 'Heute' : tag === plusTage(heute, -1) ? 'Gestern' : ausTag(tag).toLocaleDateString('de-DE', { weekday: 'long' })
  const rund = 'grid size-11 shrink-0 place-items-center rounded-full bg-karte2 disabled:opacity-30'
  const offen = gruppe ? t.mahlzeiten.flatMap((m) => m.eintraege).filter((e) => e.gruppe?.id === gruppe) : []
  return (
    <div className="auf mx-auto max-w-xl px-4 pb-28 pt-(--oben)">
      <header className="mb-4 flex items-center gap-1.5">
        <div className="min-w-0 flex-1"><p className="text-grau">{tag.slice(0, 4) === heute.slice(0, 4) ? `Ernährung · ${tagAnzeige(tag)}` : `${tagAnzeige(tag)} ${tag.slice(0, 4)}`}</p><h1 className="text-3xl font-bold leading-tight">{name}</h1></div>
        <button aria-label="Kalender" className={rund} onClick={() => setKalender(true)}><CalendarDays size={22} /></button>
        <button aria-label="Vorheriger Tag" className={rund} onClick={() => springe(-1)}><ChevronLeft size={22} /></button>
        <button aria-label="Nächster Tag" disabled={tag === heute} className={rund} onClick={() => springe(1)}><ChevronRight size={22} /></button>
      </header>
      {tag !== heute && <button onClick={() => setGewaehlt(null)} className="-mt-3 mb-2 min-h-11 pr-4 text-akzent">Zurück zu heute</button>}
      <div className="flex flex-col gap-3">
        <Karte><Tagesstand summe={t.summe} ziele={t.ziele} ober={tag === heute ? 'Kalorien heute' : 'Kalorien an diesem Tag'} /></Karte>
        {t.mahlzeiten.map((m) => (
          <div key={m.art} data-ton={MAHLZEIT_TON[m.art]}><Karte className="!py-2">
            <div className="flex items-center gap-3">
              <div className="min-w-0 flex-1"><h2 className="text-lg font-semibold">{MAHLZEIT_NAME[m.art]}</h2><p className="text-[0.95rem] text-grau">{m.eintraege.length ? `${ganzzahl(m.summe.kcal)} kcal · ${ganzzahl(m.summe.protein)} g Protein` : 'Noch nichts eingetragen'}</p></div>
              <button aria-label={`${MAHLZEIT_NAME[m.art]} hinzufügen`} onClick={() => setNeu(m.art)} className="grid size-12 shrink-0 place-items-center rounded-full bg-akzent/15 text-akzent"><Plus size={24} /></button>
            </div>
            {m.eintraege.length > 0 && <Eintraege es={m.eintraege} onEintrag={setEintrag} onGruppe={setGruppe} />}
            {plan?.filter((p) => p.art === m.art && !p.eingetragenAt).map((p) => <div key={p.id} className="mt-2 flex items-center gap-3 border-t border-rand pt-2"><button onClick={() => gehe(`rezept/${p.recipeId}/${p.portionen}/${p.art}/${tag}`)} className="min-h-11 min-w-0 flex-1 text-left"><span className="block text-[0.9rem] text-grau">Geplant · {mengeText(p.portionen, 'portion')}</span><span className="block truncate">{p.name}</span></button><Knopf klein art="neben" aria-label={`${p.name} eintragen`} onClick={() => void tue(async () => { await planGegessen(p.id); melde(`${p.name} eingetragen.`) })}>Eintragen</Knopf></div>)}
          </Karte></div>
        ))}
        {tag === heute && <Vorschlaege t={t} />}
        <div className="grid grid-cols-2 gap-3"><Knopf art="neben" icon={CookingPot} className="!px-2 !text-base" onClick={() => gehe('rezepte')}>Rezepte</Knopf><Knopf art="neben" icon={CalendarDays} className="!px-2 !text-base" onClick={() => gehe('mahlzeitenplan')}>Mahlzeitenplan</Knopf></div>
        <Knopf art="neben" icon={SlidersHorizontal} onClick={() => gehe('ernaehrung-ziele')}>Ziele und Berechnung</Knopf>
      </div>
      {kalender && <KalenderSheet tag={tag} heute={heute} onWahl={(x) => { setGewaehlt(x >= heute ? null : x); setKalender(false) }} onClose={() => setKalender(false)} />}
      {neu && <Hinzufuegen tag={tag} art={neu} v={t.z.angaben} onClose={() => setNeu(null)} />}
      {offen.length > 0 && !eintrag && <GruppeSheet es={offen} onEintrag={setEintrag} onClose={() => setGruppe(null)} />}
      {eintrag && <EintragSheet e={eintrag} onClose={() => setEintrag(null)} />}
    </div>
  )
}
