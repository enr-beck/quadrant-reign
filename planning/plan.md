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
| 1–141 | abgeschlossen bzw. verworfen, Index mit Links in [phases-done.md](phases-done.md#phasenindex-1141) | |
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
| 152 | Auffällige Anfragen am Server protokollieren ✅ (0.109.0) | [phase-152-suspicious-requests.md](phase-152-suspicious-requests.md) |
| 153 | Mehrere Welten mit eigener Tickzeit ✅ (0.110.0) | [phase-153-parallel-worlds.md](phase-153-parallel-worlds.md) |
| 155 | Kommandozentrale: Panels über mehrere Zeilen ✅ (0.110.0) | [phase-155-overview-panel-rows.md](phase-155-overview-panel-rows.md) |
| 156 | Kein Fehlalarm der Überwachung vor Weltöffnung ✅ (0.111.0) | [phase-156-monitor-before-opening.md](phase-156-monitor-before-opening.md) |
| 157 | Produktivwelten nur nach Freigabe deployen ✅ (0.111.0, Nachtrag 0.112.0) | [phase-157-stable-worlds.md](phase-157-stable-worlds.md) |
| 158 | Web-Push-Benachrichtigungen 🚧 (0.112.0) | [phase-158-web-push.md](phase-158-web-push.md) |
| 161 | Oberfläche im Rassen-Stil ✅ (0.112.1) | [phase-161-race-ui-style.md](phase-161-race-ui-style.md) |
| 162 | Winter- und Weihnachtseffekte ✅ (0.112.2, Geschenke 0.112.5) | [phase-162-winter-effects.md](phase-162-winter-effects.md) |
| 163 | Einstellungen in Unterseiten ✅ (0.112.3) | [phase-163-settings-subpages.md](phase-163-settings-subpages.md) |
| 164 | Chat-Optionen, Zifferntasten, Kontrast ✅ (0.112.5) | [phase-164-chat-keys-contrast.md](phase-164-chat-keys-contrast.md) |

Neue Phasen: Zeile mit kurzer Beschreibung (≤ ~60 Zeichen, Status, Version) ergänzen, Details in der Phasen-Datei. Ist die Tabelle länger als etwa 15 Zeilen, die ältesten Zeilen nach [phases-done.md](phases-done.md#phasenindex-1141) verschieben (Überschrift dort mitziehen).

### Aktuelles Ziel: neue Season (Reset der Live-Runde)

Vollständige Checkliste mit Begründungen: [season-reset.md](season-reset.md). Erledigt: Ergebnisse sichern (Ph. 69), KI-Expansion (Ph. 72), Rassenboni in Schiffswerten (Ph. 73–75), Admin-Unter-Reiter (0.69.1), gemeinsame Bau-Warteschlange (Ph. 126). Offen:

- *Optional:* Spielende in Minimalform (Backlog A „Seasons bzw. Spielende“)
- Vor dem Reset prüfen: Doku neu erzeugen und Fließtext prüfen, Archiv der Live-Runde (`archive`/`races`), Spielregeln für den Season-Start entscheiden, Beobachtungspunkte und Uptime-Monitor
- Reset durchführen: E2E grün, taggen und deployen, ankündigen, `npm run season -- end`, Dienst starten
- Nach dem Reset: Rassen-Auswertung wiederholen und mit der archivierten Runde vergleichen
