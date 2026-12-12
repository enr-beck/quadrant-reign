---
name: new-view
description: Checklist and scaffold for a new or rebuilt Quadrant Reign view or UI flow in apps/web - tab registration, i18n texts, theme colors, mobile layout rules (no horizontal scroll, 40 px targets, 16 px inputs, data-label in table.data), Playwright tests for desktop and mobile, and screenshot review. Use when adding a tab, panel, form or reworking an existing view.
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

## 3. Tests
- **Desktop:** Playwright-Test in passender Datei unter `apps/web/e2e/` (Einzelspiel: `e2e/game/<ansicht>.spec.ts` mit Helfern aus `game/helpers.ts`; Online: `online.spec.ts` usw.; nur für ein neues Thema eine neue `<thema>.spec.ts` mit `test.describe.configure({ mode: 'parallel' })`). Tests prüfen deutsche Texte (`locale: 'de-DE'`). Spielstände über `e2e/fixtures.ts`.
- **Smartphone:** in der passenden Datei unter `apps/web/e2e/mobile/` (start-nav, build, galaxy, reports, online, admin) innerhalb von `forEachWidth((width) => { … })` aufnehmen und `expectMobileLayout(page, width, '<wo>')` aufrufen (Projekte `mobile` 412/360 px, `iphone` 390/375 px).
- **Screenshots:** nach `apps/web/e2e-screenshots/` schreiben (Desktop `NN-<name>.png`, mobil `mobile-*-NN-<name>.png`, fortlaufende Nummer wie vorhandene) und **ansehen** auf Darstellungsfehler – nur bei neuen/umgebauten Ansichten oder Fehlern.
- Hilfe-Texte (`help` in i18n) und `docs/gameplay*.md` ergänzen, wenn Spieler die Funktion verstehen müssen.

## 4. Abschluss
`/verify web` ausführen. Danach Version über `/release` (reine Client-Änderung → Patch, sonst im Rahmen der Phase).
