# Phase 175: Welt-Eröffnung ohne Datum („Termin folgt“)

> Übersicht: [plan.md](plan.md) · Stand: ✅ veröffentlicht mit v0.115.0 (Auftrag Enrico, 2026-12-31)

## Ausgangslage
Vega und Altair sollten am 1.1.2027 öffnen, sollen aber erst starten, wenn es mehr Spieler gibt. Eine Eröffnung (Phase 153) brauchte bisher immer ein Datum; „aufheben“ öffnet die Welt sofort. Enrico hat den Termin vorerst auf den 1.3. verschoben.

## Ziel & Scope
- Im Admin-Bereich (Seasons → Eröffnung der Welt) lässt sich „Termin folgt“ wählen: Die Welt ruht wie vor jeder Eröffnung, bis ein Termin geplant oder die Eröffnung aufgehoben wird.
- Weltauswahl und Hinweis im Spiel zeigen „Termin folgt“ statt eines Datums.
- **Nicht** im Scope: automatische Eröffnung ab einer Spielerzahl, eigener Wert in `deploy/worlds.json` (gilt nur beim Anlegen einer Welt).

## Entscheidungen
- **Fester Zeitpunkt statt neuem Feld:** `OPENING_TO_BE_ANNOUNCED` (1.1.9999 UTC) in `protocol.ts` ist ein gewöhnliches `opensAt`. Ein neues Feld würden ältere Server und Oberflächen nicht kennen: Nach dem Zurückgehen auf eine frühere Version wäre die Welt offen und würde ticken. So bleibt sie zu; eine ältere Oberfläche zeigt nur das Jahr 9999. Der Wert steht in Spielständen und darf sich nicht ändern.
- **Grenze von 366 Tagen** bleibt für alle anderen Zeitpunkte.
- **Version:** 0.115.0 (Server betroffen, 0.114.2 ist veröffentlicht); Protokollversion bleibt.

## Arbeitspakete
- [x] game-core: Konstante und `isOpeningUnannounced`
- [x] Server: Ausnahme von der Grenze, Protokollzeile
- [x] Web: Admin-Formular, Weltauswahl, Hinweis im Spiel; Texte und Hilfe in allen acht Sprachen
- [x] Spielanleitung (de/en), README
- [x] Unit- und Browser-Tests (Desktop und Smartphone)
- [x] Version 0.115.0, CHANGELOG, Neuigkeiten

## Statuslog
- 2026-12-31: Phase angelegt und umgesetzt. Typecheck, 2.154 Unit-Tests und Web-Build grün; Browser-Tests zu Weltauswahl und Admin-Seasons lokal grün (`chromium`, `mobile` mit 412 und 360 px).
- 2026-12-31: Tag `v0.115.0` auf `4ac7c2c`; E2E-Lauf 53023118720 voll und grün, Release, Deploy web, Pages und Deploy server grün. Screenshots auf dem Entwicklungsrechner neu erzeugt (nur Versionsnummer). Prisma `/health` `ok`, 0.115.0, Protokoll 58. Vega/Altair auf 0.115.0 freigegeben (User), Lauf 53024341371 grün, beide `ok`.

## Offene Punkte
- In Vega und Altair (laufen seit 2026-12-31 auf 0.115.0) in Admin → Seasons „Termin folgt“ wählen, sonst öffnen beide am 1.3.
