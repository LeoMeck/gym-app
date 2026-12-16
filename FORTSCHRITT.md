# Fortschritt

**Aktuelle Stufe:** v1.1 ist abgeschlossen, online und von Leo auf dem iPhone bestätigt (16.12.2026). v2 (Ernährung) ist noch nicht begonnen.

## Erledigt
- Recherche mit Quellen (`docs/recherche-v1.md`, in der App unter Profil › Quellen)
- Projekt: React, TypeScript, Vite, Tailwind, Dexie, PWA, Vitest
- Daten: 196 Übungen, 58 Geräte, 18 Quellen, Aufteilungen für 2 bis 6 Tage
- Rechenteil: Plan-Erstellung, Double Progression, Deload, Rekorde (`src/domain`)
- Speicherung, Migration mit Sicherungskopie, Export/Import (`src/db`)
- Alle Bildschirme: Einrichtung, Planwahl, Dashboard, Training, Live-Modus, Abschluss, Profil (`src/seiten`)
- Automatischer Durchlauf im Browser mit iPhone-Größe, inklusive Offline-Training (`npm run e2e`)

## Nächster Schritt (hier weitermachen)
1. Leo möchte mit v2 (Ernährung) weitermachen. Es fehlt nur `docs/v2.md` mit den Vorgaben. Offene Frage an Leo: Hat er die Datei schon, oder soll Claude einen Entwurf schreiben (Kalorien- und Makroziele, Lebensmittel über Open Food Facts oder von Hand, Mahlzeiten, Tagesübersicht)?
2. Liegt die Datei vor: vollständig lesen, Tests prüfen, kurzen Plan zeigen und Leos Bestätigung abwarten. Erst dann bauen und v2 in `CLAUDE.md` auf „aktuell“ setzen.
3. Nach jedem Paket: Tests, Build, `npm run e2e`, Commit. Ein Push auf main veröffentlicht automatisch. Die Freigabe dafür galt für v1.1, für v2 neu mit Leo klären.

## Vorabprüfung v2 (16.12.2026)
- Tests vor v2 grün (126). Kurzplan und Frage nach `docs/v2.md` sind an Leo gestellt, Antwort steht aus. Noch nichts gebaut.
- Open Food Facts: Die alte Suche (`world.openfoodfacts.org/cgi/search.pl`) antwortete ohne Konto mit 503. Die neue Suche (`search.openfoodfacts.org/search?q=…`) lieferte Nährwerte und erlaubt Aufrufe aus dem Browser (CORS). Ihr Abfragelimit ist nicht belegt, für die alte Suche werden 10 Anfragen pro Minute genannt. Deshalb erst auf Knopfdruck suchen, nicht bei jedem Buchstaben.

## Stand
- Online: https://leomeck.github.io/gym-app/ (Repository https://github.com/LeoMeck/gym-app, öffentlich, von Leo freigegeben).
- 126 Tests und der automatische Durchlauf sind grün.
- Zuletzt gebaut: Korrekturen für Leiste, Hochrutschen und Unschärfe auf dem iPhone, Häufigkeit statt Wochensätze, Rückfrage vor einem zweiten Training am selben Tag.
- Schlägt auf GitHub nur der Schritt „deploy-pages“ fehl, war es am 16.12.2026 eine Störung dort. Ein neuer Push hat geholfen.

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
