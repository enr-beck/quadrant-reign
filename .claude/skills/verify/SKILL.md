---
name: verify
description: Run the mandatory Quadrant Reign checks after a change - typecheck, unit tests, and for apps/web changes also Playwright e2e (desktop + mobile/iphone) and the web build - and report a compact pass/fail summary. Use after code changes, before committing or releasing, or when the user says "verify", "prüfen", "Checks", "Tests laufen lassen".
argument-hint: "[all|core|web] [--no-e2e]"
---

# Verify: Pflicht-Checks

Argumente: `$ARGUMENTS`. Ohne Argument den Umfang aus den Änderungen ableiten:
`git status --porcelain` und `git diff --name-only HEAD`.
- Änderungen in `apps/web/` (oder `all`) → **web**-Umfang mit E2E und Build.
- Sonst (nur `packages/game-core`, `apps/server`, Docs) → Typecheck + Unit-Tests.
- `--no-e2e` nur, wenn der User es ausdrücklich will; dann im Ergebnis deutlich sagen, dass E2E übersprungen wurde.

## Schritte (aus dem Wurzelverzeichnis, nacheinander)

1. `npm run typecheck`
2. `npm test`
3. Nur web-Umfang:
   - **Vorher prüfen, ob `npm run dev` oder ein Spielserver läuft** – dann startet der Playwright-Testserver nicht. Unter Windows z. B. in PowerShell:
     `Get-CimInstance Win32_Process -Filter "name='node.exe'" | Select-Object ProcessId, CommandLine`
     Läuft `vite` bzw. `tsx src/main.ts` außerhalb der Tests: den User fragen, ob er beendet werden darf – nicht ungefragt beenden.
   - `npm run e2e` (Projekte `chromium`, `mobile`, `iphone`; dauert mehrere Minuten → Timeout großzügig, z. B. 600000 ms, ggf. im Hintergrund).
   - `npm run build -w apps/web`
4. Hat sich `packages/game-core/src/constants.ts` bei Rassen oder Schiffen geändert und schlägt der Docs-Test fehl: `npm run docs` ausführen und Schritt 2 wiederholen.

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
| E2E | ❌ 2 failed (mobile.spec.ts: …) |
| Build | ✅ |

Bei Fehlern: Ursache kurz benennen und vorschlagen, ob/wie sie behoben werden; nicht stillschweigend Tests anpassen, damit sie grün werden.
