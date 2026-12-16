# Fortschritt

**Aktuelle Stufe:** v1 – Training (gebaut, wartet auf Leos Test auf dem iPhone)

## Erledigt
- Recherche mit Quellen (`docs/recherche-v1.md`, in der App unter Profil › Quellen)
- Projekt: React, TypeScript, Vite, Tailwind, Dexie, PWA, Vitest
- Daten: 79 Übungen, 37 Geräte, 17 Quellen, Aufteilungen für 2 bis 6 Tage
- Rechenteil: Plan-Erstellung, Double Progression, Deload, Rekorde (`src/domain`)
- Speicherung, Migration mit Sicherungskopie, Export/Import (`src/db`)
- Alle Bildschirme: Einrichtung, Planwahl, Dashboard, Training, Live-Modus, Abschluss, Profil (`src/seiten`)
- Automatischer Durchlauf im Browser mit iPhone-Größe, inklusive Offline-Training (`npm run e2e`)

## Nächster Schritt
- Online seit 15.12.2026: https://leomeck.github.io/gym-app/ (Repository https://github.com/LeoMeck/gym-app, öffentlich, von Leo freigegeben). Jeder Push auf main prüft und veröffentlicht automatisch.
- Stand 16.12.2026: Alle 77 Tests und der automatische Durchlauf waren beim letzten Code-Stand grün.
- Reihenfolge ab hier:
  1. Leo testet auf dem iPhone mit `docs/testliste-iphone-v1.md` und meldet Fehler und Wünsche (noch keine Rückmeldung da).
  2. Claude behebt sie: zuerst ein Test, der den Fehler zeigt, dann die Korrektur. Vor dem Push Leo sagen, was veröffentlicht wird.
  3. Wenn v1 passt, legt Leo `docs/v2.md` ab und sagt „Starte v2“. Vorher nichts von v2 bauen.
- Lokale Commits, die nur Notizen ändern, können noch ungepusht sein. Sie gehen mit der nächsten Korrektur mit.

## Fehlt noch / Einschränkungen
- Stimmungsbilder aus der Design-Referenz sind durch Verläufe ersetzt.
- Pausentimer gibt nur Ton, solange die App offen ist. Vibration bietet Safari auf dem iPhone nicht an.
- Noch nicht auf einem echten iPhone getestet, nur in Edge/Chrome mit iPhone-Größe.

## Bekannte Fehler
- keine offenen. Behoben am 15.12.2026: Bei sehr schnellem Feldwechsel landete eine Zahl im falschen Feld (Test im Durchlauf).
- Beobachten: Der Schritt Pausentimer im Durchlauf schlug vor dieser Korrektur einmal fehl, danach in 10 Läufen nicht mehr. Wahrscheinlich dieselbe Ursache, nicht bewiesen.

## Technik-Notizen
- Node.js und Git liegen unter `C:\Program Files\nodejs` und `C:\Program Files\Git\cmd`.
- Starten: `npm run dev`. Prüfen vor jedem Commit: `npm test`, `npm run build` (enthält `tsc --noEmit`).
- `npm run e2e` braucht einen aktuellen Build und keinen parallel laufenden `npm run preview`.
- Der eingebaute Browser der Claude-App kann den Service Worker nicht laden; Offline nur mit `npm run e2e` prüfen.
- Schema ändern: neuen Eintrag in `MIGRATIONEN` (`src/db/db.ts`) anhängen, nie bestehende ändern. Passend dazu `BACKUP_MIGRATIONEN` und `TABELLEN`.
- Icons neu erzeugen: `scripts/icons.ps1`.
