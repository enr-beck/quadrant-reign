# Projektplan: Quadrant Reign – tick-basiertes Weltraum-Strategie-Browsergame

## 1. Vision & Spielprinzip
Ein klassisches, tick-basiertes Weltraum-Strategiespiel im Browser, inspiriert vom Spielgefühl der Browsergames um 2000–2005 (wie *Star Attack*).
- **Kernloop:** Raumquadranten verwalten → Einrichtungen bauen → Credits & Titanium erwirtschaften → Technologien erforschen → Kampf- und Spionageflotten aufbauen → Gegner ausspionieren und Raumquadranten erobern.
- **Charakter:** Übersichtlich, schnell bedienbar, strategische Entscheidungen pro Tick, klare Reports statt überladener 3D-Grafik.
- **Name:** *Quadrant Reign* (Arbeitstitel bis 2026-12-05: „Star Attack 2“ – ersetzt, weil das der Name des Vorbilds ist; „Void Dominion“ kurzzeitig verwendet und verworfen, weil bereits vergeben).
- **Wichtig:** Eigenständige Namen, Texte und Assets verwenden (keine geschützten Marken, Logos oder Originaltexte kopieren).

---

## 2. Architektur & Tech-Stack
Ziel ist eine strikte Trennung zwischen **reiner Spiellogik** und **Darstellung/Transport**, damit der Kern ohne Umbau lokal im Browser (Singleplayer/KI) und später auf einem Multiplayer-Server mit WebSockets läuft.

- **Sprache:** TypeScript (strict mode) durchgängig
- **Monorepo / Struktur:**
  - `packages/game-core`: Reine TypeScript-Spiellogik (`GameState`, `PlayerAction`, `validateAction`, `applyAction`, `advanceTick`, Kampf, Spionage, KI). **Verboten:** Imports aus React, DOM, `window`, `localStorage` oder Netzwerkbibliotheken.
  - `apps/web`: Vite + React + TypeScript Frontend (HUD, Übersichten, Bau-/Forschungs-/Flottenmenüs, Kampf- & Spionageberichte, optional 2D-Sektorkarte).
  - `apps/server` *(Phase 4)*: Node.js + TypeScript + WebSockets (`ws`) + Persistenz für Multiplayer und serverseitige Ticks.
- **Tests:** Vitest für `packages/game-core` (Tick-Berechnung, Rassenboni, Kampf, Spionage, Aktions-Validierung); Playwright für `apps/web` auf Desktop und Smartphone (Projekt `mobile`: Chromium, 412 und 360 px; Projekt `iphone`: WebKit, 390 und 375 px).

---

## 3. Spielmechanik (MVP-Umfang)

### 3.1 Rassen (zum Start 4 asymmetrische Fraktionen)
1. **Terraner (Ausgewogen / Wirtschaft):** +25 % Verteidigung, +20 % Credits-Produktion, −25 % Quadranten-Kosten, +10 % Schiffskapazität.
2. **Drakoniden (Offensiv):** +40 % Angriff, +20 % Verteidigung, −30 % Kampfverluste, +20 % eroberte Quadranten.
3. **Eloniden (Spionage):** +25 % Spionageangriff, +15 % Spionageabwehr, −50 % Spionageverluste, −20 % Spionageeinheiten-Kosten, +1 Spionageaktion/Tick.
4. **Tech-Kollektiv / Imps (Masse & Bau):** −35 % Kampfschiff-Kosten, −40 % Spionageeinheiten-Kosten, −40 % Quadranten-Kosten.

### 3.2 Ressourcen & Raumquadranten
- Jeder Spieler startet mit einer festen Anzahl an **Raumquadranten** (z. B. 50), Start-Credits und Start-Titanium.
- Pro Raumquadrant kann maximal **1 Einrichtung** gebaut werden.
- **Grundkapazität:** 10 Schiffe/Spionageeinheiten pro Quadrant (erweiterbar durch Docks und Forschung).
- **Expansion:** Neue Raumquadranten können gegen Credits annektiert oder durch erfolgreiche Angriffe erobert werden.

### 3.3 Einrichtungen (5 Kerngebäude)
1. **Weltraumhafen:** +200 Credits pro Tick.
2. **Titanium-Mine:** +50 Titanium pro Tick.
3. **Dock:** +20 zusätzliche Flotten-/Spionagekapazität.
4. **Späher-Station:** +1 % Angriff & Verteidigung pro % der mit Späher-Stationen bebauten Quadranten (max. +40 %).
5. **Konstruktionshalle:** −4 % Schiffsbaukosten pro % der mit Konstruktionshallen bebauten Quadranten (max. −60 % bei 15 %, Phase 64).

### 3.4 Flotte & Spionage
- **Kampfschiffe:** Rassenabhängige Einheiten (z. B. Jäger/Abfangjäger/Kreuzer/Schlachtschiff) mit getrennten Werten für **Angriff**, **Verteidigung**, **Credits-Kosten**, **Titanium-Kosten** und **Bauzeit in Ticks**.
- **Spionageschiffe:** Einheiten mit **Spionageangriff** und **Spionageverteidigung** für:
  - *Aufklärung* (Ressourcen, Gebäude, Flottenstärke einsehen),
  - *Ressourcenraub* (Anteil an Credits/Titanium stehlen),
  - *Sabotage* (gegnerische Schiffe beschädigen/zerstören).

### 3.5 Forschung (Forschungsbaum, seit Phase 8)
- Drei Ebenen mit eigenen Grundkosten und eigener Dauer je Stufe: Ebene 1 60.000 Credits / 16 Ticks, Ebene 2 150.000 / 24, Ebene 3 300.000 / 36.
- Jede erreichte Stufe verteuert nur die nächste Stufe derselben Forschung (+25 % der Grundkosten). Jede Forschung hat eine Höchststufe.
- **Ebene 1** (ohne Voraussetzung): Wirtschaftsentwicklung (+5 % Hafen-Einnahmen), Tiefenbohrer (+5 % Minen-Einnahmen), Waffentechnologie (+4 % Angriff), Verteidigungsgürtel (+4 % Verteidigung), je bis Stufe 10
- **Ebene 2:**
  - Verstärkte Schilde (−4 % Kampfverluste, braucht Verteidigungsgürtel 2)
  - Modulare Werften (−1 Tick Schiffsbauzeit, bis Stufe 5, braucht Tiefenbohrer 2)
  - Erweiterte Planetenkapazität (+1 Schiffskapazität pro Quadrant, braucht Tiefenbohrer 2)
  - Tarnfelder (+5 % Spionageangriff, braucht Waffentechnologie 2)
  - Abwehrnetz (+5 % Spionageabwehr, braucht Verteidigungsgürtel 2)
- **Ebene 3:**
  - Hyperraumantrieb (−1 Tick Flugzeit je Richtung, bis Stufe 2, braucht Modulare Werften 3)
  - Kolonialverwaltung (−5 % Quadrantenkosten, bis Stufe 5, braucht Wirtschaftsentwicklung 3)
- Werte pro Stufe; die genauen Zahlen stehen in `constants.ts`.

### 3.6 Kampf-, Spionage- & Schutzregeln
- **Angriff:** Flottenbewegung über mehrere Ticks (verkürzt durch Rassenboni). Sieg, wenn Gesamtrangriff > Gesamtverteidigung (inkl. Gebäude-, Rassen- und Forschungsboni). Bei Sieg werden ein Anteil der gegnerischen Raumquadranten erobert und Verluste auf beiden Seiten berechnet.
- **Schutzregeln:** Anfängerschutz, Größen-/Punktekorridor (kein Angreifen deutlich kleinerer/größerer Imperien), optionaler Urlaubsmodus und Cooldown gegen Mehrfachangriffe. Späteinsteiger in laufenden Partien bekommen einen längeren Anfängerschutz (seit Phase 9).

---

## 4. Umsetzungsphasen

> Token-sparend aufgeteilt: hier nur der Index. Die ausführlichen Abschnitte der abgeschlossenen Phasen stehen in [phases-done.md](phases-done.md), der Premium-Plan in [premium.md](premium.md), das Ideen-Backlog (nur offene Punkte) in [backlog.md](backlog.md). Details und Stand jeder Phase in `phase-<nr>-<kurzname>.md` (Nummer dreistellig, z. B. `phase-101-…`).

| Nr | Phase | Detailplan |
|---|---|---|
| 1 | Projekt-Setup & `game-core` Fundament ✅ (abgeschlossen 2026-12-05) | [phase-001-game-core.md](phase-001-game-core.md) |
| 2 | Kampf, Spionage & KI-Gegner ✅ (abgeschlossen 2026-12-05) | [phase-002-combat-ai.md](phase-002-combat-ai.md) |
| 3 | Spielbares Web-Frontend (`apps/web`) ✅ (abgeschlossen 2026-12-05) | [phase-003-web-ui.md](phase-003-web-ui.md) |
| 4 | Backend & WebSockets (Multiplayer) ✅ (abgeschlossen 2026-12-05) | [phase-004-multiplayer-server.md](phase-004-multiplayer-server.md) |
| 5 | Mehrsprachigkeit & Themes ✅ (abgeschlossen 2026-12-05) | [phase-005-i18n-themes.md](phase-005-i18n-themes.md) |
| 6 | Absicherung des Online-Modus ✅ (abgeschlossen 2026-12-05) | [phase-006-server-security.md](phase-006-server-security.md) |
| 7 | Balancing & KI ✅ (abgeschlossen 2026-12-05) | [phase-007-balancing-ai.md](phase-007-balancing-ai.md) |
| 8 | Forschungsbaum ✅ (abgeschlossen 2026-12-05) | [phase-008-research-tree.md](phase-008-research-tree.md) |
| 9 | Einstieg – Aufträge, Tutorial, Hilfe, Späteinsteiger ✅ (abgeschlossen 2026-12-05) | [phase-009-onboarding.md](phase-009-onboarding.md) |
| 10 | Markt ✅ (abgeschlossen 2026-12-05) | [phase-010-market.md](phase-010-market.md) |
| 11 | Dokumentation & Neuigkeiten ✅ (abgeschlossen 2026-12-05) | [phase-011-docs-news.md](phase-011-docs-news.md) |
| 12 | Kursgraph am Markt ✅ (abgeschlossen 2026-12-05) | [phase-012-price-chart.md](phase-012-price-chart.md) |
| 13 | Imperien als Cushion-Treemap ✅ (abgeschlossen 2026-12-05) | [phase-013-treemap.md](phase-013-treemap.md) |
| 14 | Verlaufsdiagramme für das eigene Imperium ✅ (abgeschlossen 2026-12-05) | [phase-014-empire-history.md](phase-014-empire-history.md) |
| 15 | Racherecht ✅ (abgeschlossen 2026-12-05) | [phase-015-revenge.md](phase-015-revenge.md) |
| 16 | Hinweis auf neue Versionen ✅ (abgeschlossen 2026-12-05) | [phase-016-update-notice.md](phase-016-update-notice.md) |
| 17 | Spielanleitung im Spiel ✅ (abgeschlossen 2026-12-05) | [phase-017-gameplay-page.md](phase-017-gameplay-page.md) |
| 18 | Art der Änderung in den Neuigkeiten ✅ (abgeschlossen 2026-12-05) | [phase-018-news-labels.md](phase-018-news-labels.md) |
| 19 | Chat (kleine Fassung) ✅ (abgeschlossen 2026-12-05) | [phase-019-chat.md](phase-019-chat.md) |
| 20 | Ansichten über die Adresse erreichbar ✅ (abgeschlossen 2026-12-05) | [phase-020-hash-routes.md](phase-020-hash-routes.md) |
| 21 | Direkte Links zu Berichten und Neuigkeiten ✅ (abgeschlossen 2026-12-06) | [phase-021-report-links.md](phase-021-report-links.md) |
| 22 | Admin-Oberfläche ✅ (abgeschlossen 2026-12-06) | [phase-022-admin.md](phase-022-admin.md) |
| 23 | Admin – Änderungsprotokoll und Hinzufügen ✅ (abgeschlossen 2026-12-06) | [phase-023-admin-log.md](phase-023-admin-log.md) |
| 24 | Benutzerkonten ✅ (Stufe 1 abgeschlossen 2026-12-06; Voraussetzung für Premium) | [phase-024-accounts.md](phase-024-accounts.md) |
| 25 | Warteschlangen ✅ (abgeschlossen 2026-12-06) | [phase-025-queues.md](phase-025-queues.md) |
| 26 | Benutzerkonten – Stufe 2 ✅ (abgeschlossen 2026-12-06) | [phase-026-accounts-2.md](phase-026-accounts-2.md) |
| 27 | Neue Rassen – Korund-Clans und Lumen-Orden ✅ (abgeschlossen 2026-12-06) | [phase-027-races.md](phase-027-races.md) |
| 28 | Rückkehr-Zusammenfassung und Feedback ✅ (abgeschlossen 2026-12-06) | [phase-028-return-feedback.md](phase-028-return-feedback.md) |
| 29 | Betrieb absichern – Backups und Statusabfrage ✅ (abgeschlossen 2026-12-06) | [phase-029-operations.md](phase-029-operations.md) |
| 30 | Anfängerschutz vorzeitig beenden ✅ (abgeschlossen 2026-12-06) | [phase-030-end-protection.md](phase-030-end-protection.md) |
| 31 | Einheitliche Bauzeiten und Quadrantenkauf mit Dauer ✅ (abgeschlossen 2026-12-06) | [phase-031-build-times.md](phase-031-build-times.md) |
| 32 | Rassen, Schiffe und Boni überarbeiten ✅ (abgeschlossen 2026-12-06) | [phase-032-races.md](phase-032-races.md) |
| 33 | Admin – Angriffe und Spionage nachvollziehen ✅ (abgeschlossen 2026-12-06) | [phase-033-admin-hostility.md](phase-033-admin-hostility.md) |
| 34 | Sicherung wiederherstellen (Kommandozeile) ✅ (abgeschlossen 2026-12-07) | [phase-034-backup-restore.md](phase-034-backup-restore.md) |
| 35 | Chat in SQLite ✅ (abgeschlossen 2026-12-07) | [phase-035-chat-db.md](phase-035-chat-db.md) |
| 36 | Chaträume, Direktnachrichten, Blockieren und Melden ✅ (abgeschlossen 2026-12-07) | [phase-036-chat-rooms.md](phase-036-chat-rooms.md) |
| 37 | Markt mit Angeboten der Spieler (Orderbuch) ✅ (abgeschlossen 2026-12-07) | [phase-037-order-book.md](phase-037-order-book.md) |
| 38 | Spieler-Feedback – Tutorial-Aufträge und KI-Aggressivität ✅ (abgeschlossen 2026-12-07) | [phase-038-player-feedback.md](phase-038-player-feedback.md) |
| 39 | Spielserver auf Hetzner mit automatischem Deployment ✅ (abgeschlossen 2026-12-08) | [phase-039-server-hosting.md](phase-039-server-hosting.md) |
| 40 | Neue Einrichtungen – Nanitenfabrik, Ressourcenbunker, Untergrundhangar ✅ (abgeschlossen 2026-12-08) | [phase-040-buildings.md](phase-040-buildings.md) |
| 41 | KI-Marktdynamik – Titaniumpreis mit Angebot und Nachfrage ✅ (abgeschlossen 2026-12-08) | [phase-041-ai-market.md](phase-041-ai-market.md) |
| 42 | Kampfrechner ✅ (abgeschlossen 2026-12-08) | [phase-042-combat-calculator.md](phase-042-combat-calculator.md) |
| 43 | Spionage mit mehreren Schiffstypen ✅ (abgeschlossen 2026-12-08) | [phase-043-spy-ship-selection.md](phase-043-spy-ship-selection.md) |
| 44 | Abgewehrte Spionage im Detail ✅ (abgeschlossen 2026-12-08) | [phase-044-repelled-spy-details.md](phase-044-repelled-spy-details.md) |
| 45 | Schiffe entlassen ✅ (abgeschlossen 2026-12-08, Version 0.45.0) | [phase-045-dismiss-ships.md](phase-045-dismiss-ships.md) |
| 46 | Weniger Grundverteidigung, Größenschutz, längerer Anfängerschutz ✅ (abgeschlossen 2026-12-08, Version 0.46.0) | [phase-046-base-defense-size-protection.md](phase-046-base-defense-size-protection.md) |
| 47 | Größenkorridor nach oben öffnen ✅ (abgeschlossen 2026-12-08, Version 0.47.0) | [phase-047-open-corridor-upward.md](phase-047-open-corridor-upward.md) |
| 48 | System-Händler als Notausgang am Markt ✅ (abgeschlossen 2026-12-09, Version 0.48.0) | [phase-048-system-trader.md](phase-048-system-trader.md) |
| 49 | Admin-Details, Spionage mit Flugzeit und erklärter Kampfbericht ✅ (abgeschlossen 2026-12-09, Version 0.49.0) | [phase-049-admin-empire-details.md](phase-049-admin-empire-details.md) |
| 50 | KI-Forschungsstrategien je Rasse ✅ (abgeschlossen 2026-12-09, Version 0.50.0) | [phase-050-ai-research-strategies.md](phase-050-ai-research-strategies.md) |
| 51 | Alle Forschungen bis Stufe 10 ✅ (abgeschlossen 2026-12-09, Version 0.51.0) | [phase-051-research-max-level.md](phase-051-research-max-level.md) |
| 52 | Spionage-Aktionspool ✅ (abgeschlossen 2026-12-09, Version 0.52.0) | [phase-052-spy-action-pool.md](phase-052-spy-action-pool.md) |
| 53 | Pionierprogramm ✅ (abgeschlossen 2026-12-09, Version 0.53.0) | [phase-053-pioneer-program.md](phase-053-pioneer-program.md) |
| 54 | Siedlungslogistik ✅ (abgeschlossen 2026-12-09, Version 0.54.0) | [phase-054-settlement-logistics.md](phase-054-settlement-logistics.md) |
| 55 | Aufträge – neue Ziele und kostendeckende Belohnungen ✅ (abgeschlossen 2026-12-09, Version 0.55.0) | [phase-055-missions.md](phase-055-missions.md) |
| 56 | Weitere Aufträge, parallele Aufträge und Statistik ✅ (abgeschlossen 2026-12-09) | [phase-056-more-missions.md](phase-056-more-missions.md) |
| 57 | Werte, Formeln und Zeiten offenlegen ✅ (abgeschlossen 2026-12-09, Version 0.57.0) | [phase-057-explain-values.md](phase-057-explain-values.md) |
| 58 | Neue Ebene-3-Forschungen ✅ (abgeschlossen 2026-12-09, Version 0.58.0) | [phase-058-tier3-research.md](phase-058-tier3-research.md) |
| 59 | Forschungsplätze auf Ebene 3 ✅ (abgeschlossen 2026-12-09, Version 0.59.0) | [phase-059-research-slots.md](phase-059-research-slots.md) |
| 60 | Test-Tick für Browser-Tests ✅ (abgeschlossen 2026-12-09, Version 0.60.0) | [phase-060-test-tick.md](phase-060-test-tick.md) |
| 61 | Rückkehr im Kampfbericht ✅ (abgeschlossen 2026-12-09, Version 0.61.0) | [phase-061-combat-return.md](phase-061-combat-return.md) |
| 62 | Konstruktionshallen ✅ (abgeschlossen 2026-12-09, Version 0.62.0) | [phase-062-construction-halls.md](phase-062-construction-halls.md) |
| 63 | Abgestufte Aufklärungsberichte und Geheimdienstzentrale ✅ (abgeschlossen 2026-12-09, Version 0.63.0) | [phase-063-spy-intel-tiers.md](phase-063-spy-intel-tiers.md) |
| 64 | Bergung und Konstruktionshallen abschwächen ✅ (abgeschlossen 2026-12-10, Version 0.64.0) | [phase-064-salvage-halls.md](phase-064-salvage-halls.md) |
| 65 | Keine Grundabwehr und KI lernt aus Kampfberichten ✅ (abgeschlossen 2026-12-10, Version 0.65.0) | [phase-065-no-base-defense.md](phase-065-no-base-defense.md) |
| 66 | Berichtsarchiv und Aufklärungsübersicht ✅ (abgeschlossen 2026-12-10, Version 0.66.0) | [phase-066-report-archive.md](phase-066-report-archive.md) |
| 67 | Imperiums-Wappen ✅ (abgeschlossen 2026-12-11, Version 0.67.0) | [phase-067-empire-emblem.md](phase-067-empire-emblem.md) |
| 68 | KI-Rücklage ✅ (abgeschlossen 2026-12-11, Version 0.68.0) | [phase-068-ai-reserve.md](phase-068-ai-reserve.md) |
| 69 | Season-Archiv ✅ (abgeschlossen 2026-12-11, Version 0.69.0) | [phase-069-season-archive.md](phase-069-season-archive.md) |
| 70 | Season-Tab in der Admin-Ansicht ✅ (abgeschlossen 2026-12-11, Version 0.70.0) | [phase-070-admin-seasons.md](phase-070-admin-seasons.md) |
| 71 | Wappen im Season-Archiv ✅ (abgeschlossen 2026-12-11, Version 0.71.0) | [phase-071-season-emblems.md](phase-071-season-emblems.md) |
| 72 | KI-Expansion bremsen ✅ (abgeschlossen 2026-12-11, Version 0.72.0) | [phase-072-ai-expansion.md](phase-072-ai-expansion.md) |
| 73 | Teilerstattung beim Entlassen, Gebäude ohne Titanium ✅ (abgeschlossen 2026-12-11, Version 0.72.0) | [phase-073-dismiss-refund-building-costs.md](phase-073-dismiss-refund-building-costs.md) |
| 74 | Zufallsrundung der Kampfverluste ✅ (abgeschlossen 2026-12-11, Version 0.72.0) | [phase-074-loss-rounding.md](phase-074-loss-rounding.md) |
| 75 | Schiffswerte ×10, Kampf-Rassenboni in den Schiffen ✅ (abgeschlossen 2026-12-11, Version 0.72.0) | [phase-075-ship-values-x10.md](phase-075-ship-values-x10.md) |
| 76 | Zufällige KI-Namen aus Präfix und Suffix ✅ (abgeschlossen 2026-12-11, Version 0.72.0) | [phase-076-random-ai-names.md](phase-076-random-ai-names.md) |
| 77 | Verfall von Schiffen über der Kapazität ✅ (abgeschlossen 2026-12-11, Version 0.72.0) | [phase-077-ship-overcapacity.md](phase-077-ship-overcapacity.md) |
| 78 | Patrouillenjäger der Terraner abschwächen ❌ (verworfen nach Messung in Phase 79) | [phase-078-terran-patrol-fighter.md](phase-078-terran-patrol-fighter.md) |
| 79 | Dynamischer Gebäudemix der KI, Abriss und Schiffstausch ✅ (abgeschlossen 2026-12-11, Version 0.72.0) | [phase-079-ai-dynamic-economy.md](phase-079-ai-dynamic-economy.md) |
| 80 | Terraner-KI-Ausreißer: neutrale KI-Aufklärung ✅ (abgeschlossen 2026-12-11, Version 0.74.0; Ziel 1,3× nicht erreicht, Rest im Backlog) | [phase-080-terran-ai-outlier.md](phase-080-terran-ai-outlier.md) |
| 81 | Angriffskorridor nach Raumquadranten statt Punkten ✅ (abgeschlossen 2026-12-11, Version 0.76.0, testweise) | [phase-081-quadrant-corridor.md](phase-081-quadrant-corridor.md) |
| 82 | KI-Expansionsschub gegen schwach wirkende Gegner ✅ (abgeschlossen 2026-12-12, Version 0.77.0) | [phase-082-ai-expansion-rush.md](phase-082-ai-expansion-rush.md) |
| 83 | Fehlende Rassenboni (Schiffsbrut, Tarnung, Spionageaktionen vernichten) ✅ (abgeschlossen 2026-12-12, Version 0.78.0) | [phase-083-missing-race-bonuses.md](phase-083-missing-race-bonuses.md) |
| 84 | Schiffsbrut jeden Tick, verteilt nach Schiffstypen ✅ (abgeschlossen 2026-12-12, Version 0.79.0, Nachtrag 0.80.0) | [phase-084-ship-brood-per-tick.md](phase-084-ship-brood-per-tick.md) |
| 85 | Punkte für Forschungen ✅ (abgeschlossen 2026-12-12, Version 0.81.0) | [phase-085-research-score.md](phase-085-research-score.md) |
| 86 | Admin-Label am Imperiumsnamen ✅ (abgeschlossen 2026-12-12, Version 0.82.0) | [phase-086-admin-label.md](phase-086-admin-label.md) |
| 87 | Server-Code vereinfachen (SqliteStore, Verteiltabelle, Handler-Dateien, sendRequest/useRequest) ✅ (abgeschlossen 2026-12-12, Version 0.83.0) | [phase-087-server-simplify.md](phase-087-server-simplify.md) |
| 88 | Öffentliche Season-Übersicht auf der Startseite ✅ (abgeschlossen 2026-12-12, Version 0.84.0) | [phase-088-season-overview.md](phase-088-season-overview.md) |
| 89 | Neuer Rohstoff Nexium (Raffinerie, Nexium-Synthese, Markt für zwei Waren) ✅ (abgeschlossen 2026-12-12, Version 0.85.0) | [phase-089-nexium.md](phase-089-nexium.md) |
| 90 | Seasons mit angekündigtem Ende (Admin kündigt an, Hinweis im Spiel, Einfrieren und Archivieren zum Termin) ✅ (abgeschlossen 2026-12-12, Version 0.85.0) | [phase-090-season-end.md](phase-090-season-end.md) |
| 91 | Allianzen (gründen, einladen, verlassen, gegenseitig nicht angreifbar, Allianz-Kanal) ✅ (umgesetzt 2026-12-12, Version 0.85.0) | [phase-091-alliances.md](phase-091-alliances.md) |
| 92 | Spezialschiffe, Teil 1 (Forschung Sonderprojekte, Rahmen, Schattenkurier, Tiefenbohrschiff, Leitstern, Sprungkorvette, Nestschiff) ✅ (abgeschlossen 2026-12-12, Version 0.86.0) | [phase-092-special-ships.md](phase-092-special-ships.md) |
| 93 | Spezialschiffe, Teil 2 (Bergungsträger, Hortplünderer, Assimilator, Glutbomber, Abfangnetz; Rassen-Sperre fällt) ✅ (abgeschlossen 2026-12-12, Version 0.87.0) | [phase-093-special-ships-part-2.md](phase-093-special-ships-part-2.md) |
| 94 | Große Ansichten aufteilen (Berichte, Admin, Chat, Kampfrechner in Teilkomponenten; Wartung ohne Verhaltensänderung) ✅ (abgeschlossen 2026-12-12, Version 0.88.0, vorbereitet als 0.87.1) | [phase-094-split-views.md](phase-094-split-views.md) |
| 95 | Flaky Admin-Mobiltest und schnellere Unit-Tests (Wartung, nur Tests) ✅ (abgeschlossen 2026-12-12, Version 0.88.0, vorbereitet als 0.87.1) | [phase-095-test-stability.md](phase-095-test-stability.md) |
| 96 | Sicherungen gepackt ablegen (gzip je Datei, alte ungepackte Sets weiter lesbar) ✅ (umgesetzt 2026-12-12, Version 0.88.0) | [phase-096-compressed-backups.md](phase-096-compressed-backups.md) |
| 97 | Berichtsarchiv beendeter Seasons löschen (`season end`, `drop-reports`; Angriffsprotokoll bleibt) ✅ (umgesetzt 2026-12-12, Version 0.88.0) | [phase-097-season-report-cleanup.md](phase-097-season-report-cleanup.md) |
| 98 | Screenshots als WebP statt PNG (Repo wächst langsamer; Historie bleibt) ✅ (umgesetzt 2026-12-12, Version 0.88.0) | [phase-098-webp-screenshots.md](phase-098-webp-screenshots.md) |
| 99 | Nur aktive Sprache laden (Sprachen und Neuigkeiten als eigene Bündel bei Bedarf; nur Client) ✅ (umgesetzt 2026-12-12, Version 0.88.0) | [phase-099-lazy-locales.md](phase-099-lazy-locales.md) |
| 100 | Server-Einstellungen im Admin-Bereich (Tickdauer, Spielerzahl, KI je Rasse, Chat-Grenzen, Aufbewahrung, Sicherungen, Messpunkte zur Laufzeit) ✅ (umgesetzt 2026-12-12, Version 0.88.0) | [phase-100-server-settings.md](phase-100-server-settings.md) |
| 101 | Große Dateien aufteilen (constants.ts, game.spec.ts, mobile.spec.ts, server.test.ts; nur Code verschieben) ✅ (umgesetzt 2026-12-12, Version 0.88.0) | [phase-101-split-large-files.md](phase-101-split-large-files.md) |
| 102 | Fähigkeiten der Spezialschiffe in Spielanleitung, Rassenwahl und Forschung anzeigen ✅ (umgesetzt 2026-12-12, Version 0.88.1) | [phase-102-special-ship-abilities.md](phase-102-special-ship-abilities.md) |
| 103 | Kampfrechner mit Fähigkeiten der Spezialschiffe (Bergung, Assimilation, Plünderung, Glutbomber) ✅ (umgesetzt 2026-12-12, Version 0.89.0) | [phase-103-calculator-abilities.md](phase-103-calculator-abilities.md) |
| 104 | Endrangliste und Hall of Fame (Sieger und komplette Endrangliste beendeter Seasons, Startseite und Rangliste) ✅ (umgesetzt 2026-12-12, Version 0.89.0) | [phase-104-hall-of-fame.md](phase-104-hall-of-fame.md) |
| 105 | Kleine Lücken: „nicht aufgeklärt“ im Kampfrechner, Hinweis vor Ablauf des Racherechts, Ø Forschungspunkte in der Season-Auswertung ✅ (umgesetzt 2026-12-12, Version 0.89.0) | [phase-105-small-gaps.md](phase-105-small-gaps.md) |
| 106 | Ranglisten-Karte anklickbar (Kachel öffnet das Imperium in der Galaxie) ✅ (umgesetzt 2026-12-12, Version 0.89.0) | [phase-106-ranking-map-link.md](phase-106-ranking-map-link.md) |
| 107 | Sicherheits-Header im Caddy und Content-Security-Policy des Web-Clients (Meta-Tag im Build, Schutz des Anmelde-Tokens vor XSS) ✅ (umgesetzt 2026-12-12, Version 0.89.0) | [phase-107-security-headers.md](phase-107-security-headers.md) |
| 108 | Chat: ältere Nachrichten nachladen (Knopf je Kanal, seitenweise vom Server, Blockierte bleiben ausgeblendet) ✅ (umgesetzt 2026-12-12, Version 0.89.0) | [phase-108-chat-history.md](phase-108-chat-history.md) |
| 109 | Ranglisten-Karte auf dem iPhone (WebKit) antippbar: rote E2E-Läufe auf master seit Phase 106 behoben ✅ (umgesetzt 2026-12-12, Version 0.89.0) | [phase-109-treemap-tap-webkit.md](phase-109-treemap-tap-webkit.md) |
| 110 | Kampfberichte verraten weniger (getarnter Angriff: Verluste nur als Summe; Untergrundhangars nur beim Verteidiger) ✅ (umgesetzt 2026-12-12, Version 0.89.0) | [phase-110-report-privacy.md](phase-110-report-privacy.md) |
| 111 | Laufende Aufträge abbrechen (Schiffe mit Erstattung wie Entlassen, sonst ohne) ✅ (umgesetzt 2026-12-12, Version 0.89.0) | [phase-111-cancel-running.md](phase-111-cancel-running.md) |
| 112 | Passwort-Reset in der Admin-Ansicht (trennt Verbindungen), Konto ohne Imperium löschen ✅ (umgesetzt 2026-12-12, Version 0.89.0) | [phase-112-account-tools.md](phase-112-account-tools.md) |
| 113 | Limit für before-restore-Sicherungen ✅ (umgesetzt 2026-12-12, Version 0.89.0) | [phase-113-restore-backup-limit.md](phase-113-restore-backup-limit.md) |
| 114 | KI-Einbruch nach Nexium-Synthese: Raffinerien nach Bedarf statt festem Anteil ✅ (umgesetzt 2026-12-12, Version 0.89.0) | [phase-114-nexium-ai-collapse.md](phase-114-nexium-ai-collapse.md) |
| 115 | Grenzen der schwachen Spezialschiffe anheben (Bergungsträger, Assimilator, Glutbomber, Abfangnetz), `simulate --special` ✅ (umgesetzt 2026-12-13, Version 0.89.0) | [phase-115-special-ship-caps.md](phase-115-special-ship-caps.md) |
| 116 | Größenschutz nach Quadranten statt Punkten (Feedback #27) ✅ (umgesetzt 2026-12-13, Version 0.90.0) | [phase-116-size-protection-quadrants.md](phase-116-size-protection-quadrants.md) |
| 117 | Allianz-Rangliste (Punkte, Quadranten, Mitglieder) ✅ (umgesetzt 2026-12-13, Version 0.90.0) | [phase-117-alliance-ranking.md](phase-117-alliance-ranking.md) |
| 118 | Chat: Reaktionen mit Emojis (fester Satz, Chips mit Anzahl, alle Kanäle; Hinweis bei Reaktionen in 0.91.1) ✅ (umgesetzt 2026-12-13, Version 0.91.0) | [phase-118-chat-reactions.md](phase-118-chat-reactions.md) |
| 119 | Flotten zurückrufen (Angriffe und Spione, Startfolgen bleiben; Feedback #28) ✅ (umgesetzt 2026-12-14, Version 0.92.0) | [phase-119-fleet-recall.md](phase-119-fleet-recall.md) |
| 120 | Optionale Panels der Kommandozentrale (Leerlauf, Schutz & Bedrohung, Ressourcen-Prognose, Rangliste, Notizen) ✅ (umgesetzt 2026-12-14, Version 0.93.0) | [phase-120-overview-panels.md](phase-120-overview-panels.md) |
| 121 | Notizen am Imperium, Leerlauf standardmäßig sichtbar, Markt-Panel ✅ (umgesetzt 2026-12-14, Version 0.94.0) | [phase-121-empire-notes-market-panel.md](phase-121-empire-notes-market-panel.md) |
| 122 | Kommandozentrale: Einstellungen je Panel (am Imperium gespeichert, Zahnrad, Einklappen, Zurücksetzen) ✅ (umgesetzt 2026-12-14, Version 0.94.0) | [phase-122-overview-panel-settings.md](phase-122-overview-panel-settings.md) |
| 123 | Kommandozentrale: Einstellungen der übrigen Panels (Imperium, Flotten, Verlauf, Bedrohung, Prognose, Rangliste, Markt, Aufträge, Notizen) ✅ (umgesetzt 2026-12-14, Version 0.95.0) | [phase-123-overview-more-panel-settings.md](phase-123-overview-more-panel-settings.md) |
| 124 | Allianzen ausbauen: Kampfmeldung an Verbündete, gezielt geteilte Aufklärung mit eigenem Speicher, Sperre nach Austritt, kein Beitritt bei laufendem Angriff ✅ (umgesetzt 2026-12-14, überarbeitet 2026-12-14, Version 0.96.0) | [phase-124-alliance-security.md](phase-124-alliance-security.md) |
| 125 | Seasons: Admin-Knopf „neue Season“, Siegbedingung, „Meine Seasons“ im Konto ✅ (umgesetzt 2026-12-14, Version 0.96.0) | [phase-125-season-rest.md](phase-125-season-rest.md) |
| 126 | Gemeinsame Bau-Warteschlange: eine sortierbare Liste für alles, Schalter „streng / erstes machbares“ ✅ (umgesetzt 2026-12-14, Version 0.96.0) | [phase-126-shared-queue.md](phase-126-shared-queue.md) |
| 127 | KI-Allianzen (Variante A: nur KI unter sich): Diplomatie-Schritt, Zerfall, Balancing-Schutz, geteilte Aufklärung, Messung mit `simulate --alliances` ✅ (umgesetzt 2026-12-14, Version 0.96.0) | [phase-127-ai-alliances.md](phase-127-ai-alliances.md) |
| 128 | Flotten im vollständigen Aufklärungsbericht, auffälliger Hinweis „Feindliche Flotte im Anflug“ und Systemnachricht im Allianz-Kanal ✅ (umgesetzt 2026-12-14, Version 0.97.0) | [phase-128-recon-fleets-threat-warning.md](phase-128-recon-fleets-threat-warning.md) |
| 129 | Startdatum der Season korrigieren, Archiv der Simulationsläufe (`simulate --save`, `simulate:compare`) ✅ (umgesetzt 2026-12-14, Version 0.98.0) | [phase-129-season-start-sim-archive.md](phase-129-season-start-sim-archive.md) |
| 130 | `simulate`: Punkte aufgeschlüsselt (Schiffe/Einrichtungen/Forschung/Quadranten) und Vorräte im Zeitverlauf, je Gruppe, KI-Rasse und Top 10 ✅ (umgesetzt 2026-12-14, Version 0.98.0) | [phase-130-sim-score-stock-progress.md](phase-130-sim-score-stock-progress.md) |
| 131 | `simulate`: Zusammensetzung festlegen (`--ai-races`, `--passive-races`, `--active-races`) und Späteinsteiger (`--late`) mit Auswertung ab dem Beitritt ✅ (umgesetzt 2026-12-14, Version 0.98.0) | [phase-131-sim-composition-late-joiners.md](phase-131-sim-composition-late-joiners.md) |
| 132 | `simulate`: Was-wäre-wenn mit `--set pfad=wert` (Balancing-Objekte nur für einen Lauf, Pfadprüfung mit Vorschlägen) und `--ab 1` auf denselben Seeds ✅ (umgesetzt 2026-12-14, Version 0.98.0) | [phase-132-sim-what-if-set.md](phase-132-sim-what-if-set.md) |
| 133 | Mehrere KI-Strategien je Rasse (standard, economy, defense, attack, espionage, rush) als Abweichung vom Rassenprofil, per `simulate --strategies 1` / `--strategy` vergleichbar ✅ (umgesetzt 2026-12-14, Version 0.98.0) | [phase-133-ai-strategies.md](phase-133-ai-strategies.md) |
| 134 | Allianz-Bewerbungen (Profil mit Beschreibung und Aufnahme-Status, Beitreten, Bewerben) und Mitgliederübersicht mit Aktivität, Gründerübergabe bei Inaktivität ✅ (abgeschlossen 2026-12-15, Version 0.98.0) | [phase-134-alliance-applications.md](phase-134-alliance-applications.md) |
| 135 | Spionagerechner (Erfolgschance, Berichtsstufe, Verluste, Beute, nötige Spione) und heimkehrende Flotten des Ziels im Kampfrechner ✅ (abgeschlossen 2026-12-15, Version 0.98.0) | [phase-135-spy-calculator-returning-fleets.md](phase-135-spy-calculator-returning-fleets.md) |
| 136 | Rückruf macht die Folgen des Starts rückgängig (Angriffssperre, Racherecht, Statistik, Spionageaktion) ✅ (abgeschlossen 2026-12-15, Version 0.98.0) | [phase-136-recall-undoes-launch.md](phase-136-recall-undoes-launch.md) |
| 137 | Zahl ungelesener Rückmeldungen nach Änderungen über die Kommandozeile aktualisieren ✅ (abgeschlossen 2026-12-15, Version 0.99.0) | [phase-137-feedback-unread-sync.md](phase-137-feedback-unread-sync.md) |

Laufende bzw. neue Phasen: Zeile in dieser Tabelle ergänzen (Status in der Phasen-Datei pflegen).

### Aktuelles Ziel: neue Season (Reset der Live-Runde)

Seit 2026-12-11 arbeiten wir auf eine neue Season hin: Die Live-Runde wird beendet, der Server zurückgesetzt und alle Imperien starten gleichzeitig neu. Was vor dem Reset erledigt sein soll (Reihenfolge = Priorität; Begründung: Daten gehen sonst verloren bzw. Regeländerungen wären mitten in einer Runde unfair):

1. [x] **Ergebnisse der aktuellen Runde sichern** → Phase 69, 0.69.0 (auf dem Server noch ausführen: nach dem Deploy `archive` + `races`, beim Reset `end`) (Season-Archiv: `seasons.db`, rohe `game.json`, Rassen-Auswertung als Vergleichswert, Chat/Protokoll archivierter Seasons nicht mehr löschen, `npm run season -- end` für den Reset).
2. [x] **KI-Expansion korrigieren** → Phase 72, 0.72.0 (Backlog B „KI greift seit Phase 63 kaum noch an …“): Die KI annektiert statt anzugreifen; mit gleichzeitigem Start zöge sie den Menschen früh davon. Per `npm run simulate` messen und einstellen.
3. [x] **Rassenboni in die Schiffswerte** (Backlog B, live #7/#21/#22) → Phase 75, 0.75.0 (alle Schiffswerte ×10, Boni eingerechnet): Spielregel, die zum Start einer Runde geändert werden sollten; gemeinsame Balancing-Phase mit Simulation. Erledigt in Phase 73 (0.73.0): **Teilerstattung beim Entlassen** (40 % des Grundpreises) und **Einrichtungen ohne Titanium** (wertneutral in Credits); in Phase 74 (0.74.0): **Zufallsrundung der Kampfverluste** statt Aufrunden beim Verlierer.
4. [ ] *Optional:* **Spielende in Minimalform** (Backlog A „Seasons bzw. Spielende“): Endzeitpunkt der Season ankündigen, beim Ende einfrieren und archivieren.
5. [x] **Admin-Ansicht eines Imperiums auf Unter-Reiter aufteilen** (Backlog C, Patch 0.69.1): erleichtert das Betreuen der neuen Runde.
6. [x] *Optional:* **Gemeinsame Bau-Warteschlange** → [Phase 126](phase-126-shared-queue.md) (0.96.0, mit Migration) (Backlog A): ändert Spielstand und Protokoll; direkt vor einem Reset ohne Migration möglich, die Season wartet aber nicht darauf.
7. [ ] **Vor dem Reset prüfen** (Durchsicht 2026-12-11):
   - [ ] **Doku neu erzeugen:** `npm run docs` direkt vor dem Tag (Stand 2026-12-11 bei 0.76.0: unverändert). Fließtext in `docs/gameplay*.md` und `README.md` auf Regeländerungen der Phasen 72–76 prüfen (Schiffswerte ×10, Rassenboni in den Schiffen, Erstattung beim Entlassen, Einrichtungen ohne Titanium, Zufallsrundung). Die Screenshots in `docs/screenshots/` zeigen evtl. noch alte Schiffswerte.
   - [ ] **Nicht veröffentlicht:** Der letzte Tag ist `v0.71.1`, die Phasen 72–77 laufen also noch nicht live (zusammen mit Phase 79 als Version 0.72.0; Phase 78 verworfen). Der Reset-Tag bringt sie alle auf einmal; vorher vollständigen E2E-Lauf abwarten. Stand 2026-12-11: Version 0.72.0 auf `24df7b0` vorbereitet und gepusht, vollständiger E2E-Lauf (alle drei Projekte) und CI grün. Tag `v0.72.0` erst beim Season-Reset (User); kommen bis dahin Commits dazu, vor dem Tag erneut einen vollständigen E2E-Lauf abwarten.
   - [ ] **Archiv der Live-Runde:** Aus Phase 69 prüfen, ob `archive` und `races` auf dem Server gelaufen sind (Vergleichswert vom 2026-12-11 bei Tick 5.200 liegt laut Backlog B vor). Beim Reset `end` ausführen, damit der Endstand archiviert wird. Gibt es den Wrapper `quadrant-reign-season` noch nicht, gilt der Hinweis aus Phase 69.
   - [ ] **Spielregeln, die am besten zum Start einer Season kommen** (danach nur mit Migration oder unfair mitten in der Runde), jeweils entscheiden: jetzt oder nächste Season. Backlog A „Schiffe über der Kapazität“ → Phase 77 (Verfall je Tick). Backlog B „Kapazität nach Schiffsgröße“, „Übrige schiffsbezogene Rassenboni“, „Terraner zu stark?“ (→ Phase 78 verworfen; Phase 79 gleicht die Spielerrassen an, die Terraner-KI bleibt stark) und „Lohnt sich Spionage?“ (nur messen, ändert erst bei Bedarf etwas). „Neuer Rohstoff und Spezialschiffe“ ist zu groß für diese Season.
   - [ ] **Beobachtungspunkte nach dem Start** aus den Phasen 72–74 bereithalten: Wachstum KI ↔ Menschen (`seasons.db`), Titanium-Kurs und Minenanteil, Kleinstangriffe. Monitor aus Phase 71: Bis 2026-12-11 gab es nur einen geplanten Lauf (10:46 UTC) und einen manuellen am 10.12., er läuft also weiter unzuverlässig. Vor dem Reset einen externen Uptime-Dienst einrichten oder das bewusst aufschieben.
8. [ ] **Reset durchführen:** vollständiger E2E-Lauf grün, Version taggen und deployen, Reset in „Neuigkeiten“ und im Chat ankündigen, `npm run season -- end` auf dem Server, Dienst starten (neue Partie mit allen KI-Imperien gleichzeitig).

Nach dem Reset: Rassen-Auswertung nach einigen hundert Ticks wiederholen und mit der archivierten Runde vergleichen (Backlog B).

---

## 5. Arbeitsregeln für Claude Code
1. **Keine UI-Abhängigkeiten in `packages/game-core`:** Jeder Regelcode muss rein über `GameState` und Tests prüfbar sein.
2. **Kleine, verifizierbare Schritte:** Nach jeder Teilfunktion Tests (`vitest`) und Typecheck (`tsc --noEmit`) ausführen.
3. **Konstanten & Balancing zentral halten:** Keine magischen Zahlen quer im Code verteilen, sondern in `constants.ts` pflegen.
4. **Eigene Plan-Datei pro Phase:** Vor Beginn jeder Phase wird in `planning/` eine eigene Datei nach dem Schema `phase-<nr>-<kurzname>.md` angelegt mit zweistelliger Phasennummer (z. B. `phase-001-game-core.md`, `phase-024-accounts.md`). Sie enthält den detaillierten Plan der Phase (Scope, Entscheidungen, Arbeitspakete) und wird während der Umsetzung fortlaufend gepflegt: aktueller Stand, Statuslog (inkl. Typecheck-/Testergebnis), Implementierungsnotizen und offene Punkte. Diese `plan.md` verweist bei der jeweiligen Phase auf die Datei.