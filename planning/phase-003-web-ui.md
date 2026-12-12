# Phase 3: Spielbares Web-Frontend (`apps/web`)

> Lebendes Dokument: Plan, aktueller Stand und Implementierungsnotizen für Phase 3.
> Nach jedem abgeschlossenen Arbeitspaket (AP) aktualisieren: Checkliste, Statuslog, Notizen.
> Übergeordneter Fahrplan: [plan.md](plan.md) · Vorphasen: [phase-001-game-core.md](phase-001-game-core.md), [phase-002-combat-ai.md](phase-002-combat-ai.md) · Regeln: [../CLAUDE.md](../CLAUDE.md)

**Status:** ✅ Abgeschlossen (2026-12-05) – 132 Kern-Tests, 25 Web-Tests, 6 Browser-Tests (Playwright) grün; Typecheck und Build grün
**Aktuelles AP:** – (nächster Schritt: Balancing oder Phase 4 mit eigener Datei `phase-04-<kurzname>.md`)

---

## 1. Ziel & Scope

Aus dem Prototyp wird ein lokal spielbares Spiel: Der Spieler wählt Rasse und Gegnerzahl, baut, forscht, rüstet auf, spioniert und greift an, gegen 3–5 KI-Imperien. Der Spielstand überlebt einen Seiten-Reload.

**In Phase 3:**
- Retro-Sci-Fi-UI: dunkles Theme, klare Tabellen, kompakte Statusleiste
- Ansichten: Kommandozentrale, Quadranten & Einrichtungen, Werft & Flotte, Forschung, Galaxie / Gegner, Berichte
- Steuerung: „Nächster Tick“, Auto-Tick (aus / 5 s / 15 s / 60 s), `localStorage`-Savegame, Neues Spiel mit Rassenwahl
- Jede Aktion läuft über `validateAction`; gesperrte Buttons zeigen den Grund

**Explizit NICHT in Phase 3:**
- 2D-Sektorkarte (optional laut plan.md → später)
- Server, Multiplayer, Accounts (→ Phase 4)
- Balancing-Überarbeitung (eigenes Thema, siehe Phase 2, Abschnitt 5.5)

---

## 2. Entscheidungen

| # | Entscheidung | Begründung |
|---|---|---|
| E1 | Ereignis-Log wird **pro Imperium** gekappt statt global | Mit KI-Gegnern (~10 Ereignisse/Tick) wären Spielerberichte nach ~20 Ticks verloren |
| E2 | Keine Router-Bibliothek; Ansichten über Tab-State | 6 Ansichten, kein Deep-Linking nötig; weniger Abhängigkeiten |
| E3 | Spiellogik nur über game-core: Kosten, Kapazität, Gültigkeit kommen aus `modifiers`/`validateAction` | CLAUDE.md: keine Regeln oder Formeln im Frontend |
| E4 | Ein Hook `useGame` kapselt State, Aktionen, Zugablauf, Auto-Tick und Speichern | Ansichten bleiben reine Darstellung |
| E5 | Savegame mit `STATE_VERSION`; nicht passende Stände werden verworfen (mit Hinweis) | Kein Migrationscode im MVP |
| E6 | Gegnerinformationen nur aus öffentlichen Daten (Name, Rasse, Punkte, Schutz) und dem **letzten eigenen Aufklärungsbericht** | Fairness; Spionage bekommt einen Zweck |
| E7 | Verteidigungsschätzung im Angriffsdialog = `getDefensePower` angewendet auf den Aufklärungsbericht | Wiederverwendung der Kernformel statt eigener Rechnung im Frontend |
| E8 | Übersetzung von `REASONS` und Ereignistexten in einer Datei `text.ts` | Texte sind Darstellung, keine Spielregeln |
| E9 | Web-Tests mit Vitest nur für reine Funktionen (Speichern/Laden, Texte) | Kein DOM-Testsetup nötig; Logik liegt ohnehin im Kern |
| E10 | Aufträge gleichen Typs mit gleicher Restlaufzeit werden **im Kern** zusammengefasst, nicht nur in der Anzeige | Sie werden ohnehin im selben Tick fertig; hält die Warteschlange im Spielstand klein. Greift bei Schiffen auch über Ticks hinweg (Modulare Werften verkürzen neue Aufträge) |

---

## 3. Arbeitspakete

- [x] **AP1 – Ereignis-Log pro Imperium (game-core)**
  `appendEvents` kappt je Imperium auf `MAX_EVENTS_PER_EMPIRE`. Tests anpassen/ergänzen.

- [x] **AP2 – Grundgerüst Web**
  Ordnerstruktur, `useGame`-Hook (State, `dispatch` mit Validierung, `nextTurn`, Auto-Tick), `persistence.ts`, `text.ts`, Layout mit Statusleiste und Tabs, Theme. Vitest für `apps/web`.

- [x] **AP3 – Neues Spiel & Kommandozentrale**
  Startbildschirm (Name, Rasse mit Boni, Anzahl Gegner, Seed optional); Übersicht mit Ressourcen, Einnahmen, Aufträgen, Flotten.

- [x] **AP4 – Quadranten & Einrichtungen**
  Bebauung, Bauen/Abreißen mit Kosten und Sperrgrund, Annexion mit Kostenvorschau.

- [x] **AP5 – Werft & Flotte, Forschung**
  Schiffstabelle der eigenen Rasse mit Werten, Kosten, Bauzeit; Kapazitätsanzeige; Forschungsliste mit Level, Kosten, Wirkung, laufender Forschung.

- [x] **AP6 – Galaxie / Gegner & Berichte**
  Imperienliste mit Schutzstatus und Cooldown; Spionage- und Angriffsdialog; Berichte mit Filter und Details zu Kampf und Spionage.

- [x] **AP8 – Browser-Tests (Playwright)**
  E2E-Tests der Kernabläufe im echten Chromium, Sichtprüfung aller Ansichten per Screenshot.

- [x] **AP7 – Abschluss**
  Gesamtcheck (Typecheck, Tests, Build), Doku aktualisieren, `plan.md` markieren.

**Pflicht nach jedem AP:** `npm run typecheck` + `npm test` (+ `npm run build -w apps/web` ab AP2) → Ergebnis ins Statuslog.

---

## 4. Statuslog

| Datum | AP | Was | Typecheck | Tests |
|---|---|---|---|---|
| 2026-12-05 | – | Phase-3-Plan erstellt | – | – |
| 2026-12-05 | AP1 | `appendEvents` kappt je Imperium (`MAX_EVENTS_PER_EMPIRE` = 100), `getEmpireEvents` | ✅ | ✅ 132/132 |
| 2026-12-05 | AP2 | `persistence.ts`, `setup.ts`, `text.ts`, `useGame`, UI-Bausteine, Statusleiste, Theme, Vitest für Web | ✅ | ✅ Web 13/13 |
| 2026-12-05 | AP3–AP6 | Ansichten: Neues Spiel, Kommandozentrale, Quadranten, Werft, Forschung, Galaxie (Spionage-/Angriffsdialog), Berichte; `intel.ts` | ✅ | ✅ Web 16/16 |
| 2026-12-05 | AP7 | Render-Smoke-Tests aller Ansichten mit Spielstand mitten in der Partie; Dev-Server liefert App aus; Build 276 kB (84 kB gzip) | ✅ | ✅ 132 + 25 |
| 2026-12-05 | AP8 | Playwright + Chromium; 6 E2E-Tests (Bauen, Sperrgründe, Reload-Persistenz, Auto-Tick, Neues Spiel, Spionage → Angriff → Kampfbericht); Sichtprüfung per Screenshots → 2 Darstellungsfehler behoben | ✅ | ✅ 132 + 25 + 6 E2E |
| 2026-12-05 | Nacharbeit | Feedback aus Spieltest: Aufträge desselben Typs mit gleicher Restlaufzeit werden beim Einreihen zusammengefasst (`enqueue` in `actions.ts`, Gebäude und Schiffe) | ✅ | ✅ 135 + 25 + 7 E2E |
| 2026-12-05 | Nacharbeit | Button „Max“ neben den Anzahlfeldern (Gebäude, Schiffe, Quadranten): `getMaxCount` in `game-core/maxCount.ts` sucht die größte Anzahl über die Validierung (keine eigene Formel, gleiches Ergebnis für Spielstand und Spielersicht); Komponente `CountInput` | ✅ | ✅ 193 + 46 + 70, 16 E2E |
| 2026-12-05 | Nacharbeit | Neue Ansicht „Rangliste“ (Tab nach Galaxie): alle Imperien nach Punkten, gemeinsame Plätze bei Gleichstand, Rückstand zum Vorplatzierten, eigenes Imperium hervorgehoben; `getRanking` in `game-core/ranking.ts` (nur öffentliche Daten → gleich in Einzelspieler und Online) | ✅ | ✅ 198 + 46 + 74, 17 E2E |
| 2026-12-05 | Nacharbeit | Galaxie als Zielauswahl geschärft (Abgrenzung zur Rangliste): oben „Erreichbare Ziele“ (Spionage erlaubt, nach Punkten sortiert, mit Aktionen) samt eigenem Punktebereich, darunter „Derzeit nicht erreichbar“ mit Grund und ohne Aktionen; Hinweis bei eigenem Anfängerschutz. `getScoreCorridor` im Kern als einzige Quelle der Korridorgrenzen | ✅ | ✅ 199 + 46 + 76, 17 E2E |
| 2026-12-05 | Nacharbeit | Smartphone-Ansicht: Playwright-Projekt `mobile` (Pixel 7, 412 und 360 px) prüft alle Ansichten auf seitliches Scrollen, überlappenden Inhalt und Tippgröße ≥ 40 px, plus Spielablauf nur mit Tippen. Behoben: Überlauf der Kommandozentrale (`.grid.two`), Datentabellen unter 720 px als Karten (`data-label`), Tabs als wischbare Zeile, Kopfbereich untereinander, größere Bedienelemente auf Touch-Geräten. Dabei gefunden: Rangliste wertet jetzt gerundete Punkte (`getRankingPoints`), sonst ergaben gleich angezeigte Punkte verschiedene Plätze mit „−0“ Rückstand | ✅ | ✅ 200 + 46 + 76, 17 + 5 E2E |
| 2026-12-05 | Nacharbeit | iPhone: Playwright-Projekt `iphone` (WebKit, iPhone-13-Profil, 390 und 375 px) mit denselben Smartphone-Tests; neue Prüfungen auf Eingabefelder unter 16 px Schrift (iOS-Safari zoomt sonst beim Antippen) und auf Auswahlfelder im Safari-eigenen Stil. Behoben: Felder auf Touch-Geräten 16 px, Auswahlfelder mit `appearance: none` und Pfeil in Theme-Farbe, keine Pfeiltasten in Zahlenfeldern auf Touch-Geräten. Grenze: WebKit unter Windows ist kein echtes iOS-Safari | ✅ | ✅ 200 + 46 + 76, 17 Desktop + 10 Smartphone E2E |

---

## 5. Implementierungsnotizen

### 5.1 Zielstruktur `apps/web/src`
```
main.tsx  App.tsx  styles.css
game/
  useGame.ts        # State, dispatch, nextTurn, Auto-Tick, Speichern
  persistence.ts    # localStorage laden/speichern mit Versionsprüfung
  text.ts           # Ablehnungsgründe, Ereignistexte, Zahlenformat
components/         # StatusBar, Tabs, CostLabel, ActionButton …
views/              # NewGame, Overview, Quadrants, Shipyard, Research, Galaxy, Reports
```

### 5.2 Zugablauf
„Nächster Tick“ bzw. Auto-Tick → `advanceTick(runAiTurns(state))` → speichern. Spieleraktionen wirken sofort (`applyAction`) und werden ebenfalls gespeichert.

---

### 5.3 Ist-Stand der Dateien
- `game/persistence.ts`: Speichern/Laden (`quadrant-reign.save`), Versionsprüfung gegen `STATE_VERSION`, Auto-Tick-Einstellung im Spielstand
- `game/setup.ts`: `buildPlayers` (Gegner reihum mit den anderen Rassen), `createSession` (3–5 Gegner)
- `game/useGame.ts`: `check`/`dispatch` (immer `validateAction` zuerst), `nextTurn`, Auto-Tick per `setInterval`, Speichern per `useEffect`; `sessionRef` verhindert veraltete Prüfungen in Event-Handlern
- `game/intel.ts`: letzter eigener Aufklärungsbericht; Schätzung von Verteidigung/Spionageabwehr über die Kernformeln auf Basis des Berichts
- `game/text.ts`: alle Texte (Gründe, Ereignisse, Rassenboni, KI-Namen, Zahlenformat)
- `components/ui.tsx`: `Panel`, `ActionButton` (gesperrt mit Grund als Tooltip), `NumberInput`, `Cost`, `Meter`
- Hinweistexte (Korridor, Zufallsschwankung, Flugzeit) lesen die Werte aus den Kern-Konstanten

### 5.4 Verifikation
- `test/render.test.tsx`: rendert alle Ansichten per `react-dom/server` mit einem echten Spielstand und prüft auf `undefined`/`NaN` im Markup (schnell, Teil von `npm test`)
- **Browser-Tests:** `npm run e2e` (Playwright, Chromium) startet Vite auf Port 5180 und prüft: Bauen inkl. Kosten und Fertigstellung, gesperrte Aktionen mit Grund, Reload-Persistenz, Auto-Tick (mit `page.clock`), Neues Spiel, Spionage → Angriff → Kampfbericht
- Die E2E-Tests legen Screenshots in `apps/web/e2e-screenshots/` ab (gitignored) – für Sichtprüfungen mit dem Read-Werkzeug
- Gefunden und behoben bei der Sichtprüfung: versetzte Tabellenlinien in der Button-Spalte (`display: flex` auf `<td>`), „+0 %“/„−0 %“ im Wirkungstext
- `npm run e2e` ist bewusst nicht Teil von `npm test` (braucht Browser und Dev-Server, ~8 s)
- Installationshinweis: `npm install -D -w apps/web <paket>` bricht hier mit einem npm-Fehler ab (`arborist`, „reading 'location'“) → Paket direkt in `package.json` eintragen und `npm install` im Wurzelverzeichnis ausführen

## 6. Offene Punkte / Für spätere Phasen vorgemerkt
- 2D-Sektorkarte
- Balancing (siehe Phase 2, Abschnitt 5.5)
