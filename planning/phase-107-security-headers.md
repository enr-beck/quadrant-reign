# Phase 107: Sicherheits-Header und Content-Security-Policy

> Übersicht: [plan.md](plan.md) · Stand: ✅ umgesetzt 2026-12-12, Version 0.89.0 (offener Punkt aus Phase 6, Backlog D; freigegeben von Enrico 2026-12-12)

## Ausgangslage
Das Anmelde-Token liegt im `localStorage` des Browsers. Eine XSS-Lücke könnte es auslesen und an einen fremden Server schicken. Es gab weder eine Content-Security-Policy noch Sicherheits-Header; Caddy leitete nur weiter.

Wichtig für den Scope: **Caddy liefert den Web-Client nicht aus.** Er steht nur vor dem Spielserver (WebSocket und `/health`, alles andere beantwortet der Server mit 426). Der Client kommt von GitHub Pages (`https://enr-beck.github.io/quadrant-reign/`), und GitHub Pages kann keine eigenen HTTP-Header setzen.

## Ziel & Scope
- CSP für den Client, dort wo er ausgeliefert wird: als `<meta http-equiv="Content-Security-Policy">` in der gebauten `index.html`.
- Sicherheits-Header für den Spielserver im Caddyfile (`deploy/setup-server.sh`).
- **Nicht** im Scope: Client über Caddy ausliefern (anderer Ursprung, gespeicherte Anmeldungen hängen an `enr-beck.github.io`, siehe Backlog „Eigene Domain“), CSP-Berichte (`report-to` geht im Meta-Tag nicht).

## Entscheidungen
- **CSP als Meta-Tag im Build** (Vite-Plugin `apps/web/build/contentSecurityPolicy.ts`, nur `apply: 'build'`; der Dev-Server braucht Inline-Skripte). Direkt hinter `<meta charset>`, weil die Richtlinie nur für nachfolgende Elemente gilt und Vite Skripte/Styles schon vorher in den `<head>` setzt.
- **Richtlinie:** `default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' data: blob:; font-src 'self'; connect-src 'self' <Ursprung von VITE_GAME_SERVER_URL>; worker-src 'self'; manifest-src 'self'; object-src 'none'; base-uri 'none'; form-action 'none'`. Kein `unsafe-inline`/`unsafe-eval`: React setzt `style`-Props über CSSOM, das erlaubt CSP; die Spielanleitung (`dangerouslySetInnerHTML`) enthält keine `style`-Attribute. `data:`/`blob:` für Bilder als Reserve (SVG-Hintergründe, Download-Links), keine fremden Ursprünge.
- **Serverauswahl** (`VITE_SERVER_SELECTION=true`, nur Tests): `connect-src` erlaubt dann `ws:`/`wss:` allgemein, weil die Tests zwei Server (8788, 8789) und frei eingegebene Adressen nutzen.
- **Nicht im Meta-Tag möglich:** `frame-ancestors` (Clickjacking-Schutz) und Berichte. Auf GitHub Pages bleibt das offen; erst mit eigener Domain hinter Caddy lösbar.
- **Zusätzlich `<meta name="referrer" content="no-referrer">`.**
- **Caddy:** HSTS (ohne `includeSubDomains`/`preload`, sslip.io), `nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy: no-referrer`, `CORP: same-origin`, `Permissions-Policy` (Kamera, Mikrofon, Ort, Zahlung, USB aus), `CSP: default-src 'none'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'`, `-Server`. CORP betrifft WebSockets nicht. Caddy 2.6.2 (wie auf dem Server) validiert die Datei.
- **Einspielen:** `deploy.sh` läuft als `deploy` und darf `/etc/caddy` nicht schreiben; das Caddyfile ändert sich deshalb erst, wenn `setup-server.sh` erneut als root läuft (idempotent). Die CSP des Clients wirkt mit dem nächsten Pages-Deploy (jeder Versions-Tag).
- **Version:** in die offene, ungetaggte 0.89.0 eingearbeitet; Protokoll und Spielstand unverändert. Kein Spieler-Neuigkeiten-Eintrag (nichts Sichtbares).

## Arbeitspakete
- [x] Vite-Plugin `contentSecurityPolicyPlugin` + Einbindung in `vite.config.ts`
- [x] Unit-Test `apps/web/test/contentSecurityPolicy.test.ts` (Richtlinie, Ursprung, Serverauswahl, Position vor den Skripten)
- [x] Caddyfile in `deploy/setup-server.sh`, README, CHANGELOG 0.89.0
- [x] Prüfung am gebauten Client (siehe Statuslog)

## Prüfung nach dem Einspielen (für Enrico)
1. Caddyfile einspielen (README: `setup-server.sh` erneut als root oder nur das Caddyfile ersetzen; erledigt 2026-12-13), danach `curl -sI https://5-222-85-223.sslip.io/health`: `strict-transport-security`, `content-security-policy`, `x-content-type-options` vorhanden, kein `server: Caddy`.
2. Nach dem nächsten Versions-Tag (Pages): Quelltext von `index.html` zeigt den CSP-Meta-Tag mit `connect-src 'self' wss://5-222-85-223.sslip.io`.
3. Im Browser (Desktop und Handy) anmelden, Imperium spielen, Chat, Spielanleitung mit Bildern, Bericht teilen, Spielstand herunterladen; in den Entwicklertools (Konsole) keine Meldung „Refused to … Content Security Policy“.
4. App-Installation (PWA) und Update-Hinweis funktionieren weiter.

## Statuslog
- 2026-12-12: Phase angelegt und umgesetzt. Prüfung: Build mit `VITE_GAME_SERVER_URL=ws://localhost:8788` und `VITE_SERVER_SELECTION=true` über einen kleinen statischen Server ausgeliefert, der per `securitypolicyviolation`-Listener jede Verletzung mitschreibt; komplette Browser-Suite `chromium` + `mobile` dagegen: 226 grün, **0 Verstöße**. Einziger Fehlschlag „Max wählt die höchstmögliche Anzahl …“ (buildings.spec) ist ein Wackler am Produktions-Build (Startbildschirm nach `resetStorage` nicht rechtzeitig da), tritt ohne CSP gleich oft auf (1 von 3 bzw. 1 von 4) und betrifft die normale Suite gegen den Dev-Server nicht. Typecheck grün; Unit-Tests 1462/1462; Nachlauf nach Merge von Phase 105/106: betroffene Specs (combat, stats, mobile galaxy/reports) gegen den CSP-Build 49/49, 0 Verstöße. Build wie Produktion (`ws://localhost:8443` ohne Serverauswahl) mit Caddy 2.6.2 und genau diesem Caddyfile vor dem Testserver: Anmeldung und Imperium online über Caddy ohne Verletzung; fremder WebSocket, fremder Abruf und fremdes Bild blockiert. `curl -i` auf `/health` und `/` über Caddy zeigt alle Header, kein `Server`.
- 2026-12-13: Mit v0.89.0 eingespielt. Statt des ganzen `setup-server.sh` nur den Caddy-Block übernommen (das Skript braucht die Deploy-Schlüsseldatei, die nicht mehr auf dem Server liegt, und überschreibt damit `authorized_keys` des Deploy-Users; außerdem `apt-get upgrade`, systemd-Unit, sshd-Reload): Caddyfile aus dem Skript nach `/etc/caddy/Caddyfile` (altes als `Caddyfile.before-phase107`), `caddy validate`, `systemctl reload caddy`. `curl -sI /health`: alle Header da, kein `Server`; WebSocket über Caddy verbindet. Pages-`index.html` enthält den CSP-Meta-Tag mit `connect-src 'self' wss://5-222-85-223.sslip.io`. Offen: Punkte 3 und 4 der Prüfung (Browser, PWA) durch Enrico.

## Offene Punkte
- `frame-ancestors`/Clickjacking-Schutz für den Client erst mit eigener Domain (Client hinter Caddy), siehe Backlog „Eigene Domain statt sslip.io“.
