# Phase 89: Neuer Rohstoff Nexium (Raffinerie, Nexium-Synthese, Markt)

> Übersicht: [plan.md](plan.md) · Stand: 🚧 angelegt, Umsetzung noch nicht begonnen (Teil 1 von [concept-new-resource-special-ships.md](concept-new-resource-special-ships.md), Backlog A „Neuer Rohstoff und rassenspezifische Spezialschiffe“)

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
- [ ] game-core Typen & Konstanten: `nexium` in `Resources`/`Empire`, Einrichtung `refinery`, Forschung `nexiumSynthesis`, `REFINERY_*`, Rassenfaktor in `RACES`, `RESOURCE_BUNKER_NEXIUM`, `THEFT_NEXIUM_CAP_PER_SPY`, `MARKET_NEXIUM_START_PRICE`, Nexium-Kosten Ebene 3 ab Stufe 6
- [ ] game-core Tick: Raffinerie-Umwandlung (anteilig, Pause, Rassenfaktor, Modifikatoren) in `tick.ts`/`modifiers.ts`; Einnahmenübersicht (`summary.ts`, `explain.ts`, `calculator.ts`)
- [ ] game-core Aktionen: `SET_REFINERY_PAUSED` mit `validateAction`; Bau der Raffinerie nur mit Forschung; Forschungskosten mit Nexium
- [ ] game-core Spionage: Diebstahl, Bunker, Aufklärungsstufe „erweitert“ (`espionage.ts`, `missions.ts`)
- [ ] game-core Markt: Verallgemeinerung auf zwei Waren (`market.ts`, `history.ts`, Ereignisse), System-Händler je Ware
- [ ] game-core KI: Raffinerie-Anteil (analog `AI_MINE_SHARE_*`), Nexium kaufen/verkaufen, Nexium-Synthese in der Forschungsplanung; `AI_PROFILES`
- [ ] game-core Admin/Spielersicht: `admin.ts`, `getPlayerView` (Nexium anderer nur über Aufklärung)
- [ ] Migration `STATE_VERSION` 23 → 24 + Migrationstest
- [ ] Unit-Tests: Umwandlung voll/anteilig/pausiert, Rassenfaktor, Forschungsvoraussetzung, Nexium-Forschungskosten, Diebstahl/Bunker, Aufklärung, Markt je Ware (Order, Fill, Preisband, Referenzpreis, Ablauf), System-Händler, KI baut Raffinerien und handelt, Migration
- [ ] Server/Protokoll: `PROTOCOL_VERSION` 41, Markt-Nachrichten mit `good`, Server-Tests anpassen
- [ ] Web: Nexium in Kopfzeile/Übersicht, Raffinerie in Einrichtungen inkl. Pause-Schalter, Forschung, Markt mit Warenauswahl (Orderbuch, Kursgraph, System-Händler), Berichte (Diebstahl, Aufklärung, Markt), Admin; Texte in `i18n/de/…`/`en/…`, Icon, Theme-Farbe für Nexium in `themes.ts`
- [ ] Hilfe und `docs/gameplay*.md` (`npm run docs`, Rassenwert geändert)
- [ ] Balancing per `npm run simulate` (Raffinerie-Ertrag, Kurs, KI-Anteil), Ergebnis im Statuslog
- [ ] Browser-Test Desktop und Smartphone (`mobile.spec.ts`: Markt mit Warenauswahl, Einrichtungen), Screenshots prüfen
- [ ] Version 0.85.0, CHANGELOG, Neuigkeiten (`/release`)

## Statuslog
- 2026-12-12: Phase angelegt (Konzept entschieden, Version geklärt: 0.84.1 vorher taggen, dann 0.85.0).
- 2026-12-12: Tag v0.84.1 gesetzt und gepusht (Pages und Release gestartet). Umsetzung kann beginnen.

## Offene Punkte
- Alte Marktereignisse mit Feld `titanium`: migrieren oder beim Lesen deuten.
- Kopfzeile auf schmalen Bildschirmen: Platz für einen dritten Rohstoff prüfen (360 px).
- Kursgraph: ein Graph mit Umschalter oder zwei Graphen.
