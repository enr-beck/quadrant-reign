# Phase 120: Optionale Panels der Kommandozentrale

> Übersicht: [plan.md](plan.md) · Stand: ✅ umgesetzt 2026-12-14 (Version 0.93.0; User, 2026-12-14; Backlog „Kommandozentrale: weitere optionale Panels“ Nr. 1, 2, 4, 11, 12)

## Ausgangslage
Seit 0.92.2 lassen sich Panels der Kommandozentrale ein- und ausblenden (`hidden`-Flag, `DEFAULT_HIDDEN` in `overviewLayout.ts`). Damit ist Platz für optionale Panels, die nicht jeder sehen will. Das Backlog sammelt 22 Ideen; der User wollte zuerst die Leerlauf-Warnungen und dann „gleich mehrere neue Panels“.

## Ziel & Scope
Fünf neue Panels, alle **standardmäßig ausgeblendet** (einblenden unter „Anordnen“), jedes mit Sprung in die passende Ansicht:
- **Leerlauf** (`idle`, Nr. 12): Schiffe über der Kapazität, Bauschleife leer (freie Plätze bzw. „Quadranten kaufen“), keine Forschung, Werft untätig bei freier Kapazität.
- **Schutz & Bedrohung** (`threats`, Nr. 1): Restdauer des Anfängerschutzes, eigener Angriffs-Status, Größenkorridor (Quadrantenbereich, Zahl angreifbarer Ziele, Zahl der Imperien, die mich angreifen dürften), offene Racherechte, letzte feindliche Aktionen.
- **Ressourcen-Prognose** (`forecast`, Nr. 2): Änderung je Tick je Rohstoff; je Warteschlange der nächste geplante Auftrag mit Kosten und frühestens bezahlbar in n Ticks.
- **Rangliste** (`ranking`, Nr. 4): eigener Platz ±2 Nachbarn mit Punkten.
- **Notizen** (`notes`, Nr. 11): Freitext, nur im Browser gespeichert.
- **Nicht** im Scope: eingehende feindliche Flotten (stehen nicht in der Spielersicht, bräuchten Server/Protokoll), Punkteveränderung seit gestern (kein Verlauf fremder Punkte in der Sicht), übrige Backlog-Ideen. Nr. 14 „Seit deinem letzten Besuch“ gibt es bereits als „Während du weg warst“ (`summary.ts`).

## Entscheidungen
- **Logik in game-core:** reine Auswertungen ohne Spielregel (`idle.ts`, `overviewPanels.ts`): `getIdleWarnings`, `getThreatOverview`, `getQueueForecast`, `getRankingExcerpt`. Das Web zeigt nur an.
- **Prognose:** jeder Kopf einer Warteschlange einzeln gegen den heutigen Vorrat und die heutige Änderung je Tick („frühestens“); Aufträge konkurrieren in Wirklichkeit um dieselben Ressourcen. Bei Rückgang oder Stillstand eines fehlenden Rohstoffs: „nicht absehbar“.
- **Notizen:** eigener `localStorage`-Schlüssel, gilt über Partien hinweg wie die Anordnung, höchstens `NOTES_MAX_LENGTH` Zeichen (Web-Konstante, kein Balancing).
- **Version:** nächste Minor-Version 0.93.0 (größere Änderung mit mehreren Panels; 0.92.2 ist veröffentlicht); Protokoll und Spielstand unverändert.

## Arbeitspakete
- [x] game-core: `getIdleWarnings` (+ Unit-Tests)
- [x] game-core: `getThreatOverview`, `getQueueForecast`, `getRankingExcerpt` (+ Unit-Tests)
- [x] Web: Panels in `Overview.tsx`, IDs in `OVERVIEW_PANELS` und `DEFAULT_HIDDEN`, Texte in `i18n/de|en/views.ts`
- [x] Unit-Tests Web: Anordnung (neue Panels ausgeblendet, auch in älteren Anordnungen), Notizen laden/speichern
- [x] Browser-Test Desktop (`e2e/game/buildings.spec.ts`) und Smartphone (`e2e/mobile/start-nav.spec.ts`), Screenshots prüfen
- [x] Version 0.93.0, CHANGELOG, Neuigkeiten (`/release`)

## Statuslog
- 2026-12-14: Phase angelegt. Leerlauf-Panel umgesetzt (game-core `idle.ts` mit 6 Unit-Tests, Panel `idle`, Browser-Tests Desktop/Pixel/iPhone grün).
- 2026-12-14: Schutz & Bedrohung, Ressourcen-Prognose, Rangliste und Notizen umgesetzt (`overviewPanels.ts` mit 10 Unit-Tests, Panels in `views/OverviewPanels.tsx`, Leerlauf dorthin verschoben; `overviewNotes.ts` mit 3 Unit-Tests). Ranglisten-Ausschnitt nach Screenshot-Prüfung als einfache Tabelle statt `table.data` (Kartenansicht zerlegte ihn auf dem Smartphone). Typecheck grün, Unit-Tests 1544/1544 grün, Web-Build grün, Browser-Tests Kommandozentrale chromium 6/6, mobile + iphone grün. Version 0.93.0, Screenshots aktuell (`08-galaxy` schwankt zwischen Läufen, siehe learnings.md).

- 2026-12-14: Veröffentlicht: Commit 2b5689c, Tag v0.93.0 nach grünem E2E-Lauf (49188660190, alle drei Projekte). Release, Pages und Deploy server grün; `/health` meldet 0.93.0, Protokoll 47.

## Offene Punkte
- Nach Rückmeldung entscheiden, ob einzelne Panels standardmäßig sichtbar sein sollen (z. B. Leerlauf für Einsteiger).
