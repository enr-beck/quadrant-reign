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

## 3. Spielmechanik

Aktuelle Regeln und Werte (Rassen, Ressourcen, Einrichtungen, Schiffe, Forschung, Kampf, Spionage, Schutzregeln) stehen in der Spielanleitung [docs/gameplay.de.md](../docs/gameplay.de.md) (englisch: [gameplay.md](../docs/gameplay.md)); die Tabellen dort erzeugt `npm run docs` aus den Konstanten in `packages/game-core/src/constants/`. Die Zahlen selbst gehören nur in diese Konstanten.

---

## 4. Umsetzungsphasen

> Token-sparend aufgeteilt: hier nur der Index. Die ausführlichen Abschnitte der abgeschlossenen Phasen stehen in [phases-done.md](phases-done.md), der Premium-Plan in [premium.md](premium.md), das Ideen-Backlog (nur offene Punkte) in [backlog.md](backlog.md). Details und Stand jeder Phase in `phase-<nr>-<kurzname>.md` (Nummer dreistellig, z. B. `phase-101-…`).

| Nr | Phase | Detailplan |
|---|---|---|
| 1–131 | abgeschlossen bzw. verworfen, Index mit Links in [phases-done.md](phases-done.md#phasenindex-1131) | |
| 132 | `simulate`: Was-wäre-wenn mit `--set`, `--ab` ✅ (0.98.0) | [phase-132-sim-what-if-set.md](phase-132-sim-what-if-set.md) |
| 133 | Mehrere KI-Strategien je Rasse ✅ (0.98.0) | [phase-133-ai-strategies.md](phase-133-ai-strategies.md) |
| 134 | Allianz-Bewerbungen und Mitgliederübersicht ✅ (0.98.0) | [phase-134-alliance-applications.md](phase-134-alliance-applications.md) |
| 135 | Spionagerechner, heimkehrende Flotten im Kampfrechner ✅ (0.98.0) | [phase-135-spy-calculator-returning-fleets.md](phase-135-spy-calculator-returning-fleets.md) |
| 136 | Rückruf macht die Folgen des Starts rückgängig ✅ (0.98.0) | [phase-136-recall-undoes-launch.md](phase-136-recall-undoes-launch.md) |
| 137 | Ungelesene Rückmeldungen nach CLI-Änderungen aktualisieren ✅ (0.99.0) | [phase-137-feedback-unread-sync.md](phase-137-feedback-unread-sync.md) |
| 138 | Datenschutz, Impressum, Web-Client auf Hetzner ✅ (0.100.0) | [phase-138-privacy-imprint.md](phase-138-privacy-imprint.md) |
| 139 | Flotten-Rücklage der KI ✅ (0.101.0) | [phase-139-ai-home-fleet-reserve.md](phase-139-ai-home-fleet-reserve.md) |
| 140 | Schattenkurier: Beute je Kurier und KI-Einsatz ✅ (0.102.0) | [phase-140-shadow-courier.md](phase-140-shadow-courier.md) |
| 141 | Sechs weitere Sprachen (fr, es, pl, pt, tr, ru) ✅ (0.103.0) | [phase-141-more-languages.md](phase-141-more-languages.md) |
| 142 | KI stellt überbotene Marktangebote neu ein ✅ (0.103.0) | [phase-142-ai-market-requote.md](phase-142-ai-market-requote.md) |
| 143 | KI-Aufbauphase im Anfängerschutz ✅ (0.103.0) | [phase-143-ai-buildup.md](phase-143-ai-buildup.md) |
| 144 | KI-Wiederaufbau-Plan und Aufklärung zum Angriff ✅ (0.104.0) | [phase-144-ai-rebuild-plan.md](phase-144-ai-rebuild-plan.md) |
| 145 | Meisterstufen für Ebene-3-Forschung (Nexium-Senke), Forschungsbaum: Wirkung und fehlende Voraussetzungen ✅ (0.105.0) | [phase-145-master-levels.md](phase-145-master-levels.md) |
| 146 | Ausbaustufen von Einrichtungen: Verdichtung und Docks ✅ (0.106.0) | [phase-146-building-upgrades.md](phase-146-building-upgrades.md) |
| 147 | Konto in der Admin-Ansicht, Rasse in der Mitgliederliste ✅ (0.107.0) | [phase-147-admin-accounts.md](phase-147-admin-accounts.md) |
| 148 | Berichte-Kanal der Allianz ✅ (0.107.0) | [phase-148-alliance-reports-channel.md](phase-148-alliance-reports-channel.md) |
| 149 | KI reagiert auf enteilende Rivalen ✅ (0.108.0) | [phase-149-ai-pursuit.md](phase-149-ai-pursuit.md) |
| 150 | Spionageverluste nach Kräfteverhältnis ✅ (0.108.0) | [phase-150-spy-loss-ratio.md](phase-150-spy-loss-ratio.md) |
| 151 | Nur ein Ausbau gleichzeitig ✅ (0.108.0) | [phase-151-single-upgrade.md](phase-151-single-upgrade.md) |

Neue Phasen: Zeile mit kurzer Beschreibung (≤ ~60 Zeichen, Status, Version) ergänzen, Details in der Phasen-Datei. Ist die Tabelle länger als etwa 15 Zeilen, die ältesten Zeilen nach [phases-done.md](phases-done.md#phasenindex-1131) verschieben (Überschrift dort mitziehen).

### Aktuelles Ziel: neue Season (Reset der Live-Runde)

Vollständige Checkliste mit Begründungen: [season-reset.md](season-reset.md). Erledigt: Ergebnisse sichern (Ph. 69), KI-Expansion (Ph. 72), Rassenboni in Schiffswerten (Ph. 73–75), Admin-Unter-Reiter (0.69.1), gemeinsame Bau-Warteschlange (Ph. 126). Offen:

- *Optional:* Spielende in Minimalform (Backlog A „Seasons bzw. Spielende“)
- Vor dem Reset prüfen: Doku neu erzeugen und Fließtext prüfen, Archiv der Live-Runde (`archive`/`races`), Spielregeln für den Season-Start entscheiden, Beobachtungspunkte und Uptime-Monitor
- Reset durchführen: E2E grün, taggen und deployen, ankündigen, `npm run season -- end`, Dienst starten
- Nach dem Reset: Rassen-Auswertung wiederholen und mit der archivierten Runde vergleichen
