# Phase 98: Screenshots als WebP statt PNG

> Übersicht: [plan.md](plan.md) · Stand: ✅ umgesetzt 2026-12-12 (Wartung, Version 0.88.0)

## Ausgangslage
Die Doku-Screenshots (`docs/screenshots/de|en`, 26 Bilder) lagen als PNG vor: 8,2 MB im Arbeitsstand, rund 46 MB der Git-Historie. Jeder neue Satz (`npm run screenshots`) ließ das Repo um mehrere MB wachsen. Git LFS wurde verworfen (Historie müsste per `git lfs migrate` umgeschrieben werden, LFS-Kontingent auch für CI-Checkouts, `lfs: true` in allen Workflows).

## Ziel & Scope
- Vorhandene Screenshots in WebP umwandeln, alle Verweise anpassen (README, `docs/gameplay*.md`, Anleitung im Spiel, Tests).
- `npm run screenshots` schreibt neue Bilder direkt als WebP.
- **Nicht** im Scope: Historie umschreiben (bleibt, Enrico 2026-12-12), Screenshots inhaltlich erneuern, `e2e-screenshots/` (gitignored, bleibt PNG).

## Entscheidungen
- **WebP statt JPEG:** wird überall angezeigt, wo die Bilder vorkommen (GitHub-Markdown, Anleitung im Spiel in allen unterstützten Browsern inkl. Safari ab 14), und ist bei gleicher Qualität deutlich kleiner als JPEG; Schrift bleibt bei verlustbehafteter Kompression scharf.
- **Qualität 0.85** (`WEBP_QUALITY` in `apps/web/screenshots/load.ts`): 8,2 MB → 2,7 MB (33 %). Verlustfrei (Qualität 1) brächte nur 78 %, 0.9 rund 38 %.
- **Umwandlung im Browser:** Playwright nimmt nur PNG/JPEG auf; `saveWebp` zeichnet das PNG in einer leeren Seite auf ein Canvas und holt es per `toBlob('image/webp')`. Keine neue Abhängigkeit (sharp o. Ä. bräuchte native Binärdateien). Die vorhandenen Bilder wurden auf dieselbe Weise umgewandelt (gleicher Inhalt wie vorher).
- `SCREENSHOT_EXT` in `build/gameplayDocs.ts` bestimmt, welche Dateien in den Build kommen und was der Dev-Server ausliefert (`image/webp`).

## Arbeitspakete
- [x] `load.ts`: `saveWebp`, `shoot(page, path, target?)`, `shootPage` über `shoot`; `desktop.shots.ts`/`mobile.shots.ts` auf `.webp`
- [x] 26 PNG → WebP, PNG gelöscht
- [x] Verweise: README, `docs/gameplay.md`, `docs/gameplay.de.md`, `gameplayDocs.ts`, Tests (`gameplayDocs`, `pwa`, `render`, E2E `gameplay.spec.ts`)
- [x] Unit-Test: nur WebP in `docs/screenshots`, alle Verweise auf `.webp`
- [x] CHANGELOG, Neuigkeiten (0.88.0), Skill `release`

## Statuslog
- 2026-12-12: Phase angelegt und umgesetzt. `npm run screenshots` lokal (Chromium, Cloud-Sitzung mit temporärer Config) 6/6 grün, erzeugt nur WebP; Ergebnis verworfen, eingecheckt sind die umgewandelten alten Bilder.

## Offene Punkte
- keine
