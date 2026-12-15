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
| 1–125 | abgeschlossen bzw. verworfen, Index mit Links in [phases-done.md](phases-done.md#phasenindex-1125) | |
| 126 | Gemeinsame Bau-Warteschlange ✅ (0.96.0) | [phase-126-shared-queue.md](phase-126-shared-queue.md) |
| 127 | KI-Allianzen (nur KI unter sich) ✅ (0.96.0) | [phase-127-ai-alliances.md](phase-127-ai-alliances.md) |
| 128 | Flotten im Aufklärungsbericht, Warnung „Flotte im Anflug“ ✅ (0.97.0) | [phase-128-recon-fleets-threat-warning.md](phase-128-recon-fleets-threat-warning.md) |
| 129 | Season-Startdatum, Archiv der Simulationsläufe ✅ (0.98.0) | [phase-129-season-start-sim-archive.md](phase-129-season-start-sim-archive.md) |
| 130 | `simulate`: Punkte und Vorräte im Zeitverlauf ✅ (0.98.0) | [phase-130-sim-score-stock-progress.md](phase-130-sim-score-stock-progress.md) |
| 131 | `simulate`: Zusammensetzung und Späteinsteiger ✅ (0.98.0) | [phase-131-sim-composition-late-joiners.md](phase-131-sim-composition-late-joiners.md) |
| 132 | `simulate`: Was-wäre-wenn mit `--set`, `--ab` ✅ (0.98.0) | [phase-132-sim-what-if-set.md](phase-132-sim-what-if-set.md) |
| 133 | Mehrere KI-Strategien je Rasse ✅ (0.98.0) | [phase-133-ai-strategies.md](phase-133-ai-strategies.md) |
| 134 | Allianz-Bewerbungen und Mitgliederübersicht ✅ (0.98.0) | [phase-134-alliance-applications.md](phase-134-alliance-applications.md) |
| 135 | Spionagerechner, heimkehrende Flotten im Kampfrechner ✅ (0.98.0) | [phase-135-spy-calculator-returning-fleets.md](phase-135-spy-calculator-returning-fleets.md) |
| 136 | Rückruf macht die Folgen des Starts rückgängig ✅ (0.98.0) | [phase-136-recall-undoes-launch.md](phase-136-recall-undoes-launch.md) |
| 137 | Ungelesene Rückmeldungen nach CLI-Änderungen aktualisieren ✅ (0.99.0) | [phase-137-feedback-unread-sync.md](phase-137-feedback-unread-sync.md) |

Neue Phasen: Zeile mit kurzer Beschreibung (≤ ~60 Zeichen, Status, Version) ergänzen, Details in der Phasen-Datei. Ist die Tabelle länger als etwa 15 Zeilen, die ältesten Zeilen nach [phases-done.md](phases-done.md#phasenindex-1125) verschieben (Überschrift dort mitziehen).

### Aktuelles Ziel: neue Season (Reset der Live-Runde)

Vollständige Checkliste mit Begründungen: [season-reset.md](season-reset.md). Erledigt: Ergebnisse sichern (Ph. 69), KI-Expansion (Ph. 72), Rassenboni in Schiffswerten (Ph. 73–75), Admin-Unter-Reiter (0.69.1), gemeinsame Bau-Warteschlange (Ph. 126). Offen:

- *Optional:* Spielende in Minimalform (Backlog A „Seasons bzw. Spielende“)
- Vor dem Reset prüfen: Doku neu erzeugen und Fließtext prüfen, Archiv der Live-Runde (`archive`/`races`), Spielregeln für den Season-Start entscheiden, Beobachtungspunkte und Uptime-Monitor
- Reset durchführen: E2E grün, taggen und deployen, ankündigen, `npm run season -- end`, Dienst starten
- Nach dem Reset: Rassen-Auswertung wiederholen und mit der archivierten Runde vergleichen
