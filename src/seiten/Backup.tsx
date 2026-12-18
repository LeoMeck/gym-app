import { useLiveQuery } from '../db/live'
import { Download, Upload } from 'lucide-react'
import { useRef, useState } from 'react'
import { backupStatus, erstelleBackup, importiere, pruefeBackup, vorschau, type Backup, type Vorschau } from '../db/backup'
import { merkeExport } from '../db/repo'
import { datumLang, vorTagen } from '../domain/datum'
import { fehlerText, gehe, Karte, Knopf, melde, Sheet, tue } from '../ui/kit'

export const dateiName = () => `gym-app-backup-${new Date().toISOString().slice(0, 10)}.json`
/** Teilen-Menü auf dem iPhone, sonst Download. Gibt false zurück, wenn abgebrochen wurde. */
export async function teileDatei(text: string, name: string): Promise<boolean> {
  const datei = new File([text], name, { type: 'application/json' })
  if (navigator.canShare?.({ files: [datei] }) && matchMedia('(pointer: coarse)').matches) {
    try { await navigator.share({ files: [datei] }); return true } catch (e) {
      if ((e as Error).name === 'AbortError') return false
    }
  }
  const url = URL.createObjectURL(datei)
  const a = document.createElement('a')
  a.href = url
  a.download = name
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 60000)
  return true
}

export function ExportKnopf({ art = 'haupt' }: { art?: 'haupt' | 'neben' }) {
  // Der Inhalt liegt schon bereit: iOS erlaubt das Teilen nur direkt nach dem Antippen.
  const text = useLiveQuery(async () => JSON.stringify(await erstelleBackup()), [])
  return <Knopf art={art} icon={Upload} disabled={!text} onClick={() => void tue(async () => { if (await teileDatei(text!, dateiName())) { await merkeExport(); melde('Backup erstellt.') } else melde('Export abgebrochen. Es wurde nichts gesichert.', 'fehler') })}>Daten exportieren</Knopf>
}

export function ImportDialog({ onClose }: { onClose: () => void }) {
  const ref = useRef<HTMLInputElement>(null)
  const [stand, setStand] = useState<{ b: Backup; v: Vorschau } | null>(null)
  const [fehler, setFehler] = useState<string | null>(null)
  const lies = async (f: File | undefined) => {
    setFehler(null); setStand(null)
    if (!f) return
    try { const b = pruefeBackup(await f.text()); setStand({ b, v: await vorschau(b) }) } catch (e) { setFehler(fehlerText(e)) }
  }
  const z = (l: string, w: string | number) => <p className="flex justify-between gap-4"><span className="text-grau">{l}</span><span className="text-right font-semibold">{w}</span></p>
  return (
    <Sheet titel="Backup importieren" onClose={onClose}>
      <input ref={ref} type="file" accept=".json,application/json" className="hidden" aria-label="Backup-Datei" onChange={(e) => { void lies(e.target.files?.[0]); e.target.value = '' }} />
      {!stand && <p className="text-grau">Wähle die Datei „gym-app-backup-….json“. Vor dem Import siehst du, was darin steckt.</p>}
      {fehler && <p role="alert" className="rounded-2xl border border-rot/40 bg-rot/10 p-4 text-rot">{fehler}</p>}
      {stand && <>
        <Karte><div className="flex flex-col gap-1">{z('Backup vom', datumLang(stand.v.datum))}{z('Trainings', stand.v.trainings)}{z('Sätze', stand.v.saetze)}{z('Pläne', stand.v.plaene)}{z('Tage mit Ernährung', stand.v.essenstage)}{z('Gewichtseinträge', stand.v.wiegetage)}{z('Rezepte', stand.v.rezepte)}{z('Umfang-Messungen', stand.v.messungen)}{z('Coach-Hinweise', stand.v.hinweise)}{stand.v.letztesTraining && z('Letztes Training', datumLang(stand.v.letztesTraining))}</div></Karte>
        <Karte><div className="flex flex-col gap-1">{z('Neue Einträge', stand.v.neu)}{z('Werden ersetzt (Backup ist neuer)', stand.v.ersetzt)}{z('Bleiben unverändert', stand.v.behalten)}</div></Karte>
        {stand.v.ersetzt > 0 && <p className="text-bernstein">Bestehende Einträge werden ersetzt. Exportiere vorher deinen aktuellen Stand, wenn du ihn behalten willst.</p>}
        <Knopf onClick={() => void tue(async () => { await importiere(stand.b); melde('Backup importiert.'); onClose(); gehe('dashboard', true) })}>Jetzt importieren</Knopf>
      </>}
      <Knopf art={stand ? 'neben' : 'haupt'} icon={Download} onClick={() => ref.current?.click()}>{stand ? 'Andere Datei' : 'Datei auswählen'}</Knopf>
    </Sheet>
  )
}

export function BackupBereich() {
  const [imp, setImp] = useState(false)
  const s = useLiveQuery(() => backupStatus())
  return (
    <Karte>
      <h2 className="text-xl font-bold">Backup</h2>
      <p className="mb-4 mt-1 text-grau">{s?.letzter ? `Letztes Backup: ${vorTagen(s.letzter)}.` : 'Noch kein Backup erstellt.'} Deine Daten liegen nur auf diesem Gerät. Speichere die Datei am besten in „Dateien“ oder iCloud Drive.</p>
      <div className="flex flex-col gap-3"><ExportKnopf /><Knopf art="neben" icon={Download} onClick={() => setImp(true)}>Daten importieren</Knopf></div>
      {imp && <ImportDialog onClose={() => setImp(false)} />}
    </Karte>
  )
}
