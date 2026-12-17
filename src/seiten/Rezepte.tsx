// Rezepte, Vorschläge zu den offenen Makros und Mahlzeitenplan.
import { CalendarDays, Check, ChevronLeft, ChevronRight, Clock, Heart, Pencil, Plus, Search, Trash2, Users } from 'lucide-react'
import { useState, type ReactNode } from 'react'
import { db } from '../db/db'
import { ladeErnaehrung, ladeZiele } from '../db/ernaehrung'
import { useLiveQuery } from '../db/live'
import { entfernePlanung, ladePlanung, ladePruefer, ladeRezept, ladeRezepte, loescheRezept, plane, planGegessen, setzeRezeptFavorit, speichereRezept, trageRezeptEin } from '../db/rezepte'
import { ausTag, plusTage, tagAnzeige, tagStr, WOCHENTAGE, wocheText, wochentag } from '../domain/datum'
import type { Ton } from '../domain/farben'
import { ganzzahl, MAHLZEIT_NAME, MAHLZEITEN, mengeText, summe, type MahlzeitArt, type Vorlieben } from '../domain/naehrwerte'
import { alleKategorien, fuerPortionen, gesamt, jePortion, KATEGORIE_NAME, KATEGORIEN, mal, type Kategorie, type PlanMahlzeit, type RezeptVoll } from '../domain/rezepte'
import { makroText, WarnListe } from '../ui/ernaehrung'
import { Bestaetigung, Chip, cx, eingabeStil, Feld, gehe, Karte, Knopf, Laedt, melde, Segment, Seite, Sheet, Stepper, tue, ZahlFeld } from '../ui/kit'
import { Hinzufuegen } from './Ernaehrung'
import { entwurfZutat, VonHand, ZutatenListe, type Entwurf } from './EigeneMahlzeit'

/** Ohne eingerichtete Ernährung gibt es keine Einschränkungen */
const FREI: Vorlieben = { form: 'alles', allergien: [], unvertraeglich: [], ungemocht: [] }
const zahlText = (n: number) => n.toLocaleString('de-DE', { maximumFractionDigits: 2 })
const portionText = (n: number) => `${zahlText(n)} ${n === 1 ? 'Portion' : 'Portionen'}`
const mahlzeitVon = (r: RezeptVoll): MahlzeitArt => {
  const h = new Date().getHours(), jetzt: MahlzeitArt = h < 11 ? 'fruehstueck' : h < 15 ? 'mittag' : h < 18 ? 'snack' : 'abend'
  return r.kategorien.includes(jetzt) ? jetzt : MAHLZEITEN.find((m) => r.kategorien.includes(m)) ?? jetzt
}
const istMahlzeit = (x?: string): x is MahlzeitArt => MAHLZEITEN.some((m) => m === x)
const istTag = (x?: string): x is string => !!x && /^\d{4}-\d{2}-\d{2}$/.test(x) && x <= tagStr(new Date())
const useRezepte = () => useLiveQuery(async () => { const v = (await ladeErnaehrung()) ?? FREI; return { rezepte: await ladeRezepte(), pruefe: await ladePruefer(v) } })

/** Zeile in der Liste: Werte je Portion, Hinweis bei Allergie oder Vorlieben */
function RezeptZeile({ r, warn, text, onClick }: { r: RezeptVoll; warn: boolean; text?: string; onClick: () => void }) {
  const m = jePortion(r)
  return (
    <Karte onClick={onClick} className="!py-3">
      <span className="flex items-center gap-3">
        <span className="min-w-0 flex-1"><span className="flex items-center gap-1.5 font-semibold">{r.favorit && <Heart size={16} className="shrink-0 text-akzent" fill="currentColor" aria-label="Favorit" />}<span className="min-w-0">{r.name}</span></span><span className="block text-[0.95rem] text-grau">{text ?? `${ganzzahl(m.kcal)} kcal · ${ganzzahl(m.protein)} g Protein · ${r.minuten} min`}</span>{warn && <span className="block text-[0.95rem] text-bernstein">Passt nicht zu deinen Angaben</span>}</span>
        <ChevronRight size={20} className="shrink-0 text-grau" aria-hidden />
      </span>
    </Karte>
  )
}
const passtNicht = (w: { art: string }[]) => w.some((x) => x.art === 'allergie' || x.art === 'form' || x.art === 'ungemocht')

function Filter({ q, setQ, kat, setKat }: { q: string; setQ: (x: string) => void; kat: Kategorie | 'favorit' | null; setKat: (k: Kategorie | 'favorit' | null) => void }) {
  return <>
    <label className={cx(eingabeStil, 'flex items-center gap-2')}><Search size={18} className="shrink-0 text-grau" aria-hidden /><input aria-label="Rezept suchen" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Name oder Zutat" className="min-h-12 w-full min-w-0 bg-transparent outline-none" /></label>
    <div className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 [scrollbar-width:none]" role="group" aria-label="Kategorie">
      {(['favorit', ...KATEGORIEN] as const).map((k) => <div key={k} className="shrink-0"><Chip an={kat === k} onClick={() => setKat(kat === k ? null : k)}>{k === 'favorit' ? 'Lieblingsrezepte' : KATEGORIE_NAME[k]}</Chip></div>)}
    </div>
  </>
}
const passt = (r: RezeptVoll, q: string, kat: Kategorie | 'favorit' | null) => {
  const t = `${r.name} ${r.zutaten.map((z) => z.name).join(' ')}`.toLowerCase()
  return q.toLowerCase().split(' ').filter(Boolean).every((w) => t.includes(w)) && (!kat || (kat === 'favorit' ? r.favorit : alleKategorien(r).includes(kat)))
}

/** art und tag kommen mit, wenn Leo aus einer Mahlzeit heraus sucht */
export function Rezepte({ art, tag }: { art?: string; tag?: string }) {
  const d = useRezepte()
  const [q, setQ] = useState('')
  const [kat, setKat] = useState<Kategorie | 'favorit' | null>(istMahlzeit(art) ? art : null)
  if (!d) return <Laedt />
  const xs = d.rezepte.filter((r) => passt(r, q, kat)), ziel = istMahlzeit(art) && istTag(tag) ? `/1/${art}/${tag}` : ''
  return (
    <Seite titel="Rezepte" zurueck="ernaehrung" rechts={<button aria-label="Neues Rezept" onClick={() => gehe('rezept-bearbeiten')} className="grid size-12 shrink-0 place-items-center rounded-full bg-akzent text-auf-akzent"><Plus size={24} /></button>}>
      <Filter q={q} setQ={setQ} kat={kat} setKat={setKat} />
      <div className="flex flex-col gap-2.5 empty:hidden">{xs.map((r) => <RezeptZeile key={r.id} r={r} warn={passtNicht(d.pruefe(r))} onClick={() => gehe(`rezept/${r.id}${ziel}`)} />)}</div>
      {!xs.length && <p className="text-grau">{kat === 'favorit' && !q ? 'Noch keine Lieblingsrezepte. Tippe in einem Rezept auf das Herz.' : 'Dazu gibt es kein Rezept.'}</p>}
      <Knopf art="neben" icon={Plus} onClick={() => gehe('rezept-bearbeiten')}>Eigenes Rezept anlegen</Knopf>
      <Knopf art="neben" icon={CalendarDays} onClick={() => gehe('mahlzeitenplan')}>Mahlzeitenplan</Knopf>
    </Seite>
  )
}

// ---------- Ein Rezept ----------
export function Rezept({ id, portionen: p, art: a, tag: t }: { id: string; portionen?: string; art?: string; tag?: string }) {
  const r = useLiveQuery(() => ladeRezept(id), [id])
  const pruefe = useLiveQuery(async () => ladePruefer((await ladeErnaehrung()) ?? FREI))
  const heute = tagStr(new Date()), tag = istTag(t) ? t : heute, start = Number(p)
  const [portionen, setPortionen] = useState(start >= 0.5 && start <= 20 ? start : 1)
  const [wahl, setWahl] = useState<MahlzeitArt | null>(istMahlzeit(a) ? a : null)
  const [planen, setPlanen] = useState(false)
  const [weg, setWeg] = useState(false)
  if (r === undefined) return <Laedt />
  if (!r) return <Seite titel="Rezept" zurueck="rezepte"><p className="text-grau">Dieses Rezept gibt es nicht mehr.</p></Seite>
  const eine = jePortion(r), alles = gesamt(r.zutaten), mengen = fuerPortionen(r, portionen), art = wahl ?? mahlzeitVon(r)
  return (
    <Seite titel={r.name} zurueck="rezepte" rechts={<button aria-label="Lieblingsrezept" aria-pressed={r.favorit} onClick={() => void tue(() => setzeRezeptFavorit(r.id, !r.favorit))} className="grid size-12 shrink-0 place-items-center rounded-full bg-karte2"><Heart size={22} className={r.favorit ? 'text-akzent' : ''} fill={r.favorit ? 'currentColor' : 'none'} /></button>}>
      <p className="-mt-2 flex flex-wrap gap-x-5 text-grau"><span className="flex items-center gap-1.5"><Clock size={17} aria-hidden />{r.minuten} min</span><span className="flex items-center gap-1.5"><Users size={17} aria-hidden />Rezept für {portionText(r.portionen)}</span></p>
      <p className="-mt-2 text-[0.95rem] text-grau">{alleKategorien(r).map((k) => KATEGORIE_NAME[k]).join(' · ')}</p>
      {pruefe && <WarnListe warnungen={pruefe(r)} />}
      <Karte>
        <p className="text-center text-grau">Portionen</p>
        <Stepper gross label="Portionen" wert={portionen} stufe={0.5} min={0.5} max={20} onChange={setPortionen} />
        <div className="text-center" aria-live="polite"><p className="text-3xl font-bold">{ganzzahl(eine.kcal * portionen)} kcal</p><p className="text-grau">{makroText(mal(eine, portionen))}</p></div>
        <div className="mb-3 mt-4"><Segment label="Mahlzeit" wert={art} optionen={[['fruehstueck', 'Früh'], ['mittag', 'Mittag'], ['abend', 'Abend'], ['snack', 'Snack']]} onChange={setWahl} /></div>
        <Knopf icon={Plus} onClick={() => void tue(async () => { if (!(await ladeErnaehrung())) { gehe('ernaehrung'); return } await trageRezeptEin(tag, art, r.id, portionen); melde(`${MAHLZEIT_NAME[art]}: ${r.name} eingetragen.`); gehe('ernaehrung') })}>{tag === heute ? 'Heute eintragen' : `Für ${tagAnzeige(tag)} eintragen`}</Knopf>
      </Karte>
      <Karte className="!py-3"><h2 className="text-lg font-semibold">Zutaten für {portionText(portionen)}</h2>
        {r.zutaten.map((z, i) => <div key={z.id} className="flex justify-between gap-3 border-t border-rand py-2"><span>{z.name}</span><span className="shrink-0 tabular-nums text-grau">{mengeText(z.einheit === 'portion' ? mengen[i] : mengen[i] >= 10 ? Math.round(mengen[i]) : Math.round(mengen[i] * 10) / 10, z.einheit)}</span></div>)}
      </Karte>
      {r.zubereitung.length > 0 && <Karte><h2 className="text-lg font-semibold">Zubereitung</h2><ol className="mt-2 flex flex-col gap-3">{r.zubereitung.map((s, i) => <li key={i} className="flex gap-3"><span className="grid size-7 shrink-0 place-items-center rounded-full bg-akzent/15 text-[0.9rem] font-semibold text-akzent">{i + 1}</span><span>{s}</span></li>)}</ol></Karte>}
      <p className="text-[0.95rem] text-grau">Ganzes Rezept: {ganzzahl(alles.kcal)} kcal, {makroText(alles)}. Berechnet aus den Zutaten{r.grundrezept && ', Mengen roh gewogen. Salz und Gewürze zählen nicht mit'}.</p>
      <Knopf art="neben" icon={CalendarDays} onClick={() => setPlanen(true)}>Einplanen</Knopf>
      <Knopf art="neben" icon={Pencil} onClick={() => gehe(`rezept-bearbeiten/${r.id}`)}>Bearbeiten</Knopf>
      <Knopf art="gefahr" icon={Trash2} onClick={() => setWeg(true)}>Rezept löschen</Knopf>
      {planen && <PlanenSheet r={r} portionen={portionen} art={art} onClose={() => setPlanen(false)} />}
      {weg && <Bestaetigung titel="Rezept löschen?" text="Eingetragene Mahlzeiten bleiben. Noch offene Planungen mit diesem Rezept verschwinden." ja="Löschen" gefahr onJa={() => void tue(async () => { await loescheRezept(r.id); melde('Rezept gelöscht.'); gehe('rezepte', true) })} onClose={() => setWeg(false)} />}
    </Seite>
  )
}

const tagKurz = (t: string, heute: string) => (t === heute ? 'Heute' : t === plusTage(heute, 1) ? 'Morgen' : `${WOCHENTAGE[wochentag(ausTag(t))].slice(0, 2)}, ${ausTag(t).getDate()}.`)
function PlanenSheet({ r, portionen: start, art: a, onClose }: { r: RezeptVoll; portionen: number; art: MahlzeitArt; onClose: () => void }) {
  const heute = tagStr(new Date())
  const [tage, setTage] = useState<string[]>([])
  const [art, setArt] = useState(a)
  const [portionen, setPortionen] = useState(start)
  return (
    <Sheet titel="Einplanen" onClose={onClose}>
      <p className="-mt-2 text-grau">{r.name}</p>
      <Feld label="Tage" hinweis="Du kannst mehrere auswählen."><div className="flex flex-wrap gap-2">{Array.from({ length: 7 }, (_, i) => plusTage(heute, i)).map((t) => <Chip key={t} an={tage.includes(t)} onClick={() => setTage(tage.includes(t) ? tage.filter((x) => x !== t) : [...tage, t])}>{tagKurz(t, heute)}</Chip>)}</div></Feld>
      <Segment label="Mahlzeit" wert={art} optionen={[['fruehstueck', 'Früh'], ['mittag', 'Mittag'], ['abend', 'Abend'], ['snack', 'Snack']]} onChange={setArt} />
      <div><p className="text-center text-grau">Portionen pro Tag</p><Stepper label="Portionen pro Tag" wert={portionen} stufe={0.5} min={0.5} max={20} onChange={setPortionen} /></div>
      <Knopf disabled={!tage.length} onClick={() => void tue(async () => { for (const t of tage) await plane(t, art, r.id, portionen); melde('Eingeplant.'); onClose() })}>Einplanen</Knopf>
    </Sheet>
  )
}

// ---------- Mahlzeitenplan ----------
const TON: Record<MahlzeitArt, Ton> = { fruehstueck: 'gelb', mittag: 'orange', abend: 'lila', snack: 'pink' }
const eintragenGeplant = (p: PlanMahlzeit) => tue(async () => { await planGegessen(p.id); melde(`${p.name} eingetragen.`) })
export function Mahlzeitenplan() {
  const heute = tagStr(new Date())
  const [von, setVon] = useState(heute)
  const [neu, setNeu] = useState<string | null>(null)
  const d = useLiveQuery(async () => ({ plan: await ladePlanung(von), rezepte: new Map((await ladeRezepte()).map((r) => [r.id, r])), ziel: (await ladeZiele())?.ziele ?? null }), [von])
  if (!d) return <Laedt />
  const rund = 'grid size-11 shrink-0 place-items-center rounded-full bg-karte2'
  return (
    <Seite titel="Mahlzeitenplan" zurueck="ernaehrung">
      <div className="-mt-2 flex items-center justify-between gap-3"><p className="min-w-0 text-grau">{wocheText(von)}</p><div className="flex gap-1.5"><button aria-label="Woche davor" className={rund} onClick={() => setVon(plusTage(von, -7))}><ChevronLeft size={22} /></button><button aria-label="Woche danach" className={rund} onClick={() => setVon(plusTage(von, 7))}><ChevronRight size={22} /></button></div></div>
      {von !== heute && <button onClick={() => setVon(heute)} className="-mt-2 min-h-11 self-start pr-4 text-akzent">Zurück zu heute</button>}
      {Array.from({ length: 7 }, (_, i) => plusTage(von, i)).map((t) => {
        const ps = d.plan.filter((p) => p.tag === t), m = summe(ps.flatMap((p) => { const r = d.rezepte.get(p.recipeId); return r ? [mal(jePortion(r), p.portionen)] : [] }))
        return (
          <Karte key={t} className="!py-2">
            <div className="flex items-center gap-3"><div className="min-w-0 flex-1"><h2 className="text-lg font-semibold">{t === heute ? 'Heute' : WOCHENTAGE[wochentag(ausTag(t))]}</h2><p className="text-[0.95rem] text-grau">{ps.length ? `${ganzzahl(m.kcal)}${d.ziel ? ` von ${ganzzahl(d.ziel.kcal)}` : ''} kcal · ${ganzzahl(m.protein)} g Protein` : tagAnzeige(t)}</p></div>
              {t >= heute && <button aria-label={`Mahlzeit für ${t === heute ? 'heute' : tagAnzeige(t)} planen`} onClick={() => setNeu(t)} className="grid size-12 shrink-0 place-items-center rounded-full bg-akzent/15 text-akzent"><Plus size={24} /></button>}</div>
            {ps.map((p, i) => (
              <div key={p.id} data-ton={TON[p.art]} className={cx('flex items-center gap-1 border-t border-rand', !i && 'mt-2')}>
                <button onClick={() => (d.rezepte.has(p.recipeId) ? gehe(`rezept/${p.recipeId}/${p.portionen}/${p.art}`) : melde('Dieses Rezept gibt es nicht mehr.'))} className="min-h-14 min-w-0 flex-1 py-2 text-left"><span className="block text-[0.9rem] text-akzent">{MAHLZEIT_NAME[p.art]}</span><span className="block">{p.name}</span><span className="block text-[0.95rem] text-grau">{portionText(p.portionen)}</span></button>
                {p.eingetragenAt ? <span className="flex items-center gap-1 pr-2 text-[0.95rem] text-gruen"><Check size={18} aria-hidden />Gegessen</span> : t <= heute && <Knopf klein art="neben" aria-label={`${p.name} eintragen`} onClick={() => void eintragenGeplant(p)}>Eintragen</Knopf>}
                {!p.eingetragenAt && <button aria-label={`${p.name} aus dem Plan entfernen`} onClick={() => void tue(() => entfernePlanung(p.id))} className="grid size-11 shrink-0 place-items-center text-grau"><Trash2 size={20} /></button>}
              </div>
            ))}
          </Karte>
        )
      })}
      {neu && <RezeptWahl tag={neu} onClose={() => setNeu(null)} />}
    </Seite>
  )
}
function RezeptWahl({ tag, onClose }: { tag: string; onClose: () => void }) {
  const d = useRezepte()
  const [art, setArt] = useState<MahlzeitArt>('mittag')
  const [q, setQ] = useState('')
  const [r, setR] = useState<RezeptVoll | null>(null)
  const [portionen, setPortionen] = useState(1)
  // Passende Kategorie zuerst, alle anderen bleiben erreichbar
  const xs = d?.rezepte.filter((x) => passt(x, q, null) && !passtNicht(d.pruefe(x))).sort((a, b) => Number(b.kategorien.includes(art)) - Number(a.kategorien.includes(art))) ?? []
  return (
    <Sheet titel={tag === tagStr(new Date()) ? 'Für heute planen' : `Für ${tagAnzeige(tag)} planen`} onClose={onClose} hoch>
      <Segment label="Mahlzeit" wert={art} optionen={[['fruehstueck', 'Früh'], ['mittag', 'Mittag'], ['abend', 'Abend'], ['snack', 'Snack']]} onChange={setArt} />
      {r ? <>
        <p className="text-xl font-bold">{r.name}</p>
        <div><p className="text-center text-grau">Portionen</p><Stepper gross label="Portionen" wert={portionen} stufe={0.5} min={0.5} max={20} onChange={setPortionen} /><p className="text-center text-grau">{ganzzahl(jePortion(r).kcal * portionen)} kcal · {makroText(mal(jePortion(r), portionen))}</p></div>
        <Knopf onClick={() => void tue(async () => { await plane(tag, art, r.id, portionen); melde('Eingeplant.'); onClose() })}>Einplanen</Knopf>
        <Knopf art="neben" onClick={() => setR(null)}>Anderes Rezept</Knopf>
      </> : <>
        <label className={cx(eingabeStil, 'flex shrink-0 items-center gap-2')}><Search size={18} className="shrink-0 text-grau" aria-hidden /><input aria-label="Rezept suchen" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Name oder Zutat" className="min-h-12 w-full min-w-0 bg-transparent outline-none" /></label>
        {xs.map((x) => <RezeptZeile key={x.id} r={x} warn={false} onClick={() => setR(x)} />)}
        {d && !xs.length && <p className="text-grau">Kein passendes Rezept gefunden.</p>}
        <p className="text-[0.95rem] text-grau">Rezepte, die nicht zu deinen Allergien und Vorlieben passen, stehen hier nicht.</p>
      </>}
    </Sheet>
  )
}

// ---------- Bearbeiten ----------
type Felder = { name: string; kategorien: Kategorie[]; minuten: number | null; portionen: number | null; schritte: string }
/** Kategorien, die Leo selbst wählt. Die übrigen ergeben sich aus den Nährwerten. */
const WAEHLBAR = KATEGORIEN.slice(0, 6)
/** id: Rezept ändern. ausId: neue Kopie aus einer eigenen Mahlzeit. */
export function RezeptBearbeiten({ id, ausId }: { id?: string; ausId?: string }) {
  const start = useLiveQuery(async (): Promise<{ f: Felder; zutaten: Entwurf['zutaten'] } | null> => {
    const r = id ? await ladeRezept(id) : null
    if (r) return { f: { name: r.name, kategorien: r.kategorien, minuten: r.minuten, portionen: r.portionen, schritte: r.zubereitung.join('\n') }, zutaten: r.zutaten.map(entwurfZutat) }
    if (id) return null
    const m = ausId ? await db.custom_meals.get(ausId) : null
    return { f: { name: m?.name ?? '', kategorien: [], minuten: null, portionen: 1, schritte: '' }, zutaten: m?.zutaten.map(entwurfZutat) ?? [] }
  }, [id, ausId])
  if (start === undefined) return <Laedt />
  if (!start) return <Seite titel="Rezept" zurueck="rezepte"><p className="text-grau">Dieses Rezept gibt es nicht mehr.</p></Seite>
  return <Formular id={id} start={start} />
}
function Formular({ id, start }: { id?: string; start: { f: Felder; zutaten: Entwurf['zutaten'] } }) {
  const [anfang] = useState(start)
  const [f, setF] = useState(anfang.f)
  const [zutaten, setZutaten] = useState(anfang.zutaten)
  const [sheet, setSheet] = useState<{ key?: string } | 'suche' | null>(null)
  const [verwerfen, setVerwerfen] = useState(false)
  const v = useLiveQuery(async () => (await ladeErnaehrung()) ?? FREI)
  const set = (x: Partial<Felder>) => setF((y) => ({ ...y, ...x }))
  const fertig = zutaten.flatMap((x) => (x.menge === null ? [] : [{ ...x.z, menge: x.menge }]))
  const ok = !!f.name.trim() && f.minuten !== null && f.portionen !== null && fertig.length > 0 && fertig.length === zutaten.length
  const geaendert = f !== anfang.f || zutaten !== anfang.zutaten, weg = () => gehe(id ? `rezept/${id}` : 'rezepte', true)
  const m = f.portionen ? jePortion({ zutaten: fertig, portionen: f.portionen }) : null
  const fehlt = [!f.name.trim() && 'Name', !fertig.length && 'Zutaten', f.minuten === null && 'Dauer', f.portionen === null && 'Portionen', fertig.length < zutaten.length && 'alle Mengen'].filter(Boolean).join(', ')
  const hand: ReactNode = sheet && sheet !== 'suche' && <Sheet titel="Zutat von Hand" onClose={() => setSheet(null)}><VonHand vor={zutaten.find((x) => x.key === sheet.key)?.z} knopf="Übernehmen" onZurueck={() => setSheet(null)} onFertig={(z) => { setZutaten(sheet.key ? zutaten.map((x) => (x.key === sheet.key ? { ...x, z } : x)) : [...zutaten, entwurfZutat(z)]); setSheet(null) }} /></Sheet>
  return (
    <div className="pb-20">
      <Seite titel={id ? 'Rezept bearbeiten' : 'Neues Rezept'}>
        <Feld label="Name"><input aria-label="Name" className={eingabeStil} value={f.name} maxLength={100} placeholder="z. B. Hähnchen-Reis-Pfanne" onChange={(e) => set({ name: e.target.value })} /></Feld>
        <div className="grid grid-cols-2 gap-3"><ZahlFeld label="Dauer" einheit="min" ganz min={1} max={1440} wert={f.minuten} onChange={(minuten) => set({ minuten })} /><ZahlFeld label="Ergibt Portionen" einheit="" ganz min={1} max={50} wert={f.portionen} onChange={(portionen) => set({ portionen })} /></div>
        <Feld label="Passt zu" hinweis="High Protein, Low Fat, High Carb und Kalorienarm erkennt die App selbst."><div className="flex flex-wrap gap-2">{WAEHLBAR.map((k) => <Chip key={k} an={f.kategorien.includes(k)} onClick={() => set({ kategorien: f.kategorien.includes(k) ? f.kategorien.filter((x) => x !== k) : [...f.kategorien, k] })}>{KATEGORIE_NAME[k]}</Chip>)}</div></Feld>
        <h2 className="-mb-1 text-lg font-semibold">Zutaten für das ganze Rezept</h2>
        <ZutatenListe zutaten={zutaten} onChange={setZutaten} onHand={(key) => setSheet({ key })} />
        <Knopf art="neben" icon={Search} onClick={() => setSheet('suche')}>Zutat hinzufügen</Knopf>
        <button onClick={() => setSheet({})} className="-mt-2 min-h-11 text-akzent">Oder Zutat von Hand eintragen</button>
        {m && fertig.length > 0 && <div className="text-center" aria-live="polite"><p className="text-3xl font-bold">{ganzzahl(m.kcal)} kcal</p><p className="text-grau">je Portion · {makroText(m)}</p></div>}
        <Feld label="Zubereitung" hinweis="Ein Schritt pro Zeile."><textarea aria-label="Zubereitung" rows={6} className={`${eingabeStil} py-3`} value={f.schritte} maxLength={8000} onChange={(e) => set({ schritte: e.target.value })} /></Feld>
        {!ok && <p className="text-[0.95rem] text-grau">Es fehlt noch: {fehlt}</p>}
      </Seite>
      <div className="fixed inset-x-0 bottom-0 z-10 border-t border-rand bg-grund/95 px-4 pb-[calc(var(--unten)+0.75rem)] pt-3 backdrop-blur"><div className="mx-auto flex max-w-xl gap-3"><Knopf art="neben" className="!w-auto" onClick={() => (geaendert ? setVerwerfen(true) : weg())}>Abbrechen</Knopf><Knopf disabled={!ok || (!!id && !geaendert)} onClick={() => void tue(async () => { const neu = await speichereRezept({ name: f.name, kategorien: f.kategorien, minuten: f.minuten!, portionen: f.portionen!, zubereitung: f.schritte.split('\n') }, fertig, id); melde('Rezept gespeichert.'); gehe(`rezept/${neu}`, true) })}>Speichern</Knopf></div></div>
      {sheet === 'suche' && v && <Hinzufuegen tag={tagStr(new Date())} art="mittag" v={v} onZutat={(z) => { setZutaten([...zutaten, entwurfZutat(z)]); setSheet(null) }} onClose={() => setSheet(null)} />}
      {hand}
      {verwerfen && <Bestaetigung titel="Änderungen verwerfen?" text="Das Rezept ist noch nicht gespeichert." ja="Verwerfen" gefahr onJa={weg} onClose={() => setVerwerfen(false)} />}
    </div>
  )
}
