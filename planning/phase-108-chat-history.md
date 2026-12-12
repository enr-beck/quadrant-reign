# Phase 108: Chat – ältere Nachrichten nachladen

> Übersicht: [plan.md](plan.md) · Stand: ✅ umgesetzt 2026-12-12, Version 0.89.0 (offener Punkt aus Phasen 35/36, Backlog D; freigegeben von Enrico 2026-12-12)

## Ausgangslage
Der Server schickt beim Beitritt und beim Betreten eines Raums je Kanal nur die letzten Nachrichten (`DEFAULT_CHAT_HISTORY` 100, Einstellung „Chat-Verlauf“). Ältere Nachrichten liegen seit Phase 35 vollständig in `chat.db`, lassen sich im Web aber nicht ansehen. Der Client hält je Kanal höchstens `CHAT_CLIENT_LIMIT` (200) Nachrichten.

## Ziel & Scope
- Knopf „Ältere Nachrichten laden“ über dem Verlauf jedes Kanals (allgemein, Allianz, Raum, Direktgespräch); lädt seitenweise je 50 Nachrichten.
- Der Server prüft wie beim Verlauf, ob der Spieler den Kanal sieht, und lässt Nachrichten blockierter Imperien weg.
- Am Anfang des Verlaufs steht ein Hinweis statt des Knopfs; die Leseposition bleibt beim Nachladen erhalten.
- **Nicht** im Scope: Suche im Chat (bleibt Backlog), Nachladen in der Admin-Ansicht.

## Entscheidungen
- **Protokoll:** neue Anfrage `CHAT_OLDER { requestId, channel, beforeId }`, Antwort `CHAT_OLDER_PAGE { requestId, channel, messages, nextBeforeId }`. `nextBeforeId` ist die kleinste gelesene ID (auch wenn diese Nachricht wegen einer Blockierung fehlt) oder `null` am Anfang des Verlaufs; so bleibt das Blättern auch bei vielen blockierten Nachrichten korrekt. Seitengröße `CHAT_OLDER_PAGE_SIZE` 50 in `protocol.ts` (wie `REPORT_QUERY_MAX_LIMIT`).
- **Client-Grenze:** Nachgeladene Nachrichten bleiben auch bei neuen Nachrichten erhalten, je Kanal höchstens `CHAT_CLIENT_MAX` (1.000); danach kein Knopf mehr, sondern ein Hinweis.
- **Version:** in die offene Version 0.89.0 eingearbeitet (noch nicht getaggt); `PROTOCOL_VERSION` bleibt 45, weil sie schon mit 0.89.0 gestiegen ist.

## Arbeitspakete
- [x] Protokoll: `CHAT_OLDER`, `CHAT_OLDER_PAGE`, Prüfung in `parseClientMessage`
- [x] Server: `ChatStore.before`, `ChatService.older`, Handler; Servertests in `test/server/chat.test.ts`
- [x] Web: Zustand und `mergeChat` (Bereich „older“), `ChatApi.loadOlder`, Knopf und Leseposition in `Chat.tsx`, Texte de/en; Unit-Tests `chat.test.ts`/`online.test.ts`
- [x] Browser-Test `e2e/online.spec.ts` („ältere Chatnachrichten nachladen“; der Test kürzt per `routeWebSocket` den Raumverlauf, den Rest liefert der echte Server); Smartphone über den bestehenden Chat-Test (`e2e/mobile/online.spec.ts`, Knopf erscheint dort ebenfalls)
- [x] CHANGELOG, Neuigkeiten (offene Version 0.89.0)

## Statuslog
- 2026-12-12: Phase angelegt.
- 2026-12-12: Umgesetzt. Typecheck grün, Unit-Tests 1.466/1.466 grün (neu: Protokoll, Server-Chat, `mergeChat` und Reducer), Web-Build grün, Playwright `online.spec.ts -g Chat` (chromium, 5/5) und `mobile/online.spec.ts -g Chat` (mobile, 2/2) grün; `iphone` läuft nur auf GitHub. Screenshots (Desktop, 360 px) angesehen.

## Implementierungsnotizen
- Server: `ChatStore.before()` (Index `chat_channel` auf `match_id, channel, id`), `ChatService.older()` liest eine Nachricht mehr als die Seite, um das Ende zu erkennen; Handler `CHAT_OLDER` in `handlers/chat.ts` (nur nach dem Beitritt, keine eigene Ratenbegrenzung außer der allgemeinen je Verbindung).
- Client: `OnlineState.chatOlder` (Stand je Kanal) und `chatOlderLoaded`; ein neuer Verlauf vom Server (Beitritt, Blockieren, Raum betreten) setzt den Stand zurück. `mergeChat` hat den Bereich `older`; ein Kanal mit mehr als `CHAT_CLIENT_LIMIT` Nachrichten wächst bei neuen Nachrichten bis `CHAT_CLIENT_MAX` weiter.
- Ansicht: Knopf über dem Verlauf; die Scrollposition wird vor der Anfrage gemerkt und nach dem Einfügen um die neue Höhe verschoben.

## Offene Punkte
- (keine)
