# Phase 99: Nur aktive Sprache laden

> Übersicht: [plan.md](plan.md) · Stand: ✅ umgesetzt 2026-12-12 (Punkt 4 der Optimierungsanalyse; Version 0.88.0, nur Client)

## Ausgangslage
Das Bündel `i18n` (feste Gruppe in `vite.config.ts`) enthielt Deutsch und Englisch zusammen, samt der Neuigkeiten-Einträge (~70 kB je Sprache): 320 kB, 108 kB gzip, bei jedem ersten Laden.

## Ziel & Scope
- Beim Start nur die Texte der gewählten Sprache laden, eine andere erst beim Sprachwechsel.
- Die Neuigkeiten-Einträge erst beim Öffnen ihres Reiters laden.
- Sprachwechsel und Ersatz (Fallback) funktionieren weiter. Kein Server, kein Protokoll, kein Spielstand.

## Entscheidungen
- **Laden per `import()`** in `i18n/i18n.ts` (`lazyByLanguage`: Zwischenspeicher, eine Anfrage je Sprache, nach Fehler neuer Versuch). `createI18n(lang)` bleibt synchron und setzt geladene Texte voraus.
- **Start:** `main.tsx` lädt vor dem ersten Rendern `loadMessagesWithFallback(sprache)`; scheitert die gewählte Sprache, gilt die andere (`useLanguageI18n` zeigt dann die geladene und versucht die gewünschte erneut).
- **Sprachwechsel:** `useLanguageI18n` lädt die neue Sprache nach, bis dahin bleibt die alte sichtbar; scheitert es, bleibt die alte.
- **Neuigkeiten:** `news.entries` → eigene Dateien `i18n/de/newsEntries.ts` (legt Typ `NewsEntries` fest) und `en/newsEntries.ts`; `news.ts` behält nur den Rahmen (Intro, Blättern, Arten, neu: `loading`, `loadFailed`, `retry`). Die Ansicht zeigt beim Laden einen Hinweis, bei Fehler einen Knopf „Erneut versuchen“.
- **Kampfrechner:** markierter Berichtstext kann in jeder Sprache sein; vor dem Auswerten lädt er alle Sprachen (`parseReportText` nutzt die geladenen).
- **Kontext ohne Provider** (Unit-Tests): `useI18n()` fällt auf Deutsch zurück; `test/setup.ts` hinterlegt beide Sprachen und Neuigkeiten.
- Service Worker legt weiterhin alle Dateien in den Vorab-Cache (im Hintergrund, blockiert den Start nicht; offline gehen Sprachwechsel und Neuigkeiten weiter).

## Arbeitspakete
- [x] `i18n.ts`: Loader, `loadMessagesWithFallback`, Neuigkeiten-Loader; feste `i18n`-Gruppe in `vite.config.ts` entfernt
- [x] `main.tsx`, `App.tsx` (`useLanguageI18n`), `I18nContext`, `News.tsx`, `Calculator.tsx`/`reportText.ts`
- [x] Neuigkeiten-Einträge in `newsEntries.ts` verschoben, `news.test.ts` angepasst
- [x] Unit-Test `i18nLoading.test.ts` (nur angeforderte Sprache, Neuigkeiten getrennt, Ersatzsprache, erneuter Versuch)
- [x] E2E `settings.spec.ts`: keine englischen Dateien und keine Neuigkeiten beim Start, Neuigkeiten mit dem Reiter, Englisch beim Wechsel
- [x] CLAUDE.md, Skills `release` und `add-ui-text` (Pfad der Neuigkeiten), CHANGELOG, Neuigkeiten 0.88.0

## Ergebnis (Build)
| Bündel | vorher (gzip) | nachher (gzip) |
|---|---|---|
| index | 117,2 kB | 118,6 kB |
| i18n (beide Sprachen) | 108,5 kB | – |
| de / en | – | 36,8 / 33,5 kB |
| newsEntries de / en | – | 20,7 / 18,9 kB |
| **erstes Laden (ohne vendor)** | **225,7 kB** | **155,4 kB** |

## Statuslog
- 2026-12-12: Phase angelegt und umgesetzt. Typecheck grün, Web-Unit-Tests 313/313 (3 neue), Web-Build ok; Playwright chromium: `settings.spec.ts`, `routes.spec.ts`, `gameplay.spec.ts`, Neuigkeiten, Kampfrechner, „Online: auf Englisch“ grün; mobile „Hilfe und Neuigkeiten ohne Spiel“ grün (iphone nur auf GitHub).

## Offene Punkte
- Keine. Denkbar: `<link rel="modulepreload">` für die Sprachdatei, um die eine zusätzliche Anfrage beim Start zu sparen (Sprache steht erst zur Laufzeit fest).
