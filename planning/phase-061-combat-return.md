# Phase 61: Rückkehr im Kampfbericht

> Übersicht: [plan.md](plan.md) · Stand: ✅ umgesetzt 2026-12-09 (Version 0.61.0; Backlog Q „Verluste nach Unterlegenheit abstufen“)

## Ausgangslage
Ein Spieler meinte im Chat der Live-Partie, er habe nach einem verlorenen Angriff seine ganze Flotte verloren. Laut Regel verliert der Verlierer höchstens etwa 60 % (`LOSER_BASE_LOSS_RATE` × Verhältnis, gedeckelt bei `LOSER_LOSS_RATIO_CAP`, dazu Modifikatoren); die Überlebenden fliegen als `returning` mit `getFleetTravelTicks` heim. Der Kampfbericht zeigt aber nur die Verluste, nicht die Überlebenden und ihre Rückkehr (der Spionagebericht hat dafür seit Phase 49 `returnTick`). Wahrscheinlich hat der Spieler die heimkehrende Flotte nicht bemerkt.

## Ziel & Scope
- Der Kampfbericht des Angreifers zeigt die überlebenden Schiffe und den Tick ihrer Rückkehr bzw. „Keines deiner Schiffe hat überlebt“.
- **Nicht** im Scope: Änderung der Verlustregel (bewusst; die Rundung `'ceil'` des Verlierers kann kleine Flotten weiterhin ganz vernichten).

## Entscheidungen
- **Ort der Daten:** optionale Felder `survivors` und `returnTick` am `COMBAT`-Ereignis, nur für `role: 'attacker'` – nicht in `CombatReport`, weil der Bericht auch beim Verteidiger und im Feindseligkeitsprotokoll landet.
- **Ältere Berichte:** ohne `survivors` keine Zeile (keine Migration nötig).
- **Version:** Minor 0.61.0, weil Ereignisse im Spielstand ein neues Feld bekommen; Protokollversion bleibt (rein additiv), Spielstand-Format bleibt.

## Arbeitspakete
- [x] game-core: `survivors`/`returnTick` im Angreifer-Ereignis (`tick.ts`)
- [x] Unit-Tests: Überlebende mit Rückkehr-Tick, Totalverlust ohne `returnTick`, Verteidiger ohne Felder
- [x] Web: Zeile „Rückkehr“ im Kampfbericht (`Reports.tsx`), Texte in `de.ts`/`en.ts`
- [x] Browser-Test
- [x] Backlog-Punkt umschreiben
- [x] Version 0.61.0, CHANGELOG, Neuigkeiten (`/release`)

## Statuslog
- 2026-12-09: Phase angelegt.
- 2026-12-09: Umgesetzt. Typecheck grün, Unit-Tests 639 + 175 + 277 grün (neue Fälle in `fleets.test.ts`), Web-Build ok, Playwright chromium: „Kampfbericht des Angreifers: Überlebende und Rückkehr-Tick“ und „Neue Einrichtungen …“ (Verteidiger ohne Rückkehr-Zeile) grün, Screenshot `62-kampfbericht-rueckkehr.png` geprüft. Nur eine neue Tabellenzeile in einer bestehenden Ansicht, daher kein eigener mobile-Test.

## Offene Punkte
- Klären, ob der Spieler tatsächlich die heimkehrende Flotte übersehen hat.
