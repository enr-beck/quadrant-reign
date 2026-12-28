# Phase 171: Lizenzseite für die ausgelieferten Bibliotheken

> Übersicht: [plan.md](plan.md) · Stand: ✅ veröffentlicht mit v0.114.0 (Lizenzprüfung, Auftrag des Users vom 2026-12-28)

## Ausgangslage
Die Lizenzprüfung ergab: React, React DOM und Scheduler (MIT) stecken im Web-Build, ihr Copyright-Vermerk und Lizenztext aber nicht. MIT verlangt, dass beides mitgeliefert wird. Eine eigene Lizenz braucht das Repository nicht.

## Ziel & Scope
- Seite „Lizenzen“ (`#licenses`), verlinkt neben Datenschutz und Impressum, mit den Lizenztexten der gebündelten Bibliotheken.
- **Nicht** im Scope: eine Lizenz für den eigenen Code; Server-Pakete (`ws`, `tsx`) und Entwicklungswerkzeuge, sie werden nicht an Spieler ausgeliefert.

## Entscheidungen
- **Quelle:** `build/licenses.ts` liest die Texte beim Build aus `node_modules` (virtuelles Modul `virtual:licenses`), damit sie bei Updates stimmen. Der Build bricht ab, wenn ein Paket ohne Lizenztext im Bündel landet.
- **Sprache:** Titel und Einleitung in allen Sprachen, Lizenztexte im englischen Original.
- **Version:** in offene Version 0.114.0 eingearbeitet, weil noch nicht veröffentlicht; Protokollversion bleibt.

## Arbeitspakete
- [x] Build-Plugin und Unit-Tests
- [x] Seite, Links, Texte in 8 Sprachen
- [x] Browser-Tests Desktop und Smartphone, Screenshots geprüft
- [x] CHANGELOG, Neuigkeiten

## Statuslog
- 2026-12-28: Phase angelegt und umgesetzt. Typecheck grün; 2127 von 2128 Unit-Tests grün, der eine Fehler (Reihenfolge in den Neuigkeiten) ist behoben und `news.test.ts` danach grün; Web-Build enthält den Lizenztext; Browser-Tests `chromium` und `mobile` der Rechtsseiten grün (`iphone` erst auf GitHub).
- 2026-12-28: Mit `v0.114.0` veröffentlicht (`e05eb2e`), voller E2E-Lauf mit `iphone` grün; Details im Statuslog von [Phase 170](phase-170-achievements.md).

## Offene Punkte
- Der Smartphone-Test „Verstecke“ (Phase 169) scheitert gelegentlich, unabhängig von dieser Phase: Ein Tipp auf die Mütze löst einen zufälligen Trick aus. Ist es der Schlitten, fliegt er 13 s über den Rand, die Layoutprüfung wartet nur 5 s.
