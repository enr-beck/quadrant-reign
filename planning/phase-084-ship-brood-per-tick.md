# Phase 84: Schiffsbrut jeden Tick, verteilt nach Schiffstypen

> Übersicht: [plan.md](plan.md) · Stand: ✅ abgeschlossen 2026-12-12, Version 0.79.0, Nachtrag 0.80.0 (User, 2026-12-12: „die Brut-Eigenschaft soll angepasst werden … jeden Tick ausgelöst werden und Schiffe anteilig von den aktuellen Schiffen erzeugen“)

## Ausgangslage
Seit [Phase 83](phase-083-missing-race-bonuses.md) erzeugte die Schiffsbrut des Kollektivs alle 120 Ticks kostenlose Sprengdrohnen, Anzahl = Quadranten × 3 % abgerundet. Sie kam stoßweise, brachte kleinen Reichen (unter 34 Quadranten) nichts und erzeugte immer nur einen Schiffstyp.

## Ziel & Scope
- Schiffsbrut wirkt jeden Tick; die Menge hängt weiter von den Quadranten ab, die Schiffstypen vom Anteil an der eigenen Flotte.
- **Nicht** im Scope: eigene Anzeige des Brut-Fortschritts.

## Entscheidungen (User, 2026-12-12)
- **Menge:** Quadranten × `shipBrood` (3 %) **je Tick** (seit 0.80.0; in 0.79.0 noch je 120 Ticks, auf die Ticks verteilt). Erste Fassung (Anzahl × 0,05 % je Tick, Wachstum nach Flottengröße) hat der User am selben Tag verworfen.
- **Schiffstypen:** nach dem Anteil jedes Typs an allen eigenen Schiffen, Heimatsektor **und** Flotten (Kampf- und Spionageschiffe); neue Schiffe entstehen im Heimatsektor. Ohne jedes Schiff: `SHIP_BROOD_FALLBACK_SHIP` (Sprengdrohne).
- **Bruchteile:** werden je Schiffstyp in `Empire.broodProgress` angesammelt (optionales Feld, daher keine Migration, `STATE_VERSION` bleibt 23).
- **Deckel:** ganze Schiffe nur bis zur freien Schiffskapazität (Reihenfolge der Typen wie in `SHIPS`); was nicht hineinpasst, verfällt, der Bruchteil bleibt.
- **Kein Ereignis** mehr für die Brut: Ein `SHIPS_COMPLETED` je Tick würde Bau-Benachrichtigungen auslösen und das Ereignisprotokoll (`MAX_EVENTS_PER_EMPIRE` 100) füllen. `brood?: boolean` bleibt im Typ für alte Protokolle.
- `SHIP_BROOD_INTERVAL_TICKS` → `SHIP_BROOD_PERIOD_TICKS`, `SHIP_BROOD_SHIP` → `SHIP_BROOD_FALLBACK_SHIP`.
- **Version:** 0.79.0 (Minor, Spielregel auf dem Server); Protokollversion bleibt 37 (nur ein optionales Feld kommt hinzu).

## Arbeitspakete
- [x] game-core: `getShipBrood` in `tick.ts`, Wert in `constants.ts`, Feld `broodProgress` in `types.ts`
- [x] Unit-Tests: `shipBrood.test.ts` (Menge je Tick, Verteilung nach Anteil inkl. Flotten, Ersatzschiff, Deckel, andere Rassen, 120 Ticks per advanceTick ohne Ereignis)
- [x] Web: Bonustext (`raceGuide.shipBrood`), `npm run docs`
- [x] Browser-Test Rassenwahl (Bonustext, `game.spec.ts`) und `text.test.ts` angepasst
- [x] Version 0.79.0, CHANGELOG, Neuigkeiten
- [x] Anzeige in der Werft (User, 2026-12-12): Spalte „Brut/Tick“ je Schiffstyp und Hinweis mit der Gesamtmenge je Tick bzw. „Brut ruht“ bei voller Kapazität; Rechnung in `getShipBroodRate` (game-core), Tests in `shipBrood.test.ts`, `game.spec.ts` und `mobile.spec.ts`
- [ ] Optional: Auswirkung per `npm run simulate` messen

## Statuslog
- 2026-12-12: Phase angelegt und umgesetzt. Typecheck ok, Unit-Tests 97 Dateien / 1.306 Tests grün, Web-Build ok, Playwright „Rassenwahl“ (chromium) grün. Version noch offen (parallele Sitzung bereitet 0.78.1 vor).
- 2026-12-12: Regel auf Wunsch des Users umgebaut: Menge wieder nach Quadranten (3 %/Std., je Tick verteilt), Typen nach Anteil an allen eigenen Schiffen.
- 2026-12-12: Version 0.79.0 (nach 0.78.1 der parallelen Sitzung). Typecheck ok, Unit-Tests 97 Dateien grün, Playwright Rassenwahl (chromium) und Startbildschirm (mobile 360/412) grün.
- 2026-12-12: Nachtrag 0.80.0 (User: „nicht 3 % pro 120 Ticks, sondern pro Tick“): Menge = Quadranten × 3 % je Tick, `SHIP_BROOD_PERIOD_TICKS` entfällt. Bei 250 Quadranten 7,5 Schiffe je Tick (≈ 900/Std.), praktisch begrenzt durch die Schiffskapazität. Typecheck ok, Unit-Tests 97 Dateien / 1.307 Tests grün, Web-Build ok, Playwright Rassenwahl (chromium) grün.
- 2026-12-12: Brut-Anzeige in der Werft. Typecheck ok, Unit-Tests 97 Dateien / 1.313 Tests grün, Web-Build ok, Playwright: zwei neue Werft-Tests (chromium) und „Schiffsbrut in der Werft“ (mobile 360/412, iphone 375/390) grün, Screenshot 360 px geprüft. In Version 0.81.0 (zusammen mit Phase 85) eingearbeitet.

## Offene Punkte
- Bei sehr kleinem Anteil eines Typs kann der Bruchteil je Tick unter der Rundung von `tidyFraction` (6 Nachkommastellen) liegen und verfallen (praktisch bedeutungslos).
