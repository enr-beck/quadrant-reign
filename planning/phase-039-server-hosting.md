# Phase 39: Spielserver auf Hetzner mit automatischem Deployment

> Übersicht: [plan.md](plan.md) · Stand: ✅ abgeschlossen 2026-12-08 (Version 0.39.0) (Wunsch des Users vom 2026-12-07)

## Ziel & Scope
Der Spielserver (`apps/server`) läuft rund um die Uhr auf einem eigenen Hetzner-Server statt über einen Tunnel vom eigenen PC. Neue Server-Versionen kommen automatisch per GitHub Actions dorthin, die Weboberfläche auf GitHub Pages verbindet sich fest mit diesem Server.

**Server (vom User gebucht am 2026-12-07):** Hetzner Cloud CPX02 (1 vCPU AMD, 1 GB RAM, 20 GB SSD), Helsinki, Ubuntu 26.04, IPv4 `5.222.85.223` + IPv6, Hetzner-Backups, Firewall eingehend nur TCP 22/80/443.

**Nicht in dieser Phase:** eigene Domain (später möglich, siehe Entscheidungen), externes Monitoring/Alarmierung, mehrere Partien/Server, Datenbank außerhalb von SQLite.

## Entscheidungen
- **Hoster Hetzner Cloud** (vom User gewählt am 2026-12-07): eigener Server in der EU, volle Kontrolle, ca. 7 €/Monat mit Backups. Verworfen: Fly.io (bequemer, aber ohne Free Tier und mit Volume-Kosten), Oracle Always Free (Rückforderung untätiger Instanzen, Limits 2026 ohne Ankündigung halbiert), kostenlose PaaS-Angebote (schlafen ein, kein dauerhafter Speicher).
- **Adresse `5-222-85-223.sslip.io`** (vom User gewählt am 2026-12-07): löst ohne Einrichtung auf die IP auf, Caddy holt dafür ein Let's-Encrypt-Zertifikat. Eine eigene Domain kann später folgen; dann ändern sich nur Caddyfile, `VITE_GAME_SERVER_URL` und `ALLOWED_ORIGINS`. Gespeicherte Online-Sitzungen der Spieler hängen an der Serveradresse – vor echten Spielern entscheiden.
- **Caddy als Reverse Proxy** vor dem Spielserver: TLS (`wss://`), automatische Zertifikate, WebSocket-Weiterleitung. Der Spielserver lauscht nur auf `127.0.0.1:8787`, `TRUST_PROXY=true`.
- **Getrennte Benutzer:** `quadrant` führt den Dienst aus und besitzt nur die Daten (`/var/lib/quadrant-reign`); `deploy` ist der SSH-Benutzer für GitHub Actions, besitzt die Releases (`/opt/quadrant-reign`) und darf per `sudo` nur den Dienst neu starten und das Backup als `quadrant` auslösen.
- **Releases mit Symlink:** jede Version in `/opt/quadrant-reign/releases/<version>`, `current` zeigt auf die aktive. Umschalten erst nach erfolgreicher Installation; schlägt `/health` nach dem Neustart fehl, zurück auf die vorige Version. Die letzten 3 Releases bleiben.
- **Node.js 24 aus den offiziellen Binärpaketen** von nodejs.org mit Prüfsummen-Check (unabhängig davon, ob Drittanbieter-Paketquellen Ubuntu 26.04 schon unterstützen).
- **Deployment nur bei Minor-Tags** (`v0.<Phase>.0`): Nach der Versionsregel vom 2026-12-07 betreffen nur sie den Server. Patch-Tags veröffentlichen nur die Weboberfläche; Spieler werden dabei nicht getrennt. Manuell auslösbar per `workflow_dispatch`.
- **Vor jedem Deployment ein Backup** (`npm run backup` im laufenden Server-Verzeichnis), danach erst umschalten.
- **Konfiguration auf dem Server** in `/etc/quadrant-reign/env` (nicht im Repo): Pfade unter `/var/lib/quadrant-reign`, `ALLOWED_ORIGINS=https://enr-beck.github.io`, `TRUST_PROXY=true`, `HOST=127.0.0.1`, Admin-Konten.

## Arbeitspakete
- [x] **AP1 – Einrichtungsskript** `deploy/setup-server.sh` (einmalig als root): Systemupdates und automatische Sicherheitsupdates, 1 GB Swap, Benutzer `quadrant`/`deploy`, Verzeichnisse, Node.js 24, Caddy mit Caddyfile, systemd-Dienst mit Härtung, sudo-Regeln, Env-Datei aus Vorlage. Idempotent (mehrfach ausführbar).
- [x] **AP2 – Deploy-Skript** `deploy/deploy.sh` (auf dem Server, vom Workflow aufgerufen): Archiv entpacken, `npm ci --omit=dev`, Backup, Symlink umschalten, Neustart, `/health` prüfen, bei Fehler zurück, alte Releases aufräumen. Lokal prüfen, dass der Server mit `--omit=dev` startet.
- [x] **AP3 – Workflow** `.github/workflows/deploy-server.yml`: bei Minor-Tags und manuell; Tag ↔ Version prüfen, Typecheck und Tests, `git archive` per `scp`, `deploy.sh` per `ssh`. Secrets: `DEPLOY_SSH_KEY`, `DEPLOY_HOST`, `DEPLOY_KNOWN_HOSTS` (Host-Schlüssel fest hinterlegt, kein `StrictHostKeyChecking=no`).
- [x] **AP4 – Inbetriebnahme:** Einrichtungsskript auf dem Server ausführen, Deploy-Schlüssel erzeugen und als Secret hinterlegen, Repository-Variable `VITE_GAME_SERVER_URL=wss://5-222-85-223.sslip.io`, erstes Deployment, Anmeldung über GitHub Pages testen.
- [x] **AP5 – Abschluss:** README (Abschnitt „Hosting“: Hetzner-Betrieb, Rollback, Logs), Version 0.39.0 in allen `package.json` (danach `npm install`), `CHANGELOG.md`, Neuigkeiten, `plan.md`.

- **Leere Partie zum Start** (vom User gewählt am 2026-12-07): Die lokalen Testdaten (`apps/server/data`) bleiben lokal.
- **Einrichtung durch Claude** (vom User erlaubt am 2026-12-07): per SSH als root auf dem Server und per `gh` für Secrets und Variablen.

## Offene Punkte
- Eigene Domain statt sslip.io (vor echten Spielern entscheiden, gespeicherte Anmeldungen hängen an der Adresse).
- Externes Monitoring von `/health` mit Benachrichtigung.

## Statuslog
- 2026-12-07: Phase angelegt.
- 2026-12-07: AP1–AP3 geschrieben (`deploy/setup-server.sh`, `deploy/deploy.sh`, `.github/workflows/deploy-server.yml`). Lokal geprüft: `git archive` + `npm ci --omit=dev` (10 Pakete, 21 MB) startet den Server mit `node --import tsx`, `/health` meldet die Version, Backup-CLI läuft. Deploy-Schlüssel erzeugt (nur im Scratchpad, ohne Passphrase, nur für den Benutzer `deploy` mit `restrict`). Inbetriebnahme wartet auf SSH-Zugang: der persönliche Schlüssel des Users hat eine Passphrase, der Windows-ssh-agent ist deaktiviert.
- 2026-12-08: AP4 Inbetriebnahme. Host-Schlüssel über eingeloggte root-Sitzung bestätigt (ED25519 `SHA256:UmJBlMuS8L4ODg5A4ee4CKtPMLMSWJlAm57klaukgxI`). `setup-server.sh` lief durch: Node v24.23.0, Caddy 2.6.2 aus Ubuntu (kein Fremd-Repo nötig), Swap 1 GB, SSH nur mit Schlüssel, Let's-Encrypt-Zertifikat für `5-222-85-223.sslip.io`. Secrets `DEPLOY_SSH_KEY`, `DEPLOY_KNOWN_HOSTS`, Variablen `DEPLOY_HOST`, `VITE_GAME_SERVER_URL` per `gh` gesetzt, privater Deploy-Schlüssel lokal gelöscht. Erstes Deployment (manuell, master = 0.38.2) erfolgreich, `/health` von außen ok. Pages aus `v0.38.2` neu gebaut, Bundle enthält die Serveradresse. Origin-Prüfung über `wss://`: `https://enr-beck.github.io` angenommen, fremde Origin 403. Offen: Anmeldetest durch den User, Admin-Konto, AP5.
- Hinweis Betrieb: SSH vom Windows-PC aus Git Bash mit `/c/Windows/System32/OpenSSH/ssh.exe` (nutzt den Windows-ssh-agent); PowerShell 5.1 verstümmelt Anführungszeichen in Remote-Befehlen.
- 2026-12-08: Wunsch des Users: Serverwahl im Client vorerst entfernt (Patch 0.38.3, nur Client). Ohne `VITE_SERVER_SELECTION=true` verbindet sich die Weboberfläche immer mit `VITE_GAME_SERVER_URL`; gespeicherte Anmeldungen bei anderen Servern werden beim Laden verworfen. Die Browser-Tests setzen die Variable, weil sie eigene Server nutzen. Typecheck, Unit-Tests (442 + 172 + 214), Build, E2E (127) grün.
- 2026-12-08: Admin-Konto `Cap` (vom User registriert) in `ADMIN_ACCOUNTS` eingetragen, Dienst neu gestartet. Auf Wunsch des Users wird die Serverwahl Teil dieser Phase: statt Patch 0.38.3 gemeinsam als 0.39.0 veröffentlicht. README um den Hetzner-Betrieb ergänzt. Abschluss mit Tag `v0.39.0` (Pages und Server-Deployment).
