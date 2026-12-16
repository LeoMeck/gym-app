import type { Level, ProfilDaten } from './types'

/** Vorschlag zur Einordnung. Kriterien nach Santos Junior 2021, Monatsgrenzen sind eine Praxisregel. */
export function levelVorschlag(p: Pick<ProfilDaten, 'trainingsMonate' | 'regelmaessigkeit' | 'pauseMonate'>): Level {
  const wirksam = p.trainingsMonate * { selten: 0.4, meist: 0.75, regelmaessig: 1 }[p.regelmaessigkeit]
  const stufe = wirksam < 6 ? 0 : wirksam < 24 ? 1 : 2
  // Nach einer langen Pause eine Stufe tiefer einsteigen
  return (['anfaenger', 'fortgeschritten', 'erfahren'] as const)[Math.max(0, stufe - (p.pauseMonate >= 6 ? 1 : 0))]
}

export const LEVEL_TEXT: Record<Level, string> = {
  anfaenger: 'Unter etwa 6 Monaten regelmäßiges Training oder lange Pause. Du lernst die Grundübungen noch und steigerst dich oft von Woche zu Woche.',
  fortgeschritten: 'Etwa 6 Monate bis 2 Jahre regelmäßig. Die Technik bei Grundübungen sitzt, Steigerungen brauchen meist mehrere Wochen.',
  erfahren: 'Mehr als 2 Jahre regelmäßig mit Plan. Du kannst deine Leistungsgrenze gut einschätzen, Fortschritte kommen langsam.',
}
