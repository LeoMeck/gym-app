import { AKZENTE, AUF_AKZENT, GRUND, THEMEN, VERLAUF, type Akzent, type Thema } from '../domain/farben'

const MERKER = 'farben'
/** Setzt die Farben und merkt sie sich für den nächsten Start, bevor die Datenbank offen ist. */
export function setzeFarben(thema: Thema, akzent: Akzent) {
  const h = document.documentElement
  h.dataset.thema = thema
  if (thema === 'bunt') for (const x of ['--color-akzent', '--color-akzent2']) h.style.removeProperty(x)
  else { h.style.setProperty('--color-akzent', AKZENTE[akzent][thema]); h.style.setProperty('--color-akzent2', VERLAUF[akzent][thema]) }
  h.style.setProperty('--color-auf-akzent', AUF_AKZENT[thema])
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', GRUND[thema])
  try { localStorage.setItem(MERKER, `${thema} ${akzent}`) } catch { /* nur ein Merker, die Einstellung liegt in der Datenbank */ }
}
export function startFarben() {
  let [t, a] = ['', '']
  try { [t, a] = (localStorage.getItem(MERKER) ?? '').split(' ') } catch { /* dann eben Standard */ }
  setzeFarben(THEMEN.find((x) => x === t) ?? 'dunkel', Object.hasOwn(AKZENTE, a ?? '') ? (a as Akzent) : 'lavendel')
}
