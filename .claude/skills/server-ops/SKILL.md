---
name: server-ops
description: Operate the live Quadrant Reign game server on Hetzner (wss://quadrant-reign.softcapgames.com) over SSH - health, service status, logs, configuration, backups and restore, accounts (reset password, admin) and feedback. Use when the user asks about the live/production server, "Server-Status", logs, backups, an account problem of a player, or live feedback.
argument-hint: "<status|logs|backup|restore|accounts|feedback|config> [...]"
---

# Live-Server betreiben

## Verbindung
- Server: Hetzner CPX02, `root@5.222.85.223`; öffentlich `wss://quadrant-reign.softcapgames.com` (Caddy → `127.0.0.1:8787`; bis Phase 172 live ist und weiterhin auch unter `5-222-85-223.sslip.io`), Web-Client `https://quadrant-reign.softcapgames.com` aus `/var/www/quadrant-reign/current` (seit Phase 138; Caddyfile in `deploy/setup-server.sh`, Impressumsdaten `/etc/quadrant-reign/public/imprint.json`).
- **SSH nur aus Git Bash mit dem Windows-Client** (ssh-agent hält den Schlüssel):
  `/c/Windows/System32/OpenSSH/ssh.exe root@5.222.85.223 '<befehl>'`
  Nicht aus PowerShell 5.1 (entfernt Anführungszeichen). Keine interaktiven/endlosen Befehle (`-f`, `less`, `nano`): immer mit Limit, z. B. `journalctl ... -n 100 --no-pager`.
- Pfade: Service `quadrant-reign`, Konfiguration `/etc/quadrant-reign/env`, Daten `/var/lib/quadrant-reign`, Releases `/opt/quadrant-reign/releases`, aktiv `/opt/quadrant-reign/current`, Service-User `quadrant`.

## Nur lesen (ohne Rückfrage)
- Status von außen: `curl -s https://quadrant-reign.softcapgames.com/health`
- Service: `systemctl status quadrant-reign --no-pager`
- Log: `journalctl -u quadrant-reign -n 200 --no-pager` (ggf. `--since "1 hour ago"`, `| grep -i error`)
- Auffällige Anfragen (Phase 152): `journalctl -u quadrant-reign --since "14 days ago" --no-pager | grep "Auffällige Anfragen" | tail -50`. Je Absender und Zeitfenster (10 min) eine Zeile; „verdächtig“ schickt der Web-Client nie, „abgelehnt“ sind gehäufte normale Ablehnungen. Vor einem Verdacht gegen Spieler prüfen, ob ein Fehler im Client oder ein veralteter Client die Ursache ist.
- Aktive Version: `readlink /opt/quadrant-reign/current`
- Konfiguration: `grep -v -i 'secret\|token\|key' /etc/quadrant-reign/env` (keine Geheimnisse ausgeben)
- Backups: `sudo -u quadrant quadrant-reign-backup list`
- Season-Archiv: `sudo -u quadrant quadrant-reign-season list` bzw. `races [matchId]` (gibt es den Wrapper noch nicht, `node --import tsx src/seasonCli.ts …` wie unten bei den Server-CLIs)
- Server-CLIs (`feedbackCli`, `accountsCli`) mit Server-Konfiguration:
  ```sh
  sudo -u quadrant sh -c 'set -a; . /etc/quadrant-reign/env; set +a; cd /opt/quadrant-reign/current/apps/server && node --import tsx src/feedbackCli.ts all 20'
  ```
  Feedback ungelesen: ohne Argumente; Konten: `src/accountsCli.ts` (Befehle siehe README „Accounts“).
- Ressourcen: `df -h /; free -m; uptime`

## Ändernd (vorher den User fragen, Aktion und Ziel genau nennen)
- Neustart: `systemctl restart quadrant-reign`, danach `/health` prüfen.
- Konfiguration ändern (z. B. `TICK_SECONDS`, `AI_PER_RACE`, `ADMIN_ACCOUNTS`): Zeile per `sed -i` ändern, vorher/nachher zeigen, Neustart. Bei dauerhaften Änderungen die Memory-Notiz `hetzner-game-server` aktualisieren.
- Backup jetzt: `sudo -u quadrant quadrant-reign-backup`
- **Restore** (überschreibt Spielstand): `sudo -u quadrant quadrant-reign-backup restore <name|latest> [--game-only]` – vorher Liste zeigen und Satz bestätigen lassen; der aktuelle Stand wird automatisch als `…-before-restore` gesichert.
- Season-Zwischenstand: `sudo -u quadrant quadrant-reign-season archive` (bei laufendem Server möglich) oder im Web unter Admin → Seasons („Zwischenstand archivieren“); dort auch Rangliste, Rassen-Auswertung und Verlauf ohne SSH.
- **Season beenden / Reset** (neue Partie): Ankündigung an die Spieler, `systemctl stop quadrant-reign`, `sudo -u quadrant quadrant-reign-backup`, `sudo -u quadrant quadrant-reign-season end` (archiviert, legt `game.json` beiseite und löscht das Berichtsarchiv der Season aus `hostility.db`; `--keep-reports` behält es, `drop-reports [matchId]` holt es für ältere beendete Seasons nach), `systemctl start quadrant-reign`, `/health` und Log prüfen („Neue Partie angelegt“). Konten, Chat, Protokoll und Feedback bleiben.
- **Platz in `hostility.db` freigeben:** nur mit `sudo -u quadrant quadrant-reign-season drop-reports [matchId]` (bei gestopptem Server; löscht nur das Berichtsarchiv `reports` beendeter Seasons und verkleinert die Datei). Das Angriffsprotokoll (`hostility`) beendeter Seasons **nie** löschen, auch nicht per `sqlite3` von Hand: Es ist der einzige dauerhafte Nachweis, wer wen angegriffen oder sabotiert hat (Season 1 ging so am 2026-12-11 verloren, siehe `planning/learnings.md`).
- Passwort zurücksetzen / Admin setzen: `accountsCli` mit entsprechendem Befehl; temporäres Passwort nur dem User zeigen.
- Feedback als gelesen markieren: `feedbackCli.ts read <ID|all>`.
- Manuelles Zurückrollen: lieber `gh workflow run deploy-server.yml -f target=<stable|edge> -f ref=v<alt>`; per Hand den Symlink der Welt (`/opt/quadrant-reign/current` für Prisma, `/opt/quadrant-reign/worlds/<id>/current` für Vega/Altair) auf ein älteres Release, Neustart (README, „Game server on a VPS (Hetzner)“).
- Welche Version läuft wo: `curl -s https://quadrant-reign.softcapgames.com/health` (Prisma) und `…/w/vega/health`, `…/w/altair/health` (Feld `version`).

## Deployment
Nicht per SSH, sondern über die GitHub Action `deploy-server.yml` (Phase 157): Ein Minor-Tag `v0.<n>.0` deployt nur die edge-Welt Prisma; die Produktivwelten Vega und Altair (`channel: stable` in `deploy/worlds.json`) nur per `gh workflow run deploy-server.yml -f target=stable [-f ref=v0.<n>.<m>]` (ohne Tag: neuester Versions-Tag), mit Freigabe in GitHub. Bei einer Protokolländerung startet der Tag-Lauf danach selbst den stable-Deploy (Job `stable-follow`), der ebenfalls auf die Freigabe wartet. Ungetaggter Stand nur auf Prisma: `-f target=edge -f ref=<branch|commit>` (ohne E2E-Gate). Tags und Freigaben nur auf ausdrücklichen Wunsch.

## Datenschutz
Spielernamen, E-Mails, IPs und Feedback-Inhalte bleiben in der Antwort an den User – nicht in Commits, Planungsdateien oder Memory übernehmen (Backlog-Einträge nur sinngemäß und ohne Namen).
