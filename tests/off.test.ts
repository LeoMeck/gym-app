import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { ladeProdukt, leseProdukt, MAX_PRO_MINUTE, ordne, saeubereSuche, suche, vergissSuchen } from '../src/db/off'

const skyr = { code: '4337185761638', product_name: 'Skyr natur', brands: ['xx:k-classic'], serving_quantity: 100, product_quantity: 500, allergens: ['en:milk'], ingredients_analysis: ['en:vegetarian', 'en:non-vegan'], nutriments: { 'energy-kcal_100g': 64, 'energy-kj_100g': 270, fat_100g: 0.2, carbohydrates_100g: 4, proteins_100g: 11, sugars_100g: 4 } }
const antwort = (body: unknown, status = 200) => vi.fn(async (_url: string, _init?: RequestInit) => new Response(typeof body === 'string' ? body : JSON.stringify(body), { status }))
const mit = (f: unknown) => { vi.stubGlobal('fetch', f); return f as ReturnType<typeof antwort> }
beforeEach(vergissSuchen)
afterEach(() => { vi.unstubAllGlobals(); vi.useRealTimers() })

describe('Produktdaten lesen', () => {
  it('übernimmt Nährwerte, Portionen und Allergene', () => {
    expect(leseProdukt(skyr)).toMatchObject({ code: skyr.code, name: 'Skyr natur', marke: 'K classic', einheit: 'g', pro100: { kcal: 64, protein: 11, kh: 4, fett: 0.2 }, allergene: ['milk'], vegetarisch: true, vegan: false, hinweise: [], portionen: [{ name: '1 Portion', menge: 100 }, { name: 'Ganze Packung', menge: 500 }] })
  })
  it('ganze Packung zählt nicht als Portion', () => expect(leseProdukt({ ...skyr, serving_quantity: 500 })!.portionen).toEqual([{ name: 'Ganze Packung', menge: 500 }]))
  it('rechnet kJ um, verwirft Unmögliches und übersteht Müll', () => {
    expect(leseProdukt({ ...skyr, nutriments: { 'energy-kj_100g': 418.4, proteins_100g: 900, fat_100g: -3, carbohydrates_100g: '4.5' } })!.pro100).toMatchObject({ kcal: 100, protein: null, fett: null, kh: 4.5 })
    expect(leseProdukt({ ...skyr, nutriments: null, brands: 5, allergens: {} })!.hinweise[0]).toMatch(/Es fehlt/)
    for (const x of [null, 1, 'x', [], {}, { code: '12' }, { code: 'a/b', product_name: 'x' }]) expect(leseProdukt(x)).toBeNull()
  })
  it('kennzeichnet unplausible Kalorien', () => expect(leseProdukt({ ...skyr, nutriments: { ...skyr.nutriments, 'energy-kcal_100g': 270 } })!.hinweise[0]).toMatch(/passen nicht/))
  it('ordnet vollständige und oft gescannte Produkte nach vorn, ohne Doppelte', () => {
    const f = (x: object) => leseProdukt({ ...skyr, ...x })!
    const r = ordne([f({ code: '1', nutriments: {} }), f({ code: '2' }), f({ code: '3', unique_scans_n: 500, brands: 'Arla' }), f({ code: '4' })], 'skyr')
    expect(r.map((x) => x.code)).toEqual(['3', '2', '1'])
  })
})

describe('Suche', () => {
  it('entfernt Sonderzeichen der Suchsprache', () => {
    expect(saeubereSuche('  Ja! "Skyr" AND (brot: x)*  ')).toBe('ja skyr and brot x')
    expect(saeubereSuche('Müsli 1,5%')).toBe('müsli 1,5%')
  })
  it('liefert Treffer und fragt dieselbe Suche nur einmal ab', async () => {
    const f = mit(antwort({ hits: [skyr, null, { code: 'kaputt' }] }))
    expect(await suche('Skyr')).toHaveLength(1)
    await suche(' skyr ')
    expect(f).toHaveBeenCalledTimes(1)
    const url = new URL(f.mock.calls[0][0])
    expect([url.host, url.searchParams.get('q')]).toEqual(['search.openfoodfacts.org', 'skyr countries:"en:germany"'])
  })
  it('keine Treffer ist kein Fehler', async () => { mit(antwort({ hits: [] })); expect(await suche('zzqq')).toEqual([]) })
  it('meldet Fehler verständlich', async () => {
    const faelle: [unknown, RegExp][] = [[antwort('', 503), /antwortet gerade nicht/], [antwort('', 429), /Zu viele Anfragen/], [antwort('<html>'), /unlesbar/], [antwort({ errors: [] }), /unlesbar/], [vi.fn(async () => { throw new TypeError('Failed to fetch') }), /nicht erreichbar/]]
    for (const [f, t] of faelle) { vergissSuchen(); mit(f); await expect(suche('skyr')).rejects.toThrow(t) }
    await expect(suche('a')).rejects.toThrow(/zwei Buchstaben/)
  })
  it('ohne Internet wird nichts angefragt', async () => {
    const f = mit(antwort({ hits: [] }))
    vi.stubGlobal('navigator', { onLine: false })
    await expect(suche('skyr')).rejects.toThrow(/Keine Internetverbindung/)
    expect(f).not.toHaveBeenCalled()
  })
  it('bricht nach zu langer Wartezeit ab', async () => {
    vi.useFakeTimers()
    mit((_: string, o: RequestInit) => new Promise((_ok, no) => o.signal!.addEventListener('abort', () => no(new DOMException('x', 'AbortError')))))
    const p = expect(suche('skyr')).rejects.toThrow(/dauert zu lange/)
    await vi.advanceTimersByTimeAsync(13000)
    await p
  })
  it('hält das Limit pro Minute ein', async () => {
    vi.useFakeTimers()
    const f = mit(antwort({ hits: [] }))
    for (let i = 0; i < MAX_PRO_MINUTE; i++) await suche(`suche ${i}`)
    await expect(suche('eine mehr')).rejects.toThrow(/Warte noch 60 Sekunden/)
    expect(f).toHaveBeenCalledTimes(MAX_PRO_MINUTE)
    vi.advanceTimersByTime(61000)
    await suche('eine mehr')
  })
  it('lädt Einzelheiten mit Spuren, unbekanntes Produkt ergibt null', async () => {
    mit(antwort({ product: { ...skyr, traces_tags: ['en:nuts'] } }))
    expect((await ladeProdukt(skyr.code))!.spuren).toEqual(['nuts'])
    mit(antwort({}, 404))
    expect(await ladeProdukt('1')).toBeNull()
  })
})
