# Phase 89: Neuer Rohstoff Nexium (Raffinerie, Nexium-Synthese, Markt)

> Übersicht: [plan.md](plan.md) · Stand: ✅ umgesetzt 2026-12-12 (Version 0.85.0) (Teil 1 von [concept-new-resource-special-ships.md](concept-new-resource-special-ships.md), Backlog A „Neuer Rohstoff und rassenspezifische Spezialschiffe“)

## Ausgangslage
- Zwei Rohstoffe: Credits (Weltraumhafen 200/Tick) und Titanium (Mine 50/Tick, Kurs um 4 Cr). Einrichtungen kosten Credits, Schiffe Credits und Titanium.
- Der Markt ist fest auf Titanium ↔ Credits gebaut: `market.ts` (`creditsForTitanium`, `getOrderReserve`, `applySystemTrade`, `closeMarketTick` …), `MarketHistory.titanium`, Ereignisse `MARKET_TRADE`/`SYSTEM_TRADE`/`MARKET_FILL` mit Feld `titanium`.
- Titanium hat über den Markt hinaus keinen Abfluss außer Schiffsbau; Phase 37 hatte weitere Waren bewusst verschoben.
- Lumen-Orden hat zwei „geplante“ Boni ohne Mechanik (Ausbaustufen, Flottenkommandant).
- `STATE_VERSION` = 23, `PROTOCOL_VERSION` = 40.

## Ziel & Scope
- Dritter Rohstoff **Nexium** im Spielstand (Bestand je Imperium, Startbestand 0), sichtbar in Kopfzeile/Übersicht.
- Forschung **Nexium-Synthese** (Ebene 2, braucht Tiefenbohrer 3) schaltet die Einrichtung **Raffinerie** frei.
- Raffinerie: je Tick 50 Ti + 200 Cr → 6 Nexium, anteilig bei Mangel; Schalter „Raffinerien pausieren“.
- Rassenfaktor auf den Raffinerie-Ertrag: Lumen-Orden +50 %, Korund-Clans +25 %, Drakoniden und Pyrarchen −25 %. Die beiden „geplanten“ Lumen-Boni entfallen (Flottenkommandant kommt mit dem Leitstern in Teil 2).
- Nexium-Kosten für Forschungen der Ebene 3 ab Stufe 6.
- Diebstahl (höchstens 10 Nexium je Spion), Ressourcenbunker (+60 Nexium je Bunker), Aufklärung (Bestand ab Stufe „erweitert“).
- Markt für zwei Waren: zweites Orderbuch Nexium ↔ Credits mit eigenem Durchschnittspreis, Kursgraph, Gebühr, Preisband und Laufzeit wie bei Titanium; System-Händler mit Startkurs 100 Cr.
- KI: Raffinerie-Anteil, Nexium-Handel, Nexium-Forschung.
- Migration laufender Spielstände.
- **Nicht** im Scope: Spezialschiffe und Forschung Sonderprojekte (Teil 2/3), Nexium als Kampfbeute (kommt mit dem Hortplünderer), Unterhalt (Variante D), Ausbaustufen von Einrichtungen mit Nexium.

## Entscheidungen
- **Konzept:** alle Entscheidungen vom 2026-12-12 siehe [concept-new-resource-special-ships.md](concept-new-resource-special-ships.md) (Abschnitt „Entscheidungen“). Zahlen sind Startwerte, Feinschliff per `npm run simulate`.
- **Eine Phase** für Rohstoff, Raffinerie, Spionage, Markt, KI und Migration (User, 2026-12-12): nur eine Migration und ein Server-Deploy.
- **Einführung sofort mit Migration** (nicht erst zum Season-Start): bestehende Imperien bekommen Nexium 0, Pause aus, leeres Nexium-Orderbuch, Referenzpreis 100 Cr, leere Nexium-Kurshistorie.
- **Markt verallgemeinern statt duplizieren:** Orders, Historie und Handelsereignisse bekommen ein Feld `good: 'titanium' | 'nexium'`; die Funktionen in `market.ts` arbeiten je Ware. Ereignis-Feld `titanium` wird zu `amount` (+ `good`); alte Ereignisse migrieren oder beim Lesen als Titanium deuten (Entscheidung bei der Umsetzung, im Statuslog festhalten).
- **Raffinerie-Pause** als eigene Aktion (`SET_REFINERY_PAUSED`), Feld am Imperium.
- **Version:** 0.85.0 (Minor, weil Spielstand, Protokoll und Server betroffen). 0.84.1 ist noch nicht getaggt und soll **vor Beginn der Umsetzung** veröffentlicht werden (User, 2026-12-12); danach gilt 0.85.0. Protokollversion steigt (41), `STATE_VERSION` steigt (24).

## Arbeitspakete
- [x] Vorab: 0.84.1 getaggt (2026-12-12, auf d90a67b, E2E vollständig grün)
- [x] game-core Typen & Konstanten: `nexium` in `Resources`/`Empire`, Einrichtung `refinery`, Forschung `nexiumSynthesis`, `REFINERY_*`, Rassenfaktor in `RACES`, `RESOURCE_BUNKER_NEXIUM`, `THEFT_NEXIUM_CAP_PER_SPY`, `MARKET_NEXIUM_START_PRICE`, Nexium-Kosten Ebene 3 ab Stufe 6
- [x] game-core Tick: Raffinerie-Umwandlung (anteilig, Pause, Rassenfaktor, Modifikatoren) in `tick.ts`/`modifiers.ts`; Einnahmenübersicht (`summary.ts`, `explain.ts`, `calculator.ts`)
- [x] game-core Aktionen: `SET_REFINERY_PAUSED` mit `validateAction`; Bau der Raffinerie nur mit Forschung; Forschungskosten mit Nexium
- [x] game-core Spionage: Diebstahl, Bunker, Aufklärungsstufe „erweitert“ (`espionage.ts`, `missions.ts`)
- [x] game-core Markt: Verallgemeinerung auf zwei Waren (`market.ts`, `history.ts`, Ereignisse), System-Händler je Ware
- [x] game-core KI: Raffinerie-Anteil (analog `AI_MINE_SHARE_*`), Nexium kaufen/verkaufen, Nexium-Synthese in der Forschungsplanung; `AI_PROFILES`
- [x] game-core Admin/Spielersicht: `admin.ts`, `getPlayerView` (Nexium anderer nur über Aufklärung)
- [x] Migration `STATE_VERSION` 23 → 24 + Migrationstest
- [x] Unit-Tests: Umwandlung voll/anteilig/pausiert, Rassenfaktor, Forschungsvoraussetzung, Nexium-Forschungskosten, Diebstahl/Bunker, Aufklärung, Markt je Ware (Order, Fill, Preisband, Referenzpreis, Ablauf), System-Händler, KI baut Raffinerien und handelt, Migration
- [x] Server/Protokoll: `PROTOCOL_VERSION` 41, Markt-Nachrichten mit `good`, Server-Tests anpassen
- [x] Web: Nexium in Kopfzeile/Übersicht, Raffinerie in Einrichtungen inkl. Pause-Schalter, Forschung, Markt mit Warenauswahl (Orderbuch, Kursgraph, System-Händler), Berichte (Diebstahl, Aufklärung, Markt), Admin; Texte in `i18n/de/…`/`en/…`, Icon, Theme-Farbe für Nexium in `themes.ts`
- [x] Hilfe und `docs/gameplay*.md` (`npm run docs`, Rassenwert geändert)
- [x] Balancing per `npm run simulate` (Raffinerie-Ertrag, Kurs, KI-Anteil), Ergebnis im Statuslog
- [x] Browser-Test Desktop und Smartphone (`mobile.spec.ts`: Markt mit Warenauswahl, Einrichtungen), Screenshots prüfen
- [x] Version 0.85.0, CHANGELOG, Neuigkeiten (`/release`)

## Statuslog
- 2026-12-12: Phase angelegt (Konzept entschieden, Version geklärt: 0.84.1 vorher taggen, dann 0.85.0).
- 2026-12-12: Tag v0.84.1 gesetzt und gepusht (Pages und Release gestartet). Umsetzung kann beginnen.
- 2026-12-12: Umsetzung abgeschlossen, Version 0.85.0. Typecheck sauber; Unit-Tests game-core 819, Server 226, Web 304 grün; Web-Build ok. Playwright gezielt: Markt-Tests, neuer Test „Nexium: Raffinerien …“, Rassenwahl (chromium); mobile.spec „Raffinerien und Nexium-Markt“, „Markt mit Angebotslisten“, „Startbildschirm“ (mobile, iphone) grün. Screenshots der Anleitung neu erzeugt.
  - Umsetzungsnotizen: Markt verallgemeinert (`markets: Record<TradeGood, …>`, Felder `amount` statt `titanium`, Aktionen mit `good`). Alte Marktereignisse werden in `migrateFrom23` migriert (good + amount), nicht beim Lesen gedeutet. Aktion heißt `SET_REFINERIES_PAUSED`. Mindestmenge Nexium 4 (`MARKET_MIN_ORDER` je Ware). Neue Hilfsfunktionen `getResourcesAfterProduction`/`getResourceDeltaPerTick`: Statusleiste und Kommandozentrale zeigen die Netto-Änderung je Tick mit Vorzeichen; Nexium erscheint dort erst mit Vorrat oder Raffinerie. Raffinerie-Panel in „Quadranten“ (nur mit Raffinerie). Hilfethema „Nexium“. Die beiden geplanten Lumen-Boni entfernt. Keine eigene Theme-Farbe nötig (Icon nutzt die Textfarbe).
  - Simulation (`npm run simulate`): läuft fehlerfrei; in der simulierten Spieldauer erreicht keine KI Ebene-3-Stufe 6, daher erforscht keine KI Nexium-Synthese (Spalte nS = 0). Nexium ist damit vorerst Spätspiel.
- 2026-12-12: Mit den Phasen 90 (Season-Ende) und 91 (Allianzen) in 0.85.0 zusammengeführt; drei E2E-Tests an Raffinerie und neue Forschungskante angepasst. E2E vollständig grün (chromium, mobile, iphone), Tag v0.85.0 auf dbfd5f5 gesetzt; Server-Deploy ok (/health: 0.85.0, Protokoll 41, Spielstand bei Tick 1195 migriert), Pages und Release ok.

## Offene Punkte
- Balancing beobachten: KI nutzt Nexium erst im Spätspiel; ob Raffinerie-Ertrag (6/Tick), Startkurs 100 Cr und Forschungskosten (500 je Stufe ab 6) passen, zeigt erst eine längere Partie bzw. Live-Daten.
- Teil 2/3 des Konzepts (Spezialschiffe, Sonderprojekte) als eigene Phasen.
