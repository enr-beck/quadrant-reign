# Phase 128: Flotten im vollständigen Aufklärungsbericht, Hinweis „Feindliche Flotte im Anflug“

> Übersicht: [plan.md](plan.md) · Stand: ✅ umgesetzt 2026-12-14 (Version 0.97.0) (Wunsch des Users, 2026-12-14)

## Ausgangslage
Ein vollständiger Aufklärungsbericht (Phase 63) zeigt Vorrat, Einrichtungen, Schiffe daheim und Forschung, aber nicht, welche Flotten das Ziel gerade unterwegs hat. Wer einen Angreifer ausspioniert, erfährt also nicht, dass dessen Flotte schon auf ihn oder einen Verbündeten zufliegt. Eine allgemeine Vorwarnung beim Start einer Flotte wurde in Phase 124 bewusst entfernt.

## Ziel & Scope
- **Flotten im vollständigen Bericht:** `SpyIntel.fleets` (nur Stufe „vollständig“) mit Ziel, Schiffen, Richtung (Hinflug/Heimweg), Mission bei Spionen und Ankunfts-Tick. Anzeige als Zeile „Flotten unterwegs“ im Bericht; Flotten auf dich oder Verbündete rot.
- **Hinweis bei entdeckter Bedrohung:** Fliegt eine entdeckte Flotte (Angriff oder Spione) auf den Spion selbst oder ein Mitglied seiner Allianz zu, bekommt das Ziel das Ereignis `THREAT_SPOTTED`. Ist das Ziel in einer Allianz (auch wenn es die Flotte selbst entdeckt hat), tragen das Ereignis Allianz und Kürzel, und der Server schreibt eine Systemnachricht in den Allianz-Kanal (`allyThreat:<Ziel>:<Angreifer>:<Entdecker>:<Ankunft>:<Mission oder leer>`).
- **Auffälliger Hinweis im Spiel:** `ThreatNotice` ganz oben über jedem Reiter (roter, pulsierender Rahmen, blinkendes ⚠, je Flotte Angreifer, Art, Ankunft mit Restticks, Schiffe, Entdecker), Knöpfe „Abwehr bauen“ (Werft) und „Ausblenden“ (je Partie im localStorage). Dazu Benachrichtigung wie bei einem Angriff (Art `attacked`, Klang `alert`).
- **Nicht** im Scope: Frühwarnung ohne Spionage (Forschung/Einrichtung/Rassenbonus → Backlog, Idee vom 2026-12-14), Reaktion der KI auf den Hinweis, Flotten im kopierbaren Berichtstext.

## Entscheidungen
- **Warnung nur durch eigene Aufklärung** (User, 2026-12-14): Anders als die in Phase 124 entfernte Vorwarnung muss sie erst erspielt werden (erfolgreiche, vollständige Aufklärung beim Angreifer). Sie hängt nicht am Häkchen „Mit Allianz teilen“: Eine erkannte Bedrohung eines Verbündeten wird immer gemeldet.
- **Ein Ereignis je Flotte und Ziel:** `threatSpottedEvents` meldet eine Flotte (Angreifer + Flotten-ID) einem Ziel nur einmal, auch wenn mehrfach spioniert wird; Flotten, die noch im selben Tick ankommen, und Heimwege lösen keinen Hinweis aus. Der Server braucht so keine eigene Entdoppelung.
- **Ankunfts-Tick exakt:** Im Tick werden Flotten je Imperium in fester Reihenfolge bewegt. `resolveSpyMission(…, targetFleetsMoved)` erfährt aus `tick.ts`, ob die Flotten des Ziels in diesem Tick schon bewegt wurden; ein Test prüft für beide Reihenfolgen, dass der Kampf genau im gemeldeten Tick stattfindet.
- **Rückruf:** Ruft der Angreifer die Flotte zurück, bleibt der Hinweis bis zum gemeldeten Ankunfts-Tick stehen (der Text sagt, dass ein Rückruf möglich ist); den Rückruf zu melden, verriete mehr, als die Aufklärung gezeigt hat.
- **Spielstand bleibt Version 26** (nur optionale Felder/neues Ereignis); Protokoll 51 → 52 (neues Ereignis in der Spielersicht).
- **Auch selbst entdeckte Angriffe in den Allianz-Kanal** (User, 2026-12-14): Entdeckt ein Mitglied eine Flotte auf sich selbst, erfahren es die Verbündeten ebenfalls; der Chattext nennt dann „entdeckt vom Ziel selbst“.
- Ausgeblendete Hinweise teilen sich die Ablage mit dem Racherecht-Hinweis (`game/dismissedMarks.ts`, aus `revengeNotice.ts` herausgelöst).

## Arbeitspakete
- [x] game-core: `IntelFleet`, `SpyIntel.fleets`, `getReconFleets`, `threatSpottedEvents`, Ereignis `THREAT_SPOTTED`, `ChatSystemNotice` `allyThreat`, Ereignisart „Kampf“, Protokoll 52
- [x] Server: `GameRoom.postAllyNotices` meldet `THREAT_SPOTTED` mit Allianz im Allianz-Kanal
- [x] Web: Zeile „Flotten unterwegs“ im Bericht, `ThreatNotice` + `useThreatNotice`, Ereignistext/Icon/Ton, Benachrichtigung, Systemnachricht im Chat, Texte DE/EN, CSS (Theme-Variablen, `prefers-reduced-motion`)
- [x] Tests: `game-core/test/threatSpotted.test.ts` (8), `server/test/room.test.ts` (Systemnachricht), `web/test/threatNotice.test.ts`; Playwright `game/espionage.spec.ts` (chromium), `mobile/reports.spec.ts` (mobile, iphone); Screenshots geprüft
- [x] Backlog: Frühwarnung durch Forschung/Einrichtung/Rassenbonus

## Statuslog
- 2026-12-14: Phase angelegt und umgesetzt. Typecheck grün, Unit-Tests 126 Dateien / 1651 Tests grün, Web-Build grün; Playwright `espionage.spec.ts` „Phase 128“ (chromium) und `mobile/reports.spec.ts` „Phase 128“ (mobile 412/360, iphone 390/375) grün; Screenshots `128a`, `128b`, `mobile-mobile-360-128-flotte-im-anflug` geprüft.
- 2026-12-14 (Nachtrag nach Wunsch des Users): auch selbst entdeckte Angriffe im Allianz-Kanal. Kern-Test `threatSpotted` 9/9, Servertest beide Fälle grün.
- 2026-12-14: veröffentlicht als v0.97.0 (Commit 0f5bb0b; E2E 49378494018 vollständig grün mit chromium, mobile, iphone; Release, Pages und Deploy server grün; `/health` meldet 0.97.0, Protokoll 52).
- 2026-12-14 (0.97.1, Wunsch des Users): entdeckte Flotten im Panel „Schutz & Bedrohung“ (`getIncomingThreats`, `ThreatOverview.incoming`). Typecheck grün, Unit-Tests 126 Dateien / 1654 Tests grün, Web-Build grün, Playwright `espionage.spec.ts` „Phase 128“ (chromium) grün, Screenshot `128c` geprüft; Anleitungs-Screenshots aktuell.

## Offene Punkte
- Systemnachricht im Browser-Test nicht abgedeckt (braucht erfolgreiche Aufklärung auf dem Testserver); Kern- und Servertest decken sie ab.
- ~~Hinweis zusätzlich im Panel „Schutz & Bedrohung“~~ → erledigt in 0.97.1 (Abschnitt „Entdeckte Flotten im Anflug“, nicht ausblendbar, zählt für „Nur bei Gefahr zeigen“).
