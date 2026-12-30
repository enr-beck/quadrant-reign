# Phase 173: Seite auf softcapgames.com: Rassen und Prüfung

> Übersicht: [plan.md](plan.md) · Stand: 🚧 umgesetzt, Pull Request offen (Auftrag des Users vom 2026-12-30)

## Ausgangslage
Seit 0.114.1 veröffentlicht das Spiel `website/page.json` und Bilder für die Detailseite auf softcapgames.com (PR #62, ohne eigene Phase). Gegenüber dem Auftrag fehlten: Zeiten genau in der Form `2026-12-30T10:00Z`, ein Test für alle Regeln samt Bilddateien und die Rassen mit ihren Flotten.

## Entscheidungen
- **Galerie:** die Flotten aller Rassen statt Rangliste, Farbschemas, Wappen und Chat, deren Text verkleinert kaum lesbar war. Namen und Beschreibungen kommen aus den Sprachdateien.
- **Bilder in `docs/website`:** nicht unter `docs/screenshots`, dessen Dateien alle in den Web-Build kommen. Sie enthalten keinen Text, deshalb eines für beide Sprachen, und sie lassen sich auch in der Cloud-Sitzung erzeugen (dort andere Schrift).
- **Keine neue Version:** Im Spiel ändert sich nichts. Live geht es mit dem nächsten Versions-Tag.

## Arbeitspakete
- [x] Bilder per `npm run screenshots` (`screenshots/website.shots.ts`)
- [x] Zeiten auf die Minute, Galerie, Texte
- [x] Test prüft den veröffentlichten Ordner; `test-caddy.mjs` prüft `/website/` und 404 unter beiden Adressen
- [ ] Live nehmen (User), danach in softcapgames-website einschalten

## Statuslog
- 2026-12-30: Umgesetzt. Typecheck ✓, Unit-Tests 2140/2140 ✓, Web-Build ✓, `test-caddy.mjs` mit Caddy 2.6.2 ✓. In einer Kopie von softcapgames-website abgeholt und gebaut, deutsche und englische Seite bei 1280 und 390 px angesehen ✓. Keine Browser-Tests, weil sich an der Oberfläche des Spiels nichts ändert.

## Offene Punkte
- In `src/games.json` der Website steht noch die alte Adresse. Beim Einschalten auf `https://quadrant-reign.softcapgames.com/` umstellen, sonst führt „Jetzt spielen“ auf die Umzugsseite.
