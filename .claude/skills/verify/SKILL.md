---
name: verify
description: Run the mandatory Quadrant Reign checks after a change - typecheck, unit tests, and for apps/web changes also the affected Playwright e2e tests (full suite runs on GitHub) and the web build - and report a compact pass/fail summary. Use after code changes, before committing or releasing, or when the user says "verify", "prüfen", "Checks", "Tests laufen lassen".
argument-hint: "[all|core|web] [--no-e2e]"
---

# Verify: Pflicht-Checks

Argumente: `$ARGUMENTS`. Ohne Argument den Umfang aus den Änderungen ableiten:
`git status --porcelain` und `git diff --name-only HEAD`.
- Änderungen in `apps/web/` (oder `all`) → **web**-Umfang mit E2E und Build.
- Sonst (nur `packages/game-core`, `apps/server`, Docs) → Typecheck + Unit-Tests.
- `all` als Argument: komplette E2E-Suite lokal statt gezielter Tests.
- `--no-e2e` nur, wenn der User es ausdrücklich will; dann im Ergebnis deutlich sagen, dass E2E übersprungen wurde.

## Schritte (aus dem Wurzelverzeichnis, nacheinander)

1. `npm run typecheck 2>&1 | tail -30`
2. `npm test 2>&1 | tail -40` (bei Fehlern gezielt den fehlschlagenden Test mit `npx vitest run <datei>` erneut laufen lassen; Spielserver-Tests liegen nach Thema in `apps/server/test/server/`)
3. Nur web-Umfang:
   - **Vorher prüfen, ob `npm run dev` oder ein Spielserver läuft** – dann startet der Playwright-Testserver nicht. Unter Windows z. B. in PowerShell:
     `Get-CimInstance Win32_Process -Filter "name='node.exe'" | Select-Object ProcessId, CommandLine`
     Läuft `vite` bzw. `tsx src/main.ts` außerhalb der Tests: den User fragen, ob er beendet werden darf – nicht ungefragt beenden.
   - **Gezielt** die betroffenen Tests aus `apps/web` heraus: `npx playwright test e2e/<datei>.spec.ts -g "<Testname>" --project=chromium` – Spec-Dateien bzw. Tests nach den geänderten Ansichten wählen (`grep -rn "openTab(page, '<Reiter>'" e2e --include=*.spec.ts`; Einzelspiel-Tests liegen nach Ansicht in `e2e/game/`, z. B. `e2e/game/market.spec.ts`), neue Tests immer mitnehmen. Bei Layout-/Darstellungsänderungen zusätzlich `--project=mobile --project=iphone` (die passenden Tests in `e2e/mobile/<bereich>.spec.ts`).
   - Komplette Suite (`npm run e2e`, mehrere Minuten, Timeout 600000 ms) nur bei Argument `all`, auf Wunsch des Users oder bei Änderungen, die viele Ansichten betreffen (Navigation, globale Styles, `App.tsx`). Sonst läuft sie nach dem Push auf GitHub.
   - `npm run build -w apps/web`
4. Haben sich `packages/game-core/src/constants/races.ts` oder `ships.ts` geändert und schlägt der Docs-Test fehl: `npm run docs` ausführen und Schritt 2 wiederholen.

Brich nicht beim ersten Fehler ab, wenn die übrigen Schritte unabhängig sind (Typecheck-Fehler → Tests trotzdem laufen lassen), damit der User ein vollständiges Bild bekommt.

## Ausgabe sparsam halten
- Nur Zusammenfassungen und Fehlerausschnitte lesen (z. B. `| tail -40`), nicht ganze Logs.
- Screenshots unter `apps/web/e2e-screenshots/` nur ansehen, wenn eine Ansicht neu oder umgebaut ist oder ein Test fehlschlägt.

## Ergebnis
Kompakte Tabelle, z. B.:

| Check | Ergebnis |
|---|---|
| Typecheck | ✅ |
| Unit-Tests | ✅ 812 passed |
| E2E (gezielt: game/stats.spec „Rangliste“, chromium) | ❌ 2 failed (…) |
| Build | ✅ |

Im Ergebnis sagen, welche E2E-Tests lokal liefen und dass die komplette Suite auf GitHub läuft.

Bei Fehlern: Ursache kurz benennen und vorschlagen, ob/wie sie behoben werden; nicht stillschweigend Tests anpassen, damit sie grün werden.
