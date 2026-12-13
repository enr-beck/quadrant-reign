---
name: new-view
description: Checklist and scaffold for a new or rebuilt Quadrant Reign view or UI flow in apps/web - tab registration, i18n texts, theme colors, mobile layout rules (no horizontal scroll, 40 px targets, 16 px inputs, data-label in table.data, mobile-only switches for long views), Playwright tests for desktop and mobile, and screenshot review. Use when adding a tab, panel, form or reworking an existing view.
argument-hint: "<ViewName> [tab-id]"
---

# Neue oder umgebaute Ansicht

## 1. Aufbau
- Views liegen in `apps/web/src/views/<Name>.tsx`; neue Reiter in `apps/web/src/tabs.ts` (`TAB_IDS`, ggf. `ONLINE_ONLY_TABS` / `ADMIN_ONLY_TABS` / `ACCOUNT_ONLY_TABS`) und `VIEWS` in `App.tsx` eintragen. Vorhandene ähnliche View als Vorlage nehmen (Formulare: `Galaxy.tsx`/`Calculator.tsx`, Tabellen: `Ranking.tsx`).
- **Keine Spielregeln im Web:** Berechnungen, Kosten, Grenzwerte kommen aus `@quadrant-reign/game-core` (ggf. dort eine reine Funktion ergänzen, mit Unit-Test). Aktionen laufen über `validateAction` → `applyAction`; Fehlermeldung über `m.reasons[code]`.
- **Texte:** nur über die Sprachdateien `i18n/de/<bereich>.ts`/`en/<bereich>.ts` (siehe `/add-ui-text`).
- **Farben:** nur Theme-Variablen `var(--…)` in `styles.css`; keine festen Farbwerte außerhalb von `:root`. Neue Farbe → in `apps/web/src/theme/themes.ts` (`THEME_VARIABLES` und **alle** Themes) und den `blue`-Wert zusätzlich in `:root` (ein Test prüft die Übereinstimmung).

## 2. Smartphone-Regeln
- Kein seitliches Scrollen bei 360–412 px; nichts überlappt.
- Bedienelemente ≥ 40 px hoch/breit; Eingabefelder mit ≥ 16 px Schrift (sonst zoomt iOS).
- Keine nativen `<select>`-Optiken – selbst gestaltete Auswahlfelder wie im Rest der App.
- Tabellen mit Klasse `table.data`: **jede** `<td>` bekommt `data-label` mit der Spaltenüberschrift (Kartenansicht auf schmalen Bildschirmen).
- **Lange Ansicht auf dem Smartphone** (mehr als ~3 Bildschirme): statt alles untereinander einen Umschalter nur für schmale Bildschirme (0.90.1, Vorbilder `Research.tsx` Ebenen, `Shipyard.tsx` Schiffsarten, `Quadrants.tsx` Zeilengruppen, `Calculator.tsx` Panels, `Settings.tsx` Spalten). Seitenhöhe vorher/nachher messen: temporärer Test in `e2e/mobile/` mit `document.documentElement.scrollHeight / innerHeight`, danach löschen.
  - Muster: `const X = ['a', 'b'] as const` plus `useState` (nicht speichern); Knopfzeile `<div className="filters mobile-switch" role="group" aria-label={…}>` mit `aria-pressed` und `className="active"`; Ausgeblendetes bekommt `mobile-hidden`. Das CSS gibt es schon (`styles.css`, nur ≤ 720 px): `.panel.mobile-hidden`, `table.data tr.mobile-hidden`, `table.data td.mobile-hidden`; `.panel .mobile-switch` hat Abstand nach unten. Am Desktop ändert sich nichts, das DOM bleibt gleich.
  - `Panel` (und `FleetPanel`) nehmen `className`; für eine andere Komponente die Prop durchreichen. Kurze Knopftexte (3 Knöpfe à ~110 px bei 360 px), Gruppen-Beschriftung (`aria-label`) und Knopftexte in de/en.
  - Was immer gebraucht wird (laufende Aufträge, Warteschlange, Ergebnis), bleibt außerhalb des Umschalters sichtbar. Vorauswahl: das Häufigste oder aus dem Spielstand abgeleitet (Forschung: Ebene der laufenden Forschung).

## 3. Tests
- **Desktop:** Playwright-Test in passender Datei unter `apps/web/e2e/` (Einzelspiel: `e2e/game/<ansicht>.spec.ts` mit Helfern aus `game/helpers.ts`; Online: `e2e/online/<thema>.spec.ts` (join, season, chat, trade-alliance, accounts) mit Helfern aus `online-helpers.ts`; nur für ein neues Thema eine neue `<thema>.spec.ts`. Tests laufen einzeln parallel (`fullyParallel`); nur Dateien, die sich Server-Zustand teilen, setzen `test.describe.configure({ mode: 'default' })`). Tests prüfen deutsche Texte (`locale: 'de-DE'`). Spielstände über `e2e/fixtures.ts`.
- **Smartphone:** in der passenden Datei unter `apps/web/e2e/mobile/` (start-nav, build, galaxy, reports, online, admin) innerhalb von `forEachWidth((width) => { … })` aufnehmen und `expectMobileLayout(page, width, '<wo>')` aufrufen (Projekte `mobile` 412/360 px, `iphone` 390/375 px).
- **Umschalter (mobile-switch):** vorhandene Smartphone-Tests per `grep` auf Elemente der nun ausgeblendeten Teile prüfen und vorher den passenden Knopf antippen (`page.getByRole('group', { name: '<Beschriftung>', exact: true }).getByRole('button', { name: '…' }).tap()`). `getByRole` findet ausgeblendete Elemente nicht: Prüfungen auf deren Knöpfe erst nach dem Umschalten. Neuer Smartphone-Test: Vorauswahl (`aria-pressed`), Umschalten (`toBeVisible`/`toBeHidden`), `expectMobileLayout`, Screenshot. Am Desktop eine Prüfung, dass die Gruppe `toBeHidden()` ist und alles sichtbar bleibt. Bei Unit-Tests mit `renderToStaticMarkup` auf geänderte `class`-Attribute achten.
- **Screenshots:** nach `apps/web/e2e-screenshots/` schreiben (Desktop `NN-<name>.png`, mobil `mobile-*-NN-<name>.png`, fortlaufende Nummer wie vorhandene) und **ansehen** auf Darstellungsfehler – nur bei neuen/umgebauten Ansichten oder Fehlern.
- Hilfe-Texte (`help` in i18n) und `docs/gameplay*.md` ergänzen, wenn Spieler die Funktion verstehen müssen.

## 4. Abschluss
`/verify web` ausführen. Danach Version über `/release` (reine Client-Änderung → Patch, sonst im Rahmen der Phase).
