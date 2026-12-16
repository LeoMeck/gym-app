# Recherche v1 – Trainingsaufteilung, Volumen, Deload

Stand: 15.12.2026. Titel, Autoren, Jahr und DOI aller Quellen stehen in `src/data/quellen.ts` und wurden über Crossref geprüft. (A) = Zusammenfassung auf PubMed gelesen, sonst nur Suchauszüge. Volltexte wurden nicht ausgewertet.
„Praxisregel“ = sinnvoller Wert ohne direkten Studienbeleg.

## Was die Studien sagen

1. **Aufteilung:** Bei gleicher Wochensatzzahl bringen Split und Ganzkörper ähnlich viel Kraft und Muskeln (14 Studien, 392 Personen). [Ramos-Campo 2024 (A)]
2. **Volumen:** Mehr Wochensätze bringen mehr Aufbau mit abnehmendem Zusatznutzen; bei Kraft flacht die Kurve früher ab. Indirekte Sätze zählen am besten halb. [Pelland 2026 (A)] Richtwert für Muskelaufbau: ab etwa 10 Sätzen pro Muskel und Woche. [ACSM 2026 (A)] Trainierte: 12–20. [Baz-Valle 2022] 9, 18 und 27 Sätze Bizeps wirkten ohne signifikanten Unterschied. [Heaselgrave 2019 (A)]
3. **Frequenz:** Für Muskelaufbau bei gleichem Volumen kaum entscheidend, für Kraft hilfreich [Pelland 2026 (A)]; für Kraft mindestens 2 Einheiten pro Woche. [ACSM 2026 (A)]
4. **Wiederholungen:** Aufbau gelingt in einem breiten Bereich, Maximalkraft profitiert von schweren Lasten. [Schoenfeld 2021]
5. **RIR:** Näher am Versagen bringt tendenziell mehr Aufbau, für Kraft kaum relevant. [Robinson 2024] Versagen ist nicht nötig. [Refalo 2023, ACSM 2026 (A)]
6. **Pausen:** Kleiner Vorteil über 60 s, über 90 s kein klarer Zusatznutzen beim Aufbau. [Singer 2024]
7. **Reihenfolge:** Kraft steigt am stärksten bei den ersten Übungen, für den Aufbau kaum wichtig. [Nunes 2021]
8. **Periodisierung:** Kleiner Vorteil für Maximalkraft, kein klarer für Aufbau. [Moesgaard 2022]
9. **Deload:** Wettkampfsportler im Schnitt alle 5,6 ± 2,3 Wochen für 6,4 ± 1,7 Tage (Umfrage). [Rogerson 2024 (A)] Eine Woche komplette Pause: kein Vorteil, etwas weniger Kraftzuwachs. [Coleman 2024 (A)] Deshalb reduziert die App, statt zu pausieren.
10. **Erhalt:** Bei Jüngeren reicht 1 Einheit pro Woche mit 1 Satz pro Übung bis zu 32 Wochen, wenn das Gewicht gleich bleibt. [Spiering 2021]
11. **Level:** Trainingsdauer, Pause, frühere Erfahrung, Technik und Kraft. [Santos Junior 2021]

## Startwerte (Praxisregeln)

| | Anfänger | Fortgeschritten | Erfahren |
|---|---|---|---|
| Wochensätze pro Muskel | 8 | 12 | 16 |
| … mit Priorität | 11 | 16 | 20 |
| … „weniger“ | 4 | 5 | 6 |
| Ziel-RIR | 3 | 2 | 1–2 |
| Deload nach | 8 Wochen | 6 Wochen | 5 Wochen |

Aufteilungen: `src/data/splits.ts`. Weitere Praxisregeln: `PRAXISREGELN` in `src/data/quellen.ts`.

## Nachtrag v1.1 (16.12.2026)

- **Wochensätze als Bereich statt fester Zahl:** angestrebt 8/12/16 Sätze (Anfänger/Fortgeschritten/Erfahren), Bereich von zwei Dritteln bis zum Anderthalbfachen, höchstens 24. Richtung gestützt durch ACSM 2026 (ab etwa 10), Baz-Valle 2022 (12–20) und Pelland 2026 (abnehmender Zusatznutzen). Die genauen Grenzen sind Praxisregel.
- **Wenig Zeit:** Untergrenze sinkt mit der verfügbaren Zeit, höchstens auf die Hälfte. Eine belegte Mindestzahl wurde in der Recherche nicht gefunden, deshalb Praxisregel.
- **Wirkung** (Muskelaufbau, alle Muskeln normal, je 14 Pläne), Pläne mit Warnung vorher → nachher, Anfänger / Fortgeschritten / Erfahren: 45 min 9/14/14 → 4/7/7, 60 min 7/9/14 → 0/3/3, 75 min 2/7/9 → 0/2/2, 90 min 2/7/7 → 0/0/2.
- **Geschätztes 10RM:** Gewicht × (30 + Wiederholungen) / 40 (Epley, umgerechnet auf 10). Nuzzo 2024 zeigt: Die Beziehung hängt kaum von Alter, Geschlecht oder Trainingsstand ab, aber von der Übung, und sie schwankt zwischen Personen. Deshalb immer als Schätzung gekennzeichnet.
