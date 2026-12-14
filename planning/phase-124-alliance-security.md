# Phase 124: Allianzen ausbauen – Kampfmeldung, gezielt geteilte Aufklärung, Sperren

> Übersicht: [plan.md](plan.md) · Stand: ✅ umgesetzt 2026-12-14, überarbeitet 2026-12-14 (Version 0.96.0) (Backlog „Allianzen ausbauen“, Ideen 1, 2, 4 und 5 vom 2026-12-13)

## Ausgangslage
Allianzen (Phase 91) schützen ihre Mitglieder voreinander, mehr nicht. Verbündete erfahren nichts von Angriffen aufeinander, Spionageberichte muss man von Hand teilen, und zwei Missbräuche sind möglich: austreten, angreifen, wieder eintreten; und ein Opfer, das sich von einem anderen Mitglied der Angreifer-Allianz einladen lässt, lässt die anfliegende Flotte umkehren.

## Ziel & Scope
- **Kampfmeldung an Verbündete:** Nach einem Kampf gegen ein Allianzmitglied bekommen die übrigen Mitglieder das Ereignis `ALLY_COMBAT` mit Ziel, Angreifer, Ausgang und Tick (das Opfer hat seinen Kampfbericht). Bei getarnten Angriffen (Phase 83) bleibt der Angreifer anonym, wie im Bericht des Opfers. Der Server schreibt zusätzlich eine Systemnachricht in den Allianz-Kanal. Keine Vorwarnung beim Start der Flotte.
- **Gezielt geteilte Aufklärung:** Häkchen „Mit Allianz teilen“ beim Start einer Aufklärung (`SPY.share`, an der Flotte mitgeführt, Kennzeichen `shared` am Bericht); Vorgabe ist eine dauerhafte Einstellung. Knopf „Mit Allianz teilen“ an eigenen, noch nicht geteilten Berichten (Aktion `ALLIANCE_SHARE_REPORT`). KI-Imperien in Allianzen (Phase 127) teilen immer.
- **Eigener Speicher** `GameState.allianceIntel`: je Allianz der neueste geteilte Bericht pro Ziel mit Teilendem und Tick. Filter „Allianz“, Spielersicht (`allianceReports`) und `aiFreshIntel` lesen daraus.
- **Geteilte Aufklärung im IntelPanel und in der Angriffsplanung:** je Ziel der neuere Bericht, eigener oder geteilter; bei geteilten die Quelle („Quelle: Verbündeter X, Tick N“) im IntelPanel, im Angriffs- und Spionageformular und im Kampfrechner.
- **Sperre nach Austritt/Rauswurf:** ehemaliges Mitglied und verbliebene Mitglieder greifen sich `ALLIANCE_EXIT_PROTECTION_TICKS` (24) Ticks nicht an und spionieren sich nicht aus (`TARGET_FORMER_ALLY`); Wiedereintritt in dieselbe Allianz erst nach `ALLIANCE_REJOIN_COOLDOWN_TICKS` (96) (`ALLIANCE_REJOIN_BLOCKED`, schon beim Einladen).
- **Kein Beitritt bei laufendem Angriff:** `ALLIANCE_ACCEPT` ist ungültig, solange eine Flotte (Angriff oder Spione) eines Mitglieds dieser Allianz auf den Annehmenden zufliegt (`ALLIANCE_ATTACK_PENDING`).
- **Nicht** im Scope: Mitgliederübersicht (Idee 3), Bewerbungen (6), Ressourcenhilfe (7), Verteidigungshilfe (9) und alles Weitere aus der Liste; KI-Allianzen (Phase 127).

## Entscheidungen
- **Keine Vorwarnung, Meldung nach dem Kampf** (User, 2026-12-14): Die erste Fassung warnte beim Start einer Angriffsflotte alle Mitglieder (`ALLY_ATTACKED`). Ohne Verteidigungshilfe können Verbündete damit nichts anfangen; die Warnung half nur dem Ziel beim Ausweichen und schwächte Angriffe. Eine echte Vorwarnung kommt erst mit der Verteidigungshilfe (Backlog, Idee 9).
- **Angreifer wie im Bericht des Opfers:** `ALLY_COMBAT.attackerId` kommt aus `combatReportFor('defender', …)`, ist also bei getarnten Angriffen `null`. Zusätzlich `attackerWon` (Ausgang).
- **Systemnachricht ohne neues Datenbankfeld:** Absender `CHAT_SYSTEM_EMPIRE` (`#system`, kann kein Imperium sein), Text als maschinenlesbarer Hinweis `allyCombat:<Ziel>:<Angreifer oder leer>:<Tick>:<0|1>`, den der Client übersetzt (`parseSystemNotice`). Jeder Verbündete hat ein eigenes Ereignis; `GameRoom.postAllyNotices` schreibt eine Nachricht je Kampf (ein Kampf endet, sobald ein Empfänger erneut vorkommt, z. B. zwei getarnte Angriffe im selben Tick) und merkt sich die zuletzt gemeldete Ereignis-ID, nach einem Neustart werden alte Kämpfe nicht erneut gemeldet. KI-Allianzen bekommen keine Nachricht.
- **Nur erfolgreiche Aufklärung ist teilbar** (`isShareableReport`: Bericht mit `intel`). Raub, Sabotage und Fehlschläge sagen Verbündeten nichts über das Ziel und würden im Speicher je Ziel einen guten Bericht verdrängen. Das Häkchen erscheint nur bei der Mission Aufklärung und nur in einer Allianz; ohne Allianz wird trotz Häkchen nichts geteilt.
- **Häkchen als Schalter:** wie „Rest als Angebot“ am Markt ein Knopf mit `aria-pressed` und ☑/☐ statt einer Checkbox, damit er auf dem Smartphone die 40 px erreicht. Die Vorgabe ist eine Client-Einstellung (`Settings.shareSpyReports`, `localStorage`, Standard an), wie alle Einstellungen bisher; im Konto gibt es keine Einstellungen.
- **Nachträglich teilen** (`ALLIANCE_SHARE_REPORT`, Ereignis-ID): `validateAction` prüft Allianz, eigenen Bericht im Spielstand (`RuleContext.ownEvent`, aus vollem Stand wie Spielersicht), erfolgreiche Aufklärung und noch nicht geteilt (`REPORT_NOT_FOUND`, `REPORT_NOT_SHAREABLE`, `REPORT_ALREADY_SHARED`). Berichte nur im Archiv des Servers lassen sich nicht nachträglich teilen.
- **Speicher `allianceIntel`** (optionales Feld, Spielstand bleibt Version 26): je Allianz und Ziel nur der neueste Bericht (ein älterer ändert nichts), höchstens `ALLIANCE_SHARED_REPORTS_MAX` (30) je Allianz, die ältesten fallen weg. Ein Eintrag ist etwa 0,5 KB groß, 30 je Allianz halten den Spielstand klein. Beim Kampf/Tick übernimmt `storeSharedReports` die gekennzeichneten Berichte nach `appendEvents` (die Ereignis-ID steht erst dann fest). Austritt/Rauswurf entfernen die Einträge des Ausgetretenen, die Auflösung den ganzen Speicher der Allianz; leerer Speicher fällt aus dem Stand.
- **Spielersicht:** `allianceReports` sind die Einträge der eigenen Allianz von aktuellen übrigen Mitgliedern, als `SPY_REPORT` (id = Ereignis-ID beim Teilenden, empireId = Teilender, `shared: true`). So bleiben Berichte-Liste, Details und Kampfrechner unverändert nutzbar; Ereignis-IDs sind spielweit eindeutig.
- **Für jedes Ziel der neuere Bericht** (`latestIntel` im Web): eigener Wissensstand `knownIntel` (Phase 63) gegen geteilte Berichte, bei gleichem Tick der eigene. Einen zweiten Speicher für eigene Berichte braucht es nicht: `knownIntel` hält schon den neuesten eigenen Stand je Ziel unabhängig von den Ereignissen (Frage des Users, 2026-12-14).
- **KI:** `aiFreshIntel` nimmt den eigenen `knownIntel` oder einen neueren Eintrag aus dem Speicher der Allianz; KI-Imperien in Allianzen teilen immer (`sharesReport`).
- **Sperre im Spielstand (`allianceExits`)**, nicht an der Allianz: Sie muss auch eine Auflösung überdauern. Abgelaufene Einträge fallen beim nächsten Austritt weg; die Spielersicht zeigt nur die eigenen, noch laufenden.
- **Wiedereintritt nur in dieselbe Allianz gesperrt:** Der Missbrauch ist „raus, angreifen, wieder rein“; ein Wechsel in eine andere Allianz bleibt sofort möglich.
- **„Kein Beitritt bei laufendem Angriff“** prüft nur der volle Stand (der Client kennt fremde Flotten nicht). Bekannte Nebenwirkung: Eine Ablehnung verrät, dass eine Flotte dieser Allianz unterwegs ist; vertretbar, weil die Allianz selbst einlädt.
- **Version:** in die offene Version 0.96.0 eingearbeitet (Tag `v0.96.0` gab es zu Beginn der Überarbeitung nicht); keine neue Protokollversion (0.96.0 hebt sie schon von 48 auf 51), Spielstand bleibt Version 26 (nur optionale Felder).

## Arbeitspakete
- [x] game-core: `allianceExits`, Prüfungen in `checkAllianceAction`/`checkTarget`, Werte in `constants/limits.ts`
- [x] Überarbeitung game-core: `ALLY_ATTACKED`/`allyAttackWarnings` entfernt, `ALLY_COMBAT`/`allyCombatEvents` in `tick.ts`; `SPY.share`, `Fleet.share`, `SPY_REPORT.shared`, `ALLIANCE_SHARE_REPORT`; Speicher `allianceIntel` (`addSharedReport`, `storeSharedReports`, `allianceReportsForView`, Aufräumen in `removeMember`); `aiFreshIntel` aus dem Speicher; Protokoll-Parser
- [x] Server: Systemnachricht im Allianz-Kanal je Kampf (`ChatService.system`, `GameRoom.postAllyNotices`)
- [x] Web: Ereignistext und Icon `ALLY_COMBAT`, Systemnachricht im Chat, Schalter „Mit Allianz teilen“ im Spionageformular, Einstellung „Aufklärung mit der Allianz teilen“, Knopf am Bericht, Quelle im IntelPanel, Angriffs-/Spionageformular und Kampfrechner, Filter „Allianz“, Texte DE/EN
- [x] Unit-Tests (`alliances.test.ts`, `aiDiplomacy.test.ts`, `chat.test.ts`, `settings.test.ts`), Server-Test (`room.test.ts`)
- [x] Browser-Tests: `online/trade-alliance.spec.ts` (neuer Test auf dem Admin-Testserver: Teilen-Knopf, Häkchen, Filter, Quelle in Aufklärung, Kampfrechner und Angriffsformular), `mobile/online.spec.ts` (Filter, Schalter im Spionageformular); Screenshots geprüft
- [x] Version 0.96.0, CHANGELOG und Neuigkeiten umgeschrieben; Backlog Idee 9 ergänzt

## Statuslog
- 2026-12-14: Phase angelegt und umgesetzt. Typecheck grün, Unit-Tests 123 Dateien / 1586 Tests grün (vor Server-Test), Web-Build grün, Playwright `trade-alliance` (chromium) und `mobile/online` „Allianz passt“ (mobile, iphone) grün.
- 2026-12-14 (Überarbeitung nach Entscheidungen des Users): Vorwarnung durch Kampfmeldung ersetzt, Teilen gezielt mit eigenem Speicher, Quelle in IntelPanel und Angriffsplanung. Typecheck grün, Unit-Tests 125 Dateien / 1621 Tests grün, Web-Build grün; Playwright `online/trade-alliance.spec.ts` (chromium, 4 Tests) und `mobile/online.spec.ts` „Allianz passt“ (mobile, iphone) grün; Screenshots `46c`, `46d` und `mobile-*-35-allianz-spionage` geprüft.
- 2026-12-14: veröffentlicht als v0.96.0 (Commit 6c750cf; E2E 49362353819 vollständig grün mit chromium, mobile, iphone; Release, Pages und Deploy server grün; `/health` meldet 0.96.0, Protokoll 51).

## Implementierungsnotizen
- Der Browser-Test fürs Teilen läuft auf dem Admin-Testserver (Port 8789): Dort gibt der Admin-Editor Spione, und `/test/tick` löst die Ankunft sofort aus. Die Erfolgschance einer Spionage ist nach oben begrenzt und der Testserver würfelt mit festem Startwert; der Test wiederholt die zweite Aufklärung deshalb, bis ein erfolgreicher (teilbarer) Bericht da ist.
- Unter Anfängerschutz zeigt die Galaxie keine erreichbaren Ziele; der Smartphone-Test öffnet das Spionageformular über `#galaxy/spy-<Ziel>`.

## Offene Punkte
- Kampfmeldung im Browser-Test nicht abgedeckt (neue Imperien haben Anfängerschutz); Kern- und Servertests decken sie ab.
- Teilen aus dem IntelPanel (je Ziel, auch wenn der Bericht schon aus den Ereignissen gefallen ist) wäre eine mögliche Ergänzung; bisher nur am Bericht.
