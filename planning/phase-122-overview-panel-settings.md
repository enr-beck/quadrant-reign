# Phase 122: Kommandozentrale – Einstellungen je Panel

> Übersicht: [plan.md](plan.md) · Stand: ✅ umgesetzt 2026-12-14 (Version 0.94.0; Backlog C „Kommandozentrale: Einstellungen je Panel“, User 2026-12-14)

## Ausgangslage
Die Anordnung der Kommandozentrale (Reihenfolge, Breite `span`, `hidden`) liegt nur im Browser (`apps/web/src/game/overviewLayout.ts`, `{ version: 2, panels }` im localStorage). Die Panels selbst lassen sich nicht einstellen: „Letzte Ereignisse“ zeigt fest 10 Ereignisse aller Arten, „In Arbeit“ alle Gruppen, „Leerlauf“ alle Warnungen. Die Notizen liegen seit Phase 121 am Imperium (`SET_NOTES`).

## Ziel & Scope
- Gemeinsames Format: je Layout-Eintrag `options` (nur geänderte Werte) und `collapsed` neben `span`/`hidden`; Standardwerte je Panel an einer Stelle (`constants/overview.ts`); Layout-Version 3, ältere Formate (Liste bis 0.93.0, Version 2) bleiben lesbar.
- Layout und Einstellungen am Imperium (Aktion `SET_OVERVIEW_LAYOUT`), also auf jedem Gerät gleich; das localStorage-Layout wird einmalig übernommen.
- Zahnrad im Panel-Kopf mit kleinem Popover; Einklappen (nur Kopf sichtbar); „Auf Standard zurücksetzen“ je Panel (im Popover) und fürs ganze Layout (Anordnen-Modus, wie bisher).
- Einstellungen (User-Auswahl 2026-12-14, alle Vorschläge):
  - **Letzte Ereignisse:** Anzahl (5/10/20/30), Filter nach Art (Kampf, Spionage, Bau, Forschung, Markt, Aufträge, Sonstiges), neue Ereignisse seit dem letzten Besuch hervorheben, Zeitangabe (Tick, „vor X Ticks“, online Uhrzeit).
  - **In Arbeit:** Filter Annexion/Bau/Werft/Forschung, kompakt (nur erster Eintrag je Gruppe, „+N weitere“), Ende als Uhrzeit (online), Fortschrittsbalken.
  - **Leerlauf:** Warnungen einzeln abschaltbar, Panel ohne Warnung ausblenden, Schwelle für die Werft-Warnung (freie Kapazität), kompakte Darstellung.
- **Nicht** im Scope: Layout-Vorlagen, eigenes Smartphone-Layout, Einstellungen der übrigen Panels (als konkrete Liste im Backlog, User hat dort ebenfalls alle Vorschläge angehakt).

## Entscheidungen
- **Speicherort:** am Imperium (User, 2026-12-14), Feld `Empire.overviewLayout = { version, panels }`, nur in der eigenen Spielersicht. `layout: null` setzt auf Standard zurück (Feld entfällt).
- **Validierung:** `validateAction` prüft streng (bekannte Panels, keine Doppelten, gültige Breite, nur bekannte Optionen mit erlaubten Werten) und die Länge als JSON gegen `OVERVIEW_LAYOUT_MAX_LENGTH`; Gründe `OVERVIEW_LAYOUT_INVALID`, `OVERVIEW_LAYOUT_TOO_LONG`. Gelesen wird nachsichtig (`normalizeOverviewLayout`: Unbekanntes fällt weg, neue Panels kommen ans Ende).
- **Speichern:** Klicks ändern die Anordnung sofort lokal, `SET_OVERVIEW_LAYOUT` geht nach kurzer Pause (`OVERVIEW_LAYOUT_SAVE_DELAY_MS`) bzw. beim Verlassen der Ansicht, damit schnelle Klicks die Nachrichtenlimits nicht treffen (wie bei den Notizen).
- **Übernahme:** Hat das Imperium noch keine Anordnung, wird das localStorage-Layout einmalig gesendet und der Eintrag entfernt. Eine neue Partie beginnt danach mit der Standardanordnung.
- **„Neu“-Markierung:** zuletzt gesehener Tick je Imperium im Browser (UI-Zustand, kein Spielstand).
- **Einklappen:** über den Kopf des Panels (▸/▾), gespeichert als `collapsed` im Layout; bestehendes `Panel`-Einklappen wird dafür gesteuert genutzt.
- **Spielstand:** optionales Feld, keine Migration, `STATE_VERSION` bleibt.
- **Version:** in die offene Version 0.94.0 eingearbeitet (noch nicht getaggt); Protokollversion bleibt 48 (in 0.94.0 schon erhöht, noch nicht veröffentlicht).

## Arbeitspakete
- [x] game-core: Typen, `constants/overview.ts` (Panels, Breiten, Optionen mit Standardwerten, Grenzen), `overviewLayout.ts` (normalisieren, prüfen, Optionen lesen/setzen, zurücksetzen, `eventKind`, Ereignis- und Leerlauf-Filter), `SET_OVERVIEW_LAYOUT` (+ `validateAction`, `reasons.ts`, `parseAction`)
- [x] Unit-Tests: Format/Normalisierung (Liste, v2, v3), Prüfung, Optionen, Filter, Aktion, Spielersicht, Protokoll
- [x] Server: Test in `test/server/connection.test.ts`
- [x] Web: Layout aus dem Imperium, Übernahme aus localStorage, Zahnrad-Popover, Einklappen, Zurücksetzen, Einstellungen der drei Panels; Texte de/en in `views.ts`
- [x] Browser-Test Desktop (`e2e/game/app.spec.ts`) und Smartphone (`e2e/mobile/…`), Screenshots prüfen
- [x] Backlog: übrige Panel-Einstellungen als konkrete Liste
- [x] Offene Version 0.94.0: CHANGELOG, Neuigkeiten de/en (`/release`)

## Statuslog
- 2026-12-14: Phase angelegt; Speicherort und Einstellungen mit dem User geklärt.
- 2026-12-14: Umgesetzt. Typecheck ✅, Unit-Tests ✅ 1565 (neu: game-core `test/overviewLayout.test.ts` 15, Web `test/overviewLayout.test.ts` 5, Server `connection.test.ts` 1), Build ✅. E2E lokal: `game/buildings.spec.ts` „Kommandozentrale“ + `game/app.spec.ts` „Berichtsfilter“ (chromium, 8 ✅), `mobile/start-nav.spec.ts` „Kommandozentrale“ (mobile + iphone, 12 ✅). Screenshots geprüft (Einstellungen Desktop, Leerlauf kompakt, Smartphone 360 px); Anleitungsbilder 02/03/12 neu (Zahnräder), Galaxie/Markt verworfen (nicht reproduzierbar, siehe learnings.md).
- 2026-12-14: E2E auf GitHub nach dem Push rot (chromium game/rest, 3 Tests): Der Einklapp-Knopf im Kopf ist jetzt der erste Knopf eines Panels (`routes.spec.ts` klickte `.first()`, jetzt „Hingehen“), und das Zeichen ▾ stand im Text der Überschrift (`missions.spec.ts` vergleicht ihn genau). Pfeil per CSS `::before` statt Text. Lokal chromium game 93 ✅, übrige chromium 47 ✅, Kommandozentrale mobile/iphone 12 ✅, Build ✅.
- 2026-12-14: Veröffentlicht als v0.94.0 (Tag auf b362cf3; E2E vorher grün mit allen drei Projekten). Release, Pages und Deploy server ✅; /health: Version 0.94.0, Protokoll 48.

## Implementierungsnotizen
- game-core: Typen in `types.ts` (`OverviewLayoutEntry` mit `hidden`/`collapsed`/`options`, `StoredOverviewLayout`), Werte in `constants/overview.ts` (Panels, Breiten, `OVERVIEW_PANEL_OPTIONS` als Beschreibung `bool`/`choice`/`set` mit Standard), Logik in `overviewLayout.ts` (`normalizeOverviewLayout` nachsichtig, `checkOverviewLayout` streng, Setter, `eventKind`, `getRecentEvents`, `getVisibleIdleWarnings`). Gespeichert werden nur Abweichungen vom Standard; eine Menge in anderer Reihenfolge gilt als gleich.
- Web: `game/overviewLayout.ts` nur noch Übernahme aus dem Browser, „Neu“-Tick (`quadrant-reign.overview-seen`) und `useOverviewLayout(game)` (Einzelspiel sofort, online nach `OVERVIEW_LAYOUT_SAVE_DELAY_MS`, `flush` bei „Fertig“/„Schließen“/`pagehide`/Verlassen). `Panel` liest den Kontext `PanelChrome` (gesteuertes Einklappen, `tools` = Zahnrad, `extra` = Einstellungen). Das Einstellungsfeld steht im Fluss unter dem Kopf statt schwebend, weil `.panel` `overflow-x: auto` hat. Einstellungen werden generisch aus der Beschreibung gebaut (Knöpfe mit `aria-pressed`).
- Die Berichte nutzen `eventKind` aus game-core (`eventCategory` fasst alles außer Kampf/Spionage als Wirtschaft zusammen).

## Offene Punkte
- Layout-Vorlagen, eigenes Smartphone-Layout, Einstellungen der übrigen Panels (Backlog).
