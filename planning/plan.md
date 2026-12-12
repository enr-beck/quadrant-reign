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

> Token-sparend aufgeteilt: hier nur der Index. Die ausführlichen Abschnitte der abgeschlossenen Phasen stehen in [phases-done.md](phases-done.md), der Premium-Plan in [premium.md](premium.md), das Ideen-Backlog (nur offene Punkte) in [backlog.md](backlog.md). Details und Stand jeder Phase in `phase-<nr>-<kurzname>.md`.

| Nr | Phase | Detailplan |
|---|---|---|
| 1 | Projekt-Setup & `game-core` Fundament ✅ (abgeschlossen 2026-12-05) | [phase-01-game-core.md](phase-01-game-core.md) |
| 2 | Kampf, Spionage & KI-Gegner ✅ (abgeschlossen 2026-12-05) | [phase-02-combat-ai.md](phase-02-combat-ai.md) |
| 3 | Spielbares Web-Frontend (`apps/web`) ✅ (abgeschlossen 2026-12-05) | [phase-03-web-ui.md](phase-03-web-ui.md) |
| 4 | Backend & WebSockets (Multiplayer) ✅ (abgeschlossen 2026-12-05) | [phase-04-multiplayer-server.md](phase-04-multiplayer-server.md) |
| 5 | Mehrsprachigkeit & Themes ✅ (abgeschlossen 2026-12-05) | [phase-05-i18n-themes.md](phase-05-i18n-themes.md) |
| 6 | Absicherung des Online-Modus ✅ (abgeschlossen 2026-12-05) | [phase-06-server-security.md](phase-06-server-security.md) |
| 7 | Balancing & KI ✅ (abgeschlossen 2026-12-05) | [phase-07-balancing-ai.md](phase-07-balancing-ai.md) |
| 8 | Forschungsbaum ✅ (abgeschlossen 2026-12-05) | [phase-08-research-tree.md](phase-08-research-tree.md) |
| 9 | Einstieg – Aufträge, Tutorial, Hilfe, Späteinsteiger ✅ (abgeschlossen 2026-12-05) | [phase-09-onboarding.md](phase-09-onboarding.md) |
| 10 | Markt ✅ (abgeschlossen 2026-12-05) | [phase-10-market.md](phase-10-market.md) |
| 11 | Dokumentation & Neuigkeiten ✅ (abgeschlossen 2026-12-05) | [phase-11-docs-news.md](phase-11-docs-news.md) |
| 12 | Kursgraph am Markt ✅ (abgeschlossen 2026-12-05) | [phase-12-price-chart.md](phase-12-price-chart.md) |
| 13 | Imperien als Cushion-Treemap ✅ (abgeschlossen 2026-12-05) | [phase-13-treemap.md](phase-13-treemap.md) |
| 14 | Verlaufsdiagramme für das eigene Imperium ✅ (abgeschlossen 2026-12-05) | [phase-14-empire-history.md](phase-14-empire-history.md) |
| 15 | Racherecht ✅ (abgeschlossen 2026-12-05) | [phase-15-revenge.md](phase-15-revenge.md) |
| 16 | Hinweis auf neue Versionen ✅ (abgeschlossen 2026-12-05) | [phase-16-update-notice.md](phase-16-update-notice.md) |
| 17 | Spielanleitung im Spiel ✅ (abgeschlossen 2026-12-05) | [phase-17-gameplay-page.md](phase-17-gameplay-page.md) |
| 18 | Art der Änderung in den Neuigkeiten ✅ (abgeschlossen 2026-12-05) | [phase-18-news-labels.md](phase-18-news-labels.md) |
| 19 | Chat (kleine Fassung) ✅ (abgeschlossen 2026-12-05) | [phase-19-chat.md](phase-19-chat.md) |
| 20 | Ansichten über die Adresse erreichbar ✅ (abgeschlossen 2026-12-05) | [phase-20-hash-routes.md](phase-20-hash-routes.md) |
| 21 | Direkte Links zu Berichten und Neuigkeiten ✅ (abgeschlossen 2026-12-06) | [phase-21-report-links.md](phase-21-report-links.md) |
| 22 | Admin-Oberfläche ✅ (abgeschlossen 2026-12-06) | [phase-22-admin.md](phase-22-admin.md) |
| 23 | Admin – Änderungsprotokoll und Hinzufügen ✅ (abgeschlossen 2026-12-06) | [phase-23-admin-log.md](phase-23-admin-log.md) |
| 24 | Benutzerkonten ✅ (Stufe 1 abgeschlossen 2026-12-06; Voraussetzung für Premium) | [phase-24-accounts.md](phase-24-accounts.md) |
| 25 | Warteschlangen ✅ (abgeschlossen 2026-12-06) | [phase-25-queues.md](phase-25-queues.md) |
| 26 | Benutzerkonten – Stufe 2 ✅ (abgeschlossen 2026-12-06) | [phase-26-accounts-2.md](phase-26-accounts-2.md) |
| 27 | Neue Rassen – Korund-Clans und Lumen-Orden ✅ (abgeschlossen 2026-12-06) | [phase-27-races.md](phase-27-races.md) |
| 28 | Rückkehr-Zusammenfassung und Feedback ✅ (abgeschlossen 2026-12-06) | [phase-28-return-feedback.md](phase-28-return-feedback.md) |
| 29 | Betrieb absichern – Backups und Statusabfrage ✅ (abgeschlossen 2026-12-06) | [phase-29-operations.md](phase-29-operations.md) |
| 30 | Anfängerschutz vorzeitig beenden ✅ (abgeschlossen 2026-12-06) | [phase-30-end-protection.md](phase-30-end-protection.md) |
| 31 | Einheitliche Bauzeiten und Quadrantenkauf mit Dauer ✅ (abgeschlossen 2026-12-06) | [phase-31-build-times.md](phase-31-build-times.md) |
| 32 | Rassen, Schiffe und Boni überarbeiten ✅ (abgeschlossen 2026-12-06) | [phase-32-races.md](phase-32-races.md) |
| 33 | Admin – Angriffe und Spionage nachvollziehen ✅ (abgeschlossen 2026-12-06) | [phase-33-admin-hostility.md](phase-33-admin-hostility.md) |
| 34 | Sicherung wiederherstellen (Kommandozeile) ✅ (abgeschlossen 2026-12-07) | [phase-34-backup-restore.md](phase-34-backup-restore.md) |
| 35 | Chat in SQLite ✅ (abgeschlossen 2026-12-07) | [phase-35-chat-db.md](phase-35-chat-db.md) |
| 36 | Chaträume, Direktnachrichten, Blockieren und Melden ✅ (abgeschlossen 2026-12-07) | [phase-36-chat-rooms.md](phase-36-chat-rooms.md) |
| 37 | Markt mit Angeboten der Spieler (Orderbuch) ✅ (abgeschlossen 2026-12-07) | [phase-37-order-book.md](phase-37-order-book.md) |
| 38 | Spieler-Feedback – Tutorial-Aufträge und KI-Aggressivität ✅ (abgeschlossen 2026-12-07) | [phase-38-player-feedback.md](phase-38-player-feedback.md) |
| 39 | Spielserver auf Hetzner mit automatischem Deployment ✅ (abgeschlossen 2026-12-08) | [phase-39-server-hosting.md](phase-39-server-hosting.md) |
| 40 | Neue Einrichtungen – Nanitenfabrik, Ressourcenbunker, Untergrundhangar ✅ (abgeschlossen 2026-12-08) | [phase-40-buildings.md](phase-40-buildings.md) |
| 41 | KI-Marktdynamik – Titaniumpreis mit Angebot und Nachfrage ✅ (abgeschlossen 2026-12-08) | [phase-41-ai-market.md](phase-41-ai-market.md) |
| 42 | Kampfrechner ✅ (abgeschlossen 2026-12-08) | [phase-42-combat-calculator.md](phase-42-combat-calculator.md) |
| 43 | Spionage mit mehreren Schiffstypen ✅ (abgeschlossen 2026-12-08) | [phase-43-spy-ship-selection.md](phase-43-spy-ship-selection.md) |
| 44 | Abgewehrte Spionage im Detail ✅ (abgeschlossen 2026-12-08) | [phase-44-repelled-spy-details.md](phase-44-repelled-spy-details.md) |
| 45 | Schiffe entlassen ✅ (abgeschlossen 2026-12-08, Version 0.45.0) | [phase-45-dismiss-ships.md](phase-45-dismiss-ships.md) |
| 46 | Weniger Grundverteidigung, Größenschutz, längerer Anfängerschutz ✅ (abgeschlossen 2026-12-08, Version 0.46.0) | [phase-46-base-defense-size-protection.md](phase-46-base-defense-size-protection.md) |
| 47 | Größenkorridor nach oben öffnen ✅ (abgeschlossen 2026-12-08, Version 0.47.0) | [phase-47-open-corridor-upward.md](phase-47-open-corridor-upward.md) |
| 48 | System-Händler als Notausgang am Markt ✅ (abgeschlossen 2026-12-09, Version 0.48.0) | [phase-48-system-trader.md](phase-48-system-trader.md) |
| 49 | Admin-Details, Spionage mit Flugzeit und erklärter Kampfbericht ✅ (abgeschlossen 2026-12-09, Version 0.49.0) | [phase-49-admin-empire-details.md](phase-49-admin-empire-details.md) |
| 50 | KI-Forschungsstrategien je Rasse ✅ (abgeschlossen 2026-12-09, Version 0.50.0) | [phase-50-ai-research-strategies.md](phase-50-ai-research-strategies.md) |
| 51 | Alle Forschungen bis Stufe 10 ✅ (abgeschlossen 2026-12-09, Version 0.51.0) | [phase-51-research-max-level.md](phase-51-research-max-level.md) |
| 52 | Spionage-Aktionspool ✅ (abgeschlossen 2026-12-09, Version 0.52.0) | [phase-52-spy-action-pool.md](phase-52-spy-action-pool.md) |
| 53 | Pionierprogramm ✅ (abgeschlossen 2026-12-09, Version 0.53.0) | [phase-53-pioneer-program.md](phase-53-pioneer-program.md) |
| 54 | Siedlungslogistik ✅ (abgeschlossen 2026-12-09, Version 0.54.0) | [phase-54-settlement-logistics.md](phase-54-settlement-logistics.md) |
| 55 | Aufträge – neue Ziele und kostendeckende Belohnungen ✅ (abgeschlossen 2026-12-09, Version 0.55.0) | [phase-55-missions.md](phase-55-missions.md) |
| 56 | Weitere Aufträge, parallele Aufträge und Statistik ✅ (abgeschlossen 2026-12-09) | [phase-56-more-missions.md](phase-56-more-missions.md) |
| 57 | Werte, Formeln und Zeiten offenlegen ✅ (abgeschlossen 2026-12-09, Version 0.57.0) | [phase-57-explain-values.md](phase-57-explain-values.md) |
| 58 | Neue Ebene-3-Forschungen ✅ (abgeschlossen 2026-12-09, Version 0.58.0) | [phase-58-tier3-research.md](phase-58-tier3-research.md) |
| 59 | Forschungsplätze auf Ebene 3 ✅ (abgeschlossen 2026-12-09, Version 0.59.0) | [phase-59-research-slots.md](phase-59-research-slots.md) |
| 60 | Test-Tick für Browser-Tests ✅ (abgeschlossen 2026-12-09, Version 0.60.0) | [phase-60-test-tick.md](phase-60-test-tick.md) |
| 61 | Rückkehr im Kampfbericht ✅ (abgeschlossen 2026-12-09, Version 0.61.0) | [phase-61-combat-return.md](phase-61-combat-return.md) |
| 62 | Konstruktionshallen ✅ (abgeschlossen 2026-12-09, Version 0.62.0) | [phase-62-construction-halls.md](phase-62-construction-halls.md) |
| 63 | Abgestufte Aufklärungsberichte und Geheimdienstzentrale ✅ (abgeschlossen 2026-12-09, Version 0.63.0) | [phase-63-spy-intel-tiers.md](phase-63-spy-intel-tiers.md) |
| 64 | Bergung und Konstruktionshallen abschwächen ✅ (abgeschlossen 2026-12-10, Version 0.64.0) | [phase-64-salvage-halls.md](phase-64-salvage-halls.md) |
| 65 | Keine Grundabwehr und KI lernt aus Kampfberichten ✅ (abgeschlossen 2026-12-10, Version 0.65.0) | [phase-65-no-base-defense.md](phase-65-no-base-defense.md) |
| 66 | Berichtsarchiv und Aufklärungsübersicht ✅ (abgeschlossen 2026-12-10, Version 0.66.0) | [phase-66-report-archive.md](phase-66-report-archive.md) |
| 67 | Imperiums-Wappen ✅ (abgeschlossen 2026-12-11, Version 0.67.0) | [phase-67-empire-emblem.md](phase-67-empire-emblem.md) |
| 68 | KI-Rücklage ✅ (abgeschlossen 2026-12-11, Version 0.68.0) | [phase-68-ai-reserve.md](phase-68-ai-reserve.md) |
| 69 | Season-Archiv ✅ (abgeschlossen 2026-12-11, Version 0.69.0) | [phase-69-season-archive.md](phase-69-season-archive.md) |
| 70 | Season-Tab in der Admin-Ansicht ✅ (abgeschlossen 2026-12-11, Version 0.70.0) | [phase-70-admin-seasons.md](phase-70-admin-seasons.md) |
| 71 | Wappen im Season-Archiv ✅ (abgeschlossen 2026-12-11, Version 0.71.0) | [phase-71-season-emblems.md](phase-71-season-emblems.md) |
| 72 | KI-Expansion bremsen ✅ (abgeschlossen 2026-12-11, Version 0.72.0) | [phase-72-ai-expansion.md](phase-72-ai-expansion.md) |
| 73 | Teilerstattung beim Entlassen, Gebäude ohne Titanium ✅ (abgeschlossen 2026-12-11, Version 0.72.0) | [phase-73-dismiss-refund-building-costs.md](phase-73-dismiss-refund-building-costs.md) |
| 74 | Zufallsrundung der Kampfverluste ✅ (abgeschlossen 2026-12-11, Version 0.72.0) | [phase-74-loss-rounding.md](phase-74-loss-rounding.md) |
| 75 | Schiffswerte ×10, Kampf-Rassenboni in den Schiffen ✅ (abgeschlossen 2026-12-11, Version 0.72.0) | [phase-75-ship-values-x10.md](phase-75-ship-values-x10.md) |
| 76 | Zufällige KI-Namen aus Präfix und Suffix ✅ (abgeschlossen 2026-12-11, Version 0.72.0) | [phase-76-random-ai-names.md](phase-76-random-ai-names.md) |
| 77 | Verfall von Schiffen über der Kapazität ✅ (abgeschlossen 2026-12-11, Version 0.72.0) | [phase-77-ship-overcapacity.md](phase-77-ship-overcapacity.md) |
| 78 | Patrouillenjäger der Terraner abschwächen ❌ (verworfen nach Messung in Phase 79) | [phase-78-terran-patrol-fighter.md](phase-78-terran-patrol-fighter.md) |
| 79 | Dynamischer Gebäudemix der KI, Abriss und Schiffstausch ✅ (abgeschlossen 2026-12-11, Version 0.72.0) | [phase-79-ai-dynamic-economy.md](phase-79-ai-dynamic-economy.md) |
| 80 | Terraner-KI-Ausreißer: neutrale KI-Aufklärung ✅ (abgeschlossen 2026-12-11, Version 0.74.0; Ziel 1,3× nicht erreicht, Rest im Backlog) | [phase-80-terran-ai-outlier.md](phase-80-terran-ai-outlier.md) |
| 81 | Angriffskorridor nach Raumquadranten statt Punkten ✅ (abgeschlossen 2026-12-11, Version 0.76.0, testweise) | [phase-81-quadrant-corridor.md](phase-81-quadrant-corridor.md) |
| 82 | KI-Expansionsschub gegen schwach wirkende Gegner ✅ (abgeschlossen 2026-12-12, Version 0.77.0) | [phase-82-ai-expansion-rush.md](phase-82-ai-expansion-rush.md) |
| 83 | Fehlende Rassenboni (Schiffsbrut, Tarnung, Spionageaktionen vernichten) ✅ (abgeschlossen 2026-12-12, Version 0.78.0) | [phase-83-missing-race-bonuses.md](phase-83-missing-race-bonuses.md) |
| 84 | Schiffsbrut jeden Tick, verteilt nach Schiffstypen ✅ (abgeschlossen 2026-12-12, Version 0.79.0, Nachtrag 0.80.0) | [phase-84-ship-brood-per-tick.md](phase-84-ship-brood-per-tick.md) |
| 85 | Punkte für Forschungen ✅ (abgeschlossen 2026-12-12, Version 0.81.0) | [phase-85-research-score.md](phase-85-research-score.md) |
| 86 | Admin-Label am Imperiumsnamen ✅ (abgeschlossen 2026-12-12, Version 0.82.0) | [phase-86-admin-label.md](phase-86-admin-label.md) |
| 87 | Server-Code vereinfachen (SqliteStore, Verteiltabelle, Handler-Dateien, sendRequest/useRequest) ✅ (abgeschlossen 2026-12-12, Version 0.83.0) | [phase-87-server-simplify.md](phase-87-server-simplify.md) |
| 88 | Öffentliche Season-Übersicht auf der Startseite ✅ (abgeschlossen 2026-12-12, Version 0.84.0) | [phase-88-season-overview.md](phase-88-season-overview.md) |
| 89 | Neuer Rohstoff Nexium (Raffinerie, Nexium-Synthese, Markt für zwei Waren) ✅ (abgeschlossen 2026-12-12, Version 0.85.0) | [phase-89-nexium.md](phase-89-nexium.md) |
| 90 | Seasons mit angekündigtem Ende (Admin kündigt an, Hinweis im Spiel, Einfrieren und Archivieren zum Termin) ✅ (abgeschlossen 2026-12-12, Version 0.85.0) | [phase-90-season-end.md](phase-90-season-end.md) |
| 91 | Allianzen (gründen, einladen, verlassen, gegenseitig nicht angreifbar, Allianz-Kanal) ✅ (umgesetzt 2026-12-12, Version 0.85.0) | [phase-91-alliances.md](phase-91-alliances.md) |
| 92 | Spezialschiffe, Teil 1 (Forschung Sonderprojekte, Rahmen, Schattenkurier, Tiefenbohrschiff, Leitstern, Sprungkorvette, Nestschiff) ✅ (abgeschlossen 2026-12-12, Version 0.86.0) | [phase-92-special-ships.md](phase-92-special-ships.md) |
| 93 | Spezialschiffe, Teil 2 (Bergungsträger, Hortplünderer, Assimilator, Glutbomber, Abfangnetz; Rassen-Sperre fällt) ✅ (abgeschlossen 2026-12-12, Version 0.87.0) | [phase-93-special-ships-part-2.md](phase-93-special-ships-part-2.md) |
| 94 | Große Ansichten aufteilen (Berichte, Admin, Chat, Kampfrechner in Teilkomponenten; Wartung ohne Verhaltensänderung) ✅ (abgeschlossen 2026-12-12, Version 0.88.0, vorbereitet als 0.87.1) | [phase-94-split-views.md](phase-94-split-views.md) |
| 95 | Flaky Admin-Mobiltest und schnellere Unit-Tests (Wartung, nur Tests) ✅ (abgeschlossen 2026-12-12, Version 0.88.0, vorbereitet als 0.87.1) | [phase-95-test-stability.md](phase-95-test-stability.md) |
| 96 | Sicherungen gepackt ablegen (gzip je Datei, alte ungepackte Sets weiter lesbar) ✅ (umgesetzt 2026-12-12, Version 0.88.0) | [phase-96-compressed-backups.md](phase-96-compressed-backups.md) |
| 97 | Berichtsarchiv beendeter Seasons löschen (`season end`, `drop-reports`; Angriffsprotokoll bleibt) ✅ (umgesetzt 2026-12-12, Version 0.88.0) | [phase-97-season-report-cleanup.md](phase-97-season-report-cleanup.md) |
| 98 | Screenshots als WebP statt PNG (Repo wächst langsamer; Historie bleibt) ✅ (umgesetzt 2026-12-12, Version 0.88.0) | [phase-98-webp-screenshots.md](phase-98-webp-screenshots.md) |
| 99 | Nur aktive Sprache laden (Sprachen und Neuigkeiten als eigene Bündel bei Bedarf; nur Client) ✅ (umgesetzt 2026-12-12, Version 0.88.0) | [phase-99-lazy-locales.md](phase-99-lazy-locales.md) |
| 100 | Server-Einstellungen im Admin-Bereich (Tickdauer, Spielerzahl, KI je Rasse, Chat-Grenzen, Aufbewahrung, Sicherungen, Messpunkte zur Laufzeit) ✅ (umgesetzt 2026-12-12, Version 0.88.0) | [phase-100-server-settings.md](phase-100-server-settings.md) |

Laufende bzw. neue Phasen: Zeile in dieser Tabelle ergänzen (Status in der Phasen-Datei pflegen).

### Aktuelles Ziel: neue Season (Reset der Live-Runde)

Seit 2026-12-11 arbeiten wir auf eine neue Season hin: Die Live-Runde wird beendet, der Server zurückgesetzt und alle Imperien starten gleichzeitig neu. Was vor dem Reset erledigt sein soll (Reihenfolge = Priorität; Begründung: Daten gehen sonst verloren bzw. Regeländerungen wären mitten in einer Runde unfair):

1. [x] **Ergebnisse der aktuellen Runde sichern** → Phase 69, 0.69.0 (auf dem Server noch ausführen: nach dem Deploy `archive` + `races`, beim Reset `end`) (Season-Archiv: `seasons.db`, rohe `game.json`, Rassen-Auswertung als Vergleichswert, Chat/Protokoll archivierter Seasons nicht mehr löschen, `npm run season -- end` für den Reset).
2. [x] **KI-Expansion korrigieren** → Phase 72, 0.72.0 (Backlog B „KI greift seit Phase 63 kaum noch an …“): Die KI annektiert statt anzugreifen; mit gleichzeitigem Start zöge sie den Menschen früh davon. Per `npm run simulate` messen und einstellen.
3. [x] **Rassenboni in die Schiffswerte** (Backlog B, live #7/#21/#22) → Phase 75, 0.75.0 (alle Schiffswerte ×10, Boni eingerechnet): Spielregel, die zum Start einer Runde geändert werden sollten; gemeinsame Balancing-Phase mit Simulation. Erledigt in Phase 73 (0.73.0): **Teilerstattung beim Entlassen** (40 % des Grundpreises) und **Einrichtungen ohne Titanium** (wertneutral in Credits); in Phase 74 (0.74.0): **Zufallsrundung der Kampfverluste** statt Aufrunden beim Verlierer.
4. [ ] *Optional:* **Spielende in Minimalform** (Backlog A „Seasons bzw. Spielende“): Endzeitpunkt der Season ankündigen, beim Ende einfrieren und archivieren.
5. [x] **Admin-Ansicht eines Imperiums auf Unter-Reiter aufteilen** (Backlog C, Patch 0.69.1): erleichtert das Betreuen der neuen Runde.
6. [ ] *Optional:* **Gemeinsame Bau-Warteschlange** (Backlog A): ändert Spielstand und Protokoll; direkt vor einem Reset ohne Migration möglich, die Season wartet aber nicht darauf.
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
4. **Eigene Plan-Datei pro Phase:** Vor Beginn jeder Phase wird in `planning/` eine eigene Datei nach dem Schema `phase-<nr>-<kurzname>.md` angelegt mit zweistelliger Phasennummer (z. B. `phase-01-game-core.md`, `phase-24-accounts.md`). Sie enthält den detaillierten Plan der Phase (Scope, Entscheidungen, Arbeitspakete) und wird während der Umsetzung fortlaufend gepflegt: aktueller Stand, Statuslog (inkl. Typecheck-/Testergebnis), Implementierungsnotizen und offene Punkte. Diese `plan.md` verweist bei der jeweiligen Phase auf die Datei.