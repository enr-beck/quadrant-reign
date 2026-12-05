# Phase 19: Chat (kleine Fassung)

> Übersicht: [plan.md](plan.md) · Stand: ✅ abgeschlossen (0.19.0)

## Ziel & Scope
Ein globaler Chat je Online-Partie. Spieler schreiben unter dem Namen ihres Imperiums, sehen die letzten Nachrichten nach dem Beitritt und können andere Imperien im eigenen Browser ausblenden.

**Nicht in dieser Phase** (kommt mit Konten, Phase 22): Allianz- und Direktnachrichten, eigene Kanäle, Melden und Moderation, Blockieren auf dem Server.

## Entscheidungen
- **Kein Teil des Spielstands:** Der Chat ist keine Spielregel. Er läuft als eigene Nachrichtentypen über die bestehende WebSocket-Verbindung; `game-core` enthält nur die Protokolltypen und die Textprüfung (`protocol.ts`).
- **Protokoll 2:**
  - Client → Server: `CHAT_SEND { text }`.
  - Server → Client: `CHAT_HISTORY { messages }` direkt nach `WELCOME` (auch beim Wiederverbinden), `CHAT_MESSAGE { message }` an alle beigetretenen Clients.
  - `ChatMessage { id, empireId, name, text, sentAt }`; `id` steigt fortlaufend, `sentAt` ist die Serverzeit in ms.
  - Fehler: `CHAT_RATE_LIMITED` (zu viele Nachrichten), `INVALID_CHAT` (leer oder zu lang).
  - `PROTOCOL_VERSION` 1 → 2: alte Clients bekommen beim Beitritt `PROTOCOL_MISMATCH` statt unverständlicher Fehler.
- **Text:** `normalizeChatText` entfernt Steuerzeichen und Bidi-Steuerzeichen (gegen vertauschte Schreibrichtung), fasst Leerraum zusammen (eine Zeile) und erlaubt 1–`MAX_CHAT_MESSAGE_LENGTH` (300) Zeichen. Das Web zeigt Nachrichten nur als Text, nie als HTML.
- **Server:**
  - Der Name kommt vom Server aus dem Spielstand, nicht vom Client.
  - Gespeichert werden die letzten `CHAT_HISTORY` Nachrichten (Standard 100) in der Speicherdatei (`RoomSnapshot.chat`, optional, ältere Dateien ohne Chat bleiben lesbar).
  - Eigene Ratenbegrenzung je Verbindung: `CHAT_MESSAGES_PER_MINUTE` (Standard 12) und `CHAT_BURST` (Standard 4), zusätzlich zur allgemeinen Nachrichtenbegrenzung. Betriebsgrenzen in `security.ts`/`config.ts`, nicht in `constants.ts`.
- **Web:**
  - Reiter „Chat“ nur in Online-Partien, mit Zähler ungelesener Nachrichten anderer Spieler.
  - Nachricht: Uhrzeit, Name in Rassenfarbe, Text. Eingabe mit Zeichenzähler, Senden per Enter oder Knopf.
  - „Blockieren“ blendet Nachrichten eines Imperiums nur im eigenen Browser aus (gespeichert je Server in `localStorage`), mit Liste zum Aufheben.
  - Fehler (zu schnell, ungültig) erscheinen als Hinweis wie abgelehnte Aktionen.
- **Version:** 0.19.0. Die geplanten Phasen „Benutzerkonten“ und „Premium“ rücken auf 20 und 21.

## Arbeitspakete
- [x] AP1 – game-core: Protokolltypen, `parseClientMessage`, `normalizeChatText`, Tests
- [x] AP2 – Server: Chat-Verlauf, Speicherdatei, Ratenbegrenzung, Konfiguration; Tests (Raum, Server über WebSocket)
- [x] AP3 – Web: Reducer und Hook, Blockierliste, Reiter „Chat“, Texte DE/EN, Styles
- [x] AP4 – Tests: Reducer, Speicher, Render, Browser (zwei Spieler chatten, Blockieren, Neuladen), Smartphone
- [x] AP5 – Version 0.19.0, Changelog, Neuigkeiten, README (Konfiguration), Plan

## Statuslog
| Datum | Schritt | Typecheck | Tests |
|---|---|---|---|
| 2026-12-05 | AP1 – Protokoll 2, `normalizeChatText` | ✅ | core 288 (protocol 38) |
| 2026-12-05 | AP2 – `chat.ts`, Raum, Server, Konfiguration | ✅ | server 54 (neu: `chat.test.ts`, Chat über WebSocket) |
| 2026-12-05 | AP3/AP4 – Web: Reducer, Hook, Blockierliste, Reiter „Chat“; Render-, Unit-, Browser- und Smartphone-Tests | ✅ | web 133; E2E 57 bestanden |
| 2026-12-05 | AP5 – Version 0.19.0, Changelog, Neuigkeiten, Hilfe, Anleitung, README | ✅ | alle grün, Build ✅ |

## Implementierungsnotizen
- **game-core** `protocol.ts`: `ChatMessage`, `MAX_CHAT_MESSAGE_LENGTH` (300, gezählt in Zeichen, nicht UTF-16-Einheiten), `normalizeChatText`, `CHAT_SEND` in `parseClientMessage`, `CHAT_HISTORY`/`CHAT_MESSAGE` in `parseServerMessage`.
- **Server:**
  - `apps/server/src/chat.ts`: `ChatLog` (fortlaufende IDs, auch nach dem Laden; `CHAT_HISTORY=0` speichert nichts) und `checkChat` für die Speicherdatei.
  - `GameRoom.chat()` bereinigt den Text und nimmt den Namen aus dem Spielstand. `server.ts`: `handleChat` mit eigenem Token-Bucket je Verbindung; `CHAT_HISTORY` direkt nach `WELCOME`.
  - Eine gedrosselte Chatnachricht trennt nicht (anders als die allgemeine Nachrichtenflut), sie wird nur abgelehnt.
- **Web:**
  - `game/chat.ts` (rein): Blockierliste mit letztem Namen und Lesemarke je Server unter `quadrant-reign.chat`, `mergeChat` (ersetzen/anhängen ohne Doppelte, höchstens 200), `visibleChat`, `unreadChat` (alte Lesemarke gilt nicht, wenn der Server neu nummeriert).
  - `useOnlineGame` liefert `OnlineInfo.chat` (`ChatApi`). Der Reiter steht in `TAB_IDS`, `ONLINE_ONLY_TABS` blendet ihn im Einzelspiel aus.
  - Zähler am Reiter `aria-hidden`, die Anzahl steht als `title` am Knopf: sonst hieße der Reiter für Screenreader und Tests „Chat 1“.
- **Zeitpunkt in `news.ts`:** wie bei 0.18.0 beim Commit eintragen.

## Offene Punkte
- Nach dem Update muss ein laufender Spielserver neu gestartet werden (Protokoll 2); bis dahin meldet das Web „Server und Spiel haben unterschiedliche Versionen“.
- Mit Konten (Phase 22): Blockieren und Melden auf dem Server, Moderation, Allianz- und Direktnachrichten.
