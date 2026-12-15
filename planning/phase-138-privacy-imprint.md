# Phase 138: Datenschutzerklärung und Impressum

> Übersicht: [plan.md](plan.md) · Stand: 🚧 in Arbeit (Backlog D, User 2026-12-13; Voraussetzung für Bekanntmachung auf Reddit, Backlog F)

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
| Chat-Meldungen | `chat.db` / `chat_reports` | Melder, Gemeldeter (Name), Grund, Kontext (Nachrichten) | erledigte: 90 Tage; **unerledigte: unbegrenzt** | Name des Melders entfernt; Name des Gemeldeten und Kontext bleiben (Moderation) |
| Kampf-/Spionageprotokoll, Berichtsarchiv | `hostility.db` / `hostility`, `reports` | Ereignisse mit Imperium-Namen | `HOSTILITY_KEEP_DAYS` = 90 Tage | bleibt bis Fristablauf (alte Imperium-Namen) |
| Feedback | `feedback.db` / `feedback` | Text, Kontext, Konto-ID, Benutzername, Imperium | unbegrenzt | anonymisiert (`anonymizeAccount`) |
| Ruhmeshalle | `seasons.db` / `standings`, `samples` | je beendeter Season: Imperium-Name, Rasse, Wappen, Punkte, Konto-ID | unbegrenzt | Konto-ID entfernt (AP 2), Name bleibt (AP 2b) |
| Season-Archiv | `seasons.db` / `seasons.raw_file` + Datei | Spielstand der beendeten Season inkl. `players[].accountId` | unbegrenzt | Spielereintrag entfernt (AP 2) |
| Admin-Protokoll | im Spielstand | letzte 200 Eingriffe der Spielleitung mit Imperium-IDs/-Namen | rollierend (`ADMIN_LOG_SIZE`) | Name wird auf den KI-Namen umgeschrieben |
| Sicherungen | `backups/` | alle obigen Dateien (gzip) | stündlich, 48 Sätze = 2 Tage; dazu bis zu 5 Sätze „vor Wiederherstellung“ ohne Altersgrenze | gelöschte Konten bleiben bis zur Rotation in den Sicherungen |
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
- **Texte:** DE und EN über die Sprachdateien (neuer Bereich oder `help`), persönliche Angaben (Name, Anschrift, E-Mail) trägt der Betreiber ein, nicht im Repo als Platzhalter-Fakten erfinden. Offen, ob die Angaben über Serverkonfiguration oder Build-Variable kommen (dann stehen sie nicht im öffentlichen Repo).
- **Frontend-Hosting:** offen, GitHub Pages behalten oder auf Hetzner/Caddy umziehen (ohne Drittlandtransfer, kürzerer Text, passt zur eigenen Domain). Vor AP 4 entscheiden.
- **Version:** nächste Minor-Version 0.100.0 (Server-Deployskript und Kontolöschung betroffen); Protokollversion bleibt voraussichtlich.

## Arbeitspakete
- [x] Datenaufnahme (oben)
- [x] AP 1 Server-Log: `deploy/setup-server.sh` schreibt `/etc/systemd/journald.conf.d/10-quadrant-reign-retention.conf` (`MaxRetentionSec=14day`, `MaxFileSec=1day`, systemweit, deckt auch das SSH-Log ab)
- [x] AP 1b live angewendet 2026-12-15 (vorher keine Frist, ältester Eintrag 2026-12-07); `systemd-analyze cat-config` zeigt die Werte, Dienst läuft weiter
- [x] AP 2 Kontolöschung: `SeasonStore.anonymizeAccount` leert `standings.account_id`, `anonymizeArchivedAccount` (`seasonAdmin.ts`) entfernt den Spielereintrag aus den archivierten Spielständen (`raw_file` enthielt `players[].accountId`; ein Eintrag ohne Konto und Token wäre ungültig, das Imperium bleibt im Spielstand); aufgerufen in `DELETE_ACCOUNT`; Unit-Test in `seasons.test.ts`
- [ ] AP 2b Imperium-Name in vergangenen Seasons nach Kontolöschung: bleibt vorerst (öffentliches Spielergebnis), Entscheidung des Users offen
- [ ] AP 3 Fristen: unerledigte Chat-Meldungen begrenzen oder in der Erklärung begründen; Sicherungen „vor Wiederherstellung“ mit Altersgrenze oder Hinweis
- [ ] AP 4 Web: Seiten „Datenschutz“ und „Impressum“ (Startbildschirm, Fußzeile, im Spiel), Texte DE/EN, Browser-Test Desktop und Smartphone, Screenshots prüfen
- [ ] AP 5 Text mit Generator abgleichen (User), AV-Vertrag Hetzner (User), Anschrift bzw. c/o-Dienst (User)
- [ ] Version 0.100.0, CHANGELOG, Neuigkeiten (`/release`)

## Statuslog
- 2026-12-15: Phase angelegt, Datenaufnahme aus dem Code (Tabellen, Fristen, Löschpfad, Deployskript).
- 2026-12-15: AP 1 (Deployskript) und AP 2 umgesetzt. Typecheck ✓, Server-Tests 294/294 ✓, `bash -n setup-server.sh` ✓.

## Offene Punkte
- Frontend-Hosting (GitHub Pages oder Hetzner) entscheiden
- Wie kommen Name/Anschrift auf die Seite, ohne sie ins öffentliche Repo zu schreiben (falls gewünscht)?
- Ruhmeshalle: Imperium-Name nach Kontolöschung behalten oder ersetzen?
- Gelöschte Konten vor Phase 138 haben noch Konto-IDs in der Ruhmeshalle und im Archiv (live einmalig per `accounts`-Abgleich bereinigen? prüfen, ob es solche Konten gibt)
