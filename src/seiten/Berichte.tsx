import { CalendarCheck, ChevronRight, RefreshCw } from 'lucide-react'
import { useEffect } from 'react'
import { erneuereBericht, ladeBericht, ladeBerichte, markiereGelesen } from '../db/bericht'
import { useLiveQuery } from '../db/live'
import { dauerText } from '../domain/auswertung'
import { wocheText } from '../domain/datum'
import { TEIL_NAME, type BerichtRow } from '../domain/fortschritt'
import { kgText } from '../domain/gewicht'
import { ganzzahl } from '../domain/naehrwerte'
import { gehe, Karte, Knopf, Laedt, melde, Seite, tue } from '../ui/kit'

const kurzText = (b: BerichtRow) => [`${b.zahlen.trainings} ${b.zahlen.trainings === 1 ? 'Training' : 'Trainings'}`, b.zahlen.gewichtSchnitt !== null && `Ø ${kgText(b.zahlen.gewichtSchnitt)} kg`, b.zahlen.kcalSchnitt !== null && `Ø ${ganzzahl(b.zahlen.kcalSchnitt)} kcal`].filter(Boolean).join(' · ')

export function Berichte() {
  const bs = useLiveQuery(ladeBerichte)
  if (!bs) return <Laedt />
  return (
    <Seite titel="Wochenberichte" zurueck="fortschritt">
      {!bs.length && <p className="text-grau">Dein erster Bericht erscheint am Montag, sobald du in einer Woche trainiert, dich gewogen oder Essen eingetragen hast.</p>}
      {bs.map((b) => <Karte key={b.id} onClick={() => gehe(`bericht/${b.montag}`)} className="!py-3"><span className="flex items-center justify-between gap-3"><span className="min-w-0"><span className="block font-semibold">{wocheText(b.montag)}{!b.gelesen && <span className="text-akzent"> · neu</span>}</span><span className="block text-[0.95rem] text-grau">{kurzText(b)}</span></span><ChevronRight size={20} className="shrink-0 text-grau" aria-hidden /></span></Karte>)}
    </Seite>
  )
}

export function Bericht({ montag }: { montag: string }) {
  const b = useLiveQuery(() => ladeBericht(montag), [montag])
  const neu = b?.gelesen === false
  useEffect(() => { if (neu) void tue(() => markiereGelesen(montag)) }, [neu, montag])
  if (b === undefined) return <Laedt />
  if (!b) return <Seite titel="Wochenbericht" zurueck="berichte"><p className="text-grau">Für diese Woche gibt es keinen Bericht.</p></Seite>
  const z = b.zahlen
  const kachel = (wert: string, text: string) => <Karte className="!p-3"><p className="text-xl font-bold leading-tight tabular-nums">{wert}</p><p className="text-[0.9rem] text-grau">{text}</p></Karte>
  return (
    <Seite titel="Wochenbericht" ober={wocheText(b.montag)} zurueck="berichte">
      <Karte ton="akzent"><p className="text-lg leading-snug">{b.zusammenfassung}</p></Karte>
      <div className="grid grid-cols-2 gap-3">
        {kachel(`${z.trainings} von ${z.trainingsSoll}`, 'Trainings')}{kachel(z.minuten ? dauerText(z.minuten).replace(/ Stunden?/, ' h').replace(/ Minuten?/, ' min') : '0 min', 'Trainingszeit')}
        {kachel(z.gewichtSchnitt !== null ? `${kgText(z.gewichtSchnitt)} kg` : 'Zu wenig Daten', `Gewicht, ${z.wiegetage} ${z.wiegetage === 1 ? 'Eintrag' : 'Einträge'}`)}{kachel(z.kcalSchnitt !== null ? `${ganzzahl(z.kcalSchnitt)} kcal` : 'Zu wenig Daten', `Ø pro Tag, ${z.essenstage} ${z.essenstage === 1 ? 'Tag' : 'Tage'}`)}
      </div>
      {b.teile.filter((t) => t.saetze.length).map((t) => <Karte key={t.id}><h2 className="flex items-center gap-2 text-lg font-semibold">{t.id === 'empfehlung' && <CalendarCheck size={20} className="text-akzent" aria-hidden />}{TEIL_NAME[t.id]}</h2><div className="mt-1 flex flex-col gap-1.5">{t.saetze.map((s) => <p key={s} className="text-grau">{s}</p>)}</div></Karte>)}
      <p className="text-[0.95rem] text-grau">Der Bericht zeigt den Stand, an dem er erstellt wurde. Hast du danach noch etwas nachgetragen, kannst du ihn neu rechnen.</p>
      <Knopf art="neben" icon={RefreshCw} onClick={() => void tue(async () => { await erneuereBericht(montag); melde('Bericht neu gerechnet.') })}>Neu rechnen</Knopf>
    </Seite>
  )
}
