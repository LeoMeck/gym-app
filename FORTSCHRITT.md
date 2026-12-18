# Fortschritt

**Aktuelle Stufe:** v4 (Körper und Coach, Vorgaben in `docs/v4.md`), gestartet am 18.12.2026. Noch nicht veröffentlicht: Ein Push auf main veröffentlicht automatisch, nur nach Leos Ansage.

## v4: Stand der Schritte
- [x] Datenbank-Version 6: Tabellen `body_measurements`, `coach_hints`, Einstellung `nutzung`; Backups ab v1 bleiben importierbar
- [x] Nutzungsarten (Komplett, Training mit Coach, Nur Trainingsbegleiter): Auswahl beim ersten Start und in den Einstellungen (`src/ui/nutzung.tsx`)
- [x] Körperumfänge mit Messanleitung und Verlauf (`src/domain/koerperwerte.ts`, `src/db/koerperwerte.ts`, `src/ui/masse.tsx`)
- [x] Muskel-Heatmap aus abgeschlossenen Trainings (`src/domain/heatmap.ts`, `src/ui/heatmap.tsx`)
- [x] Coach mit 6 Regeln (`src/domain/coach.ts`, `src/db/coach.ts`, `src/seiten/Coach.tsx`), Planänderung nur nach Bestätigung als neue Planversion
- [x] Tests (261 grün), Browser-Durchlauf erweitert, Testliste in `docs/testliste-iphone-v4.md`
- [ ] iPhone-Test durch Leo

v3 (Fortschritt, Rezepte) ist abgeschlossen und auf dem iPhone bestätigt (18.12.2026); Einzelheiten in `docs/v3.md` und `docs/testliste-iphone-v3.md`.

**Bekannte Einschränkungen**
- Coach-Schwellen (3 Wochen Stagnation, 2 von 3 schwächeren Trainings, 5 % Kraftanstieg, 21 Tage Ruhe nach Antwort) sind Praxisregeln. Belegt ist nur, dass anhaltender Leistungsabfall ein Warnzeichen ist (Grandou 2020).
- Der Coach prüft beim Öffnen der App und des Dashboards, nicht im Hintergrund.
- Die Heatmap zählt mitarbeitende Muskeln halb. Sie zeigt Trainingsbelastung, nicht tatsächliches Wachstum.
- Wochenberichte entstehen beim Öffnen der App. `npm audit` meldet weiterhin 4 mittlere Schwachstellen nur in Bauwerkzeugen.

## Erledigt
- Recherche mit Quellen (`docs/recherche-v1.md`, in der App unter Profil › Quellen)
- Projekt: React, TypeScript, Vite, Tailwind, Dexie, PWA, Vitest
- Daten: 196 Übungen, 58 Geräte, 18 Quellen, Aufteilungen für 2 bis 6 Tage
- Rechenteil: Plan-Erstellung, Double Progression, Deload, Rekorde (`src/domain`)
- Speicherung, Migration mit Sicherungskopie, Export/Import (`src/db`)
- Alle Bildschirme: Einrichtung, Planwahl, Dashboard, Training, Live-Modus, Abschluss, Profil (`src/seiten`)
- Automatischer Durchlauf im Browser mit iPhone-Größe, inklusive Offline-Training (`npm run e2e`)

## Nächster Schritt (hier weitermachen)
v4 ist gebaut. Leo entscheidet, wann veröffentlicht wird (Push auf main), danach Test mit `docs/testliste-iphone-v4.md`.

## v2 (Vorgaben: `docs/v2.md`)
- Bedarf: `src/domain/bedarf.ts`. Produktprüfung und Warnungen: `src/domain/naehrwerte.ts`. Speicherung: `src/db/ernaehrung.ts`. Open Food Facts: `src/db/off.ts`. Bildschirme: `src/seiten/Ernaehrung.tsx`, `ErnaehrungAngaben.tsx`.
- Datenbank-Version 3 mit sechs neuen Tabellen. Alte Backups (v1, v1.1) bleiben importierbar.
- Open Food Facts: Die alte Suche (`cgi/search.pl`) antwortete ohne Konto mit 503. Genutzt wird `search.openfoodfacts.org` (nur Produkte mit Verkaufsland Deutschland), Einzelheiten kommen aus `api/v2/product`. Am 16.12.2026 echt getestet. Limit der neuen Suche ist nicht belegt, die App hält 10 Suchen pro Minute ein.
- User-Agent `Gym-App/2.0 (private PWA)`: ohne Kontaktadresse, weil sie öffentlich im Code stünde. Manche Browser senden ihn nicht.
- Eigene Mahlzeiten (Tabelle `custom_meals`, Datenbank-Version 4, `src/seiten/EigeneMahlzeit.tsx`): gebaut, am Rechner getestet und am 16.12.2026 von Leo zur Veröffentlichung freigegeben. Auf dem iPhone noch nicht geprüft. Einträge tragen `gruppe`, Eingaben von Hand haben `quelle: hand` und Werte je Portion.
- Übungen lassen sich nur innerhalb ihres Tages verschieben, Verschiebe-Symbol sind Pfeile, Symbole für Export (hoch) und Import (runter) getauscht, leerer Teil der Nährwert-Balken heller (`--color-leer`).
- Farbverlauf auf Knöpfen in allen Modi (`VERLAUF` in `src/domain/farben.ts`). Zahlen in Plus/Minus-Feldern passen ihre Größe der Breite an, der Durchlauf prüft das bis 320 px.
- Farben: dunkler Modus in Dunkelgrau, neuer bunter Modus (`src/index.css`, `data-ton`, Töne in `src/domain/farben.ts`). Kontraste aller Töne prüft `tests/farben.test.ts`.
- Kalender in der Ernährung (`src/ui/kalender.tsx`), auf dem iPhone noch nicht geprüft.
- Dashboard bearbeitbar (`src/ui/widgets.tsx`, `src/domain/widgets.ts`, gespeichert in `settings.dashboard`). Am Rechner getestet, auf dem iPhone noch nicht.
- Einträge löschen durch Wischen nach links: Mülleimer antippen oder über die Mitte schieben (`src/ui/wischen.tsx`). Im Browser mit Touch-Gesten getestet, auf dem iPhone noch nicht.
- „Häufige Mahlzeiten“ entstehen aus früheren Einträgen.
- Lücke: Unverpackte Lebensmittel (Obst, Fleisch, Reis gekocht) sind bei Open Food Facts ungenau. Dafür eigene Lebensmittel anlegen.

## Stand
- Online: https://leomeck.github.io/gym-app/ (Repository https://github.com/LeoMeck/gym-app, öffentlich, von Leo freigegeben).
- 226 Tests und der automatische Durchlauf sind grün.
- Zuletzt veröffentlicht (17.12.2026): v3, danach sauberer Wechsel zwischen Körper, Training und Ernährung im Tab Fortschritt (Kopf bleibt stehen, Daten aller drei Teile liegen bereit).
- Schlägt auf GitHub nur der Schritt „deploy-pages“ fehl, war es am 16.12.2026 eine Störung dort. Ein neuer Push hat geholfen. Bei v2 trat dasselbe zweimal auf („No artifacts named github-pages“, obwohl das Paket da war). Der Ablauf versucht es deshalb jetzt bis zu dreimal mit Wartezeit.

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
- Scroll-Sperre hinter Dialogen wird gezählt (`sperreRollen` in `src/ui/rahmen.tsx`). Vorher blieb die Seite gesperrt, wenn zwei Dialoge gleichzeitig schlossen (von Leo am 16.12.2026 gemeldet). Der Durchlauf prüft nach jedem Schritt, ob die Seite scrollt.
- `useLiveQuery` immer aus `src/db/live.ts` nehmen, nie direkt aus `dexie-react-hooks`. Sonst bleibt die Anzeige nach dem Speichern auf dem alten Stand (Fehler in v2 gefunden, Test vorhanden).
- Node.js und Git liegen unter `C:\Program Files\nodejs` und `C:\Program Files\Git\cmd`.
- Starten: `npm run dev`. Prüfen vor jedem Commit: `npm test`, `npm run build` (enthält `tsc --noEmit`).
- `npm run e2e` braucht einen aktuellen Build und keinen parallel laufenden `npm run preview`.
- Der eingebaute Browser der Claude-App kann den Service Worker nicht laden; Offline nur mit `npm run e2e` prüfen.
- Schema ändern: neuen Eintrag in `MIGRATIONEN` (`src/db/db.ts`) anhängen, nie bestehende ändern. Passend dazu `BACKUP_MIGRATIONEN` und `TABELLEN`.
- Icons neu erzeugen: `node scripts/icons.mjs` (aus `public/favicon.svg`).
- Farben: Grundtöne in `src/index.css`, Akzente in `src/domain/farben.ts`. Kontraste prüft `tests/farben.test.ts`.
