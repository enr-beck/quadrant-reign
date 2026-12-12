# Phase 86: Admin-Label am Imperiumsnamen

> Übersicht: [plan.md](plan.md) · Stand: ✅ umgesetzt 2026-12-12 (Version 0.82.0) (User, 2026-12-12, Backlog C „Admins mit Label „Admin“ kennzeichnen“)

## Ausgangslage
Admin ist reine Serverkonfiguration (`ADMIN_ACCOUNTS` bzw. `allAdmins` in `apps/server/src/config.ts`): `isAdmin(conn)` in `server.ts` prüft den Kontonamen der eigenen Verbindung, und nur der Admin selbst erfährt per `WELCOME.admin`, dass er Admin ist. Andere Spieler sehen nicht, welches Imperium von der Spielleitung gespielt wird.

## Ziel & Scope
- Imperien von Admin-Konten tragen ein Etikett „Admin“ am Namen: Rangliste, Galaxie (erreichbare und nicht erreichbare Ziele) und Chat, wo Imperiumsnamen stehen.
- Server ermittelt die Admin-Imperien aus der Zuordnung Konto → Imperium (`GameRoom.players`, `accountId`) und den Kontonamen.
- **Nicht** im Scope: Rollen bzw. Moderatoren, Ein-/Ausschalten des Labels durch den Admin, Label in Berichten.

## Entscheidungen
- **Transport:** neues Feld `adminEmpires: EmpireId[]` in `WELCOME`, `TICK_UPDATE` und `STATE_UPDATE` (klein, immer aktuell, auch nach Beitritt eines Admins). Nicht im `GameState`/`PlayerView` von game-core, weil die Rolle Serverkonfiguration ist und kein Spielinhalt.
- **Einzelspiel:** keine Admins, kein Label.
- **Version:** 0.82.0 (lückenlos nach 0.81.1), weil Protokoll und Server betroffen; Protokollversion 38 → 39.

## Arbeitspakete
- [x] Protokoll: `adminEmpires` in `WELCOME`/`TICK_UPDATE`/`STATE_UPDATE`, `PROTOCOL_VERSION` 39
- [x] Server: Admin-Imperien aus `players` + Kontonamen berechnen und mitsenden; Server-Test
- [x] Web: Liste im Online-Zustand merken, Etikett in Rangliste, Galaxie, Chat; Texte in `i18n/de`/`en`
- [x] Browser-Test Desktop, Screenshot geprüft (Smartphone siehe Statuslog)
- [x] Version 0.82.0, CHANGELOG, Neuigkeiten (`/release`)

## Statuslog
- 2026-12-12: Phase angelegt.
- 2026-12-12: Umgesetzt. Protokoll 39 (`adminEmpires` in WELCOME/TICK_UPDATE/STATE_UPDATE), `GameRoom.accountEmpires()`, `adminEmpires()`/`broadcastState()` in `server.ts`; Web: `AdminTag` in Rangliste, Galaxie, Chat. Typecheck grün, Unit-Tests 1.314 grün (neu: Server-Test „Phase 86“, Reducer-Test in `online.test.ts`), Browser-Tests `admin.spec.ts` „Admin-Etikett …“ und „Admin-Reiter fehlt …“ (chromium) grün. Smartphone nicht eigens geprüft: Das Etikett ist ein vorhandenes `.tag` wie „KI“/„Du“, und der Admin-Testserver ist im mobilen Setup nicht angebunden.

## Offene Punkte
- Wirkung von `allAdmins` (Testbetrieb): dann tragen alle Spielerimperien das Label – so lassen.
