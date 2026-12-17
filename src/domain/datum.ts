// Kalenderdaten als JJJJ-MM-TT in Ortszeit, damit Sommerzeit keine Rolle spielt.
export const tagStr = (d: Date): string =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
export const ausTag = (s: string): Date => { const [j, m, t] = s.split('-').map(Number); return new Date(j, m - 1, t) }
export const plusTage = (s: string, n: number): string => { const d = ausTag(s); d.setDate(d.getDate() + n); return tagStr(d) }
export const montag = (d: Date): string => plusTage(tagStr(d), -((d.getDay() + 6) % 7))
export const tageZwischen = (von: Date, bis: Date): number => Math.round((ausTag(tagStr(bis)).getTime() - ausTag(tagStr(von)).getTime()) / 864e5)
export const datumKurz = (iso: string): string => new Date(iso).toLocaleDateString('de-DE', { weekday: 'short', day: 'numeric', month: 'short' })
export const datumLang = (iso: string): string => new Date(iso).toLocaleDateString('de-DE', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })
export const tagAnzeige = (s: string): string => ausTag(s).toLocaleDateString('de-DE', { day: 'numeric', month: 'long' })
/** Woche ab Montag, z. B. „7. bis 13. Dezember“ */
export const wocheText = (mo: string): string => { const so = plusTage(mo, 6); return mo.slice(0, 7) === so.slice(0, 7) ? `${ausTag(mo).getDate()}. bis ${tagAnzeige(so)}` : `${tagAnzeige(mo)} bis ${tagAnzeige(so)}` }
export const vorTagen = (iso: string, jetzt = new Date()): string => {
  const n = tageZwischen(new Date(iso), jetzt)
  return n <= 0 ? 'heute' : n === 1 ? 'gestern' : `vor ${n} Tagen`
}
/** Alle Tage eines Monats (JJJJ-MM) und die Zahl der leeren Felder vor dem Ersten, Woche ab Montag. */
export const monatsTage = (monat: string): { leer: number; tage: string[] } => {
  const [j, m] = monat.split('-').map(Number)
  return { leer: (new Date(j, m - 1, 1).getDay() + 6) % 7, tage: Array.from({ length: new Date(j, m, 0).getDate() }, (_, i) => `${monat}-${String(i + 1).padStart(2, '0')}`) }
}

/** Begrüßung nach der Uhrzeit des Geräts. */
export const WOCHENTAGE = ['Montag', 'Dienstag', 'Mittwoch', 'Donnerstag', 'Freitag', 'Samstag', 'Sonntag'] as const
/** 0 = Montag bis 6 = Sonntag */
export const wochentag = (d: Date): number => (d.getDay() + 6) % 7
/** Nächster fester Trainingstag als JJJJ-MM-TT, ohne feste Tage null. Ist heute schon trainiert, zählt erst morgen. */
export const naechsterTermin = (tage: number[], heute: Date, heuteErledigt: boolean): string | null => {
  for (let i = heuteErledigt ? 1 : 0; i <= 7; i++) { const t = plusTage(tagStr(heute), i); if (tage.includes(wochentag(ausTag(t)))) return t }
  return null
}
export const gruss = (d = new Date()): string => { const h = d.getHours(); return h >= 5 && h < 12 ? 'Guten Morgen' : h >= 12 && h < 18 ? 'Guten Tag' : 'Guten Abend' }
