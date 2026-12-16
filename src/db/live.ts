import { useLiveQuery as original } from 'dexie-react-hooks'
/**
 * Dexie erkennt Änderungen nach dem ersten `await` nur, wenn die Abfrage selbst eine async-Funktion ist.
 * `() => ladeTag(tag)` bliebe sonst auf dem alten Stand stehen. Deshalb nie direkt `useLiveQuery` aus dexie-react-hooks nutzen.
 */
export const beobachtbar = <T>(f: () => T | Promise<T>) => async (): Promise<T> => f()
export const useLiveQuery = <T>(f: () => T | Promise<T>, deps: unknown[] = []): T | undefined => original(beobachtbar(f), deps)
