# Phase 168: Kleinere Review-Funde (Gründerübergabe, Deploy, Backups, Barrierefreiheit)

> Übersicht: [plan.md](plan.md) · Stand: 🚧 in Arbeit (Code-Review 2026-12-23, Nr. 13, 16 teilweise, 17, 18 und zwei Stilpunkte; Auftrag des Users)

## Ziel & Scope
- **Nr. 13:** Die Gründerübergabe einer Allianz greift nach der Regel, die der User wählt.
- **Nr. 16 (nur `deploy.sh`):** Scheitert der Neustartbefehl selbst, rollt das Skript zurück und meldet es.
- **Nr. 17:** Sicherungen täglich verschlüsselt außerhalb von Hetzner ablegen (Skript, Anleitung, geprobte Wiederherstellung).
- **Nr. 18:** Kontrast gesperrter Forschungszeilen mindestens 4,5 in allen Themes, passende Labels der Kennzahlen-Knöpfe, eine `h1` je Spielansicht.
- **Stil:** Grenzen aus `chat.ts` und der Faktor „halbes Ziel“ aus `ai.ts` nach `constants/`.
- **Nicht** im Scope: `fsync` aus Nr. 16, Nr. 12, 14, 15, die Aufteilung von `ai.ts` und die Funde 7 bis 11 (eigener Thread, Phase 167 freigehalten).

## Entscheidungen
- **Aktivität eines Gründers (User, 2026-12-23):** Nur selbst ausgelöste Aktionen zählen, auch das Einreihen. Was die Warteschlange im Tick startet, zählt nicht; Anmelden zählt nicht. Das gilt ebenso für „Zuletzt aktiv“ und für mögliche Nachfolger. PR #41 (Phase 160) enthält dieselbe Funktion `applyQueuedAction` und zählt zusätzlich die Anmeldung; wird er übernommen, dort zusammenführen.
- **Version:** in die offene Version 0.113.0 eingearbeitet (v0.113.0 noch nicht getaggt); Protokollversion bleibt.

## Arbeitspakete
- [x] Nr. 16: `restart_selected` merkt gescheiterte Neustarts, Rollback für alle gewählten Welten, `test-deploy.sh`
- [x] Stilpunkte: `ROOM_NAME_MIN_LENGTH`, `ROOM_NAME_MAX_LENGTH`, `MAX_REPORT_REASON_LENGTH` in `constants/limits.ts`, neu `AI_TITANIUM_BUY_BELOW` = 0,5 in `constants/ai.ts`; Werte und Verhalten gleich
- [ ] Nr. 18
- [x] Nr. 13: `applyQueuedAction` in `actions.ts`, von der Warteschlange im Tick genutzt; Hinweis in der Allianz-Ansicht in allen 8 Sprachen
- [ ] Nr. 17
- [ ] CHANGELOG, Neuigkeiten

## Statuslog
- 2026-12-23: Phase angelegt. Nr. 16: `test-deploy.sh` um zwei Fälle ergänzt (Neustart scheitert einmal, scheitert auch beim Zurückrollen); 9 der neuen Prüfungen schlagen mit dem alten Skript fehl, mit dem neuen sind alle grün.

- 2026-12-23: Stilpunkte: Typecheck grün, game-core 1189 Tests grün.

- 2026-12-23: Nr. 13: zwei neue Tests in `alliances.test.ts`, beide mit dem alten Stand rot; game-core 1191 Tests grün, Typecheck grün.

## Offene Punkte
- `fsync` vor dem Umbenennen des Spielstands (Rest von Nr. 16).
