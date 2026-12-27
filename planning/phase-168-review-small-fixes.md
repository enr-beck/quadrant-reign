# Phase 168: Kleinere Review-Funde (Gründerübergabe, Deploy, Backups, Barrierefreiheit)

> Übersicht: [plan.md](plan.md) · Stand: ✅ veröffentlicht mit v0.113.0 (Code-Review 2026-12-23, Nr. 13, 16 teilweise, 17, 18 und zwei Stilpunkte; Auftrag des Users)

## Ziel & Scope
- **Nr. 13:** Die Gründerübergabe einer Allianz greift nach der Regel, die der User wählt.
- **Nr. 16 (nur `deploy.sh`):** Scheitert der Neustartbefehl selbst, rollt das Skript zurück und meldet es.
- **Nr. 17:** Sicherungen täglich verschlüsselt außerhalb von Hetzner ablegen (Skript, Anleitung, geprobte Wiederherstellung).
- **Nr. 18:** Kontrast gesperrter Forschungszeilen mindestens 4,5 in allen Themes, passende Labels der Kennzahlen-Knöpfe, eine `h1` je Spielansicht.
- **Stil:** Grenzen aus `chat.ts` und der Faktor „halbes Ziel“ aus `ai.ts` nach `constants/`.
- **Nicht** im Scope: `fsync` aus Nr. 16, Nr. 12, 14, 15, die Aufteilung von `ai.ts` und die Funde 7 bis 11 (eigener Thread, Phase 167 freigehalten).

## Entscheidungen
- **Aktivität eines Gründers (User, 2026-12-23):** Nur selbst ausgelöste Aktionen zählen, auch das Einreihen. Was die Warteschlange im Tick startet, zählt nicht; Anmelden zählt nicht. Das gilt ebenso für „Zuletzt aktiv“ und für mögliche Nachfolger. PR #41 (Phase 160) enthält dieselbe Funktion `applyQueuedAction` und zählt zusätzlich die Anmeldung; wird er übernommen, dort zusammenführen.
- **Auslagerung (User, 2026-12-23):** Ziel ist der eigene PC (0 €), Aufbewahrung 14 Tage, privater Schlüssel nur beim User an zwei Orten. Der PC holt ab, der Server verschlüsselt vorher mit `age` und kennt nur den öffentlichen Schlüssel; der SSH-Schlüssel darf nur `list` und `get`.
- **Barrierefreiheit:** Die `h1` je Ansicht ist nur für Screenreader (`sr-only`), das Aussehen bleibt. Gesperrte Forschungen werden über die gedämpfte Schriftfarbe statt über Deckkraft abgesetzt. Kennzahlen-Knöpfe heißen „<sichtbarer Wert> <Beschreibung>“. Neue Entwicklungsabhängigkeit `axe-core` (MPL-2.0, nur Tests).
- **Version:** in die offene Version 0.113.0 eingearbeitet (v0.113.0 noch nicht getaggt); Protokollversion bleibt.

## Arbeitspakete
- [x] Nr. 16: `restart_selected` merkt gescheiterte Neustarts, Rollback für alle gewählten Welten, `test-deploy.sh`
- [x] Stilpunkte: `ROOM_NAME_MIN_LENGTH`, `ROOM_NAME_MAX_LENGTH`, `MAX_REPORT_REASON_LENGTH` in `constants/limits.ts`, neu `AI_TITANIUM_BUY_BELOW` = 0,5 in `constants/ai.ts`; Werte und Verhalten gleich
- [x] Nr. 18: `App.tsx`, `InfoPage.tsx`, `ValueTip`, `Research.tsx`, `styles.css`; `e2e/accessibility.spec.ts` und `e2e/mobile/accessibility.spec.ts` prüfen mit axe
- [x] Nr. 13: `applyQueuedAction` in `actions.ts`, von der Warteschlange im Tick genutzt; Hinweis in der Allianz-Ansicht in allen 8 Sprachen
- [x] Nr. 17: `deploy/setup-offsite.sh`, `deploy/offsite-send.sh`, `deploy/offsite-pull.mjs`, Probe `deploy/test-offsite.sh` (auch in `ci.yml`), Anleitung `docs/offsite-backup.md`
- [x] CHANGELOG, Neuigkeiten

## Statuslog
- 2026-12-23: Phase angelegt. Nr. 16: `test-deploy.sh` um zwei Fälle ergänzt (Neustart scheitert einmal, scheitert auch beim Zurückrollen); 9 der neuen Prüfungen schlagen mit dem alten Skript fehl, mit dem neuen sind alle grün.

- 2026-12-23: Stilpunkte: Typecheck grün, game-core 1189 Tests grün.

- 2026-12-23: Nr. 13: zwei neue Tests in `alliances.test.ts`, beide mit dem alten Stand rot; game-core 1191 Tests grün, Typecheck grün.

- 2026-12-23: Nr. 17: `test-offsite.sh` grün (abholen, entschlüsseln, in leeren Ordner zurückspielen, Server startet beim selben Tick mit demselben Konto). `setup-offsite.sh` zusätzlich in einem Wegwerf-Container mit echtem `sshd` und `sudo` geprobt: Liste und Abruf gehen, Shell und andere Befehle werden abgelehnt.

- 2026-12-24: Nr. 18: Browser-Tests `chromium` (199) grün, nachdem ältere Tests die neuen Knopfnamen (sichtbarer Wert zuerst) erwarten; axe-Tests grün. Typecheck, 2049 Unit-Tests, Web-Build, `test-deploy.sh` und `test-offsite.sh` grün.
- 2026-12-24: Veröffentlicht mit `v0.113.0` (`8749151`), läuft auf Prisma, Vega und Altair (Ablauf und Prüfung: phase-165-world-web.md).
- 2026-12-27: Nr. 17 eingerichtet (Auftrag des Users): `setup-offsite.sh` auf dem Server, tägliche Aufgabe um 19:00 Uhr auf dem PC des Users. Je drei Kopien von Prisma, Vega und Altair geholt, die neueste jeder Welt zur Probe entschlüsselt und entpackt. Hinweis: age 1.4.0 (Windows) erzeugt Schlüssel, die age 1.2.1 auf dem Server (Ubuntu) nicht versteht; verwendet wird ein klassischer Schlüssel (`age1…`).

## Offene Punkte
- `fsync` vor dem Umbenennen des Spielstands (Rest von Nr. 16).
- Weitere Knöpfe mit abweichendem Label (axe, außerhalb des Auftrags): „Max“-Knöpfe und Kacheln der Rangliste.
- `ALLIANCE_FOUNDER_INACTIVE_TICKS` = 432 Ticks sind auf Vega 18 Tage, auf Altair 9; unverändert.
