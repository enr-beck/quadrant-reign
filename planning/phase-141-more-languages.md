# Phase 141: Sechs weitere Sprachen

> Übersicht: [plan.md](plan.md) · Stand: ✅ umgesetzt 2026-12-16 (Version 0.103.0, PR offen)

## Ausgangslage
Bisher gab es Deutsch und Englisch. Seit Phase 99 ist jede Sprache ein eigenes, bei Bedarf geladenes Bündel; der Typ `Messages` aus `de.ts` erzwingt vollständige Übersetzungen. Pluralformen werden direkt mit `n === 1 ? … : …` gebildet, das Prozentzeichen hing an `lang === 'de'`.

## Ziel & Scope
- Neue Sprachen (User, 2026-12-16): Französisch, Spanisch, Polnisch, Portugiesisch (Brasilien), Türkisch, Russisch.
- Grundlage: `LANGUAGES` mit acht Einträgen, Locale je Sprache, Prozentzeichen je Sprache (`PCT_STYLE`), Plural-Helfer `pluralizer` (`i18n/plural.ts`, `Intl.PluralRules`).
- Alle Bereichsdateien (`game, app, start, help, views, chat, admin, reports, news, legal`) je Sprache übersetzt.
- **Nicht** im Scope: Neuigkeiten-Einträge, Spielanleitung (`docs/gameplay*.md`) und Screenshots in den neuen Sprachen; Rechts-nach-links-Schrift; CJK.

## Entscheidungen (von Claude getroffen, User bat um eigene Entscheidung und spätere Auflistung)
- **Neuigkeiten und Spielanleitung nur Deutsch/Englisch**, die neuen Sprachen zeigen Englisch (`contentLanguage`). Grund: sonst müsste jede künftige Version acht Neuigkeiten-Einträge und acht Anleitungen pflegen.
- **Portugiesisch = Brasilien** (Code `pt`, Locale `pt-BR`), da größerer Markt; `pt-PT`-Browser bekommen es ebenfalls.
- **Spanisch** mit Locale `es-ES`, aber neutraler Wortwahl (ohne „vosotros“).
- **Anrede:** fr „vous“, es „tú“, pl „ty“, pt „você“, tr „sen“, ru „вы“.
- **Prozentzeichen:** „25 %“ (de, fr, es, ru), „25%“ (en, pl, pt), „%25“ (tr).
- **Zahlenkürzel** je Sprache übersetzt (z. B. fr k/M/Md, ru тыс./млн/млрд, tr B/Mn/Mr).
- **Chat-Befehle** (`/join`, `/help` …) bleiben englisch, nur die Platzhalter sind übersetzt.
- **Impressum/Datenschutz** übersetzt, deutsche Gesetzesangaben (DDG, TDDDG, DSGVO-Artikel) bleiben als Verweis stehen.
- **Pluralformen:** echte Pluralformen nur, wo eine Zahl übergeben wird; wo nur eine formatierte Zahl ankommt, Formulierungen ohne Kongruenz („Schiffe: 5“).
- **Künftige Texte in allen acht Sprachen** (CLAUDE.md und Skill `add-ui-text` angepasst).
- **Version:** Minor 0.103.0 (0.102.0 ist getaggt; größere Änderung, reiner Client). Die ungetaggte 0.102.1 (App ohne Browser-Kontextmenü, direkt auf master) ist beim Merge in 0.103.0 aufgegangen (Regel: neue Version nur nach Tag).

## Arbeitspakete
- [x] `i18n.ts`: `LANGUAGES`, `LANGUAGE_NAMES`, `LOCALES`, `PCT_STYLE`, `contentLanguage`, Lader je Sprache
- [x] `plural.ts` mit `pluralizer`
- [x] Übersetzungen fr, es, pl, pt, tr, ru (je zehn Bereichsdateien + `<sprache>.ts`)
- [x] Manifest je Sprache (`build/manifest.ts`), Spielanleitung mit englischem Ersatz, Screenshot-Skripte auf de/en begrenzt (`ContentLanguage`)
- [x] Unit-Tests (`text.test.ts`: Erkennung, Prozent, Plural, `contentLanguage`; `pwa.test.ts`, `settings.test.ts` angepasst; `reportText.test.ts` läuft über alle Sprachen)
- [x] Browser-Tests: Sprachwechsel (`e2e/game/app.spec.ts`), alle Reiter je Sprache auf dem Smartphone (`e2e/mobile/start-nav.spec.ts`)
- [x] Version 0.103.0, CHANGELOG, Neuigkeiten

## Statuslog
- 2026-12-16: Grundlage und Übersetzungen umgesetzt. Typecheck sauber, Web-Unit-Tests 461 grün, Web-Build ok. Playwright lokal: Sprachwechsel (chromium) grün, Reiter je Sprache (mobile, 412/360 px, 12 Tests) grün; `iphone` läuft nur auf GitHub.

## Offene Punkte
- Übersetzungen von Muttersprachlern gegenlesen lassen (maschinell erstellt), besonders Spielbegriffe und Rechtstexte.
- Lange Beschriftungen (z. B. ru „Обогатительный завод“, pl „Centrum dowodzenia“) im Spiel beobachten.
