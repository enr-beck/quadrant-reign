# Phase 16: Hinweis auf neue Versionen

> Übersicht: [plan.md](plan.md) · Stand: ✅ abgeschlossen 2026-12-05

## Ziel & Scope
Wird eine neue Version veröffentlicht, während das Spiel im Browser offen ist, erscheint ein Hinweis mit der Aufforderung zum Neuladen und einem Link dafür.

Nicht in dieser Phase: Versionsabgleich mit dem Spielserver (ein Client, der nicht zum Protokoll des Servers passt). Er wäre eine eigene Prüfung im `WELCOME` des Servers.

## Entscheidungen
- **Erkennung über `version.json`:**
  - Der Build legt neben `index.html` eine Datei `version.json` mit `{ version, build }` ab.
    - `version` kommt aus dem Root-`package.json`.
    - `build` ist im CI der Commit (`GITHUB_SHA`), lokal ein Zeitstempel.
  - Derselbe Wert ist in den Client einkompiliert (`__APP_VERSION__`, `__APP_BUILD__`).
  - Der Client lädt `version.json` ohne Cache. Weicht `build` ab, gibt es eine neue Version.
  - Der Dev-Server liefert die Datei ebenfalls aus, damit Browser-Tests und `npm run dev` denselben Weg nehmen.
- **Wann geprüft wird:** beim Start, alle 5 Minuten, wenn der Tab wieder sichtbar wird und wenn der Browser wieder online ist.
  - Fehler beim Abruf (offline, Datei fehlt) werden still ignoriert.
- **Hinweis:**
  - Ein Balken oben auf der Seite, auf dem Startbildschirm wie im Spiel, `position: sticky`, damit er beim Scrollen sichtbar bleibt.
  - Er nennt die neue Versionsnummer, sofern sie sich geändert hat, und sagt, dass der Spielstand erhalten bleibt.
  - **Link „Jetzt neu laden“:** ein echter Link auf `?v=<build>`.
    - Die neue Adresse umgeht eine zwischengespeicherte `index.html`; GitHub Pages speichert HTML bis zu 10 Minuten.
    - Der Link funktioniert auch per Mittelklick oder in einem neuen Tab.
  - **„Später“** blendet ihn bis zur nächsten neuen Version aus.
- **Version:** 0.16.0. Die geplanten Phasen „Benutzerkonten“ und „Premium“ rücken auf 17 und 18.

## Arbeitspakete
- [x] AP1 – Build: Vite-Plugin für `version.json` und einkompilierte Werte; Dev-Server
- [x] AP2 – Client: Prüflogik mit Unit-Tests, Hook, Hinweisbalken (DE/EN), Theme-Farben
- [x] AP3 – Tests: Render, Browser (neue Version, „Später“, Neuladen, Prüfung bei Sichtbarkeit), Smartphone
- [x] AP4 – Version 0.16.0, Changelog, Neuigkeiten, Plan, README

## Statuslog
| Datum | Schritt | Typecheck | Tests |
|---|---|---|---|
| 2026-12-05 | AP1–AP4 | ✅ 0 Fehler | ✅ core 281, server 47, web 115; Build ✅ (`dist/version.json` passt zur eingebauten Kennung); E2E 46 bestanden, 16 übersprungen (Breiten der jeweils anderen Engine) |

## Implementierungsnotizen
- Plugin `quadrant-reign-version-file` in `apps/web/vite.config.ts`; Prüflogik und Hook in `apps/web/src/update.ts`, Balken in `components/UpdateBanner.tsx`, eingebunden in `App` vor Start- und Spielansicht.
- Vitest setzt die Kennung fest auf `0.0.0-test` / `test-build` (`vitest.config.ts`).
- Browser-Tests täuschen die neue Version mit `page.route` auf `version.json` vor. Ohne Umleitung liefert der Dev-Server dieselbe Kennung wie der Client, daher stören die übrigen Tests nicht.
- `a.button` ist neu: Links im Aussehen von Knöpfen, auf Touch-Geräten mindestens 40 px hoch.

## Offene Punkte
- Das GitHub-Pages-CDN kann `version.json` trotz eigener Adresse je Abruf kurz zwischenspeichern; der Hinweis erscheint dann wenige Minuten später.
- Kein Versionsabgleich mit dem Spielserver (siehe Scope).
- Ein lokal laufender Dev-Server zeigt nach seinem Neustart ebenfalls den Hinweis, weil sich die Kennung ändert. Das ist gewollt.
