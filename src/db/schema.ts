// Prüfregeln für jede Tabelle. Gelten beim Import und beim Speichern von Eingaben.
import { AKZENT_IDS, THEMEN } from '../domain/farben'
import { z } from 'zod'
import { GERAET_NAME } from '../data/geraete'
import { UEBUNG } from '../data/uebungen'
import { ALLTAGE, BERUFE, ERNAEHRUNGSZIELE } from '../domain/bedarf'
import { ALLERGEN_IDS, ERNAEHRUNGSFORMEN, MAHLZEITEN } from '../domain/naehrwerte'
import { BERICHT_TEILE } from '../domain/fortschritt'
import { KATEGORIEN } from '../domain/rezepte'
import { WIDGETS } from '../domain/widgets'
import { MUSKELN, NEBENMUSKELN, NUTZUNGEN, REGIONEN, ZIELE } from '../domain/types'
import { UMFANG_GRENZEN } from '../domain/koerperwerte'
import { HINWEIS_STATUS, REGELN } from '../domain/coach'

const zeit = z.string().refine((s) => /^\d{4}-\d{2}-\d{2}T/.test(s) && !Number.isNaN(Date.parse(s)), 'Ungültiger Zeitpunkt')
const tag = z.string().regex(/^\d{4}-\d{2}-\d{2}$/)
const id = z.string().min(1).max(200)
const basis = { id, createdAt: zeit, updatedAt: zeit }
const muskel = z.enum(MUSKELN)
const muskelAlle = z.enum([...MUSKELN, ...NEBENMUSKELN])
const uebungId = z.string().refine((s) => s in UEBUNG, 'Unbekannte Übung')
const ganz = (min: number, max: number) => z.number().int().min(min).max(max)

export const GRENZEN = { gewicht: { min: 0, max: 600 }, wdh: { min: 1, max: 200 }, sekunden: { min: 1, max: 3600 }, rir: { min: 0, max: 10 } }

const vorgabe = { saetze: ganz(1, 20), wdhMin: ganz(1, 3600), wdhMax: ganz(1, 3600), rir: ganz(0, 10), pauseSek: ganz(0, 900) }
const bereichOk = (v: { wdhMin: number; wdhMax: number }) => v.wdhMin <= v.wdhMax
const BEREICH = 'Der untere Wert darf nicht größer sein als der obere.'

export const profilDaten = z.object({
  name: z.string().max(60),
  alter: ganz(14, 100),
  geschlecht: z.enum(['maennlich', 'weiblich', 'divers']),
  groesseCm: z.number().min(120).max(230),
  gewichtKg: z.number().min(35).max(300),
  koerperfett: z.number().min(3).max(65).nullable(),
  trainingsMonate: ganz(0, 900),
  regelmaessigkeit: z.enum(['selten', 'meist', 'regelmaessig']),
  pauseMonate: ganz(0, 900),
  level: z.enum(['anfaenger', 'fortgeschritten', 'erfahren']),
  erfahrungMaschinen: z.enum(['keine', 'etwas', 'viel']),
  erfahrungFrei: z.enum(['keine', 'etwas', 'viel']),
  tageProWoche: ganz(2, 6),
  minutenProEinheit: ganz(20, 180),
  wochentage: z.array(ganz(0, 6)).max(7),
  deload: z.boolean(),
  prioritaeten: z.record(muskel, z.enum(['prioritaet', 'normal', 'weniger', 'aus'])),
  verletzungen: z.array(z.enum(REGIONEN)),
  verletzungText: z.string().max(2000),
  gemieden: z.array(uebungId),
  bevorzugt: z.array(uebungId),
})

export const planUebungWerte = z.object(vorgabe).refine(bereichOk, BEREICH)
export const satzWerte = z.object({ gewicht: z.number().min(0).max(GRENZEN.gewicht.max), wdh: ganz(0, 3600), rir: ganz(0, 10).nullable() })

const gramm = z.number().min(0).max(105)
export const naehrwerte = z.object({ kcal: z.number().min(0).max(2000), protein: gramm, kh: gramm, fett: gramm, zucker: gramm.nullable(), gesaettigt: gramm.nullable(), ballaststoffe: gramm.nullable(), salz: gramm.nullable() })
export const MENGE = { min: 0.1, max: 5000 }
const menge = z.number().min(MENGE.min).max(MENGE.max)
export const eigeneZiele = z.object({ kcal: ganz(800, 10000), protein: ganz(0, 600), kh: ganz(0, 1500), fett: ganz(0, 500) })
const liste = z.array(z.string().min(1).max(60)).max(100)
export const ernaehrungDaten = z.object({
  beruf: z.enum(BERUFE), alltag: z.enum(ALLTAGE), schritte: ganz(0, 60000), ziel: z.enum(ERNAEHRUNGSZIELE), zielKg: z.number().min(35).max(300).nullable(),
  form: z.enum(ERNAEHRUNGSFORMEN), allergien: z.array(z.enum(ALLERGEN_IDS)), unvertraeglich: liste, ungemocht: liste, eigeneZiele: eigeneZiele.nullable(),
})
export const lebensmittelDaten = z.object({
  name: z.string().trim().min(1).max(200), marke: z.string().max(200), einheit: z.enum(['g', 'ml']), pro100: naehrwerte, portionen: z.array(z.object({ name: z.string().min(1).max(100), menge })).max(10),
  zutaten: z.string().max(5000), allergene: z.array(z.string().max(100)).max(100), spuren: z.array(z.string().max(100)).max(100), angabenVorhanden: z.boolean(), vegetarisch: z.boolean().nullable(), vegan: z.boolean().nullable(),
})
const portionsgramm = z.number().min(0).max(1000)
const jePortion = z.object({ kcal: z.number().min(0).max(5000), protein: portionsgramm, kh: portionsgramm, fett: portionsgramm, zucker: portionsgramm.nullable(), gesaettigt: portionsgramm.nullable(), ballaststoffe: portionsgramm.nullable(), salz: portionsgramm.nullable() })
const zutatFelder = { lebensmittelId: id, quelle: z.enum(['openfoodfacts', 'eigen', 'hand']), name: z.string().trim().min(1).max(200), marke: z.string().max(200), einheit: z.enum(['g', 'ml', 'portion']), menge, pro100: jePortion }
/** Je 100 g oder ml gelten engere Grenzen als je Portion. */
const werteOk = (x: { einheit: string; pro100: unknown }) => x.einheit === 'portion' || naehrwerte.safeParse(x.pro100).success
export const zutat = z.object(zutatFelder).refine(werteOk, 'Nährwerte zu hoch')
export const eigeneMahlzeit = z.object({ name: z.string().trim().min(1).max(100), zutaten: z.array(zutat).min(1).max(50) })
const nutzung = { favorit: z.boolean(), anzahl: ganz(0, 1000000), zuletztAt: zeit.nullable() }

export const gewichtKg = z.number().min(35).max(300)
export const koerperfettProzent = z.number().min(3).max(65)
/** Umfang in cm, leer wenn nicht gemessen */
export const umfangCm = z.number().min(UMFANG_GRENZEN.min).max(UMFANG_GRENZEN.max)
const umfang = umfangCm.nullable()
const kurz = z.string().max(200)
const aktion = z.discriminatedUnion('art', [
  z.object({ art: z.literal('saetze'), aenderungen: z.array(z.object({ uebungId, tagName: kurz, von: ganz(1, 20), nach: ganz(1, 20) })).min(1).max(30) }),
  z.object({ art: z.literal('tausch'), uebungId, neuId: uebungId }),
  z.object({ art: z.literal('deload') }),
])
export const rezeptDaten = z.object({
  name: z.string().trim().min(1).max(100), kategorien: z.array(z.enum(KATEGORIEN)).max(KATEGORIEN.length), minuten: ganz(1, 1440), portionen: ganz(1, 50), zubereitung: z.array(z.string().trim().min(1).max(1000)).max(50),
})
export const portionenZahl = z.number().min(0.5).max(20)
const satz = z.string().max(2000)
const nullbar = z.number().nullable()

/** Tabellen, die gesichert werden. Reihenfolge = Schreibreihenfolge. */
export const TABELLEN = {
  profile: profilDaten.extend(basis),
  settings: z.object({ ...basis, thema: z.enum(THEMEN).default('dunkel'), akzent: z.enum(AKZENT_IDS).default('lavendel'), pausentimer: z.boolean(), timerAutostart: z.boolean(), timerTon: z.boolean(), timerVibration: z.boolean(), dashboard: z.array(z.enum(WIDGETS)).refine((l) => new Set(l).size === l.length, 'doppelt').default([...WIDGETS]), nutzung: z.enum(NUTZUNGEN).default('komplett') }),
  goals: z.object({ ...basis, ziel: z.enum(ZIELE), aktiv: z.boolean() }),
  user_equipment: z.object({ ...basis, geraetId: z.string().refine((s) => s in GERAET_NAME, 'Unbekanntes Gerät'), vorhanden: z.boolean() }),
  exercise_settings: z.object({ ...basis, uebungId, stufe: z.number().min(0.25).max(50) }),
  plans: z.object({
    ...basis, gruppeId: id, version: ganz(1, 100000), name: z.string().min(1).max(200), splitId: z.string().max(100), status: z.enum(['aktiv', 'archiviert']),
    blockStart: tag, aufbauWochen: ganz(1, 52), deloadAnpassung: z.record(tag, z.enum(['verschoben', 'uebersprungen'])), deloadSofort: z.array(tag).max(200).optional(),
  }),
  plan_days: z.object({ ...basis, planId: id, reihenfolge: ganz(0, 50), name: z.string().min(1).max(200), muskeln: z.array(muskel) }),
  plan_exercises: z.object({ ...basis, ...vorgabe, planId: id, planTagId: id, reihenfolge: ganz(0, 200), uebungId }).refine(bereichOk, BEREICH),
  sessions: z.object({
    ...basis, planId: id.nullable(), planGruppeId: id.nullable(), planVersion: ganz(1, 100000).nullable(), planName: z.string().max(200), tagIndex: ganz(0, 50), tagName: z.string().max(200),
    status: z.enum(['laufend', 'fertig', 'abgebrochen']), startedAt: zeit, finishedAt: zeit.nullable(), pausiertSeit: zeit.nullable(), pausiertMs: z.number().min(0), deload: z.boolean(), aktuelleUebung: ganz(0, 200),
  }),
  session_exercises: z.object({
    ...basis, sessionId: id, reihenfolge: ganz(0, 200), uebungId, name: z.string().min(1).max(200), primaer: z.array(muskelAlle), sekundaer: z.array(muskelAlle),
    ziel: z.object(vorgabe).refine(bereichOk, BEREICH), stufe: z.number().min(0.25).max(50), zeit: z.boolean(), status: z.enum(['offen', 'uebersprungen']), ersetztName: z.string().max(200).nullable(),
    notiz: z.string().max(5000), technik: z.enum(['sauber', 'unsauber']).nullable(), vorschlagKg: z.number().min(0).max(1000).nullable(), hinweis: z.string().max(2000),
  }),
  session_sets: satzWerte.extend({ ...basis, sessionId: id, sessionUebungId: id, uebungId, reihenfolge: ganz(0, 500), fertig: z.boolean(), fertigAt: zeit.nullable() }),
  personal_records: z.object({
    ...basis, uebungId, uebungName: z.string().max(200), typ: z.enum(['gewicht', 'e1rm', 'wdh', 'volumen']), wert: z.number().min(0), gewicht: z.number().min(0), wdh: z.number().min(0), sessionId: id, datum: zeit, ausgangswert: z.boolean(),
  }),
  nutrition_goals: ernaehrungDaten.extend(basis),
  food_products: lebensmittelDaten.extend({ ...basis, ...nutzung, quelle: z.literal('openfoodfacts'), code: z.string().regex(/^\d{1,30}$/), abgerufenAt: zeit, hinweise: z.array(z.string().max(500)).max(10) }),
  custom_foods: lebensmittelDaten.extend({ ...basis, ...nutzung }),
  daily_nutrition: z.object({ ...basis, tag, ziele: eigeneZiele }),
  meals: z.object({ ...basis, tag, art: z.enum(MAHLZEITEN) }),
  custom_meals: eigeneMahlzeit.extend({ ...basis, ...nutzung }),
  meal_items: z.object({ ...basis, ...zutatFelder, mealId: id, tag, reihenfolge: ganz(0, 1000), gruppe: z.object({ id, name: z.string().min(1).max(100) }).optional() }).refine(werteOk, 'Nährwerte zu hoch'),
  weight_entries: z.object({ ...basis, tag, kg: gewichtKg }),
  body_fat_entries: z.object({ ...basis, tag, prozent: koerperfettProzent }),
  recipes: rezeptDaten.extend({ ...basis, ...nutzung, grundrezept: z.boolean() }),
  recipe_items: z.object({ ...basis, ...zutatFelder, recipeId: id, reihenfolge: ganz(0, 1000) }).refine(werteOk, 'Nährwerte zu hoch'),
  meal_plans: z.object({ ...basis, tag, art: z.enum(MAHLZEITEN), recipeId: id, name: z.string().min(1).max(100), portionen: portionenZahl, eingetragenAt: zeit.nullable() }),
  weekly_reports: z.object({
    ...basis, montag: tag, gelesen: z.boolean(), zusammenfassung: satz, teile: z.array(z.object({ id: z.enum(BERICHT_TEILE), saetze: z.array(satz).max(30) })).max(BERICHT_TEILE.length),
    zahlen: z.object({ trainings: ganz(0, 100), trainingsSoll: ganz(0, 50), minuten: z.number().min(0), volumen: z.number().min(0), gewichtSchnitt: nullbar, gewichtDiff: nullbar, wiegetage: ganz(0, 7), kcalSchnitt: nullbar, proteinSchnitt: nullbar, essenstage: ganz(0, 7) }),
  }),
  recommendations: z.object({ ...basis, art: z.literal('kalorien'), tag, richtung: z.enum(['mehr', 'weniger']), vorher: eigeneZiele, nachher: eigeneZiele, begruendung: z.array(satz).max(20), quellen: z.array(z.string().max(60)).max(20), status: z.enum(['angenommen', 'abgelehnt']) }),
  body_measurements: z.object({ ...basis, tag, bauch: umfang, taille: umfang, huefte: umfang, brust: umfang, oberarm: umfang, oberschenkel: umfang }),
  coach_hints: z.object({
    ...basis, tag, schluessel: kurz, regel: z.enum(REGELN), titel: kurz, text: satz, begruendung: z.array(satz).max(20), daten: z.record(z.string().max(60), z.union([z.number(), z.string().max(500), z.null()])),
    quelle: z.string().max(60), aktion: aktion.nullable(), positiv: z.boolean(), status: z.enum(HINWEIS_STATUS), beantwortetAt: zeit.nullable(),
  }),
} as const
export type TabellenName = keyof typeof TABELLEN
export const TABELLEN_NAMEN = Object.keys(TABELLEN) as TabellenName[]
