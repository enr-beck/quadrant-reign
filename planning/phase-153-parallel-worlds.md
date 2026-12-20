# Phase 153: Mehrere Welten mit eigener Tickzeit

> Übersicht: [plan.md](plan.md) · Stand: ✅ umgesetzt und veröffentlicht 2026-12-20 (Version 0.110.0) (Backlog „Welten mit eigenem Tempo / Turbo-Seasons“, User 2026-12-13)

## Ausgangslage
- Ein Serverprozess führt genau einen Spielstand: `server.ts` bekommt einen `GameRoom` (`room.ts`), dazu je eine Datei für Spielstand (`data/game.json`), Chat (`chat.db`), Konten (`accounts.db`), Season-Archiv (`seasons.db`), Angriffsprotokoll/Berichte und Einstellungen (`settings.json`).
- Die Tickzeit ist schon Serverkonfiguration (`TICK_SECONDS`) und seit Phase 100 zur Laufzeit im Admin-Bereich änderbar, gilt aber für den ganzen Server. Ebenso Spielerzahl, KI je Rasse, Siegbedingung u. a. (`config.ts`, Einstellungen mit `env`).
- Seasons (Ende, Archiv, automatischer Neustart, Hall of Fame, „Meine Seasons“) gibt es seit den Phasen 69/90/104/125, aber nur nacheinander, nicht gleichzeitig.
- Die öffentliche Season-Übersicht auf der Startseite (Phase 88) zeigt eine Season; das Web kennt eine feste Serveradresse (`apps/web/src/game/online.ts`, freie Wahl nur für Tests per `VITE_SERVER_SELECTION`).
- Das Balancing rechnet in Ticks (Bauzeiten, Flugzeiten, Anfängerschutz, Schonfristen; über 60 `*_TICKS`-Werte in `constants/`) und ist für alle gleich.

## Ziel & Scope
- **Mehrere Welten (Seasons) gleichzeitig** auf einem Server, jede mit eigener Tickzeit (z. B. Normal und Turbo) und eigenem Season-Rhythmus.
- Spieler wählen beim Beitritt die Welt; die Startseite listet alle Welten mit Name, Tempo, Spielerzahl, Start und geplantem Ende.
- Season-Archiv, Hall of Fame und „Meine Seasons“ je Welt.
- **Nicht** im Scope (Vorschlag, siehe Entscheidungen): je Welt eigenes Balancing über die Tickzeit hinaus; Welten zur Laufzeit im Admin-Bereich anlegen/löschen; Erfolge je Konto.

## Entscheidungen
Alle Entscheidungen getroffen (User, 2026-12-20):

1. **Aufbau auf dem Server:** ✅ (B) ein Prozess je Welt (User, 2026-12-20).
   - (A) Ein Prozess mit mehreren Spielständen: `GameRoom` je Welt, Welt-ID beim Beitritt im Protokoll, Tick-Timer je Welt. Ein Dienst, aber großer Umbau von `server.ts`/Handlern, ein Fehler oder langer Tick in einer Welt bremst alle.
   - (B) **Empfehlung:** ein Prozess je Welt (eigener Port, eigener Datenordner, eigener systemd-Dienst), nginx leitet z. B. `/w/<welt>` weiter. Der Server bleibt fast unverändert; Welten sind sauber getrennt (Absturz, Neustart, Sicherung, Deploy). Dafür mehr Betrieb (Dienste, Deploy-Skripte, Arbeitsspeicher je Prozess).
2. **Konten:** ✅ ein Login für alle Welten (User, 2026-12-20). ein Login für alle Welten (gemeinsame `accounts.db`, ein Imperium je Welt und Konto; **Empfehlung**) oder getrennte Konten je Welt (einfacher, aber lästig für Spieler).
3. **Welten zum Start:** ✅ (User, 2026-12-20) die jetzige Welt wird die „Dev“-Welt (Tickzeit ändert sich kurzfristig), neu dazu eine Welt mit 60 und eine mit 30 Minuten je Tick. Namen nach Sternen, Reihenfolge in Weltliste und Auswahl: **Vega** (60 min), **Altair** (30 min), **Prisma** (Dev, bisherige Welt). Weitere Welten später ebenfalls nach Sternen (z. B. Rigel, Deneb). Weltnamen sind Eigennamen und werden nicht übersetzt (stehen in der Weltkonfiguration, nicht in den Sprachdateien). Ursprünglicher Vorschlag: Welche Welten mit welcher Tickzeit? Vorschlag: die bisherige Welt bleibt „Normal“ (heutige Tickzeit), dazu eine „Turbo“-Welt mit kurzen Ticks und kurzer Season-Laufzeit. Weitere (z. B. Hardcore/Easy) später per Konfiguration.
4. **Balancing je Welt:** ✅ wie empfohlen (User, 2026-12-20). (a) **Empfehlung** für diese Phase: nur Tickzeit und die vorhandenen Laufzeit-Einstellungen (Spielerzahl, KI je Rasse, Siegbedingung, Season-Laufzeit/Auto-Start) je Welt, Werte in Ticks bleiben gleich; (b) zusätzlich tickabhängige Werte (Anfängerschutz, Bauzeiten, Flugzeiten) je Welt skalieren: braucht Balancing-Profile in `game-core` statt fester Konstanten → eigene Folgephase.
5. **Mehrere Welten gleichzeitig spielen:** ✅ wie empfohlen (User, 2026-12-20). darf ein Spieler in mehreren Welten zugleich ein Imperium haben und im Web umschalten (**Empfehlung**, Welt-Umschalter im Kopf), oder nur eine Welt auf einmal?
6. **Welten verwalten:** ✅ (User, 2026-12-20) Die Konfigurationsdatei legt nur fest, welche Welten es gibt (ID, Name, Port, Datenordner, Start-Tickzeit). Tickzeit und die übrigen Laufzeit-Einstellungen aus Phase 100 bleiben je Welt im Admin-Bereich dieser Welt änderbar (`settings.json` je Datenordner). Ursprünglich: per Konfigurationsdatei und Deploy (**Empfehlung**, z. B. `deploy/worlds.json` mit ID, Name, Port, Tickzeit) oder im Admin-Bereich zur Laufzeit anlegen/beenden (deutlich mehr Aufwand, vor allem bei (B)).
7. **Chat und Allianzen:** ✅ wie empfohlen (User, 2026-12-20). je Welt getrennt (**Empfehlung**, folgt aus (B)) oder ein weltübergreifender Kanal zusätzlich.
8. **Admin-Bereich:** ✅ wie empfohlen (User, 2026-12-20). je Welt eigener Admin-Bereich mit Weltauswahl (**Empfehlung**) oder eine Gesamtübersicht über alle Welten (Hall of Fame/Feedback zentral).

- **Version:** 0.110.0 (Minor: Server, Protokoll 56, Deploy); ursprünglich 0.109.0 zusammen mit Phase 152, die aber vorher als v0.109.0 veröffentlicht wurde; 0.108.0 wurde während der Umsetzung getaggt.

## Arbeitspakete
- [x] Weltkonfiguration `deploy/worlds.json` (ID, Name, Pfad, Port, Start-Tickzeit; Reihenfolge = Anzeige): Vega `/w/vega` 8790 3600 s, Altair `/w/altair` 8791 1800 s, Prisma `/` 8787 (bisheriger Dienst und Datenordner, Tickzeit bleibt)
- [x] Server: `WORLDS_FILE`/`WORLD_ID` (`apps/server/src/worlds.ts`, Prüfung beim Start), Welt in `SEASONS_INFO` (`world`, `worlds`) und `/health` (`world`); Protokoll 55 → 56
- [x] Gemeinsame `accounts.db`: `busy_timeout` 2 s, `BEGIN IMMEDIATE`; `BACKUP_ACCOUNTS=false` in allen Welten außer Prisma (Sicherung/Wiederherstellen ohne Konten); Hinweis beim Wiederherstellen der Konten
- [x] Deploy: `setup-server.sh` legt `quadrant-reign@<id>`-Dienste, `/etc/quadrant-reign/worlds/<id>.env` (einmalig), Datenordner `/var/lib/quadrant-reign/worlds/<id>` und Caddy-Routen `/w/<id>` an; `deploy.sh` sichert, startet und prüft alle installierten Welten (Rollback aller); `--world <id>` für `quadrant-reign-backup`/`-season`; Überwachung (`monitor.yml`) je Welt, 404 = noch nicht installiert (Warnung)
- [x] Web: Weltauswahl (`WorldPicker`) auf der Startseite mit Tempo, Spielern, Season-Ende; Anmelden/Fortsetzen in der gewählten Welt; Sitzung gilt in allen Welten desselben Servers; Auswahlfeld „Welt“ neben der Tick-Anzeige (Welten mit eigenem Imperium, Wechsel direkt; „Andere Welt wählen …“ zur Startseite); Season-Übersicht und Hall of Fame der gewählten Welt; Texte in allen 8 Sprachen
- [x] Hall of Fame / „Meine Seasons“ je Welt: ergibt sich aus dem eigenen `seasons.db` jeder Welt (Startseite zeigt die gewählte Welt, Konto-Reiter die verbundene)
- [x] Tests: `worlds.test.ts`, `sqlite.test.ts`, `backup.test.ts`, `server/seasons.test.ts`, `server/connection.test.ts` (Server); `worlds.test.ts`, `online.test.ts`, `seasonsInfo.test.ts` (Web); Browser-Tests `e2e/online/join.spec.ts` „Welt wählen …“ und `e2e/mobile/online.spec.ts` „Weltauswahl …“ (Route `routeWorlds` täuscht zwei Welten auf dem Testserver vor)
- [x] Hilfe (online, 8 Sprachen) und Spielanleitung `docs/gameplay*.md`
- [x] Version 0.110.0, CHANGELOG, Neuigkeiten

## Statuslog
- 2026-12-20: Phase angelegt, offene Entscheidungen 1–8 an den User.
- 2026-12-20: Entscheidung 1: ein Prozess je Welt.
- 2026-12-20: Entscheidungen 2, 4, 5, 7, 8 wie empfohlen; 3: Dev-Welt plus 60- und 30-Minuten-Welt; 6 präzisiert und bestätigt; Namen Vega (60 min), Altair (30 min), Prisma (Dev) in dieser Reihenfolge.
- 2026-12-20: Umsetzung. v0.108.0 wurde während der Arbeit getaggt, die Phase bekommt deshalb 0.109.0. Typecheck grün; Unit-Tests game-core 1168, Server 307 + neue, Web 463 + neue grün; Web-Build grün; Browser-Tests `e2e/online/{join,season,accounts}.spec.ts` (chromium, 16) und „Weltauswahl“ (mobile 412/360) grün, `iphone` nur auf GitHub (kein WebKit in der Cloud-Sitzung). Screenshots der Anleitung: in der Cloud-Sitzung weichen alle Bilder durch andere Schriftdarstellung ab, deshalb verworfen; die Anleitung zeigt keine geänderte Ansicht (Startbildschirm im Einzelspieler-Modus).
- 2026-12-20: Wunsch des Users: „Welt wechseln“ im Spielmenü wird ein Auswahlfeld „Welt“ mit allen Welten, in denen das Konto ein Imperium hat (Wechsel direkt), plus „Andere Welt wählen …“ (Startseite). Dafür nimmt `SEASONS_INFO_QUERY` optional `session` an, `SEASONS_INFO` meldet dann `empire` (Name oder null, ohne Anmeldung); Protokoll bleibt 56 (0.109.0 noch offen). Abfrage erst beim Öffnen des Menüs.
- 2026-12-20: Auf Wunsch des Users steht das Auswahlfeld „Welt“ statt im Menü neben der Tick-Anzeige (Statusleiste, Desktop und Smartphone; Varianten neben Feedback/Menü verglichen, auf dem Smartphone bräuchte die nur eine eigene Zeile). Imperien werden beim Betreten einer Welt abgefragt. Bei 360 px rutscht „online“ in eine eigene Zeile.
- 2026-12-20: Wunsch des Users: neue Welten anlegen und anzeigen, Beitritt erst ab einem Termin. Umgesetzt als **Eröffnung** je Welt (Empfehlung „ruht bis zur Eröffnung“, Entscheidung des Users steht noch aus): `opensAt` im Spielstand, Admin → Seasons → „Eröffnung der Welt“ (`ADMIN_WORLD_OPENING`, Termin in der Zukunft, höchstens 1 Jahr), optional `opensAt` in `worlds.json` für eine neu angelegte Welt. Bis dahin keine Ticks, neue Imperien nur für Admin-Konten (`WORLD_NOT_OPEN`), Startseite und Spiel zeigen den Termin; zur Eröffnung frische Season ohne Archiv-Eintrag. „Eröffnung aufheben“ öffnet sofort ohne neue Season. Typecheck grün, Unit-Tests 1950 grün, E2E chromium (Welten, Admin) und mobile (Admin-Seasons) grün.
- 2026-12-20: master hat v0.109.0 (Phase 152) und v0.109.1 (kompakter Kopf auf dem Smartphone) veröffentlicht. Diese Phase wird deshalb 0.110.0 (eigener CHANGELOG-/Neuigkeiten-Abschnitt); beim Merge die Weltauswahl in die neue Statusleiste eingesetzt.
- 2026-12-20: Eröffnung von Vega und Altair laut User am 1.1.2027 um 18:00 (`opensAt` in `deploy/worlds.json`; wirkt beim ersten Start der Welt nach `setup-server.sh`).
- 2026-12-20: Ein paralleler Thread hat Phase 155 (Panels über mehrere Zeilen) in die noch offene 0.110.0 gelegt; beide Phasen teilen sich 0.110.0 (CHANGELOG/Neuigkeiten zusammengeführt, Titel „Mehrere Welten und hohe Panels“). Protokoll 56 gilt für beide.
- 2026-12-20: Ein paralleler Thread hat Phase 152 (Auffällige Anfragen protokollieren) und 0.109.0 auf master belegt. Diese Phase heißt deshalb 153 (neuer Branch `feature/claude-phase-153-parallel-worlds`, PR #35 geschlossen); beide Phasen liegen in der offenen Version 0.109.0 (Protokoll 56). Typecheck, Server-Tests (313) und news.test.ts nach dem Merge grün.
- 2026-12-20: Veröffentlicht als v0.110.0 (4e541bc): E2E, Release, Deploy web, Deploy server und Pages grün, `/health` meldet 0.110.0 (Protokoll 56).
- 2026-12-20: User bestätigt die Eröffnungsregel (neue Welt ruht bis zum Termin, Beitritt bis dahin nur für Admin-Konten).
- 2026-12-20: `setup-server.sh` auf dem Live-Server: erster Lauf brach bei den sudo-Regeln ab (Ubuntu 26.04 nutzt sudo-rs, das Platzhalter wie `quadrant-reign@*` ablehnt); alte Regeln sofort wiederhergestellt, Skript auf eine Regel je Welt umgestellt (geprüft vor dem Einsetzen), zweiter Lauf vollständig. Vega und Altair laufen (Tick 0), `/w/vega/health` und `/w/altair/health` antworten. Sicherung der vorherigen Konfiguration: `/root/setup-0.110.0` auf dem Server.

## Implementierungsnotizen
- Ein Server ohne `WORLDS_FILE` verhält sich wie bisher; die Web-Oberfläche zeigt die Weltauswahl nur, wenn der Server Welten meldet (älterer Server: keine Auswahl).
- Die Weltliste fragt das Web beim feststehenden Server (`VITE_GAME_SERVER_URL`, = Prisma) ab, die Daten je Welt bei der jeweiligen Welt. Fällt Prisma aus, fehlt die Auswahl; Spieler mit gespeicherter Anmeldung verbinden trotzdem mit ihrer Welt.
- Gelöschte Konten: Imperien in anderen Welten übernimmt die KI beim nächsten Start dieser Welt (`releaseDeletedAccounts` beim Start, wie nach dem Zurückspielen nur des Spielstands).

## Offene Punkte
- **Neustart von `quadrant-reign` (Prisma)** steht aus: Der laufende Dienst kennt `WORLDS_FILE`/`WORLD_ID` erst danach (`/health` meldet bis dahin `world: null`, die Startseite zeigt keine Weltauswahl).
- Arbeitsspeicher: Der Hetzner-Server hat 1 GB RAM plus 1 GB Swap; drei Prozesse statt einem. Nach dem Start `systemctl status quadrant-reign quadrant-reign@vega quadrant-reign@altair` (Speicher) beobachten; neue Welten starten klein (wenige Imperien), Prisma ist der größte Spielstand.
- Gelöschte Konten in anderen Welten erst beim nächsten Neustart freigeben; ggf. später regelmäßig prüfen.
- Datenexport im Konto enthält nur das Imperium der verbundenen Welt.
- Rassenbalance hängt vom Tempo ab (lange Flüge bei langen Ticks): erst beobachten, dann ggf. Folgephase für Balancing je Welt.
