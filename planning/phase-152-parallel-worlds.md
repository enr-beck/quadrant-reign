# Phase 152: Mehrere Welten mit eigener Tickzeit

> Übersicht: [plan.md](plan.md) · Stand: 🚧 Planung abgeschlossen, Umsetzung offen (Backlog „Welten mit eigenem Tempo / Turbo-Seasons“, User 2026-12-13)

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

- **Version:** Server, Protokoll und Spielstand betroffen. 0.108.0 ist noch nicht getaggt; nach der Regel kommt die Phase in die dann offene Version. Bei (B) wird die Umsetzung voraussichtlich in mehrere Schritte geteilt.

## Arbeitspakete
Reihenfolge der Umsetzung (je Schritt Tests und `/verify`):
- [ ] Weltkonfiguration (z. B. `deploy/worlds.json`: ID, Name, Reihenfolge, Port, Datenordner, Start-Tickzeit); Prisma = bestehender Datenordner, damit die laufende Season ohne Umzug weiterläuft
- [ ] Server: Konfiguration je Welt (Welt-ID, Name, Datenordner, Port), gemeinsame `accounts.db` für mehrere Prozesse (SQLite WAL, Sperren prüfen), Welt-ID in Season-Archiv und `/health`
- [ ] Öffentliche Weltliste (Erweiterung der Season-Übersicht aus Phase 88): Endpunkt, der alle Welten mit Tempo, Spielerzahl, Start/Ende liefert
- [ ] Deploy: systemd-Vorlage je Welt, nginx-Weiterleitung, Sicherungen je Welt (`deploy/`, `deploy-server.yml`)
- [ ] Web: Weltauswahl auf der Startseite, Welt-Umschalter, gespeicherte Sitzung je Welt; Texte in allen Sprachen
- [ ] Hall of Fame / „Meine Seasons“ je Welt
- [ ] Tests: Server (`apps/server/test/server/seasons.test.ts` u. a.), Browser-Tests Desktop und Smartphone (`e2e/online/join.spec.ts`, `e2e/mobile/online.spec.ts`)
- [ ] Hilfe und Spielanleitung (Welten, Tempo)
- [ ] Version, CHANGELOG, Neuigkeiten (`/release`)

## Statuslog
- 2026-12-20: Phase angelegt, offene Entscheidungen 1–8 an den User.
- 2026-12-20: Entscheidung 1: ein Prozess je Welt.
- 2026-12-20: Entscheidungen 2, 4, 5, 7, 8 wie empfohlen; 3: Dev-Welt plus 60- und 30-Minuten-Welt; 6 präzisiert und bestätigt; Namen Vega (60 min), Altair (30 min), Prisma (Dev) in dieser Reihenfolge.

## Offene Punkte
- Wie viel Arbeitsspeicher braucht ein Serverprozess live, passt eine zweite Welt auf den Hetzner-Server?
- Rassenbalance hängt vom Tempo ab (lange Flüge bei langen Ticks): erst beobachten, dann ggf. Folgephase für Balancing je Welt.
