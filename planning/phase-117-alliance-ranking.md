# Phase 117: Allianz-Rangliste

> Übersicht: [plan.md](plan.md) · Stand: ✅ umgesetzt 2026-12-13 (Version 0.90.0; User, Backlog „Allianzen ausbauen“)

## Ausgangslage
Seit Phase 91 gibt es Allianzen (bis zu fünf Mitglieder, Kürzel in Rangliste und Galaxie). Eine Rangliste der Allianzen fehlt; sie steht im Backlog unter „Allianzen ausbauen“.

## Ziel & Scope
- Im Reiter „Rangliste“ ein eigener Bereich „Allianzen“: alle Allianzen nach Punkten, dazu Quadranten und Anzahl der Mitglieder; die eigene Allianz hervorgehoben.
- Berechnung in game-core (`getAllianceRanking` in `ranking.ts`), aus öffentlichen Daten der Spielersicht (Allianzen mit Mitgliedern, Punkte und Quadranten je Imperium).
- **Nicht** im Scope: Allianzen der KI, Verlauf der Allianzpunkte, Allianzen in der Hall of Fame bzw. Endrangliste auf dem Server.

## Entscheidungen
- **Punkte einer Allianz:** Summe der gerundeten Ranglistenpunkte ihrer Mitglieder (wie in der Imperiums-Rangliste angezeigt); gleiche Punkte teilen sich den Platz (1, 2, 2, 4), Reihenfolge bei Gleichstand nach ID.
- **Anzeige:** Bereich nur, wenn es Allianzen gibt oder online gespielt wird (online mit Hinweis, solange keine existiert). Spalten: Platz, Allianz (Name und Kürzel), Mitglieder, Quadranten, Punkte, Rückstand.
- **Version:** in die offene Version 0.90.0 eingearbeitet (noch nicht getaggt); nur Client und eine reine Funktion in game-core, Protokoll unverändert.

## Arbeitspakete
- [x] game-core: `getAllianceRanking(alliances, empires)` in `ranking.ts`
- [x] Unit-Tests: Summen, Sortierung, geteilte Plätze, fehlende Mitglieder
- [x] Web: Bereich in `Ranking.tsx`, Texte `views.ts` (de/en), `data-label` je Zelle
- [x] Browser-Test Desktop (`game/stats.spec.ts`) und Smartphone (`mobile/galaxy.spec.ts`)
- [x] CHANGELOG und Neuigkeiten in 0.90.0 (`/release`)

## Statuslog
- 2026-12-13: Phase angelegt.
- 2026-12-13: Umgesetzt. `getAllianceRanking` in `ranking.ts` (+2 Unit-Tests), Bereich „Allianzen“ in `Ranking.tsx` (Tabelle `alliance-ranking`, Mitgliedernamen als Hinweis an der Mitgliederzahl), Texte de/en, Fixture `allianceSession`. E2E: `game/stats.spec` „Allianz-Rangliste“ (Summen gegen die Imperiums-Rangliste) und im Einzelspiel kein Bereich; `mobile/galaxy.spec` „Allianz-Rangliste als Karten“ (mobile + iphone). Screenshots geprüft. In 0.90.0 eingearbeitet.

## Offene Punkte
- Allianzen der KI würden die Liste füllen (Backlog).
