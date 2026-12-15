# Fortschritt

**Aktuelle Stufe:** v1 – Training

## Erledigt
- Recherche mit Quellen (`docs/recherche-v1.md`, in der App unter Profil › Quellen)
- Projekt: React, TypeScript, Vite, Tailwind, Dexie, PWA, Vitest
- Daten: 79 Übungen, 37 Geräte, 14 Aufteilungen, 17 Quellen
- Rechenteil: Plan-Erstellung, Double Progression, Deload, Rekorde (`src/domain`)
- Speicherung, Migration mit Sicherungskopie, Export/Import (`src/db`)
- Alle Bildschirme als erste Fassung (`src/seiten`)

## In Arbeit
- Abläufe im Browser durchspielen und Fehler beheben

## Nächster Schritt
- Offline-Betrieb prüfen, Testliste für das iPhone, dann mit Leo über das Hosting (GitHub Pages) sprechen

## Bekannte Fehler
- keine

## Technik-Notizen
- Node.js und Git liegen unter `C:\Program Files\nodejs` und `C:\Program Files\Git\cmd`.
- Starten: `npm run dev`. Prüfen vor jedem Commit: `npm test`, `npm run build` (enthält `tsc --noEmit`).
- Schema ändern: neuen Eintrag in `MIGRATIONEN` (`src/db/db.ts`) anhängen, nie bestehende ändern. Passend dazu `BACKUP_MIGRATIONEN` und `TABELLEN`.
- Icons neu erzeugen: `scripts/icons.ps1`.
