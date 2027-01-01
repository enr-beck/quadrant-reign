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
| 1–153 | abgeschlossen bzw. verworfen, Index mit Links in [phases-done.md](phases-done.md#phasenindex-1153) | |
| 155 | Kommandozentrale: Panels über mehrere Zeilen ✅ (0.110.0) | [phase-155-overview-panel-rows.md](phase-155-overview-panel-rows.md) |
| 156 | Kein Fehlalarm der Überwachung vor Weltöffnung ✅ (0.111.0) | [phase-156-monitor-before-opening.md](phase-156-monitor-before-opening.md) |
| 157 | Produktivwelten nur nach Freigabe deployen ✅ (0.111.0, Nachtrag 0.112.0) | [phase-157-stable-worlds.md](phase-157-stable-worlds.md) |
| 158 | Web-Push-Benachrichtigungen 🚧 (0.112.0) | [phase-158-web-push.md](phase-158-web-push.md) |
| 161 | Oberfläche im Rassen-Stil ✅ (0.112.1) | [phase-161-race-ui-style.md](phase-161-race-ui-style.md) |
| 162 | Winter- und Weihnachtseffekte ✅ (0.112.2, Geschenke 0.112.5) | [phase-162-winter-effects.md](phase-162-winter-effects.md) |
| 163 | Einstellungen in Unterseiten ✅ (0.112.3) | [phase-163-settings-subpages.md](phase-163-settings-subpages.md) |
| 164 | Chat-Optionen, Zifferntasten, Kontrast ✅ (0.112.5) | [phase-164-chat-keys-contrast.md](phase-164-chat-keys-contrast.md) |
| 165 | Weltauswahl unter / und eigene Oberfläche je Welt ✅ (0.113.0) | [phase-165-world-web.md](phase-165-world-web.md) |
| 166 | Stabilität: Marktpreis, Season-Wechsel, Fehler, Spielstand ✅ (0.113.0) | [phase-166-review-fixes.md](phase-166-review-fixes.md) |
| 167 | Konten, Zufall, Last und Fehleranzeige ✅ (0.113.0) | [phase-167-review-fixes-2.md](phase-167-review-fixes-2.md) |
| 168 | Kleinere Review-Funde: Gründer, Deploy, Backups, Kontrast ✅ (0.113.0) | [phase-168-review-small-fixes.md](phase-168-review-small-fixes.md) |
| 169 | Verstecke in der Oberfläche und Sammelalbum ✅ (0.113.1) | [phase-169-easter-eggs.md](phase-169-easter-eggs.md) |
| 170 | Achievements am Konto, Ansicht „Erfolge“ ✅ (0.114.0) | [phase-170-achievements.md](phase-170-achievements.md) |
| 171 | Lizenzseite für die ausgelieferten Bibliotheken ✅ (0.114.0) | [phase-171-license-notice.md](phase-171-license-notice.md) |
| 172 | Eigene Adresse quadrant-reign.softcapgames.com 🚧 (0.114.1) | [phase-172-own-domain.md](phase-172-own-domain.md) |
| 173 | Seite auf softcapgames.com: Rassen und Prüfung ✅ | [phase-173-website-races.md](phase-173-website-races.md) |
| 174 | Erinnerung an die Website-Texte im Pull Request 🚧 | [phase-174-website-texts-check.md](phase-174-website-texts-check.md) |
| 175 | Welt-Eröffnung ohne Datum: „Termin folgt“ ✅ (0.115.0) | [phase-175-opening-date-tba.md](phase-175-opening-date-tba.md) |
| 176 | Hellerer Stil: Startbildschirm, Rassenwahl, Ansichten im Spiel, Website ✅ (0.116.0, 0.116.1) | [phase-176-bright-look.md](phase-176-bright-look.md) |

Neue Phasen: Zeile mit kurzer Beschreibung (≤ ~60 Zeichen, Status, Version) ergänzen, Details in der Phasen-Datei. Ist die Tabelle länger als etwa 15 Zeilen, die ältesten Zeilen nach [phases-done.md](phases-done.md#phasenindex-1153) verschieben (Überschrift dort mitziehen).

### Aktuelles Ziel: neue Season (Reset der Live-Runde)

Vollständige Checkliste mit Begründungen: [season-reset.md](season-reset.md). Erledigt: Ergebnisse sichern (Ph. 69), KI-Expansion (Ph. 72), Rassenboni in Schiffswerten (Ph. 73–75), Admin-Unter-Reiter (0.69.1), gemeinsame Bau-Warteschlange (Ph. 126). Offen:

- *Optional:* Spielende in Minimalform (Backlog A „Seasons bzw. Spielende“)
- Vor dem Reset prüfen: Doku neu erzeugen und Fließtext prüfen, Archiv der Live-Runde (`archive`/`races`), Spielregeln für den Season-Start entscheiden, Beobachtungspunkte und Uptime-Monitor
- Reset durchführen: E2E grün, taggen und deployen, ankündigen, `npm run season -- end`, Dienst starten
- Nach dem Reset: Rassen-Auswertung wiederholen und mit der archivierten Runde vergleichen
