# Phase 161: Oberfläche im Rassen-Stil

> Übersicht: [plan.md](plan.md) · Stand: ✅ abgeschlossen, veröffentlicht als v0.112.1 (2026-12-23)

## Ausgangslage
Die eigene Rasse zeigt sich in der Oberfläche nur am Hintergrundmuster (0.91.1) und am Emblem. Menü, Panels und Knöpfe sehen bei allen Rassen gleich aus.

## Ziel & Scope
- Menü, Panels und Knöpfe bekommen Stil-Elemente der eigenen Rasse, für alle zehn Rassen und in jedem Theme.
- Der Stil lässt sich abschalten.
- **Nicht** im Scope: Startbildschirm, Anleitung und rechtliche Seiten; eigene Schriften oder Farbthemes je Rasse; Animationen.

## Entscheidungen
- **Stufen (User, 2026-12-23):** Aus / Dezent / Voll, Standard Dezent. Dezent = Zierleiste unter Menü und Panel-Köpfen, Emblem im Kopf (ab 721 px), aktiver Reiter in der Rassenfarbe. Voll = zusätzlich Form der Panels und Knöpfe.
- **Theme bleibt führend:** Text-, Warn- und Hauptknopffarben kommen weiter aus dem Theme, der Rassen-Stil nutzt nur `--race-<rasse>`.
- **Unabhängig vom Hintergrundmuster:** `racePattern` und `illustrations` bleiben eigene Einstellungen.
- **Technik:** nur CSS in `apps/web/src/race-ui.css`, gesteuert über `data-ui-race` und `data-race-ui` am `<html>` (`useRaceStyle`). Ecken per `clip-path` plus Verlauf, weil `corner-shape` noch nicht in allen Browsern geht. Hintergrund-Ebenen statt Pseudoelementen am Panel, damit nichts mitscrollt.
- **Version:** 0.112.1 (reiner Client; 0.112.0 ist getaggt). Protokoll und Spielstand bleiben.
- **Nummer:** 159 und 160 sind durch offene Pull Requests (#40, #41) belegt.

## Stil je Rasse
| Rasse | Zierleiste | Panels und Knöpfe (Voll) |
|---|---|---|
| Terraner | drei Winkel | Eckklammern, eine Schrägkante |
| Drakoniden | Krallenspuren | Klauenschnitte |
| Nyxari | Mondphasen | gegenläufig gerundete Ecken |
| Tech-Kollektiv | Leiterbahn mit Lötpunkten | Zeilenraster, Statusleiste am Knopf |
| Korund-Clans | Nietenband | dicker Rahmen, vier Schrägkanten |
| Lumen-Orden | Rauten | Doppelrahmen, facettierte Knöpfe |
| Sylphen | Welle | große Rundungen, Pillenform |
| Chitari | Waben | sechseckige Knöpfe |
| Pyrarchen | Flammenkante | Glut von unten |
| Umbriten | zerfallende Linie | sich auflösender Rahmen, Finsternis, gestrichelte Knöpfe |

## Arbeitspakete
- [x] Einstellung `raceStyle` mit Unit-Tests
- [x] `race-ui.css` für alle zehn Rassen
- [x] Texte und Hilfe in allen acht Sprachen
- [x] Browser-Tests Desktop und Smartphone
- [x] Version 0.112.1, CHANGELOG, Neuigkeiten
- [ ] Screenshots der Anleitung (`npm run screenshots` auf dem Entwicklungsrechner, siehe offene Punkte)

## Statuslog
- 2026-12-23: Entwurf mit Vorschau, Entscheidung des Users für Aus / Dezent / Voll, Umsetzung.
- 2026-12-23: Typecheck, Build und 1983 Unit-Tests grün; Browser-Tests lokal grün (settings, game/start, mobile/start-nav: 74, Chromium). WebKit und die komplette Suite laufen auf GitHub.
- 2026-12-23: Erster voller Lauf auf GitHub: iPhone und Smartphone grün, `online/join` rot (Kopf bei 1260 px mit großen Werten zweizeilig, weil das Emblem Platz brauchte). Behoben: Der Schriftzug rückt neben dem Emblem um dessen Breite zusammen.
- 2026-12-23: PR #43 gemergt (6371d51), Screenshots auf dem Entwicklungsrechner neu erzeugt (f9a98cc im Branch, 081ce49 nach dem Kopf-Fix auf `master`). E2E auf 6371d51 voll grün (alle drei Projekte). Getaggt als `v0.112.1`: Release, Deploy web und Pages grün, `version.json` 0.112.1. Vega und Altair vom User freigegeben und auf 0.112.1 (Lauf 51328228358, Status `ok`); Prisma bleibt auf 0.112.0 (Patch-Tag).

## Offene Punkte
- Keine.
