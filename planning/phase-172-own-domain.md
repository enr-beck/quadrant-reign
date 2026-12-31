# Phase 172: Eigene Adresse quadrant-reign.softcapgames.com

> Übersicht: [plan.md](plan.md) · Stand: 🚧 vorbereitet, noch nicht live (Auftrag des Users, Backlog „Eigene Domain statt sslip.io“)

## Ausgangslage
Das Spiel läuft unter `quadrant-reign.5-222-85-223.sslip.io`, die Spielserver unter `5-222-85-223.sslip.io`. Der User hat softcapgames.com; jedes Spiel bekommt dort eine Subdomain. Browser trennen Speicher und Anmeldung nach Adresse, deshalb müssen Einzelspiel und Einstellungen mitkommen, und Kontospieler melden sich einmal neu an. Vega und Altair eröffnen laut `deploy/worlds.json` am 2027-01-01 um 18 Uhr: Vorher trifft das am wenigsten Spieler.

## Ziel & Scope
- Neue Adresse für Weboberfläche und Spielserver, die alten Adressen funktionieren weiter.
- Unter der alten Adresse zeigt die Oberfläche die Umzugsseite aus Phase 138, auch bei GitHub Pages (direkt zum neuen Ziel).
- Datenschutz, Impressum und Lizenzen öffnen einen eigenen Tab (Wunsch des Users für alle Spiele).
- **Nicht** im Scope: alte Adressen abschalten; Sitzungen von Konten mitnehmen (Entscheidung aus Phase 138).

## Entscheidungen
- **Umzugsseite ohne zweiten Build:** Jeder Build kennt seine offizielle Adresse (`VITE_WEB_URL` aus der Variable `WEB_URL`) und zeigt unter jeder anderen die Umzugsseite (`move/address.ts`). Caddy liefert unter beiden Namen dieselben Dateien. Der Link führt in dieselbe Welt bzw. ins Einzelspiel. Die Deploy-Workflows brechen ab, wenn die offizielle Adresse nicht antwortet.
- **Serveradresse gleich mit umstellen** (`VITE_GAME_SERVER_URL`): Am neuen Ort gibt es noch keine Anmeldungen, später kostete der Wechsel alle ein zweites Mal die Anmeldung. Bedingung: Alle Welten bekommen die neue Oberfläche. Solange eine Welt noch einen Build mit der alten Serveradresse hat, gilt die Anmeldung der Übersicht dort nicht.
- **Server:** `deploy/change-address.sh` statt `setup-server.sh`, das auch Pakete, SSH und Deploy-Schlüssel anfasst. Das Skript zeigt die Änderungen, fragt und stellt bei einem Fehler die alten Dateien wieder her.
- **`ALLOWED_ORIGINS`:** neuer Eintrag am Ende, weil der erste https-Eintrag der Absender der Push-Nachrichten ist.
- **Push:** Der Umzug beendet das Abo der alten Adresse, sonst käme alles doppelt. Am neuen Ort schaltet man es neu ein.
- **Rechtsseiten:** Der neue Tab zeigt die Übersicht (`/#privacy`), nicht die Welt: Ein zweiter Tab derselben Welt würde dem Spiel die Verbindung nehmen.
- **Version:** 0.114.1 (nur Oberfläche und Deploy); Protokollversion bleibt.

## Arbeitspakete
- [x] Web: `move/address.ts`, Umzugsseite, Texte in 8 Sprachen, Links zu den Rechtsseiten
- [x] Deploy: Caddyfile mit beiden Adressen, `change-address.sh`, Prüfung in den Workflows, `promote-check.mjs`
- [x] Tests: `address.test.ts`, `transfer.test.ts`, `app.spec.ts`, `test-caddy.mjs`, `test-change-address.sh`
- [x] README, CHANGELOG, Neuigkeiten, Skills
- [ ] Live (User), in dieser Reihenfolge:
  1. `change-address.sh` auf dem Server ausführen; das bisherige Spiel antwortet danach auch unter der neuen Adresse
  2. Variablen `WEB_URL=https://quadrant-reign.softcapgames.com` und `VITE_GAME_SERVER_URL=wss://quadrant-reign.softcapgames.com`
  3. Tag `v0.114.1` (Übersicht, Einzelspiel, Prisma, GitHub Pages)
  4. gleich danach `/promote` für Vega und Altair
  5. Umzug, Anmeldung und alle Welten unter der neuen Adresse prüfen, dann den Link auf www.softcapgames.com umstellen

## Statuslog
- 2026-12-29: Phase angelegt und umgesetzt, noch nicht veröffentlicht. Typecheck ✓, Unit-Tests 2132/2132 ✓, Build ✓, `app`, `achievements` und `start-nav` in `chromium` und `mobile` 94/94 ✓ (`iphone` erst auf GitHub), `test-deploy.sh`, `test-change-address.sh` und `test-caddy.mjs` ✓. Umzug mit echtem Build hinter Caddy zwischen zwei lokalen Adressen ✓.
- 2026-12-31: Tag `v0.114.2` auf `f744714` (Logo auf der Startseite); E2E-Lauf 52889391491 voll und grün, Release, Deploy web und Pages grün. Screenshots auf dem Entwicklungsrechner neu erzeugt. Übersicht und Oberfläche von Prisma 0.114.2; Vega/Altair auf 0.114.2 freigegeben (User), Lauf 52968342741 grün. Direkt davor lief der noch wartende Lauf 52613885361 mit `v0.114.1` durch, den der User ebenfalls freigegeben hatte.

## Offene Punkte
- Umzug mit installierter App auf einem echten Gerät ausprobieren (User). Ob der eigene Tab der Rechtsseiten dort im Browser oder in der App aufgeht, entscheidet das Gerät: Die Seiten gehören zur selben Adresse.
- `ALLOWED_ORIGINS` behält die alten Adressen, bis keine alten Clients mehr verbinden.
