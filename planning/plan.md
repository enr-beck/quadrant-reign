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
- **Tests:** Vitest für `packages/game-core` (Tick-Berechnung, Rassenboni, Kampf, Spionage, Aktions-Validierung).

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
5. **Konstruktionshalle:** −2,5 % Schiffsbaukosten pro % der mit Konstruktionshallen bebauten Quadranten (max. −50 %).

### 3.4 Flotte & Spionage
- **Kampfschiffe:** Rassenabhängige Einheiten (z. B. Jäger/Abfangjäger/Kreuzer/Schlachtschiff) mit getrennten Werten für **Angriff**, **Verteidigung**, **Credits-Kosten**, **Titanium-Kosten** und **Bauzeit in Ticks**.
- **Spionageschiffe:** Einheiten mit **Spionageangriff** und **Spionageverteidigung** für:
  - *Aufklärung* (Ressourcen, Gebäude, Flottenstärke einsehen),
  - *Ressourcenraub* (Anteil an Credits/Titanium stehlen),
  - *Sabotage* (gegnerische Schiffe beschädigen/zerstören).

### 3.5 Forschung (Kern-Technologien)
- Basiskosten z. B. 150.000 Credits; jede abgeschlossene Forschung erhöht die Kosten verbleibender Forschungen.
- Erste Technologien:
  - Waffentechnologie (+4 % Angriff/Level)
  - Verteidigungsgürtel (+4 % Verteidigung/Level)
  - Verstärkte Schilde (−4 % Kampfverluste/Level)
  - Wirtschaftsentwicklung (+5 % Hafen-Einnahmen/Level)
  - Tiefenbohrer (+5 % Minen-Einnahmen/Level)
  - Modulare Werften (−1 Tick Schiffsbauzeit/Level)
  - Erweiterte Planetenkapazität (+1 Schiffskapazität pro Quadrant/Level)

### 3.6 Kampf-, Spionage- & Schutzregeln
- **Angriff:** Flottenbewegung über mehrere Ticks (verkürzt durch Rassenboni). Sieg, wenn Gesamtrangriff > Gesamtverteidigung (inkl. Gebäude-, Rassen- und Forschungsboni). Bei Sieg werden ein Anteil der gegnerischen Raumquadranten erobert und Verluste auf beiden Seiten berechnet.
- **Schutzregeln:** Anfängerschutz, Größen-/Punktekorridor (kein Angreifen deutlich kleinerer/größerer Imperien), optionaler Urlaubsmodus und Cooldown gegen Mehrfachangriffe.

---

## 4. Umsetzungsphasen (Schritt für Schritt)

### Phase 1: Projekt-Setup & `game-core` Fundament ✅ (abgeschlossen 2026-12-05)
> Detailplan & Stand: [phase-1-game-core.md](phase-1-game-core.md)

- Monorepo/Workspace einrichten (`packages/game-core`, `apps/web`, Vitest).
- Deterministischen PRNG (Seed im `GameState`) anlegen, damit Simulationen reproduzierbar sind.
- `types.ts` und `constants.ts` für Rassen, Gebäude, Schiffe, Forschungen und GameState implementieren.
- `validateAction()` und `applyAction()` für Quadrantenkauf, Gebäudebau, Schiffsbau und Forschung umsetzen.
- `advanceTick()` für Ressourcenproduktion, laufende Bau-/Forschungsaufträge und Event-Logs umsetzen.
- Unit-Tests für Produktion, Kostenmodifikatoren, Bauschleifen und Validierung schreiben.

### Phase 2: Kampf, Spionage & KI-Gegner ✅ (abgeschlossen 2026-12-05)
> Detailplan & Stand: [phase-2-combat-ai.md](phase-2-combat-ai.md)

- Flottenbewegungen (Anflug-Ticks), Kampfauflösung (`combat.ts`) und Spionageaktionen (`espionage.ts`) in `game-core` implementieren.
- Schutzmechaniken (Größenkorridor, Anfängerschutz, Angriffs-Cooldown) ergänzen.
- Einfache KI-Strategien (`ai.ts`) für 3–5 Computer-Imperien (Ausbau, Forschung, gelegentliche Spionage und Angriffe) bauen.
- Unit-Tests für Kampfformeln, Spionage-Wahrscheinlichkeiten und Schutzregeln schreiben.

### Phase 3: Spielbares Web-Frontend (`apps/web`) ✅ (abgeschlossen 2026-12-05)
> Detailplan & Stand: [phase-3-web-ui.md](phase-3-web-ui.md)

- Klassisches, übersichtliches Strategie-UI im Retro-Sci-Fi-Stil (dunkles Theme, klare Tabellen, kompakte Statusleiste).
- Ansichten:
  1. **Kommandozentrale / Übersicht** (Ressourcen, Einnahmen/Tick, laufende Bau-/Forschungsaufträge, Flottenbewegungen)
  2. **Quadranten & Einrichtungen** (Bebauungsübersicht, Bauen/Abreißen, Quadranten annektieren)
  3. **Werft & Flotte** (Kampf- und Spionageschiffe bauen, Kapazitätsanzeige)
  4. **Forschung** (Forschungsbaum mit aktuellen Kosten und Boni)
  5. **Galaxie / Gegner** (Liste der Imperien, Schutzstatus, Spionage- & Angriffsbefehle)
  6. **Berichte / Log** (Kampfberichte, Spionageberichte, Tick-Ereignisse)
- Steuerung: Manueller Button „Nächster Tick“ + optionaler Auto-Tick-Timer (z. B. 5s / 15s / 60s) + `localStorage`-Savegame + Reset/Neues Spiel.

### Phase 4: Backend & WebSockets (Multiplayer) ✅ (abgeschlossen 2026-12-05)
> Detailplan & Stand: [phase-4-multiplayer-server.md](phase-4-multiplayer-server.md)

- `apps/server` mit Node.js/Bun + TypeScript + `ws` aufsetzen.
- Gemeinsames Nachrichtenprotokoll (`ClientMessage` / `ServerEvent`) definieren.
- Server hält autoritativen `GameState`, führt `advanceTick()` zeitgesteuert aus, validiert eingehende `PlayerAction`s und pusht `TICK_UPDATE`- und Report-Events per WebSocket an verbundene Clients.
- Umgesetzt mit gefilterter Spielersicht (`PlayerView`) und Online-Modus im Web-Frontend.

### Phase 5: Mehrsprachigkeit & Themes ✅ (abgeschlossen 2026-12-05)
> Detailplan & Stand: [phase-5-i18n-themes.md](phase-5-i18n-themes.md)

- Deutsch und Englisch (Standard nach Browsersprache), umschaltbar.
- Vier Farbthemes: Retro-Sci-Fi Blau (Standard), Terminal Grün, Imperial Rot/Gold, Hell.
- Auswahl auf dem Startbildschirm und im Spiel, gespeichert im Browser.

### Phase 6: Absicherung des Online-Modus ✅ (abgeschlossen 2026-12-05)
> Detailplan & Stand: [phase-6-server-security.md](phase-6-server-security.md)

- Origin-Prüfung, Verbindungs- und Nachrichtenlimits, Beitrittslimit pro IP, Heartbeat.
- Tokens nur gehasht gespeichert; TLS direkt im Server oder hinter einem Reverse-Proxy.

---

## 5. Arbeitsregeln für Claude Code
1. **Keine UI-Abhängigkeiten in `packages/game-core`:** Jeder Regelcode muss rein über `GameState` und Tests prüfbar sein.
2. **Kleine, verifizierbare Schritte:** Nach jeder Teilfunktion Tests (`vitest`) und Typecheck (`tsc --noEmit`) ausführen.
3. **Konstanten & Balancing zentral halten:** Keine magischen Zahlen quer im Code verteilen, sondern in `constants.ts` pflegen.
4. **Erst MVP fertigstellen:** Keine vorzeitige Komplexität (kein Auth-System, keine Datenbank-Migrationen, kein WebSocket-Server) bevor Phase 1–3 lokal stabil spielbar sind.
5. **Eigene Plan-Datei pro Phase:** Vor Beginn jeder Phase wird in `planning/` eine eigene Datei nach dem Schema `phase-<nr>-<kurzname>.md` angelegt (z. B. `phase-1-game-core.md`). Sie enthält den detaillierten Plan der Phase (Scope, Entscheidungen, Arbeitspakete) und wird während der Umsetzung fortlaufend gepflegt: aktueller Stand, Statuslog (inkl. Typecheck-/Testergebnis), Implementierungsnotizen und offene Punkte. Diese `plan.md` verweist bei der jeweiligen Phase auf die Datei.