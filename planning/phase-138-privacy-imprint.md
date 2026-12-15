# Phase 138: Datenschutzerklärung und Impressum

> Übersicht: [plan.md](plan.md) · Stand: ✅ umgesetzt 2026-12-15 (Version 0.100.0; AV-Vertrag und Generator-Abgleich vor der Bekanntmachung, Backlog F) (Backlog D, User 2026-12-13; Voraussetzung für Bekanntmachung auf Reddit, Backlog F)

## Ausgangslage
Das Spiel verarbeitet personenbezogene Daten (Konten, IP-Adressen, Chat, Feedback), hat aber weder Datenschutzerklärung (Art. 13 DSGVO) noch Impressum (§ 5 DDG). Bevor öffentlich um Tester geworben wird (r/PBBG, r/playmygame), müssen beide da sein. Die Recherche des Users (Checkliste einer KI, 2026-12-15) deckt die Pflichtbausteine ab: Verantwortlicher, Betroffenenrechte, Beschwerderecht, TLS, Hosting (GitHub Pages, Hetzner), Konten, lokale Speicherung (§ 25 Abs. 2 TDDDG). Keine Rechtsberatung, der Text wird mit einem Generator (eRecht24, Dr. Schwenke) abgeglichen.

## Ziel & Scope
- Datenbestand vollständig aufnehmen (siehe unten): welche Daten, wo, wie lange, was beim Löschen eines Kontos passiert
- Lücken im Code und auf dem Server schließen, damit die Erklärung stimmt (Fristen für das Log, Ruhmeshalle beim Löschen)
- Zwei Seiten „Datenschutz“ und „Impressum“ auf DE und EN, vom Startbildschirm und aus dem Spiel erreichbar
- **Nicht** im Scope: AGB und Zahlungsanbieter (erst mit Premium, [premium.md](premium.md)), E-Mail-Adressen („Passwort vergessen“ bleibt im Backlog), eigene Domain (eigener Backlog-Punkt, beeinflusst aber den Text)

## Datenaufnahme (Stand 2026-12-15, aus dem Code)

### Auf dem Spielserver (Hetzner, SQLite-Dateien und Spielstand)
| Daten | Datei/Tabelle | Inhalt | Frist | Beim Löschen des Kontos |
|---|---|---|---|---|
| Konto | `accounts.db` / `accounts` | Benutzername (frei wählbar, kann ein Klarname sein), Passwort-Hash, Erstellzeit | bis zur Löschung | gelöscht |
| Sitzungen | `accounts.db` / `sessions` | nur Hash des Tokens, Ablauf | `SESSION_DAYS` = 30 Tage | gelöscht |
| Spielstand | `game.json` | Imperium (Name, Rasse, Wappen, Spieldaten), Zuordnung Konto ↔ Imperium | Season-Dauer | Imperium geht an die KI, bekommt einen KI-Namen, verlässt Allianzen |
| Chat | `chat.db` / `chat`, `chat_rooms`, `chat_members`, `chat_blocks`, `chat_reactions` | Nachrichten mit Imperium-ID und Namen, Räume, Blockierungen, Reaktionen | `CHAT_KEEP_DAYS` = 90 Tage | alles gelöscht (`removeEmpire`) |
| Chat-Meldungen | `chat.db` / `chat_reports` | Melder, Gemeldeter (Name), Grund, Kontext (Nachrichten) | 90 Tage nach Eingang (AP 3) | Name des Melders entfernt; Name des Gemeldeten und Kontext bleiben (Moderation) |
| Kampf-/Spionageprotokoll, Berichtsarchiv | `hostility.db` / `hostility`, `reports` | Ereignisse mit Imperium-Namen | `HOSTILITY_KEEP_DAYS` = 90 Tage | bleibt bis Fristablauf (alte Imperium-Namen) |
| Feedback | `feedback.db` / `feedback` | Text, Kontext, Konto-ID, Benutzername, Imperium | unbegrenzt | anonymisiert (`anonymizeAccount`) |
| Ruhmeshalle | `seasons.db` / `standings`, `samples` | je beendeter Season: Imperium-Name, Rasse, Wappen, Punkte, Konto-ID | unbegrenzt | Konto-ID entfernt (AP 2), Name bleibt (AP 2b) |
| Season-Archiv | `seasons.db` / `seasons.raw_file` + Datei | Spielstand der beendeten Season inkl. `players[].accountId` | unbegrenzt | Spielereintrag entfernt (AP 2) |
| Admin-Protokoll | im Spielstand | letzte 200 Eingriffe der Spielleitung mit Imperium-IDs/-Namen | rollierend (`ADMIN_LOG_SIZE`) | Name wird auf den KI-Namen umgeschrieben |
| Sicherungen | `backups/` | alle obigen Dateien (gzip) | stündlich, 48 Sätze = 2 Tage; dazu bis zu 5 Sätze „vor Wiederherstellung“, höchstens 14 Tage (AP 3) | gelöschte Konten bleiben bis zur Rotation in den Sicherungen |
| Dienst-Log | journald (`journalctl -u …`) | **IP-Adressen** bei Registrierung, Passwortänderung, Kontolöschung, abgelehnten Anmeldungen/Limits, Admin-Ablehnungen; Benutzernamen | 14 Tage (AP 1, live seit 2026-12-15) | bleibt bis Fristablauf |
| IP im Speicher | `security.ts`, Limiter | IP je Verbindung für Verbindungs-, Anmelde-, Feedback- und Beitrittslimits | nur im Arbeitsspeicher, gleitende Fenster | – |
| Caddy | `/etc/caddy/Caddyfile` | TLS-Terminierung und WebSocket-Proxy; **keine Zugriffslogs** (keine `log`-Direktive), die Backlog-Annahme war falsch | – | – |

Datenexport für Spieler gibt es (`exportAccount`, Imperium, Chat, Admin-Einträge); Löschen per Passwort im Konto-Dialog.

### Im Browser (nur technisch notwendig, kein Banner)
- `localStorage`: Einzelspiel-Spielstand, Sitzungs-Token des Kontos, Lesemarken (Chat, Ereignisse, Abwesenheit), ausgeblendete Hinweise, eingeklappte Panels, Layout der Kommandozentrale, Einstellungen (Sprache, Theme, Größe)
- `sessionStorage`: Schutz vor Neulade-Schleifen (`main.tsx`)
- Keine Cookies, keine externen Fonts, CDNs, Analytics oder eingebetteten Dienste

### Dritte
- **GitHub Pages** (GitHub Inc., USA): liefert den Web-Client aus und speichert dabei Zugriffsdaten (IP, Zeit, Browser) in eigenen Logs. Drittlandtransfer, Rechtsgrundlage Art. 6 Abs. 1 lit. f, DPF. Einen AV-Vertrag gibt es für normale Konten vermutlich nicht (prüfen).
- **Hetzner Online GmbH** (Gunzenhausen): Server, Auftragsverarbeiter, AV-Vertrag in der Hetzner-Konsole abschließen (User).
- **sslip.io**: löst nur den Hostnamen in die IP auf (DNS-Anfrage des Browsers), sieht keine Spieldaten; entfällt mit eigener Domain.

## Entscheidungen
- **Texte:** DE und EN über die Sprachdateien (neuer Bereich oder `help`).
- **Persönliche Angaben (User, 2026-12-15):** Name, Anschrift und Kontakt stehen **nicht im öffentlichen Repo**. Sie liegen auf dem Server (z. B. `/etc/quadrant-reign/imprint.json`, vom Setup nie überschrieben) und kommen zur Laufzeit auf die Seite; im Repo nur Struktur und Texte.
- **Frontend-Hosting (User, 2026-12-15):** Umzug von GitHub Pages zu Hetzner (Caddy liefert die gebauten Dateien aus). Kein Drittlandtransfer, Datenschutzerklärung nennt nur Hetzner. Folgen: neuer Origin (localStorage, Service Worker, installierte App), CSP als HTTP-Header statt `<meta>`, `ALLOWED_ORIGINS`, Deploy der Web-Dateien bei jedem Versions-Tag statt `pages.yml`.
- **Adresse (User, 2026-12-15):** Umzug jetzt auf sslip.io, eigene Domain später (zweiter Adresswechsel in Kauf genommen). Die Seite liegt auf der Subdomain `https://quadrant-reign.5-222-85-223.sslip.io` (User: Subdomain statt Pfad, damit weitere Projekte eigene Origins bekommen; `localStorage` trennt nur nach Origin). Die bloße Adresse leitet Browser weiter und bleibt Spielserver-Adresse: `VITE_GAME_SERVER_URL` bleibt `wss://5-222-85-223.sslip.io`, weil gespeicherte Logins an die Server-URL gebunden sind (`recordForServer`).
- **Alte Adresse (User, 2026-12-15):** GitHub Pages wird zur Umzugsseite, die Einzelspiel-Stand und Einstellungen an die neue Adresse überträgt.
- **Ruhmeshalle (User, 2026-12-15):** Der Imperium-Name eines gelöschten Kontos bleibt in vergangenen Seasons stehen (öffentliches Spielergebnis); nur die Konto-ID wird entfernt (AP 2).
- **Version:** 0.100.0 (Minor: Server, Deploy, Kontolöschung); Protokollversion bleibt 53.

## Arbeitspakete
- [x] Datenaufnahme (oben)
- [x] AP 1 Server-Log: `deploy/setup-server.sh` schreibt `/etc/systemd/journald.conf.d/10-quadrant-reign-retention.conf` (`MaxRetentionSec=14day`, `MaxFileSec=1day`, systemweit, deckt auch das SSH-Log ab)
- [x] AP 1b live angewendet 2026-12-15 (vorher keine Frist, ältester Eintrag 2026-12-07); `systemd-analyze cat-config` zeigt die Werte, Dienst läuft weiter
- [x] AP 2 Kontolöschung: `SeasonStore.anonymizeAccount` leert `standings.account_id`, `anonymizeArchivedAccount` (`seasonAdmin.ts`) entfernt den Spielereintrag aus den archivierten Spielständen (`raw_file` enthielt `players[].accountId`; ein Eintrag ohne Konto und Token wäre ungültig, das Imperium bleibt im Spielstand); aufgerufen in `DELETE_ACCOUNT`; Unit-Test in `seasons.test.ts`
- [ ] AP 2c Frontend auf Hetzner (Plan):
  - [x] Repo-Teil 2026-12-15: `deploy/deploy-web.sh` (Release-Ordner, Prüfung von `index.html`/`sw.js`/`version.json` samt Version, Symlink, 3 behalten), `.github/workflows/deploy-web.yml` (Tags `v*.*.*`, E2E-Gate, Secrets/Variablen auf Repository-Ebene wie `deploy-server.yml`), `setup-server.sh` (Ordner `/var/www/quadrant-reign/releases` für `deploy`, `/etc/quadrant-reign/public/` für `imprint.json`, neues Caddyfile mit `@gameServer` für WebSocket-Upgrades, `/health`, `/imprint.json`, `file_server`; CSP-Header nur `frame-ancestors 'none'; object-src 'none'`, die Seite behält ihr `<meta>`). Caddyfile mit `caddy validate` auf dem Server geprüft (temporäre Datei, live unverändert)
  - [x] Live 2026-12-15: Ordner angelegt, Caddyfile ersetzt (alt: `/etc/caddy/Caddyfile.before-phase-138`), `ALLOWED_ORIGINS=https://enr-beck.github.io,https://5-222-85-223.sslip.io` (alt: `env.before-phase-138`, Sicherung vor dem Neustart `2026-12-15T21-20-42Z-tick1924`), Dienst neu gestartet; erster Web-Deploy per `workflow_dispatch` grün (Run 49650357716). Geprüft: `/` 200 mit Headern, `/assets/*` immutable + gzip, `sw.js` 200, `/imprint.json` 404 (noch keine Datei), WebSocket-Upgrade 101, Seite rendert im Browser ohne Fehler
  - [x] Umzugsseite und Übernahme 2026-12-15: `src/move/transfer.ts` (Schlüssel `quadrant-reign.*`, gzip + base64url im Fragment `#import=`, Grenze 900.000 Zeichen; Einzelspiel misst gepackt ≈ 410 KB nach 2000 Ticks mit 15 Gegnern), `MovePage` (Build mit `VITE_MOVED_TO`, im Dev-Server zusätzlich `?movedTo=` für Tests), `ImportPage` (ohne Konflikt sofort übernehmen, sonst Auswahl; danach `location.replace` ohne Fragment). Konto-Sitzungen reisen nicht mit (URL im Verlauf), nur Token von Imperien ohne Konto. `pages.yml` baut mit `VITE_MOVED_TO=${{ vars.WEB_URL }}` (Variable gesetzt, Abbruch ohne). Alte App bekommt die Umzugsseite über den normalen Update-Hinweis des Service Workers
  - [ ] Live wirksam mit dem Tag v0.100.0 (Pages zeigt dann die Umzugsseite, `deploy-web.yml` das Spiel); danach eine Zeit lang beide Origins in `ALLOWED_ORIGINS` lassen
  - Caddy: WebSocket-Upgrades und `/health` an den Spielserver, `/imprint.json` aus `/etc/quadrant-reign/`, alles andere `file_server` aus `/var/www/quadrant-reign/current`; Sicherheits-Header für die Seite (CSP auch als Header, `frame-ancestors` wirkt nur dort), `index.html`/Service Worker ohne Cache, gehashte Dateien lange cachebar
  - `setup-server.sh`: Ordner `/var/www/quadrant-reign/releases` für den deploy-User, neue Caddy-Konfiguration; live einmalig anwenden
  - Workflow `deploy-web.yml` bei jedem Versions-Tag (`v*.*.*`, hinter `e2e-gate.yml`): Web bauen, per SSH in ein neues Release-Verzeichnis kopieren, Symlink umstellen, die letzten 3 behalten; `pages.yml` baut nur noch die Umzugsseite
  - `ALLOWED_ORIGINS` live um `https://5-222-85-223.sslip.io` ergänzen (GitHub-Origin bleibt für die Übergangszeit)
  - Umzugsseite (Build-Variante für Pages): liest die Schlüssel des Spiels aus localStorage, packt sie (gzip, base64url) in den URL-Fragmentteil und leitet weiter; die neue Seite übernimmt sie beim Start, wenn dort noch nichts liegt, und entfernt das Fragment. Der alte Service Worker muss die Umzugsseite laden (Update-Pfad prüfen). Browser-Tests für Übertragung und Konflikt
  - Doku: README, Hilfe-Links, CLAUDE.md-Abschnitt „Veröffentlichen“
- [x] AP 3 Fristen 2026-12-15 (Entscheidungen des Users): Chat beendeter Seasons wird wie laufender nach `CHAT_KEEP_DAYS` gelöscht (bisher dauerhaft archiviert, Phase 69; live 143 Nachrichten der ersten Season ab 2026-12-07); alle Chat-Meldungen 90 Tage nach Eingang, auch unerledigte (`ChatStore.prune(before)` ohne Ausnahmen); Sicherungen vor einer Wiederherstellung nach höchstens 14 Tagen (`BEFORE_RESTORE_MAX_AGE_MS` in `backup.ts`, greift bei jeder stündlichen Sicherung). Kampfprotokoll beendeter Seasons bleibt archiviert (nur Imperiumsnamen), steht so in der Datenschutzerklärung. README und Texte angepasst
- [x] AP 4 Web 2026-12-15: Routen `#privacy`/`#imprint` (`route.ts`, eigene Seite über dem Spiel wie `#gameplay`, Rückweg zum letzten Reiter), `views/Legal.tsx` mit `LegalLinks` (Startbildschirm unten, im Spiel unter jeder Ansicht, Umzugsseite verlinkt die neue Adresse). Texte im neuen Sprachbereich `i18n/de|en/legal.ts` (Fristen aus der Datenaufnahme). Betreiberangaben aus `./imprint.json` (`legal/imprint.ts`, Format im Kopf von `setup-server.sh`; fehlt sie, Hinweis statt leerer Zeilen); Service Worker cacht `imprint.json` nicht
- [x] AP 4b live 2026-12-15: `/etc/quadrant-reign/public/imprint.json` angelegt (Angaben vom User, nur auf dem Server), Impressum und Datenschutz zeigen sie
- [x] AP 5 Anschrift (User, auf dem Server); Generator-Abgleich und AV-Vertrag Hetzner ins Backlog F verschoben (User, 2026-12-15): Voraussetzung für die Bekanntmachung, nicht für den Tag
- [x] Version 0.100.0, CHANGELOG, Neuigkeiten (`/release`), Screenshots erneuert (18 Bilder: Links Datenschutz/Impressum unter jeder Ansicht)

## Statuslog
- 2026-12-15: Phase angelegt, Datenaufnahme aus dem Code (Tabellen, Fristen, Löschpfad, Deployskript).
- 2026-12-15: AP 1 (Deployskript) und AP 2 umgesetzt. Typecheck ✓, Server-Tests 294/294 ✓, `bash -n setup-server.sh` ✓.
- 2026-12-15: AP 2c Repo-Teil (Deploy-Skript, Workflow, Caddyfile). `bash -n` ✓, `caddy validate` ✓.
- 2026-12-15: AP 2c live: Web-Client zusätzlich unter https://5-222-85-223.sslip.io (0.99.0 von `master`), GitHub Pages unverändert.
- 2026-12-15: Release 0.100.0 vorbereitet (noch kein Tag): `news.test.ts` ✓, Typecheck ✓. AV-Vertrag und Generator-Abgleich ins Backlog F (vor der Bekanntmachung).
- 2026-12-15: AP 3: Typecheck ✓, Server-Tests 294/294 ✓ (Chat-Prune und Altersgrenze der Vorher-Sicherungen), Web-Tests 382/382 ✓, Build ✓. Live erst mit dem Deploy von 0.100.0; `imprint.json` um „Deutschland“ ergänzt.
- 2026-12-15: AP 4: Typecheck ✓, Web-Unit-Tests 382/382 ✓ (neu `imprint.test.ts`, Route, PWA), Build ✓, `app.spec.ts` „Datenschutz und Impressum“ chromium ✓, `start-nav.spec.ts` mobile + iphone ✓, Screenshots geprüft.
- 2026-12-15: Umzugsseite: Typecheck ✓, Web-Unit-Tests 379/379 ✓ (neu `transfer.test.ts`), Build ✓, Browser-Test `app.spec.ts` „Umzug“ chromium ✓, `start-nav.spec.ts` „Umzugsseite“ mobile + iphone ✓, Screenshots geprüft.
- 2026-12-15: Subdomain: Caddyfile mit zwei Sites (Snippets `security`, `game_server`), bloße Adresse leitet mit 302 weiter; `ALLOWED_ORIGINS=https://enr-beck.github.io,https://quadrant-reign.5-222-85-223.sslip.io` (Sicherung `2026-12-15T21-29-39Z-tick1925`, Neustart). Geprüft: Zertifikat, Weiterleitung mit Query, `/health` und WebSocket 101 auf beiden Namen.
- 2026-12-15: Veröffentlicht als v0.100.0 (Commit 511c029): E2E alle drei Projekte ✓, CI ✓; Workflows Release, Pages, Deploy web, Deploy server ✓. `/health` 0.100.0 (Protokoll 53), Subdomain `version.json` 0.100.0, Pages (enr-beck.github.io/quadrant-reign) 0.100.0 als Umzugsseite mit Ziel Subdomain, bloße Adresse leitet mit 302 weiter.

## Offene Punkte
- **Vor der Bekanntmachung** (Backlog F): AV-Vertrag bei Hetzner abschließen (User); Text mit Generator abgleichen (User)
- Umzugsseite mit installierter App (PWA unter github.io) einmal von Hand prüfen (User); `ALLOWED_ORIGINS` behält github.io, bis keine alten Clients mehr verbinden
- Datenschutzerklärung sagt „Vertrag zur Auftragsverarbeitung ist abgeschlossen“: bis der User ihn abschließt, stimmt das nicht; spätestens vor der Bekanntmachung nachholen
- Fristen im Text (90 Tage Chat/Protokoll, 14 Tage Log, 2 Tage Sicherungen, 30 Tage Sitzung) hängen an Serverkonfiguration; bei Änderungen `i18n/*/legal.ts` nachziehen (Kandidat für `planning/docs-review.md`)
- Gelöschte Konten vor Phase 138 haben noch Konto-IDs in der Ruhmeshalle und im Archiv (live einmalig per `accounts`-Abgleich bereinigen? prüfen, ob es solche Konten gibt)
