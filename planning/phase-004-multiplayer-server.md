# Phase 4: Backend & WebSockets (Multiplayer)

> Lebendes Dokument: Plan, aktueller Stand und Implementierungsnotizen für Phase 4.
> Nach jedem abgeschlossenen Arbeitspaket (AP) aktualisieren: Checkliste, Statuslog, Notizen.
> Übergeordneter Fahrplan: [plan.md](plan.md) · Vorphasen: [phase-001-game-core.md](phase-001-game-core.md), [phase-002-combat-ai.md](phase-002-combat-ai.md), [phase-003-web-ui.md](phase-003-web-ui.md) · Regeln: [../CLAUDE.md](../CLAUDE.md)

**Status:** ✅ Abgeschlossen (2026-12-05) – 183 Kern-, 23 Server-, 45 Web-Tests, 10 Browser-Tests (Playwright) grün; Typecheck und Build grün
**Aktuelles AP:** – (nächster Schritt: Balancing, offene Punkte unten)

---

## 1. Ziel & Scope

Ein Server hält eine gemeinsame, dauerhaft laufende Partie. Mehrere Menschen treten per Browser bei, spielen gegeneinander und gegen KI-Imperien. Der Server ist die einzige Instanz, die den Spielstand ändert. Der Einzelspielermodus aus Phase 3 bleibt unverändert spielbar.

**In Phase 4:**
- `apps/server`: Node.js + TypeScript + `ws`, ausgeführt mit `tsx`
- Gemeinsames Nachrichtenprotokoll (`ClientMessage` / `ServerMessage`) in `game-core`, inkl. Prüfung eingehender Nachrichten
- Server hält den autoritativen `GameState`, führt `advanceTick(runAiTurns(state))` im festen Takt aus, prüft jede `PlayerAction` mit `validateAction`, schickt Spielständen und Berichte per WebSocket
- **Gefilterte Spielersicht:** Jeder Client bekommt nur sein eigenes Imperium, öffentliche Daten der anderen und seine eigenen Berichte
- Beitritt in eine laufende Partie, Wiederverbinden über ein Token (Reload, Verbindungsabbruch)
- Persistenz als JSON-Datei (Server-Neustart setzt die Partie fort)
- Web: Online-Modus (beitreten, spielen, Countdown bis zum nächsten Tick, Wiederverbinden, verlassen)

**Explizit NICHT in Phase 4:**
- Accounts, Passwörter, Lobby mit mehreren Partien (eine Partie pro Server)
- Datenbank, Migrationen (JSON-Datei reicht)
- Rate-Limiting, Origin-Prüfung, TLS (für ein öffentliches Deployment nötig → offene Punkte)
- Balancing

---

## 2. Entscheidungen

| # | Entscheidung | Begründung |
|---|---|---|
| E1 | Web bekommt in Phase 4 einen Online-Modus (Vorgabe des Nutzers) | Am Ende der Phase ist Multiplayer wirklich spielbar und per Browser-Test prüfbar |
| E2 | Server schickt eine gefilterte **`PlayerView`** statt des ganzen `GameState` (Vorgabe des Nutzers) | Gegnerische Ressourcen und Flotten sind nicht über die Entwicklerkonsole auslesbar |
| E3 | `PlayerView` und `getPlayerView` liegen in `game-core`; das Web arbeitet **in beiden Modi** nur noch mit der `PlayerView` | Ansichten haben genau eine Datenquelle; im Einzelspielermodus wird die Sicht lokal aus dem vollen Stand berechnet |
| E4 | Öffentliche Daten eines Imperiums: ID, Name, Rasse, KI-Flag, **Punkte**, Anfängerschutz | Punkte und Schutz braucht jeder Spieler für Größenkorridor und Schutzregeln; Punkte waren schon in Phase 3 öffentlich |
| E5 | Validierung läuft über einen gemeinsamen Kontext (eigenes Imperium vollständig + öffentliche Ziele); `validateAction` (voller Stand) und `validateActionInView` (Spielersicht) nutzen denselben Code | Der Client kann Buttons korrekt sperren, ohne Regeln doppelt zu implementieren; der Server prüft trotzdem selbst |
| E6 | Protokoll (Typen + `parseClientMessage`) liegt in `game-core/src/protocol.ts` | Reine Typen und Strukturprüfung, keine Netzwerkbibliothek; Server und Web importieren dasselbe |
| E7 | Server übernimmt `empireId` einer Aktion aus der Verbindung, nicht aus der Nachricht | Kein Handeln im Namen anderer Spieler |
| E8 | Eingehende Aktionen werden feldweise geprüft und neu aufgebaut (`parseClientMessage`), bevor `validateAction` sie sieht | `validateAction` erwartet korrekte Typen (z. B. `ships` als Objekt); unbekannte Felder fallen weg |
| E9 | Beitritt legt ein neues Imperium an (`addEmpire`), Anfängerschutz ab dem aktuellen Tick | Partie läuft dauerhaft; Spätstarter sind 48 Ticks geschützt |
| E10 | Wiederverbinden über ein zufälliges Token, das der Client in `localStorage` speichert | Ohne Account-System; Token ist nur dem Spieler bekannt |
| E11 | Nach jeder angewandten Aktion bekommen **alle** verbundenen Spieler eine neue Sicht | Spionage wirkt sofort auch beim Ziel; bei wenigen Spielern unkritisch |
| E12 | Berichte stecken in `view.events`; eigene Nachrichten nur für Tick (`TICK_UPDATE`) und Aktionsergebnis | Eine Quelle für Berichte; der Client erkennt neue Berichte an der Event-ID |
| E13 | Server läuft mit `tsx` statt Build-Schritt | `game-core` exportiert TS-Quellen ohne Dateiendungen in Imports; `tsx` löst das wie Vite |
| E14 | Server tickt auch ohne verbundene Spieler weiter | Dauerhafte Welt wie bei klassischen Browsergames; KI spielt weiter |

---

## 3. Arbeitspakete

- [x] **AP1 – Spielersicht & Validierungskontext (game-core)**
  `PublicEmpire`, `PlayerView`, `getPlayerView`; Validierung über Kontext, `validateActionInView`, `checkCanAttackInView`/`checkCanSpyInView`; `addEmpire`. Tests.

- [x] **AP2 – Nachrichtenprotokoll (game-core)**
  `PROTOCOL_VERSION`, `ClientMessage`, `ServerMessage`, `parseClientMessage` mit feldweiser Prüfung aller Aktionen. Tests.

- [x] **AP3 – Spielraum & Persistenz (apps/server)**
  Workspace anlegen; `GameRoom` ohne Netzwerk (Beitritt, Wiederverbinden, Aktionen, Tick, Sichten); Speichern/Laden als JSON-Datei. Tests.

- [x] **AP4 – WebSocket-Server**
  `ws`-Transport, Tick-Timer, Broadcast, Konfiguration über Umgebungsvariablen, `npm run server`. Integrationstest mit echten Verbindungen.

- [x] **AP5 – Web auf `PlayerView` umstellen**
  `GameApi` liefert `view`; alle Ansichten, `intel.ts`, `text.ts` arbeiten mit der Sicht. Einzelspielermodus unverändert, alle bestehenden Tests und E2E grün.

- [x] **AP6 – Online-Modus im Web**
  Verbindung (`useOnlineGame`), Beitrittsformular, Countdown, Verbindungsstatus, Wiederverbinden nach Reload, Verlassen. Unit-Tests.

- [x] **AP7 – Browser-Tests Online**
  Playwright startet zusätzlich den Spielserver (kurzer Tick, temporäre Datei); zwei Browser treten bei, sehen sich, bauen, Tick kommt an, Reload verbindet neu. Screenshots prüfen.

- [x] **AP8 – Abschluss**
  Gesamtcheck, Doku (`plan.md`, CLAUDE.md-Befehle), offene Punkte.

**Pflicht nach jedem AP:** `npm run typecheck` + `npm test` (+ `npm run e2e` und `npm run build -w apps/web` bei Änderungen am Web) → Ergebnis ins Statuslog.

---

## 4. Statuslog

| Datum | AP | Was | Typecheck | Tests |
|---|---|---|---|---|
| 2026-12-05 | – | Phase-4-Plan erstellt | – | – |
| 2026-12-05 | AP1 | `PublicEmpire`, `PlayerView`, `getPlayerView`; Schutzregeln über `RuleContext` (`contextFromState`/`contextFromView`), `validateActionInView`, `checkCanAttackInView`/`checkCanSpyInView`; `addEmpire` | ✅ | ✅ Kern 149 |
| 2026-12-05 | AP2 | `protocol.ts`: `PROTOCOL_VERSION`, Nachrichten, `parseAction`/`parseClientMessage`/`parseServerMessage`, `normalizeEmpireName` | ✅ | ✅ Kern 183 |
| 2026-12-05 | AP3 | `apps/server`: `GameRoom` (Beitritt, Token, Aktionen, Tick, Sicht), `storage.ts` (atomares Schreiben), `config.ts` | ✅ | ✅ Server 16 |
| 2026-12-05 | AP4 | `server.ts` (ws, Tick-Timer, Broadcast, Ablösen alter Verbindungen, `maxPayload`), `main.ts`, `npm run server`; Integrationstests mit echten WebSockets; Startprobe mit echtem Prozess | ✅ | ✅ Server 23 |
| 2026-12-05 | AP5 | `GameApi` liefert `view` + `local`/`online`; Ansichten, `intel.ts`, `text.ts` arbeiten nur noch mit der Spielersicht; Einzelspieler-E2E unverändert grün | ✅ | ✅ Web 30, E2E 7 |
| 2026-12-05 | AP6 | `online.ts` (Reducer, Zugangsdaten, Wiederverbinden), `useOnlineGame`, Startbildschirm mit Modus Einzelspieler/Online, Countdown + Verbindungsanzeige, „Partie verlassen“/„Fortsetzen“; Protokoll auf `msUntilNextTick` umgestellt | ✅ | ✅ Web 45 |
| 2026-12-05 | AP7 | Playwright startet zusätzlich den Spielserver (Port 8788, Tick 2 s, temporäre Datei); 3 Online-Tests; Screenshots geprüft. Gefunden: Auto-Fortsetzen hing unter React StrictMode → behoben | ✅ | ✅ 183 + 23 + 45, E2E 10 |
| 2026-12-05 | AP8 | Doku: plan.md, CLAUDE.md, diese Datei | ✅ | ✅ |

---

## 5. Implementierungsnotizen

### 5.1 Protokoll (Entwurf)
```
Client → Server
  JOIN    { protocol, name, race, token? }    // token = wiederverbinden
  ACTION  { requestId, action }               // action.empireId wird vom Server gesetzt

Server → Client
  WELCOME       { playerId, token, view, tickIntervalMs, msUntilNextTick }
  TICK_UPDATE   { view, msUntilNextTick }
  STATE_UPDATE  { view }                      // nach Aktionen (eigene und fremde)
  ACTION_RESULT { requestId, result }
  ERROR         { code, message? }            // Protokollfehler, z. B. INVALID_MESSAGE
```

### 5.2 Spielersicht
```
PlayerView { tick, playerId, self: Empire, empires: Record<id, PublicEmpire>, events: GameEvent[] }
PublicEmpire { id, name, race, isAI, score, protectedUntilTick }
```

### 5.3 Ist-Stand der Dateien
**game-core**
- `view.ts`: `getPlayerView`, `getViewEmpireIds`
- `protection.ts`: `toPublicEmpire`, `RuleContext` + `contextFromState`/`contextFromView`, `checkAttackRules`/`checkSpyRules`, `checkCanAttackInView`/`checkCanSpyInView`; `isNewbieProtected` und `getAttackCooldownRemaining` nehmen alles mit `tick` (Stand oder Sicht)
- `actions.ts`: `validateAction` und `validateActionInView` teilen sich `validateInContext`
- `state.ts`: `addEmpire` (Beitritt, Schutz ab aktuellem Tick, freie ID)
- `protocol.ts`: Nachrichtentypen, `PROTOCOL_VERSION`, `CLOSE_CODE_REPLACED`, `parseAction`, `parseClientMessage`, `parseServerMessage`, `normalizeEmpireName`
- `constants.ts`: `MAX_EMPIRE_NAME_LENGTH`

**apps/server**
- `room.ts`: `GameRoom` (`create`, `fromSnapshot`, `join`, `act`, `tick`, `view`, `snapshot`), `aiPlayers`, `checkSnapshot`
- `storage.ts`: `saveSnapshot` (temporäre Datei + Umbenennen), `loadSnapshot`, `setAsideSnapshot` (unbrauchbare Datei → `.bak`)
- `server.ts`: `startGameServer` (ws, `maxPayload` 16 KB, Tick per `setTimeout`-Kette, Broadcast je Spieler, alte Verbindung bei Übernahme mit Code 4000 schließen)
- `config.ts`: `PORT` (8787), `TICK_SECONDS` (30), `DATA_FILE` (`data/game.json`, gitignored), `AI_OPPONENTS` (3), `MAX_PLAYERS` (8), `SEED`
- `main.ts`: laden oder neu anlegen, speichern nach jeder Änderung, sauber beenden bei SIGINT/SIGTERM

**apps/web**
- `game/useGame.ts`: `GameApi` (`view`, `check`, `dispatch`, `local`, `online`), `useLocalGame`
- `game/online.ts`: `onlineReducer` (idle → connecting → joined ⇄ reconnecting, failed), Zugangsdaten unter `quadrant-reign.online`, `joinMessage`, `reconnectDelayMs` (1 s … 10 s), `defaultServerUrl` (`VITE_GAME_SERVER_URL` oder `ws://<host>:8787`)
- `game/useOnlineGame.ts`: WebSocket-Verdrahtung, Auto-Fortsetzen, Wiederverbinden; Client prüft mit `validateActionInView`, der Server entscheidet
- `views/NewGame.tsx`: Modus Einzelspieler/Online, Fortsetzen/Vergessen; `StatusBar`: Countdown, Verbindungsstatus, Hinweise

### 5.4 Bedienung
```
npm run server     # Spielserver auf ws://localhost:8787 (Tick alle 30 s)
npm run dev        # Web; im Startbildschirm „Online“ wählen
TICK_SECONDS=5 PORT=9000 npm run server   # Beispiel mit Umgebungsvariablen
```

### 5.5 Notizen
- React StrictMode baut Effekte im Dev-Modus einmal ab und wieder auf. Auto-Fortsetzen und Schließen der Verbindung liegen deshalb in **einem** Effekt; ein „nur einmal“-Ref hätte die Verbindung nach dem Neuaufbau fehlen lassen (im E2E-Test gefunden).
- Die Browser-Tests legen pro Lauf eine Spielstanddatei unter `<tmp>/quadrant-reign-e2e/` an (klein, wird nicht aufgeräumt).
- `tickNow()` am Server dient nur den Tests.

## 6. Offene Punkte / Für spätere Phasen vorgemerkt
- ~~Rate-Limiting, Origin-Prüfung, TLS~~ → erledigt in [Phase 6](phase-006-server-security.md); Accounts weiterhin offen
- Mehrere Partien / Lobby
- Spätstarter beginnen mit Startwerten (evtl. Aufholbonus)
- ~~Token im Klartext in der Speicherdatei~~ → in Phase 6 nur noch als Hash gespeichert; im `localStorage` des Spielers liegt es weiterhin (nötig zum Wiederverbinden)
- Inaktive Spieler bleiben dauerhaft in der Partie
- Bei jeder Aktion bekommen alle Spieler eine neue Sicht (E11) – bei vielen Spielern auf Betroffene beschränken
