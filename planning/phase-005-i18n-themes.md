# Phase 5: Mehrsprachigkeit & Themes

> Lebendes Dokument: Plan, aktueller Stand und Implementierungsnotizen für Phase 5.
> Nach jedem abgeschlossenen Arbeitspaket (AP) aktualisieren: Checkliste, Statuslog, Notizen.
> Übergeordneter Fahrplan: [plan.md](plan.md) · Vorphase: [phase-004-multiplayer-server.md](phase-004-multiplayer-server.md) · Regeln: [../CLAUDE.md](../CLAUDE.md)

**Status:** ✅ Abgeschlossen (2026-12-05) – 185 Kern-, 23 Server-, 69 Web-Tests, 15 Browser-Tests grün; Typecheck und Build grün
**Aktuelles AP:** – (nächster Schritt: Balancing oder weitere Sprachen)

---

## 1. Ziel & Scope

Das Spiel ist auf Deutsch und Englisch spielbar und kann in einem von vier Farbthemes angezeigt werden. Sprache und Theme sind jederzeit umschaltbar, wirken sofort und bleiben nach einem Reload erhalten. Einzelspieler- und Online-Modus funktionieren in jeder Kombination.

**In Phase 5:**
- Sprachen: **Deutsch** und **Englisch**; beim ersten Start nach Browsersprache (Deutsch, wenn bevorzugt, sonst Englisch)
- Themes: **Retro-Sci-Fi Blau** (Standard, heutiges Design), **Terminal Grün**, **Imperial Rot/Gold**, **Hell**
- Auswahl oben rechts auf dem Startbildschirm und in der Tab-Leiste im Spiel; gespeichert im Browser
- Alle Anzeigetexte aus dem game-core (Namen und Beschreibungen von Rassen, Einrichtungen, Schiffen, Forschungen) wandern in die Sprachdateien des Web

**Explizit NICHT in Phase 5:**
- Weitere Sprachen (die Struktur erlaubt sie als zusätzliche Datei)
- Sprache pro Spieler auf dem Server: der Server verschickt ohnehin nur IDs und Codes, Texte entstehen im Client
- Eigene Themes durch Spieler, Schriftarten- oder Layoutwechsel

---

## 2. Entscheidungen

| # | Entscheidung | Begründung |
|---|---|---|
| E1 | Deutsch + Englisch, Standard nach Browsersprache (Vorgabe des Nutzers) | – |
| E2 | Vier Themes, Blau bleibt Standard (Vorgabe des Nutzers) | – |
| E3 | Auswahl auf Startbildschirm und in der Tab-Leiste (Vorgabe des Nutzers) | – |
| E4 | Keine i18n-Bibliothek; typisierte Wörterbücher (`de.ts`, `en.ts`) mit gemeinsamem Typ `Messages` | Zwei Sprachen, keine Pluralregeln jenseits von Einzahl/Mehrzahl. Der Typecheck meldet fehlende Texte in einer Sprache. Texte mit Werten sind Funktionen (`(p) => …`), damit Satzbau je Sprache frei bleibt |
| E5 | Namen und Beschreibungen verlassen `game-core/constants.ts`; der Kern behält nur IDs und Zahlen | Darstellung gehört laut CLAUDE.md nicht in den Kern; sonst gäbe es deutsche Texte im Kern und englische im Web |
| E6 | KI-Imperien bekommen sprachneutrale Eigennamen (z. B. „Sol Concordia“), lokal und auf dem Server | Imperiumsnamen sind Spieldaten, die alle Spieler gleich sehen; sie werden nicht übersetzt |
| E7 | Themes als TypeScript-Objekte (Satz von CSS-Variablen), angewandt per `data-theme` am `<html>`-Element | Der Typecheck stellt sicher, dass jedes Theme alle Farben definiert; alle fest eingetragenen Farben in `styles.css` (heute 24) werden zu Variablen |
| E8 | Zahlenformat folgt der Sprache (`de-DE`: 1.000, `en-US`: 1,000) | Erwartung der Spieler |
| E9 | Einstellungen in `localStorage` unter `quadrant-reign.settings`, getrennt vom Spielstand | Gelten für alle Partien und überleben „Neues Spiel“ |
| E10 | Sprache und Theme werden vor dem ersten Rendern angewandt | Kein kurzes Aufblitzen in falscher Sprache oder Farbe |

---

## 3. Arbeitspakete

- [x] **AP1 – Anzeigetexte aus dem Kern lösen**
  `name`/`description` aus `RACES`, `BUILDINGS`, `SHIPS`, `RESEARCH` entfernen; sprachneutrale KI-Namen (Web-Setup und Server). Tests anpassen.

- [x] **AP2 – i18n-Grundgerüst**
  `Messages`-Typ, `de.ts`, `en.ts`, `I18nProvider`/`useT`, Spracherkennung, Zahlenformat je Sprache, Einstellungen speichern/laden. Unit-Tests.

- [x] **AP3 – Alle Texte umstellen**
  Ansichten, Komponenten, Ereignis- und Ablehnungstexte, Online-Fehler, Namen aus dem Kern. Render-Tests in beiden Sprachen.

- [x] **AP4 – Themes**
  Farben in `styles.css` auf Variablen umstellen; vier Themes definieren und anwenden. Unit-Test: jedes Theme vollständig.

- [x] **AP5 – Auswahl im Startbildschirm und im Spiel**
  Komponente mit Sprach- und Theme-Auswahl; wirkt sofort, bleibt nach Reload.

- [x] **AP6 – Browser-Tests & Sichtprüfung**
  E2E: Sprache wechseln (Texte, Zahlenformat, Reload), Theme wechseln (Farbe, Reload), Online-Modus in Englisch. Screenshots aller vier Themes (Startbildschirm, Kommandozentrale, Galaxie) prüfen, besonders Kontrast im hellen Theme.

- [x] **AP7 – Abschluss**
  Gesamtcheck, Doku (`plan.md`, CLAUDE.md-Regel „Texte nur über Sprachdateien“), offene Punkte.

**Pflicht nach jedem AP:** `npm run typecheck` + `npm test` (+ `npm run e2e` und `npm run build -w apps/web` bei Änderungen am Web) → Ergebnis ins Statuslog.

---

## 4. Statuslog

| Datum | AP | Was | Typecheck | Tests |
|---|---|---|---|---|
| 2026-12-05 | – | Phase-5-Plan erstellt | – | – |
| 2026-12-05 | AP1 | `name`/`description` aus `RACES`, `BUILDINGS`, `SHIPS`, `RESEARCH` entfernt; `AI_EMPIRE_NAMES` (sprachneutral) im Kern, genutzt von Web-Setup und Server; Test „Kern enthält keine Anzeigetexte“ | ✅ | ✅ Kern 185, Server 23 |
| 2026-12-05 | AP2 | `i18n/de.ts` (legt Typ `Messages` fest), `i18n/en.ts`, `i18n.ts` (Zahlenformat, `detectLanguage`), `I18nContext`, `settings.ts` | ✅ | ✅ |
| 2026-12-05 | AP3 | Alle Ansichten, Statusleiste, Startbildschirm, `text.ts` (Funktionen bekommen `I18n`); Forschungswirkung wird aus `effectPerLevel` erzeugt | ✅ | ✅ Web 69 (u. a. gleiche Schlüssel in beiden Sprachen, englische Ansichten ohne deutsche Texte) |
| 2026-12-05 | AP4 | 24 feste Farben in `styles.css` → Variablen; `theme/themes.ts` mit 4 Themes, `applyTheme`; Test: `:root` = Theme „blue“, keine festen Farben außerhalb `:root` | ✅ | ✅ |
| 2026-12-05 | AP5 | `SettingsMenu` auf Startbildschirm und in der Tab-Leiste; `useSettings`; Anwendung vor dem ersten Rendern in `main.tsx` | ✅ | ✅ |
| 2026-12-05 | AP6 | `settings.spec.ts` (Browsersprache, Sprachwechsel inkl. Zahlenformat und Reload, Theme-Wechsel und Reload, Screenshots aller Themes), Online-Test auf Englisch; bestehende E2E-Tests fest auf `de-DE` | ✅ | ✅ E2E 15 |
| 2026-12-05 | AP7 | Doku: plan.md, CLAUDE.md, diese Datei | ✅ | ✅ |

---

## 5. Implementierungsnotizen

### 5.1 Zielstruktur `apps/web/src`
```
i18n/
  messages.ts     # Typ Messages
  de.ts  en.ts    # Wörterbücher
  I18nProvider.tsx, useT()
  detect.ts       # Browsersprache → 'de' | 'en'
theme/
  themes.ts       # vier Themes als Variablensätze
settings.ts       # Sprache + Theme speichern/laden (quadrant-reign.settings)
components/SettingsMenu.tsx
```

### 5.2 Bestand
- Texte im Kern: 16 Namen + Beschreibungen in `constants.ts`
- Texte im Web: `game/text.ts` (Gründe, Ereignisse, Boni, Missionen) und direkt in den Ansichten
- Farben: 11 CSS-Variablen + 24 fest eingetragene Farbwerte in `styles.css`

### 5.3 Notizen
- **Neue Texte** gehören in `i18n/de.ts` **und** `i18n/en.ts`; der Typecheck meldet fehlende Einträge, `test/text.test.ts` prüft gleiche Schlüssel und keine leeren Texte.
- **Neue Sprache:** Datei `i18n/<code>.ts` mit Typ `Messages`, in `i18n.ts` bei `LANGUAGES`, `LANGUAGE_NAMES`, `MESSAGES`, `LOCALES` eintragen.
- **Neue Farbe:** in `THEME_VARIABLES`, allen vier Themes und `:root` in `styles.css` ergänzen (Tests prüfen das).
- Die Browser-Tests laufen mit `locale: 'de-DE'`; Tests mit anderer Sprache setzen `test.use({ locale })` bzw. einen eigenen Kontext.
- Beim ersten Start gilt die erste unterstützte Sprache aus `navigator.languages` (z. B. `fr, de` → Deutsch), sonst Englisch.
- Im Einzelspielermodus darf der Imperiumsname nicht leer sein; der Startbildschirm setzt dafür „Kommandant“ bzw. „Commander“ ein.

## 6. Offene Punkte / Für spätere Phasen vorgemerkt
- Weitere Sprachen
- Englische Texte von einem Muttersprachler gegenlesen lassen
