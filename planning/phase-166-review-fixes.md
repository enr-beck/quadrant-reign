# Phase 166: Stabilität von Markt, Season-Wechsel und Spielstand

> Übersicht: [plan.md](plan.md) · Stand: ✅ veröffentlicht mit v0.113.0 (Code-Review 2026-12-23, Punkte 1–6; Auftrag des Users)

## Ziel & Scope
- **Markt:** Der Durchschnittspreis bleibt in festen Grenzen um den Startpreis und ändert sich je Tick nur begrenzt.
- **Season-Wechsel:** Alte Verbindungen gehören nach dem Wechsel zu keinem Imperium mehr.
- **Fehler:** Eine Ausnahme in einem Handler, Zeitgeber oder beim Speichern beendet den Server nicht. Sie steht im Log, der Client bekommt eine Antwort; Speichern wird wiederholt und `/health` zeigt den Zustand.
- **Spielstand:** Ein unlesbarer Stand bricht den Start mit klarer Meldung ab, die Datei bleibt unverändert.
- **Season-Archiv:** Keine Season wird ohne Archiv oder gesicherten Stand verworfen; eine Eröffnung ist nur auf einer Welt ohne laufende Season möglich.
- Termin: live auf allen drei Welten vor der Eröffnung von Vega und Altair am 2027-01-01 18:00.
- **Nicht** im Scope: die übrigen Punkte des Reviews.

## Entscheidungen
- **Version:** 0.113.0 (Server betroffen, v0.112.5 ist veröffentlicht). Die Phasen 159, 160 und 165 zielen ebenfalls auf 0.113.0; wer später gemergt wird, zieht nach.
- **Marktwerte** (`constants/market.ts`): Spanne des Durchschnittspreises 0,5–2 × Startpreis (Titanium 2–8, Nexium 50–200), höchstens 1 % Änderung je Tick, Einkaufspreis des Systems höchstens der zum Startpreis (Titanium 2, Nexium 50). Grundlage: In der Simulation (8, 16 und 24 KI, bis 4.000 Ticks) lag der Preis ohne Eingriffe bei Titanium 2,07–4,05 und Nexium 95–100, also in der Spanne. Das System verlangt mindestens 3 bzw. 75 und zahlt damit nie mehr, als es irgendwo in der Spanne verlangt.
- **Protokollversion bleibt:** neue Fehlercodes sind nur zusätzliche Werte, ältere Oberflächen zeigen dafür den Code.

## Arbeitspakete
- [x] Marktpreis: Grenzen und Änderung je Tick (`constants/market.ts`), Hilfe und Anleitung
- [x] Season-Wechsel mit offenen Verbindungen
- [x] Fehler abfangen, Speichern wiederholen, `/health`
- [x] Unlesbarer Spielstand, Zusammenspiel mit `deploy.sh`
- [x] Archiv vor jeder neuen Season, Eröffnung auf laufender Welt
- [x] Version 0.113.0, CHANGELOG, Neuigkeiten, Prüfung von Hilfe und Anleitung

## Statuslog
- 2026-12-23: Phase angelegt.
- 2026-12-23: Marktpreis begrenzt; `marketLimits.test.ts` neu, bestehende Markt-Tests an die Änderung je Tick angepasst.
- 2026-12-23: Verbindungen verlieren beim Season-Wechsel ihr Imperium (`server/seasonChange.test.ts`).
- 2026-12-23: Fehler in Handlern, Zeitgebern, beim Senden und Speichern werden abgefangen (`saver.ts`, Antwort `SERVER_ERROR`, `/health` mit `save-failed`). Neu: `saver.test.ts`, `main.test.ts` (echter Prozess), `server/errors.test.ts`; Server-Tests 348 grün, Typecheck grün.
- 2026-12-23: Unlesbarer Spielstand bricht den Start ab (`main.test.ts` mit echtem Prozess), neue Partie nur mit `season discard`; `deploy.sh` prüft nach dem Zurückrollen, ob die Welten wieder antworten (`test-deploy.sh`).
- 2026-12-23: Neue Season nur mit gesichertem alten Stand (Datei im Archiv-Ordner; sonst Ablehnung `SEASON_NOT_SECURED` bzw. neuer Versuch), Eröffnung nur ohne laufende Season (`WORLD_OPENING_RUNNING`); Admin-Ansicht zeigt dann einen Hinweis statt des Formulars. Neu: `server/seasonSafety.test.ts`.
- 2026-12-23: Version 0.113.0 mit CHANGELOG, Neuigkeiten und Prüfung von Hilfe und Anleitung (nächste fällig mit 0.116.0).
- 2026-12-24: Veröffentlicht mit `v0.113.0` (`8749151`), läuft auf Prisma; Vega/Altair noch auf 0.112.2 (Ablauf und Prüfung: phase-165-world-web.md).

## Offene Punkte
- Screenshots der Anleitung vor dem Tag auf dem Rechner des Users erneuern (`npm run screenshots`), falls sich die Hilfe- oder Marktbilder ändern; aus der Cloud nicht einchecken.
- Freigabe für Vega/Altair (`/promote`) durch den User.
