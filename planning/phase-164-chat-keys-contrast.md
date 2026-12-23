# Phase 164: Chat-Optionen, Zifferntasten, Kontrast, Mütze auf dem Smartphone

> Übersicht: [plan.md](plan.md) · Stand: ✅ abgeschlossen, veröffentlicht als v0.112.5 (2026-12-23)

## Ziel & Scope
Vier kleine Ergänzungen für 0.112.5 (User, 2026-12-23), reiner Client; offene Optionen aus dem Backlog-Punkt „Einstellungen nach Kategorien neu ordnen, Rest“ und der offene Punkt aus Phase 162.
- **Nicht** im Scope: Serverzeit im Chat, Eingabe oben, Schimpfwortfilter, Glas-Optik, CRT-Effekt, schwebende Zahlen.

## Entscheidungen
- **Mütze (Smartphone):** auf dem Planeten der Gruppe „Imperium“, weil im Kopf kein Emblem steht; braucht keinen Platz.
- **Zifferntasten:** 1–9 und 0 für die ersten zehn Reiter, die es im Einzelspiel und online gibt (`KEY_TABS`), damit jede Ziffer immer dasselbe öffnet. Allianz, Chat, Hilfe und Neuigkeiten haben keine Taste. Standard: an.
- **Kontrast:** gerechnet statt je Theme gepflegt (`themeVars`): Farbe zu Weiß bzw. Schwarz mischen, bis das Ziel erreicht ist; der Farbton bleibt. Neue Themes brauchen nichts. Standard: Normal. Das Theme „Hoher Kontrast“ bleibt.
- **Chat:** eigenes Panel auf der Unterseite „Spiel“ statt einer fünften Unterseite. Ohne Uhrzeit bleiben die Trennlinien mit dem Tag.
- **Version:** in die offene 0.112.5 eingearbeitet; baut auf PR #47 auf.

## Arbeitspakete
- [x] Umsetzung, Texte und Hilfe in allen acht Sprachen
- [x] Unit- und Browser-Tests, Desktop und Smartphone, Screenshots geprüft
- [x] CHANGELOG, Neuigkeiten
- [x] Voller E2E-Lauf auf GitHub, Tag durch den User

## Statuslog
- 2026-12-23: Umgesetzt. Typecheck, Build und alle Unit-Tests grün; Browser-Tests lokal grün (settings, online/chat, online/trade-alliance, mobile/start-nav; Chromium). WebKit und die komplette Suite laufen auf GitHub.
- 2026-12-23: PR #48 gemergt (8d0c289, enthält PR #47), Screenshots neu (c551b48). E2E auf 30aadbb voll grün (alle drei Projekte). Getaggt als `v0.112.5`: Release, Deploy web und Pages grün.
- 2026-12-23: Veröffentlicht als v0.112.5 (Tag auf 30aadbb nach vollem grünen E2E-Lauf; Neuigkeiten-Titel auf „Geschenke und mehr Komfort“ erweitert, Screenshots nur Versionsnummer in der Fußzeile). Release, Deploy web und Pages grün, version.json 0.112.5. Vega/Altair bleiben auf 0.112.2 (User: später per /promote).

## Offene Punkte
- Spielanleitung (`docs/gameplay*.md`) bei der nächsten Prüfung (0.113.0) um die Zifferntasten ergänzen.
