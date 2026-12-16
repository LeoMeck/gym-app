# Fortschritt

**Aktuelle Stufe:** v1.1 – Verbesserungen nach Leos Test (`docs/v1.1.md`). v1 ist online.

## Erledigt
- Recherche mit Quellen (`docs/recherche-v1.md`, in der App unter Profil › Quellen)
- Projekt: React, TypeScript, Vite, Tailwind, Dexie, PWA, Vitest
- Daten: 196 Übungen, 58 Geräte, 18 Quellen, Aufteilungen für 2 bis 6 Tage
- Rechenteil: Plan-Erstellung, Double Progression, Deload, Rekorde (`src/domain`)
- Speicherung, Migration mit Sicherungskopie, Export/Import (`src/db`)
- Alle Bildschirme: Einrichtung, Planwahl, Dashboard, Training, Live-Modus, Abschluss, Profil (`src/seiten`)
- Automatischer Durchlauf im Browser mit iPhone-Größe, inklusive Offline-Training (`npm run e2e`)

## Nächster Schritt
- Online seit 15.12.2026: https://leomeck.github.io/gym-app/ (Repository https://github.com/LeoMeck/gym-app, öffentlich, von Leo freigegeben). Jeder Push auf main prüft und veröffentlicht automatisch.
- Stand 16.12.2026: Alle 126 Tests und der automatische Durchlauf waren beim letzten Code-Stand grün.
- Leos Test am 16.12.2026: Flugmodus, Weitermachen nach Wegwischen, Export und Import funktionieren auf dem iPhone.
- Reihenfolge ab hier:
  1. Leo hat den Plan und das Veröffentlichen nach jedem Paket am 16.12.2026 freigegeben. Pakete aus `docs/v1.1.md` nacheinander bauen. Alle 7 Pakete sind gebaut und veröffentlicht. Leo hat v1.1 am 16.12.2026 auf dem iPhone bestätigt („sieht alles top aus“), auch Leiste, Hochrutschen und Unschärfe. Als Nächstes: v2, sobald `docs/v2.md` da ist.
  2. Nach jedem Paket: Tests, Build, Durchlauf, Commit. Vor dem Push Leo sagen, was veröffentlicht wird.
  3. Wenn v1.1 passt, legt Leo `docs/v2.md` ab und sagt „Starte v2“. Vorher nichts von v2 bauen.
- Lokale Commits, die nur Notizen ändern, können noch ungepusht sein. Sie gehen mit der nächsten Korrektur mit.

## Fehlt noch / Einschränkungen
- Statt Fotos gibt es selbst gezeichnete Motive (`src/ui/motive.tsx`, `src/ui/koerper.tsx`), dadurch keine Lizenzfrage. Leo kann eigene Fotos liefern.
- Das neue App-Icon erscheint auf dem iPhone erst nach neuem Hinzufügen zum Home-Bildschirm. Löschen der App löscht die Daten, vorher Backup.
- Übungen aus der Erweiterung auf 196 beruhen auf üblichem Trainingswissen, nicht auf einer einzelnen Quelle.
- Pausentimer gibt nur Ton, solange die App offen ist. Vibration bietet Safari auf dem iPhone nicht an.
- iOS-Fehler bei installierten Apps (Leos iPhone, 874 pt Bildschirm, 812 pt Fenster): Die App startet um die Statusleiste zu kurz, darunter lässt sich nichts zeichnen (WebKit 301994, 313800). Die App richtet sich deshalb nach `innerHeight` (`src/ui/rahmen.tsx`); `100vh` an html/body soll iOS zum Wachsen bringen. Die Unschärfe oben zeichnet iOS 27 selbst (WebKit 332418), Inhalte beginnen darunter (`--oben`). Letzter Ausweg, falls der Streifen unten bleibt: Statusleiste auf `default` stellen, dafür muss Leo die App neu installieren (vorher Backup).

## Bekannte Fehler
- keine offenen. Behoben am 15.12.2026: Bei sehr schnellem Feldwechsel landete eine Zahl im falschen Feld (Test im Durchlauf).
- Beobachten: Der Schritt Pausentimer im Durchlauf schlug vor dieser Korrektur einmal fehl, danach in 10 Läufen nicht mehr. Wahrscheinlich dieselbe Ursache, nicht bewiesen.

## Technik-Notizen
- Node.js und Git liegen unter `C:\Program Files\nodejs` und `C:\Program Files\Git\cmd`.
- Starten: `npm run dev`. Prüfen vor jedem Commit: `npm test`, `npm run build` (enthält `tsc --noEmit`).
- `npm run e2e` braucht einen aktuellen Build und keinen parallel laufenden `npm run preview`.
- Der eingebaute Browser der Claude-App kann den Service Worker nicht laden; Offline nur mit `npm run e2e` prüfen.
- Schema ändern: neuen Eintrag in `MIGRATIONEN` (`src/db/db.ts`) anhängen, nie bestehende ändern. Passend dazu `BACKUP_MIGRATIONEN` und `TABELLEN`.
- Icons neu erzeugen: `node scripts/icons.mjs` (aus `public/favicon.svg`).
- Farben: Grundtöne in `src/index.css`, Akzente in `src/domain/farben.ts`. Kontraste prüft `tests/farben.test.ts`.
