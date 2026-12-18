# Gym-App – Projektvorgaben

Persönliche, wissenschaftlich fundierte Fitness-Web-App (PWA) für genau einen Nutzer (Leo), Hauptgerät iPhone. Sie soll wie ein persönlicher digitaler Coach funktionieren: Trainingsplan erstellen, jedes Training dokumentieren, Fortschritt analysieren, Ernährung erfassen und Training und Ernährung an die tatsächliche Entwicklung anpassen.

Das Ergebnis muss eine tatsächlich funktionierende Anwendung sein, kein statischer Prototyp.

Diese Datei ist die verbindliche Grundvorgabe. Bereits getroffene Entscheidungen nicht erneut abfragen. Die Vorgaben für spätere Stufen liegen in eigenen Dateien (`docs/v2.md` bis `docs/v4.md`), die Leo erst mitschickt, wenn die jeweilige Stufe beginnt (siehe Stufenplan).

## Über den Nutzer

- Einsteiger in Web-Entwicklung. Schritte, die er selbst ausführen muss, kurz und in einfachem Deutsch erklären.
- Sprache der App und der Kommunikation: Deutsch. Einheiten: kg, cm, kcal.
- Er testet jede Version selbst im Gym und meldet Fehler und Wünsche zurück.

## Feste Entscheidungen

- Plattform: Progressive Web App, installiert über Safari „Zum Home-Bildschirm“ auf dem iPhone.
- Nutzer: ausschließlich Leo.
- Daten: nur lokal auf dem Gerät (IndexedDB). Kein Server, keine Cloud, kein Konto, kein Login, kein Sync zwischen Geräten.
- Kosten: 0 € im Monat. Keine kostenpflichtigen Abos, APIs, Dienste oder Bibliotheken. Nichts Kostenpflichtiges unbemerkt einbauen. Ist eine Funktion kostenlos nicht zuverlässig umsetzbar: kostenlose Alternative bauen und die Einschränkung transparent nennen.
- Externe Dienste insgesamt: Hosting für statische Dateien (voraussichtlich GitHub Pages) und ab v2 Open Food Facts. Sonst keine.
- Keine KI-Funktionen in der App. Alle Berechnungen regelbasiert, nachvollziehbar und mit Begründung.

## Bewusst NICHT umsetzen

Cloud-Sync, Login/Konten, Apple Health, Garmin und andere Wearables, Erholungs-/Regenerationsanalyse (Schlaf, Ruhepuls, HRV, Muskelkater-Tracking), Barcode-Scanner, KI-Fototracking von Mahlzeiten, Fortschrittsfotos und jede Fotoanalyse des Körpers, automatische Körperfett-Schätzung, KI-Chat/Sprachmodell, Social-Funktionen.

## Stack

- React + TypeScript + Vite + Tailwind CSS (Begründung: keine Server-Seitenerzeugung nötig, schnelle offline-fähige App, einfache Wartung)
- IndexedDB über Dexie
- PWA über vite-plugin-pwa: Web App Manifest, Service Worker, App-Icon, iOS-Meta-Tags, Installierbarkeit auf iOS, Offline-Betrieb, lokales Caching
- Recharts für Diagramme
- Hosting: GitHub Pages (Konditionen vor dem ersten Deployment prüfen; Vite-`base` passend setzen; HTTPS)
- Technische Entscheidungen kurz begründen.

## Stufenplan (eine App, schrittweise ausgebaut)

- **v1 – Training** (gebaut und online)
- **v1.1 – Verbesserungen an v1** (abgeschlossen und online; Wünsche, Befunde und Pakete in `docs/v1.1.md`, bei Widerspruch gilt diese Datei dort)
- **v2 – Ernährung** (abgeschlossen und online, 17.12.2026): Kalorien- und Makroziele, Lebensmittel über Open Food Facts oder manuell, Mahlzeiten, Tagesübersicht (`docs/v2.md`)
- **v3 – Fortschritt:** Gewichtstrend, Diagramme, Wochenbericht, Rezepte, Kalorienanpassung (abgeschlossen und online, auf dem iPhone bestätigt 18.12.2026, `docs/v3.md`)
- **v4 – Körper und Coach:** Körperwerte, Muskel-Heatmap, regelbasierter Coach, Nutzungsarten (**aktuell**, Vorgaben in `docs/v4.md`). Vorgemerkt: Körperdarstellung mit der tatsächlichen Muskelbeanspruchung aus Plan und Übungen. Die Körperauswahl in v1.1 setzt nur Prioritäten.

Architektur und Datenmodell von Anfang an so anlegen, dass diese Stufen ohne Umbau ergänzt werden können. Nach jeder Stufe testet Leo auf dem iPhone.

**Nur die aktuelle Stufe bauen.** Zuerst eine saubere, vollständig getestete v1. Von v2–v4 wird vorher nichts umgesetzt: keine Bildschirme, Tabellen, Platzhalter-Tabs, Komponenten oder Berechnungen dafür. Erlaubt ist nur, die Struktur so zu wählen, dass spätere Stufen leicht dazukommen (z. B. erweiterbares Datenmodell, Navigation, die neue Tabs aufnehmen kann). Die nächste Stufe beginnt erst, wenn Leo es ausdrücklich sagt.

**Neue Stufe starten:** Leo legt die Stufen-Datei in den Ordner `docs/` und sagt z. B. „Starte v2“. Dann: `docs/vX.md` vollständig lesen, prüfen, ob die vorige Stufe abgeschlossen und alle Tests grün sind, kurz planen und dann bauen. Die Zeile der Stufe oben auf „aktuell“ setzen. Die Stufen-Datei ergänzt diese Datei; alle Regeln hier (Design, Qualität, Tests, Arbeitsweise) gelten weiter. Bei Widerspruch gilt die neuere Aussage von Leo, im Zweifel nachfragen. Frühere Stufen-Dateien nur lesen, wenn an deren Funktionen gearbeitet wird.

---

## Design und Bedienung (gilt für alle Stufen)

- Dark Mode als Standard (sehr dunkles Grau statt Schwarz, Wunsch vom 16.12.2026), heller und bunter Modus in den Einstellungen wählbar, Akzentfarbe für Dunkel und Hell (Standard Lavendel). Im bunten Modus hat jeder Bereich einen eigenen Farbton, neue Bildschirme und Karten bekommen einen über `data-ton`, modern, minimalistisch, hochwertig.
- Hochwertige Typografie, moderne Diagramme, dezente Animationen, klare Informationshierarchie.
- Große, gut bedienbare Elemente; wenige Klicks für häufige Aktionen; im Gym einhändig bedienbar: häufige Aktionen (Satz abhaken, Gewicht/Wiederholungen ändern, nächste Übung) im unteren, mit dem Daumen erreichbaren Bildschirmbereich.
- Touch-Flächen mindestens 44 × 44 pt mit ausreichend Abstand, damit man sich nicht vertippt. Zahlen im Live-Training über große Plus/Minus-Knöpfe oder Zahlentastatur (`inputmode="decimal"`) eingebbar.
- Schriftgrößen für das iPhone: Fließtext mindestens 16 px, Eingabefelder mindestens 16 px (sonst zoomt iOS beim Antippen), Werte im Live-Training deutlich größer. Dynamische Schriftgröße des iPhones soll das Layout nicht zerstören.
- Mobile First, optimiert für iPhone-Bildschirme (Safe Areas, Notch, Home-Indikator), trotzdem responsive.
- Soll wie eine professionelle native Fitness-App wirken, nicht wie eine Website. Qualitativ orientiert an Hevy, Strong, Apple Fitness und MacroFactor, ohne sie zu kopieren.

### Optische Referenz (nur Look, nicht Inhalt)
Im Projektordner liegt `design-referenz.png` (ein Dashboard-Entwurf, den Leo gut findet). Daran orientiert sich der **Look** der ganzen App. **Aufbau, Inhalte und Funktionen** des Bildes sind NICHT verbindlich: Was wo angezeigt wird, entscheidet diese Datei (z. B. hat v1 nur Dashboard, Training, Profil). Merkmale des Looks:
- Sehr dunkelgrauer Hintergrund, Karten in etwas hellerem Grau mit feinem, hellem Rand und großen Eckenradien (ca. 20–24 px), viel Abstand zwischen den Karten.
- Eine Akzentfarbe: helles Lavendel/Violett (etwa `#9D8CFF`) für Hauptknopf, Fortschrittsringe, Häkchen und aktiven Tab. Grün nur für positive Veränderungen, warmes Orange/Bernstein für Hinweise (z. B. Deload), mit leicht getöntem Kartenhintergrund.
- Große, fette Überschriften (z. B. Name, Trainingsname), kleinere graue Beschriftungen darüber oder darunter. Geometrische, runde Sans-Serif-Schrift (Auswahl begründen; kostenlos, z. B. Google Fonts, lokal mitliefern für Offline).
- Linien-Icons in einem runden, etwas helleren Kreis links in der Karte; kleine Pfeile rechts bei antippbaren Karten.
- Fortschritt als Ring mit Prozentzahl, Wochentage als Reihe aus Kreisen mit Häkchen.
- Hauptaktion als breiter, abgerundeter Knopf in der Akzentfarbe mit Play-Symbol.
- Untere Navigation schlicht: Icon plus Beschriftung, aktiver Tab in Akzentfarbe.
- Stimmungsbilder (Landschaft im Kopfbereich, abgedunkeltes Hantelfoto in der Trainingskarte) nur, wenn sie frei lizenziert, lokal gespeichert und klein sind; sonst weglassen oder durch dezente Verläufe ersetzen. Kein gemalter Statusbalken und kein Handyrahmen in der App.
- Kontrast beachten (Text mindestens 4,5:1), auch bei grauen Beschriftungen.
- Dieser Look gilt für alle Bildschirme (Training, Live-Training, Profil, später Ernährung usw.), damit die App einheitlich wirkt.

### Hauptnavigation
Untere Navigationsleiste, jederzeit erreichbar, mit fünf Bereichen: **Dashboard, Training, Ernährung, Fortschritt, Profil**. Ein Bereich wird erst eingeblendet, wenn seine Stufe gebaut ist (v1: Dashboard, Training, Profil). Keine Buttons ohne Funktion.

### Dashboard
Wichtigste Infos auf einen Blick, möglichst ohne Scrollen. Wächst mit den Stufen:
- v1: heutiges Trainingsprogramm, letztes Training, Trainingskonstanz der Woche, aktuelle Ziele, Hinweis auf anstehenden Deload, Backup-Erinnerung
- Spätere Stufen ergänzen eigene Karten (siehe deren Dateien).
- Leo kann das Dashboard selbst bearbeiten (Wunsch vom 16.12.2026): Karten entfernen, wieder hinzufügen und verschieben. Hinweise auf Deload und Backup sowie ein laufendes Training bleiben immer sichtbar. Neue Karten in `src/domain/widgets.ts` eintragen.

---

## Wissenschaftliche Grundlage (gilt für alle Stufen)

- Trainings- und Ernährungsempfehlungen auf aktueller Evidenz aufbauen: systematische Reviews, Meta-Analysen, randomisierte kontrollierte Studien, sportwissenschaftliche Leitlinien, hochwertige Trainingsstudien.
- Zu berücksichtigen: Trainingsvolumen, Trainingsfrequenz, Intensität, Wiederholungsbereiche, Nähe zum Muskelversagen, Progressive Overload, Pausenzeiten, Regeneration (als Planungsgröße, z. B. über Trainingslevel und Volumen, nicht als Tracking), Übungsreihenfolge, Periodisierung, Deload-Wochen, Trainingsanpassung.
- Die App erklärt nachvollziehbar, warum eine Übung, Satzzahl, Frequenz oder ein Kalorienziel empfohlen wird.
- Quellen in der App mit Titel, Autoren, Erscheinungsjahr und DOI oder Link hinterlegen. Wo es keine Studie gibt: als „Praxisregel“ kennzeichnen.
- Keine Studien erfinden. Quellen vor der Verwendung prüfen (PubMed/PMC, Verlagsseite).
- Bereits geprüfte Quellen:
  - Schoenfeld, Ogborn, Krieger (2017), J Sports Sci, DOI 10.1080/02640414.2016.1210197 – Volumen, Dosis-Wirkung
  - Baz-Valle et al. (2022), J Hum Kinet 81:199–210, DOI 10.2478/hukin-2022-0017 – 12–20 Sätze/Muskel/Woche bei Trainierten
  - Heaselgrave et al. (2019), IJSPP 14(3):360–368, DOI 10.1123/ijspp.2018-0427 – Volumen und Frequenz
  - Schoenfeld, Ogborn, Krieger (2016), Sports Med 46(11):1689–1697, DOI 10.1007/s40279-016-0543-8 – Frequenz
  - Refalo et al. (2023), Sports Med 53(3):649–665, DOI 10.1007/s40279-022-01784-y – Nähe zum Muskelversagen

---

## Onboarding und Profil

Mehrstufiges Onboarding beim ersten Start, mit Fortschrittsbalken. Alle Angaben müssen nicht exakt sein und sind später im Profil bearbeitbar. Vor dem Onboarding: Frage „Neu starten“ oder „Backup importieren“.

### In v1 abfragen
- Alter, Geschlecht (nur wo für Berechnungen relevant), Körpergröße, aktuelles Gewicht
- Körperfettanteil optional, als eigene Schätzung des Nutzers (manuelle Zahl)
- Trainingshistorie (wie lange, wie regelmäßig, Pausen) und Trainingslevel: Anfänger / Fortgeschritten / Erfahren, jeweils mit kurzer Erklärung, damit der Nutzer sich einordnen kann (z. B. Trainingserfahrung in Jahren, Erfahrung mit Grundübungen). Definitionen vorher recherchieren und mit Quelle hinterlegen. Das Level beeinflusst Volumen, Übungsauswahl, Progressionstempo und Deload-Rhythmus.
- Trainingserfahrung mit Maschinen und mit freien Gewichten (getrennt)
- Trainingsziele, mehrere kombinierbar: Muskelaufbau, Fettabbau, Gewicht halten, Körperdefinition, Maximalkraft, allgemeine Fitness, Kraftausdauer
- Verfügbare Trainingstage pro Woche (2–6) und verfügbare Zeit pro Trainingseinheit
- Feste Trainings-Wochentage (optional, überspringbar)
- Deload-Wochen ja oder nein
- Muskelgruppen-Priorisierung je Muskel: hohe Priorität / normal / Erhaltung / ausgeschlossen (keine gezielten Übungen) für Brust, Rücken, Schultern, Bizeps, Trizeps, Bauch, Quadrizeps, Beinbeuger, Gesäß, Waden
- Verletzungen und körperliche Einschränkungen: Auswahl nach Körperregion (z. B. Schulter, Ellenbogen, Handgelenk, Knie, unterer Rücken, Nacken) plus Freitext. Betroffene Übungen werden gemieden oder durch schonendere Alternativen ersetzt; die App zeigt, welche Übungen deshalb geändert wurden. Keine medizinischen Diagnosen oder Therapieempfehlungen.
- Übungen, die vermieden werden sollen
- Bevorzugte Übungen (werden bei der Planerstellung bevorzugt eingebaut)

### Profil-Bereich
- Alle Angaben bearbeiten
- Einstellungen (u. a. Pausentimer an/aus, Gewichtsstufen)
- Backup: Export und Import (siehe unten)
- Alle persönlichen Daten löschen (mit doppelter Bestätigung und Hinweis auf Export)
- Übersicht der Quellen und Praxisregeln, die die App verwendet

---

## Geräte und Übungen

### Geräte
- Umfangreiche Gerätedatenbank. Keine Geräteabfrage und kein Bereich „Dein Gym“ (Wunsch vom 16.12.2026): Fehlt ein Gerät, tauscht Leo die Übung. Der Plan bevorzugt übliche Geräte deutscher Gyms.
- Mindestens: Langhantel, Kurzhanteln, Hantelbank (flach/schräg), Kabelzug, Multipresse (Smith Machine), Brustpresse, Schulterpresse, Beinpresse, Hackenschmidt, Latzug, Rudermaschine (Kabel-Rudern/Maschine), Butterfly/Reverse-Butterfly, Klimmzugstange, Dip-Station, Beinbeuger (sitzend/liegend), Beinstrecker, Wadenmaschine, Adduktoren-/Abduktorenmaschine, Bauchmaschinen, Rückenstrecker/Hyperextension-Bank, SZ-Stange, Kurzhantel-Ablage bis üblicher Gewichte, Bizeps-Curl-Maschine/Scottbank. Weitere gängige Geräte nach Recherche ergänzen.

### Übungsdatenbank
Kuratierte Liste mit gängigen deutschen Übungsnamen (wie im deutschen Gym üblich, englische Bezeichnung ggf. in Klammern). Jede Übung hat:
- Name
- primär beanspruchte Muskeln, sekundär beanspruchte Muskeln
- benötigte Geräte
- Bewegungsmuster (z. B. horizontales Drücken, vertikales Ziehen, Kniebeuge, Hüftstreckung)
- Schwierigkeitsgrad
- Ausführung (kurz, in Schritten)
- typische Fehler
- Standardvorgaben für Sätze, Wiederholungsbereich, RIR/RPE und Pausenzeit
- Alternativübungen

Ist eine Übung wegen Verletzung ungeeignet oder wird sie getauscht, automatisch Alternativen mit möglichst gleichen Muskelgruppen und gleichem Bewegungsmuster vorschlagen.

---

## v1 – Training

### Plan-Erstellung
- Individueller Plan auf Grundlage von Trainingslevel, Zielen, Trainingstagen, Zeit pro Einheit, Muskelprioritäten, Verletzungen, gemiedenen und bevorzugten Übungen und wissenschaftlichen Erkenntnissen.
- Für 2, 3, 4, 5 und 6 Trainingstage pro Woche jeweils mehrere Aufteilungen anbieten, z. B. Ganzkörper, Oberkörper/Unterkörper, Push/Pull/Beine, 3er-Split, 4er-Split (Beispiele, nicht abschließend). Zusätzlich eine individuelle Aufteilung, die der Nutzer selbst zusammenstellt.
- Vor dem Bauen recherchieren: welche Aufteilungen je Tagesanzahl sinnvoll sind, Sätze pro Muskel und Woche je Trainingslevel, Wiederholungsbereiche je Ziel, RIR, Pausenzeiten, Übungsreihenfolge, Periodisierung und Deload-Wochen (wann, wie oft, wie stark reduziert). Ergebnis mit Quellen kurz zusammenfassen, bevor die Vorlagen gebaut werden.
- Die Varianten nebeneinander vergleichbar anzeigen (Frequenz pro Muskel, Dauer pro Einheit, Begründung mit Quelle). Der Nutzer wählt selbst.
- Prioritäten einrechnen: mehr Wochensätze für priorisierte Muskeln, priorisierte Übungen eher früh in der Einheit, „weniger“-Muskeln auf Erhaltungsvolumen. Die App zeigt, wie oft pro Woche jeder Muskel drankommt (keine Wochensätze, Wunsch vom 16.12.2026), und den Zeitbedarf und weist auf Zielkonflikte hin (z. B. Zeit pro Einheit reicht nicht).
- Beispiel, das funktionieren muss: Ganzkörperplan mit Priorität auf Arme und Schultern.
- Periodisierung (nur wenn Leo Deload-Wochen will): Plan läuft in Blöcken (z. B. mehrere Wochen Aufbau, dann Deload). Die App kündigt eine Deload-Woche an, begründet sie und lässt den Nutzer sie verschieben oder überspringen. Länge und Ausgestaltung nach Recherche, sonst als Praxisregel kennzeichnen.
- Plan jederzeit änderbar: Aufteilung wechseln, Übungen tauschen/hinzufügen/entfernen, Sätze, Wiederholungsbereiche, Prioritäten. Pläne werden versioniert; alte Trainings behalten ihren Stand.

### Live-Trainingsmodus (wichtigste Funktion)
Während des Trainings ohne lange Menüs bedienbar.
- Anzeige pro Übung: Übungsname, vorgesehene Sätze, Zielwiederholungen, Trainingsgewicht, geschätztes 10RM (grau, als Schätzwert gekennzeichnet), empfohlene Pausenzeit, letzte Trainingsergebnisse dieser Übung (automatisch).
- Eingaben: Gewicht eintragen, Wiederholungen eintragen, Satz abhaken (keine RIR-Eingabe, Leo trainiert bis zum Muskelversagen), Satz ergänzen, Übung austauschen (mit passenden Alternativen), Übung überspringen, Training pausieren, Training beenden. Optional kurze Notiz pro Übung (z. B. zur Technik).
- Werte des letzten Satzes/Trainings als Vorbelegung, damit meist nur bestätigt werden muss.
- Pausentimer: optional, in den Einstellungen abschaltbar, **Standard: aus**. Wenn eingeschaltet: startet auf Wunsch automatisch nach einem abgehakten Satz, zeigt die verbleibende Zeit, manuell anpassbar, auf Wunsch Ton- oder Vibrationssignal (Haptik auf iOS testen).
- Jeder Satz wird sofort in IndexedDB gespeichert. Ein laufendes Training darf bei versehentlichem Schließen, ohne Internet oder nach Neustart nicht verloren gehen; beim nächsten Öffnen wird es fortgesetzt.

### Trainingsabschluss
Automatisch speichern: Trainingsdauer, absolvierte Übungen, Sätze, Wiederholungen, Gewichte, RIR, Trainingsvolumen, persönliche Rekorde. Zusammenfassung anzeigen (Volumen, neue Rekorde, Vergleich zum letzten Mal).

### Progressive Overload
- Leistungsentwicklung automatisch analysieren. Beispiel: vorher Bankdrücken 60 kg – 10/9/8, jetzt 60 kg – 10/10/9 → Verbesserung erkennen.
- Berücksichtigen: Gewicht, Wiederholungen, Satzzahl, RIR, Trainingsvolumen, Technik/Ausführungsqualität soweit per Notiz dokumentiert, Ermüdung (z. B. Leistungsabfall über die Sätze, nahender Deload).
- System: Double Progression (als Praxisregel kennzeichnen). Pro Übung Wiederholungsbereich (z. B. 8–10). Erst wenn alle Arbeitssätze das obere Ende erreichen, nächste Gewichtsstufe vorschlagen. Gewichtsstufen pro Übung einstellbar (Standard z. B. 2,5 kg Langhantel, kleinste Kurzhantelstufe).
- Gewichte nicht steigern, wenn Wiederholungsbereich oder gewünschte Anstrengung nicht erreicht wurden. Nie automatisch hochsetzen; Nutzer bestätigt jeden Vorschlag. Begründung anzeigen.

### Backup
- Profil: „Daten exportieren“ (JSON mit Schema-Version; iOS-Teilen-Menü, Fallback Download) und „Daten importieren“ (Dateiauswahl).
- Vor dem Import Vorschau (Datum des Backups, Anzahl Trainings usw.) und Bestätigung. Upsert über UUIDs, keine Duplikate bei wiederholtem Import.
- Erinnerung alle 14 Tage seit dem letzten Export als Hinweis beim Öffnen der App (kein Push).
- `navigator.storage.persist()` anfragen.
- Der Export enthält alle Daten vollständig, damit sie jederzeit gesichert oder in ein anderes Programm übertragen werden können.

---

## Datenmodell

Saubere Struktur, jeder Datensatz mit UUID und Zeitstempeln, sinnvolle Beziehungen und Validierungen. In v1 mindestens: profile/settings, goals, equipment, user_equipment, exercises, plans → plan_days → plan_exercises (versioniert), sessions, session_exercises, session_sets, personal_records, meta (Schema-Version, letzter Export). Spätere Stufen ergänzen ihre Tabellen per Migration (siehe deren Dateien).

Historische Trainings- und (später) Ernährungseinträge dürfen durch spätere Plan- oder Datenänderungen nicht überschrieben werden: Sessions speichern eine Kopie von Übungsname und Plan-Stand, Mahlzeiten eine Kopie der Nährwerte. Bei Schema-Änderungen migrieren, ohne Daten zu verlieren.

## Datenschutz und Sicherheit

- Daten verlassen das Gerät nicht (außer Suchanfragen an Open Food Facts ab v2 und der Export, den der Nutzer selbst teilt).
- Keine API-Schlüssel im Code, keine Tracker, keine Analytics.
- Datenexport jederzeit, Löschmöglichkeit für alle persönlichen Daten.
- Externe Schnittstellen in der App transparent auflisten.

## Qualitätsanforderungen

**Grundsatz:** Zuverlässigkeit, Datensicherheit und korrekte Funktionen haben Vorrang vor Entwicklungsgeschwindigkeit und zusätzlichem Funktionsumfang. Im Zweifel lieber weniger Funktionen, die sicher funktionieren.

1. Alle Kernfunktionen der jeweiligen Stufe funktionieren tatsächlich.
2. Keine Buttons ohne Funktion.
3. Keine nur dekorativen Tracking-Elemente.
4. Keine erfundenen Daten oder Studien.
5. Keine vorgetäuschten Funktionen oder Integrationen.
6. Keine kostenpflichtigen Dienste.
7. Keine verlorenen Trainingsdaten.
8. Keine unnötig komplizierte Bedienung.
9. Mobile First.
10. Saubere und nachvollziehbare Berechnungen.

Platzhalter eindeutig kennzeichnen. Zuverlässige Kernanwendung vor vielen unfertigen Funktionen.

### Automatisierte Tests
- Testframework: Vitest (passt zu Vite); für IndexedDB-Tests `fake-indexeddb`. Auswahl kurz begründen.
- Wichtige Berechnungen und Abläufe automatisiert testen, mindestens: Plan-Erstellung (Splits je Tagesanzahl, Prioritäten, Verletzungen, Zeitlimit, Gerätealternativen), Progressive Overload (inkl. Beispiel 60 kg 10/9/8 → 10/10/9, keine Steigerung bei verfehltem Bereich/RIR), Deload-Logik, Rekorde und Volumen, Datenspeicherung, Wiederherstellung eines laufenden Trainings, Datenbank-Migrationen, Export/Import (inkl. Duplikate und ungültige Dateien). Spätere Stufen nennen ihre eigenen Tests.
- Regressionstests: Jede neue Stufe und jede Erweiterung lässt alle bestehenden Tests weiterlaufen. Wird ein Fehler gefunden, zuerst einen Test schreiben, der ihn zeigt, dann beheben.
- **Vor jedem Commit müssen erfolgreich sein:** relevante Tests (`npm test`), TypeScript-Prüfung (`tsc --noEmit`) und Build (`npm run build`). Schlägt etwas fehl, wird nicht committet, sondern zuerst repariert.
- Was sich nicht automatisch testen lässt (z. B. Installation, Speicherverhalten und Haptik auf dem iPhone), steht in der Testliste für Leo am Ende jeder Stufe.

### Datensicherheit
- Gespeicherte Daten nie ohne ausdrückliche Zustimmung des Nutzers überschreiben oder löschen. Löschen, Zurücksetzen und Überschreiben beim Import immer mit Bestätigung und Hinweis auf Backup.
- Datenbankänderungen (Schema-Migrationen) sind versioniert, getestet und verlustfrei. Vor einer Migration automatisch eine lokale Sicherungskopie anlegen; schlägt die Migration fehl, bleibt der alte Stand erhalten.
- Importe vor dem Schreiben vollständig validieren (Format, Schema-Version, Pflichtfelder, Wertebereiche). Ungültige oder beschädigte Dateien werden abgelehnt, ohne bestehende Daten anzutasten; Schreiben in einer Transaktion (alles oder nichts).
- Eingaben vor dem Speichern prüfen (z. B. keine negativen Gewichte, unrealistische Werte nachfragen).

### Fehlerbehandlung
- Fehler werden verständlich auf Deutsch angezeigt, mit Hinweis, was der Nutzer tun kann; keine leeren Bildschirme und keine technischen Meldungen ohne Erklärung.
- Speicherfehler (z. B. Speicher voll, IndexedDB nicht verfügbar) erkennen, melden und zum Export raten. Ungültige Eingaben direkt am Feld markieren.
- Eine Fehlergrenze (Error Boundary) verhindert, dass ein Fehler in einem Bereich die ganze App abstürzen lässt.
- Ein laufendes Training übersteht Abstürze, Neuladen, Schließen, Sperrbildschirm und Unterbrechungen; nach dem Neustart wird es angeboten und fortgesetzt.

## Arbeitsweise

- Eigenständig und strukturiert arbeiten, nicht alles gleichzeitig. Funktionen einzeln entwickeln und testen; erst wenn ein Schritt funktioniert und getestet ist, zum nächsten übergehen. Nach jedem größeren Schritt muss eine lauffähige Version existieren, und bestehende Funktionen dürfen nicht beschädigt werden.
- Vor dem Coden der Plan-Vorlagen: Recherche durchführen und mit Quellen kurz zusammenfassen.
- **Recherche sparsam:** höchstens 5 gezielte Suchanfragen pro Thema (z. B. Splits, Volumen je Level, Deload, Trainingslevel-Definitionen), bevorzugt Meta-Analysen, Reviews und Leitlinien. Danach direkt umsetzen. Was sich in diesen Suchen nicht belegen lässt, wird als „Praxisregel“ gekennzeichnet statt weiterzusuchen. Bereits geprüfte Quellen (siehe oben) nicht erneut recherchieren. Das Prüfen einer konkreten Quelle (DOI, Erscheinungsjahr) zählt nicht als neue Suche.
- Nur fragen, wenn eine Entscheidung wirklich vom Nutzer abhängt.
- Zusätzlich zu den automatisierten Tests (siehe Qualitätsanforderungen) die Abläufe Offline-Betrieb und Trainingsmodus selbst im Browser durchspielen.
- Am Ende jeder Stufe: Liste, was fertig ist, was noch fehlt, bekannte Fehler, Platzhalter und was auf dem iPhone getestet werden muss (PWA-Installation, iPhone-Kompatibilität, Offline, Export/Import, Speicher bleibt erhalten).
- Danach Performance, Bedienbarkeit und Zuverlässigkeit verbessern.
- Unsicheres klar kennzeichnen.
- **Fortschritt festhalten:** Eine Datei `FORTSCHRITT.md` im Projektordner führen mit: aktuelle Stufe, was erledigt ist, was gerade in Arbeit ist, nächster Schritt, bekannte Fehler. Nach jedem abgeschlossenen Arbeitsschritt aktualisieren, nicht erst am Ende. Zu Beginn jeder Sitzung zuerst `FORTSCHRITT.md` lesen.
- **Zwischenstände sichern:** Das Projekt als Git-Repository führen und nach jedem funktionierenden Arbeitsschritt einen Commit mit kurzer deutscher Beschreibung machen. Kein Commit von kaputtem Stand (Tests, TypeScript-Prüfung und Build müssen grün sein); nichts pushen, ohne dass der Nutzer es weiß.
- **Nach einer Unterbrechung** (z. B. Nutzungslimit, „mach weiter“): zuerst `FORTSCHRITT.md` lesen, mit `git status` prüfen, ob unfertige Änderungen da sind, und testen, ob die App noch startet. Erst dann weiterbauen; einen halb fertigen Schritt sauber beenden oder auf den letzten Commit zurücksetzen und neu beginnen.
- **Sparsam arbeiten (Leo hat ein begrenztes Nutzungskontingent):** nur die Dateien lesen, die für den aktuellen Schritt nötig sind; nie `node_modules`, Build-Ordner oder große generierte Dateien lesen. Keine kompletten Dateien neu schreiben, wenn eine gezielte Änderung reicht. Antworten an Leo kurz halten. Bei größeren Umbauten zuerst einen kurzen Plan zeigen und Bestätigung abwarten. Nach Abschluss einer Aufgabe darauf hinweisen, dass Leo mit `/clear` eine neue Sitzung beginnen kann.
- Große Inhalte (Übungsdatenbank, Geräteliste, Plan-Vorlagen) als kompakte Datendateien (z. B. TypeScript- oder JSON-Daten) anlegen, nicht als ausführlichen Code.
- Wenn der Nutzer etwas dauerhaft ändern, ergänzen oder streichen will, diese Datei (CLAUDE.md) bzw. die betroffene Stufen-Datei in `docs/` sofort mit anpassen und kurz sagen, was geändert wurde. Bei Unklarheit, ob eine Änderung dauerhaft gemeint ist, kurz nachfragen.
