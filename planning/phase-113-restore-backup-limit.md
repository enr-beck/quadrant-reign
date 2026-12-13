# Phase 113: Limit für „before-restore“-Sicherungen

> Übersicht: [plan.md](plan.md) · Stand: ✅ umgesetzt 2026-12-12, offene Version 0.89.0 (Backlog D „Speicherplatz der Sicherungen“, Phasen 34/96)

## Ausgangslage
Prüfung auf dem Live-Server (2026-12-12): Sicherungen belegen 1,3 GB, davon 43 alte ungepackte (je 30–54 MB) aus der Zeit vor 0.88.0; gepackt sind es 4,3 MB je Sicherung. Die alten fallen durch die Rotation (48) in etwa 2 Tagen weg, danach ≈ 200 MB. Offen bleibt: Sicherungen „…-before-restore“ werden nie rotiert.

## Ziel & Scope
- Die neuesten 5 „before-restore“-Sicherungen bleiben (Serverkonfiguration mit Standard 5), ältere werden beim Restore entfernt.
- Backlog-Punkt schließen.

## Entscheidungen
- **Anzahl 5** (User, 2026-12-12).
- **Version:** in offene Version 0.89.0.

## Arbeitspakete
- [x] Server: Limit beim Restore, Konfiguration, README
- [x] Test
- [x] CHANGELOG 0.89.0

## Statuslog
- 2026-12-12: Phase angelegt; Platzbedarf auf dem Live-Server gemessen (siehe oben). Umgesetzt: `pruneBeforeRestore` in `backup.ts`, läuft am Ende von `restoreBackup` (das zurückgespielte Set bleibt immer), `BACKUP_KEEP_BEFORE_RESTORE` (Standard 5, 1–1000) in `config.ts`, Ausgabe in `backupCli.ts`, README. Typecheck ok; `backup.test.ts` 24/24.
- 2026-12-13: v0.89.0 deployt. Direkt danach 870 MB in 48 Sicherungen (vorher 1,3 GB); die alten ungepackten fallen weiter durch die Rotation heraus. Nachmessen um den 2026-12-15.

## Offene Punkte
- Nach dem Deploy (in ~2 Tagen) `du -sh /var/lib/quadrant-reign/backups` prüfen: erwartet ≈ 200 MB.
