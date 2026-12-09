# Phase 49: Admin – alle Details eines Imperiums

> Übersicht: [plan.md](plan.md) · Stand: ✅ umgesetzt 2026-12-09 (Version 0.49.0) (Wunsch des Betreibers, 2026-12-09)

## Ausgangslage
Die Admin-Ansicht eines Imperiums (`#admin/<id>`) zeigt nur die bearbeitbaren Werte (Ressourcen, Quadranten,
Einrichtungen, Schiffe daheim), eine Kurzzeile (freie Quadranten, Kapazität, Schiffe unterwegs), das Protokoll der
Angriffe/Spionage und die Admin-Änderungen. Es fehlen Forschung, Flotten im Einzelnen, laufende Aufträge,
Warteschlangen, Schutz- und Angriffs-Status, Produktion und die Chat-Nachrichten des Imperiums.

## Ziel & Scope
- Detailansicht mit allem aus dem Spielstand: Produktion je Tick, Punkte, Schutz, Angriffs-Status, Racherecht,
  Forschungsstufen und laufende Forschung, laufende Bauaufträge (Einrichtungen, Schiffe, Quadranten), Warteschlangen,
  alle Flotten (Hin- und Rückflug, Ziel, Ankunft), Auftrag (Tutorial), Statistik.
- Die letzten Nachrichten des Imperiums im **allgemeinen** Chat.
- **Nicht** im Scope: Direktnachrichten und Räume (privat, Entscheidung des Betreibers), Bearbeiten der neuen Werte.

## Entscheidungen
- **Chat nur allgemein** (Betreiber, 2026-12-09): Direktnachrichten und Raum-Nachrichten bleiben privat; die
  Spielleitung sieht sie weiterhin nur über Meldungen. Die Hilfe muss nicht angepasst werden.
- **Alles aus dem Spielstand** (Betreiber): Der Server schickt das vollständige `Empire` des Imperiums (wie `view.self`
  für den Spieler selbst); abgeleitete Werte (Produktion, Angriffs-Status, Punkte) rechnet der Client mit den
  game-core-Funktionen.
- **Abfrage auf Anforderung** statt im regelmäßigen `ADMIN_STATE`: neue Nachricht `ADMIN_EMPIRE_QUERY { requestId,
  empireId }`, Antwort `ADMIN_EMPIRE_DETAIL { requestId, tick, empire, chat }`. Der Client fragt beim Öffnen und bei
  jedem Tick erneut an, so wächst `ADMIN_STATE` nicht für alle Imperien.
- **Anzahl Chat-Nachrichten:** `ADMIN_CHAT_MESSAGES` = 20 in `chatService.ts` (Betriebsgrenze wie
  `REPORT_CONTEXT_MESSAGES`, kein Balancing).
- **Version:** Minor 0.49.0 – Protokoll und Server ändern sich; `PROTOCOL_VERSION` 20 → 21. Spielstand unverändert.

## Arbeitspakete
- [x] Protokoll: `ADMIN_EMPIRE_QUERY` (+ `parseClientMessage`), `ADMIN_EMPIRE_DETAIL` (+ `parseServerMessage`), Protokollversion
- [x] Server: Handler (nur Admins), `ChatService.recentGeneral`, Tests in `apps/server`
- [x] Web: Abfrage in `useOnlineGame`/`online.ts`, Detail-Panels im Admin-Editor, Texte in `de.ts`/`en.ts`
- [x] Unit-Tests (Protokoll, Server)
- [x] Browser-Test Desktop und Smartphone (`mobile.spec.ts`), Screenshots prüfen
- [x] Version 0.49.0, CHANGELOG, Neuigkeiten (`/release`)

## Statuslog
- 2026-12-09: Phase angelegt; Chat-Umfang und Umfang der Details mit dem Betreiber entschieden.
- 2026-12-09: Umgesetzt. Protokoll 20 → 21, Server-Handler `handleEmpireQuery` und `ChatService.recentGeneral`, Web-Komponente `AdminEmpireDetails` (fragt bei jedem Tick neu). Typecheck grün, Unit-Tests 514/173/241 grün, Browser-Tests `admin.spec.ts` (chromium) und Admin in `mobile.spec.ts` (mobile, iphone) grün.

## Implementierungsnotizen
- Laufende Forschung steht sowohl im Forschungs-Panel als auch unter „In Arbeit“ (wie in der Kommandozentrale).
- Ein frisches Online-Imperium kann sich zu Beginn keine Forschung leisten; der Browser-Test gibt sich deshalb vorher per Admin-Editor Credits.

## Offene Punkte
- Keine.
