# Phase 124: Allianzen ausbauen – Angriffswarnung, geteilte Aufklärung, Sperren

> Übersicht: [plan.md](plan.md) · Stand: ✅ umgesetzt 2026-12-14 (Version 0.96.0) (Backlog „Allianzen ausbauen“, Ideen 1, 2, 4 und 5 vom 2026-12-13)

## Ausgangslage
Allianzen (Phase 91) schützen ihre Mitglieder voreinander, mehr nicht. Verbündete erfahren nichts von Angriffen aufeinander, Spionageberichte muss man von Hand teilen, und zwei Missbräuche sind möglich: austreten, angreifen, wieder eintreten; und ein Opfer, das sich von einem anderen Mitglied der Angreifer-Allianz einladen lässt, lässt die anfliegende Flotte umkehren.

## Ziel & Scope
- **Angriffswarnung:** Startet eine Angriffsflotte gegen ein Allianzmitglied, bekommen alle Mitglieder (auch das Ziel) das Ereignis `ALLY_ATTACKED` mit Ziel und Ankunftstick; der Server schreibt zusätzlich eine Systemnachricht in den Allianz-Kanal.
- **Geteilte Aufklärung:** Spionageberichte der übrigen Mitglieder kommen in der Spielersicht mit (`allianceReports`) und stehen unter dem neuen Filter „Allianz“ in den Berichten (aufklappbar wie eigene Berichte, mit „Im Kampfrechner öffnen“).
- **Sperre nach Austritt/Rauswurf:** ehemaliges Mitglied und verbliebene Mitglieder greifen sich `ALLIANCE_EXIT_PROTECTION_TICKS` (24) Ticks nicht an und spionieren sich nicht aus (`TARGET_FORMER_ALLY`); Wiedereintritt in dieselbe Allianz erst nach `ALLIANCE_REJOIN_COOLDOWN_TICKS` (96) (`ALLIANCE_REJOIN_BLOCKED`, schon beim Einladen).
- **Kein Beitritt bei laufendem Angriff:** `ALLIANCE_ACCEPT` ist ungültig, solange eine Flotte (Angriff oder Spione) eines Mitglieds dieser Allianz auf den Annehmenden zufliegt (`ALLIANCE_ATTACK_PENDING`).
- **Nicht** im Scope: Mitgliederübersicht (Idee 3), Bewerbungen (6), Ressourcenhilfe (7) und alles Weitere aus der Liste; KI-Allianzen (Phase 127).

## Entscheidungen
- **Warnung auch an das Ziel, aber anonym:** Ohne Allianz gibt es keine Vorwarnung. Bekämen nur die Verbündeten die Warnung, würden sie sie ohnehin im Chat weitergeben; deshalb geht sie an alle Mitglieder. Absender und Flottengröße bleiben unbekannt, damit getarnte Angriffe (Phase 83) und der Überraschungseffekt im Kampf erhalten bleiben. Nur Angriffsflotten, keine Spione (Spionage bleibt verdeckt).
- **Systemnachricht ohne neues Datenbankfeld:** Absender `CHAT_SYSTEM_EMPIRE` (`#system`, kann kein Imperium sein), der Text ist ein maschinenlesbarer Hinweis (`allyAttacked:<ziel>:<tick>`), den der Client übersetzt (`parseSystemNotice`). Der Raum merkt sich die zuletzt gemeldete Ereignis-ID (`postAllyNotices`, aufgerufen in `ctx.changed()`), nach einem Neustart werden alte Warnungen nicht erneut gemeldet.
- **Sperre im Spielstand (`allianceExits`)**, nicht an der Allianz: Sie muss auch eine Auflösung überdauern. Abgelaufene Einträge fallen beim nächsten Austritt weg; die Spielersicht zeigt nur die eigenen, noch laufenden.
- **Wiedereintritt nur in dieselbe Allianz gesperrt:** Der Missbrauch ist „raus, angreifen, wieder rein“; ein Wechsel in eine andere Allianz bleibt sofort möglich (sonst träfe es Rausgeworfene unverschuldet). Gegen andere Allianzen schützt die Schutzfrist ohnehin nicht.
- **Geteilte Berichte:** höchstens `ALLIANCE_SHARED_REPORTS_MAX` (30), die neuesten, nur von aktuellen Mitgliedern und seit Gründung der Allianz. Nach einem Austritt sind die Berichte nicht mehr sichtbar. Nur Berichte im Spielstand (`MAX_EVENTS_PER_EMPIRE`), nicht das Berichtsarchiv des Servers.
- **„Kein Beitritt bei laufendem Angriff“** prüft nur der volle Stand (der Client kennt fremde Flotten nicht). Bekannte Nebenwirkung: Eine Ablehnung verrät, dass eine Flotte dieser Allianz unterwegs ist; vertretbar, weil die Allianz selbst einlädt.
- **Version:** in die offene Version 0.96.0 eingearbeitet (noch kein Tag); Protokollversion 48 → 49 (neue Ereignisart, neue Felder der Spielersicht), Spielstand bleibt Version 25 (nur optionale Felder).

## Arbeitspakete
- [x] game-core: `ALLY_ATTACKED`, `allianceExits`, Prüfungen in `checkAllianceAction`/`checkTarget`, `getAllianceReports`, Werte in `constants/limits.ts`
- [x] Unit-Tests (`alliances.test.ts`, `chat.test.ts`), Server-Test (`room.test.ts`)
- [x] Server: Systemnachricht im Allianz-Kanal (`ChatService.system`, `GameRoom.postAllyNotices`)
- [x] Web: Ereignistext und Icon, Filter „Allianz“ in den Berichten, Systemnachricht im Chat, Grund in der Galaxie, Texte DE/EN
- [x] Browser-Tests: `online/trade-alliance.spec.ts` (Filter, Sperre in der Galaxie), `mobile/online.spec.ts` (Filter auf dem Smartphone); Screenshots geprüft
- [x] Version 0.96.0, CHANGELOG und Neuigkeiten

## Statuslog
- 2026-12-14: Phase angelegt und umgesetzt. Typecheck grün, Unit-Tests 123 Dateien / 1586 Tests grün (vor Server-Test), Web-Build grün, Playwright `trade-alliance` (chromium) und `mobile/online` „Allianz passt“ (mobile, iphone) grün.

## Offene Punkte
- Angriffswarnung im Browser-Test nicht abgedeckt (neue Imperien haben Anfängerschutz); Kern- und Servertests decken sie ab.
- Geteilte Berichte fließen noch nicht in den Aufklärungsstand (IntelPanel) und das Angriffsformular ein.
