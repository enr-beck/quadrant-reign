# Phase 49: Admin-Details, Spionage mit Flugzeit und erklärter Kampfbericht

> Übersicht: [plan.md](plan.md) · Stand: ✅ umgesetzt 2026-12-09 (Version 0.49.0) (Wunsch des Betreibers, 2026-12-09; erweitert um zwei Spieler-Wünsche aus Backlog R)

## Ausgangslage
Die Admin-Ansicht eines Imperiums (`#admin/<id>`) zeigt nur die bearbeitbaren Werte (Ressourcen, Quadranten,
Einrichtungen, Schiffe daheim), eine Kurzzeile (freie Quadranten, Kapazität, Schiffe unterwegs), das Protokoll der
Angriffe/Spionage und die Admin-Änderungen. Es fehlen Forschung, Flotten im Einzelnen, laufende Aufträge,
Warteschlangen, Schutz- und Angriffs-Status, Produktion und die Chat-Nachrichten des Imperiums.

Damit 0.49.0 auch Spielern etwas bringt, kamen zwei Wünsche aus Backlog R dazu:
- **Kampfbericht verständlicher** (wichtigster Kritikpunkt): Der Bericht nennt nur Angriffs- und Verteidigungskraft;
  ein Angreifer konnte nicht nachvollziehen, warum er alles verlor.
- **Spionage braucht Zeit:** Missionen wirken sofort, Angriffsflotten brauchen dagegen Flugzeit.

## Ziel & Scope
- Detailansicht mit allem aus dem Spielstand: Produktion je Tick, Punkte, Schutz, Angriffs-Status, Racherecht,
  Forschungsstufen und laufende Forschung, laufende Bauaufträge (Einrichtungen, Schiffe, Quadranten), Warteschlangen,
  alle Flotten (Hin- und Rückflug, Ziel, Ankunft), Auftrag (Tutorial), Statistik.
- Die letzten Nachrichten des Imperiums im **allgemeinen** Chat.
- **Kampfbericht:** Aufschlüsselung beider Kräfte (Schiffe, Grundverteidigung der Quadranten, Boni, Zufall),
  Kräfteverhältnis, eigene Verlustquote; Hinweis, wie Verluste entstehen.
- **Spionage mit Flugzeit:** Spione fliegen hin, die Mission wirkt bei Ankunft, die Überlebenden fliegen zurück.
- **Nicht** im Scope: Direktnachrichten und Räume (privat, Entscheidung des Betreibers), Bearbeiten der neuen Werte;
  Flugzeit der Spione abhängig von Rasse oder Forschung.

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
- **Flugzeit der Spione fest 2 Ticks** (Betreiber): `SPY_TRAVEL_TICKS` in `constants.ts`, für alle Rassen gleich,
  hin und zurück gleich lang.
- **Spione als Flotte** (Betreiber: „hin und zurück“): `Fleet` bekommt optional `mission`. Die `SPY`-Aktion zieht die
  Spione aus dem Heimatbestand ab, verbraucht die Spionageaktion und startet die Flotte (`FLEET_LAUNCHED` mit `mission`).
  Bei Ankunft führt `advanceTick` die Mission aus (`resolveSpyMission`, liefert Überlebende und Ereignisse), die
  Überlebenden fliegen ebenso lange zurück (`FLEET_RETURNED` mit `mission`). Dadurch zählen Spione unterwegs
  automatisch zu Kapazität, Punkten und Aufträgen, aber nicht zur Spionageabwehr. Regeln (Schutz, Korridor) werden
  bei Ankunft nicht erneut geprüft – wie bei Angriffsflotten.
- **Sichtbarkeit: nur eigene** (Betreiber): Missionen stehen bei den eigenen Flottenbewegungen; das Ziel erfährt erst
  bei Ankunft etwas (wie bisher). Die Spielleitung sieht sie unter „im Anflug“ mit Mission.
- **Kampfbericht je Seite:** `COMBAT`-Ereignis bekommt optional `breakdown` (`CombatBreakdown` mit `PowerBreakdown`
  für Angriff und Verteidigung). Die eigene Seite sieht ihre Boni einzeln (Rasse, Forschung, Späher-Stationen) und ihre
  Verlustquote, von der Gegenseite nur Schiffe, Grundverteidigung, Boni zusammen und Zufall – Forschungsstufen und
  Schiffszahl des Gegners bleiben so Sache der Aufklärung. Ältere Berichte ohne `breakdown` zeigen wie bisher nur die Kräfte.
- **Version:** Minor 0.49.0 – Protokoll und Server ändern sich; `PROTOCOL_VERSION` 20 → 21. `STATE_VERSION` bleibt
  14: `Fleet.mission` und `breakdown` sind optional, alte Spielstände bleiben gültig.

## Arbeitspakete
- [x] Protokoll: `ADMIN_EMPIRE_QUERY` (+ `parseClientMessage`), `ADMIN_EMPIRE_DETAIL` (+ `parseServerMessage`), Protokollversion
- [x] Server: Handler (nur Admins), `ChatService.recentGeneral`, Tests in `apps/server`
- [x] Web: Abfrage in `useOnlineGame`/`online.ts`, Detail-Panels im Admin-Editor, Texte in `de.ts`/`en.ts`
- [x] Unit-Tests (Protokoll, Server)
- [x] Browser-Test Desktop und Smartphone (`mobile.spec.ts`), Screenshots prüfen
- [x] Version 0.49.0, CHANGELOG, Neuigkeiten (`/release`)
- [x] game-core: Kampf-Aufschlüsselung (`getAttackBonusParts`/`getDefenseBonusParts`, `combatBreakdownFor`, `getForceRatio`), Verlustquoten in `settleBattle`
- [x] game-core: Spione als Flotte mit `mission`, `SPY_TRAVEL_TICKS`, Auflösung in `advanceFleets`
- [x] Unit-Tests: Aufschlüsselung ergibt die Kräfte, Filter je Seite, Kräfteverhältnis; Flugzeit, Abwehr ohne weggeschickte Spione, Rückkehr, Ziel merkt nichts vorher
- [x] Web: Kampfbericht mit Aufschlüsselung, Spione in Flottenbewegungen, Ereignistexte, Hinweis im Spionageformular, Admin „im Anflug“ mit Mission, Hilfe und `docs/gameplay*.md`
- [x] Browser-Tests (`game.spec.ts`, `admin.spec.ts`, `mobile.spec.ts`) angepasst und erweitert
- [x] Nachtrag (Backlog R): Aufklärungsbericht mit geschätzter Verteidigungskraft/Spionageabwehr, `SpyReport.returnTick` und Rückkehr im Bericht, „Erfolgschance der Mission“ und Info-Knopf im Spionageformular

## Statuslog
- 2026-12-09: Phase angelegt; Chat-Umfang und Umfang der Details mit dem Betreiber entschieden.
- 2026-12-09: Umgesetzt. Protokoll 20 → 21, Server-Handler `handleEmpireQuery` und `ChatService.recentGeneral`, Web-Komponente `AdminEmpireDetails` (fragt bei jedem Tick neu). Typecheck grün, Unit-Tests 514/173/241 grün, Browser-Tests `admin.spec.ts` (chromium) und Admin in `mobile.spec.ts` (mobile, iphone) grün.

- 2026-12-09: Erweitert um Kampfbericht-Aufschlüsselung und Flugzeit der Spionage (Entscheidungen des Betreibers: 2 Ticks, hin und zurück, nur eigene sichtbar). Typecheck grün, Unit-Tests 522/173/241 grün, Browser-Tests `game.spec.ts` und `admin.spec.ts` (chromium) sowie Spionage/Kampfbericht in `mobile.spec.ts` (mobile, iphone) grün.
- 2026-12-09: E2E in CI beschleunigt (`mobile.spec.ts` und `game.spec.ts` parallel, Admin-Testserver 10-s-Tick): chromium 2:50 → 2:10, mobile 2:55 → 2:04, iphone 4:15 → 2:52.
- 2026-12-09: Nachtrag Spionageberichte (geschätzte Kräfte, Rückkehr, Info-Knopf). Typecheck grün, Unit-Tests 522/173/241 grün, Browser-Tests Spionage (chromium) und Spionageformular/Aufklärungsbericht (mobile, iphone) grün.

## Implementierungsnotizen
- Laufende Forschung steht sowohl im Forschungs-Panel als auch unter „In Arbeit“ (wie in der Kommandozentrale).
- Ein frisches Online-Imperium kann sich zu Beginn keine Forschung leisten; der Browser-Test gibt sich deshalb vorher per Admin-Editor Credits.
- `resolveSpyMission` hängt keine Ereignisse mehr selbst an, sondern gibt sie zurück; `advanceFleets` reiht sie wie Kampfberichte in die Ereignisse des Ticks ein.
- Der Admin-Browser-Test zum Protokoll wartet auf die Ankunft der Spione (Server-Tick 30 s) und ist deshalb `test.slow()`.
- Die E2E-Fixtures lassen Spione hin- und zurückfliegen (`2 × SPY_TRAVEL_TICKS`), damit Bericht und Spione daheim vorliegen.

## Offene Punkte
- Keine.
