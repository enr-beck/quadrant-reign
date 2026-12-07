# Phase 37: Markt mit Angeboten der Spieler (Orderbuch)

> Übersicht: [plan.md](plan.md) · Stand: ✅ abgeschlossen 2026-12-07 (Version 0.37.0) (Wunsch des Users vom 2026-12-07, Backlog D)

## Ziel & Scope
Bisher tauscht jedes Imperium Titanium und Credits direkt mit dem System, zu einem gemeinsamen Kurs, der sich mit jedem Handel verschiebt und jeden Tick zum Grundkurs zurückkehrt (Phase 10/12). Dieser Mechanismus **entfällt vollständig**. Stattdessen handeln die Imperien untereinander:

- **Angebote einstellen:** Kaufgesuch („kaufe X Titanium zu höchstens P Credits je Titanium“) oder Verkaufsangebot („verkaufe X Titanium zu mindestens P Credits je Titanium“), mit selbst gewähltem Preis.
- **Sortierte, zusammengefasste Liste aller Angebote:** Verkaufsangebote aufsteigend nach Preis (günstigste zuerst), Kaufgesuche absteigend (Meistbietende zuerst).
- **Angebote ganz oder teilweise erfüllen**, entweder direkt aus der Liste oder über ein Formular mit Menge und Preisgrenze, das automatisch die günstigsten Verkäufer bzw. die meistbietenden Käufer bedient.
- Eigene offene Angebote ansehen und zurückziehen.
- Kursgraph zeigt künftig die tatsächlichen Handelspreise.

**Nicht in dieser Phase:** weitere Ressourcen oder Waren, Handel nur mit bestimmten Spielern (Direkthandel), Aktien/Anteile an Imperien, Ordertypen wie Stop-Orders, ein Händler des Systems.

## Entscheidungen (vom User bestätigt am 2026-12-07)
- **Alte Marktdaten werden nicht übernommen:** `STATE_VERSION` 12. Ein Spielstand der Version 11 wird angehoben, alles außer dem Markt bleibt erhalten, der Markt startet leer und ohne Kursverlauf. Das ist die einzige Migration; ältere Stände werden weiterhin verworfen.
- **Liste zusammengefasst und anonym:** Angebote mit gleichem Preis stehen in einer Zeile mit Gesamtmenge und Anzahl der Anbieter, ohne Namen. Verkaufsangebote stehen aufsteigend nach Preis, Kaufgesuche absteigend. Eigene Angebote erscheinen zusätzlich gesondert unter „Meine Angebote“.
- **Preisband ±50 % um den Durchschnittspreis:** Neue Angebote und Preisgrenzen sind nur innerhalb von `MARKET_PRICE_BAND` (0,5) um den Durchschnittspreis erlaubt. Vor dem ersten Handel gilt der bisherige Grundkurs von 4 Credits je Titanium (`MARKET_BASE_PRICE`).
- **Gebühr 2 %** (`MARKET_FEE` = 0,02) vom Credit-Betrag eines Handels, nur für den Auslösenden, also wer ein wartendes Angebot annimmt. Wer Angebote einstellt, zahlt nichts. Kauft der Auslösende, zahlt er 2 % mehr; verkauft er, bekommt er 2 % weniger.
- **Bedienung: Formular plus „Übernehmen“:**
  - Das Formular hat Seite (Kaufen/Verkaufen), Menge und Preisgrenze. Beim Absenden wird sofort gehandelt: Kaufen bedient die günstigsten Verkäufer bis zur Preisgrenze, Verkaufen die meistbietenden Käufer.
  - Bei gleichem Preis geht das ältere Angebot vor.
  - Was nicht sofort erfüllt werden kann, wird bei gesetztem Häkchen „Rest als Angebot einstellen“ (Standard an) zum eigenen Angebot zu genau dieser Preisgrenze.
  - Jede Preiszeile hat einen Knopf „Übernehmen“. Er füllt das Formular mit der Gegenseite, dem Preis und der Gesamtmenge dieser Zeile. Die Menge lässt sich verringern, so geht auch eine Teilerfüllung.
  - Eine Vorschau zeigt Menge, Durchschnittspreis, Credits inklusive Gebühr und den Rest, der als Angebot eingestellt würde.
- **Handelspreis = Preis des wartenden Angebots:** Wer ein Angebot annimmt, handelt zu dessen Preis, auch wenn die eigene Preisgrenze günstiger wäre.
- **Sofort reservieren:** Ein Verkaufsangebot nimmt das Titanium beim Einstellen aus dem Lager, ein Kaufgesuch die Credits (Menge × Preis). Beim Zurückziehen oder Ablaufen kommt der Rest zurück. Jedes Angebot ist dadurch immer erfüllbar.
- **Preisformat:** Credits je Titanium mit zwei Nachkommastellen, z. B. 4,25. Intern als ganze Zahl in Hundertsteln (`priceCents`), damit Server und Browser exakt gleich rechnen. Credits je Teilhandel: Der Käufer zahlt `ceil(Menge × Preis)`, der Verkäufer bekommt `floor(…)`; die Gebühr kommt beim Auslösenden dazu.
- **Grenzen** (Balancing in `constants.ts`):
  - höchstens `MARKET_MAX_OPEN_ORDERS` = 10 offene Angebote je Imperium
  - mindestens `MARKET_MIN_ORDER_TITANIUM` = 100 Titanium je Angebot bzw. Handel
  - Laufzeit `MARKET_ORDER_LIFETIME_TICKS` ≈ 7 Tage, beim Standardtakt von 30 s also 20.160 Ticks. Danach läuft das Angebot ab, der Rest kommt zurück und es gibt einen Bericht.
- **KI handelt mit:**
  - Bei Überschuss stellt sie Verkaufsangebote ein, bei Mangel Kaufgesuche, nahe am Durchschnittspreis und je Profil leicht unterschiedlich.
  - Sie nimmt günstige Angebote an und zieht veraltete eigene Angebote zurück.
  - Es gibt keinen Händler des Systems.
- **Berichte:** Alle Teilerfüllungen eines Angebots innerhalb eines Ticks werden zu einem Bericht „Handel ausgeführt“ zusammengefasst (Menge, Credits, Durchschnittspreis). Auch das Ablaufen eines Angebots ist ein Bericht. Der Auslösende sieht das Ergebnis wie bisher als Bericht seiner Aktion.
- **Konto gelöscht:** Offene Angebote bleiben stehen; die KI übernimmt das Imperium und verwaltet sie wie eigene.
- **Kein Handel mit sich selbst:** Eigene Angebote werden beim Erfüllen übersprungen (Vorgabe des Plans, nicht eigens abgefragt).

## Technisches Konzept
- **game-core `types.ts`:**
  - `MarketOrder { id, empireId, side: 'buy' | 'sell', priceCents, remaining, createdTick }`
  - `MarketState { orders: MarketOrder[], nextOrderId, history, referencePrice }`: `history` hält je Tick die gehandelte Menge und die Credits (Durchschnittspreis daraus; ohne Handel kein Preis)
  - `TradeSide` bleibt.
- **Durchschnittspreis** (`referencePrice`):
  - mengengewichteter Durchschnitt aller Handel der letzten `MARKET_REFERENCE_TICKS` Ticks
  - Ohne Handel in diesem Zeitraum bleibt der zuletzt gültige Wert, anfangs 4.
  - Wartende Angebote, die durch eine Bewegung des Durchschnitts aus dem Band fallen, bleiben gültig und handelbar; das Band gilt nur für neue Eingaben.
- **Aktionen** (ersetzen `TRADE`):
  - `PLACE_ORDER { side, count, priceCents, keepRest: boolean }`: erst gegen passende Angebote handeln, dann Rest einstellen oder verwerfen.
  - `CANCEL_ORDER { orderId }`.
  - `validateAction` prüft Seite, Menge, Preisband, Deckung (bei `keepRest` für die ganze Menge, sonst für das, was sofort ausführbar ist), Zahl offener Angebote und Eigentum beim Zurückziehen. Neue Gründe in `reasons.ts` und den Sprachdateien.
- **`market.ts` neu:** reine Funktionen
  - `bookLevels` (zusammengefasste Preiszeilen je Seite: Preis, Gesamtmenge, Anzahl Anbieter)
  - `matchOrder` (Liste der Teilhandel für eine Anfrage, ohne State-Änderung; dient auch als Vorschau im Formular)
  - `applyFills`, `referencePrice`, `priceBand`
  - `expireOrders` und `closeMarketTick` (Menge und Credits des Ticks in den Verlauf, Durchschnittspreis neu) im Tick
- **Entfällt:**
  - `getTradeQuote`, `recoverMarket`, `withPrice`
  - `MARKET_PRICE_IMPACT_PER_TITANIUM`, `MARKET_RECOVERY_PER_TICK`, `MARKET_MIN/MAX_PRICE`
  - alte KI-Handelslogik (`AI_MARKET_*` neu fassen)
  - Ereignis `TRADE`, ersetzt durch `MARKET_FILL` und `MARKET_EXPIRED`
  - Handel in `demoGame.ts` für Screenshots, ersetzt durch Angebote
- **`combat.ts`** nutzt `MARKET_BASE_PRICE` zur Bewertung von Schiffen und behält diese Konstante.
- **Spielersicht (`getPlayerView`):** Fremde Angebote erscheinen nur zusammengefasst je Seite und Preis (Menge, Anzahl Anbieter), ohne IDs und Imperien. Eigene Angebote sind vollständig sichtbar, dazu Durchschnittspreis und Verlauf.
- **Protokoll** (`protocol.ts`): Version anheben, `PLACE_ORDER`/`CANCEL_ORDER` parsen, `TRADE` entfällt. Der Server braucht sonst keine Änderung, die Logik läuft über `applyAction`.
- **Web `Market.tsx`:**
  - Kursgraph (Lücken bei Ticks ohne Handel) mit letztem Preis, Durchschnittspreis und erlaubtem Preisband
  - Formular (Seite, Menge, Preisgrenze, Häkchen, Vorschau)
  - zwei Listen (Verkaufsangebote, Kaufgesuche), auf dem Smartphone untereinander; je Preiszeile Gesamtmenge, Anzahl Anbieter und „Übernehmen“; jeweils die besten `MARKET_BOOK_VISIBLE` Preiszeilen
  - „Meine Angebote“ mit Restmenge, Ablauf und Zurückziehen
  - Texte DE/EN, `data-label` in Tabellen
- **Hilfe/Anleitung:** Thema Markt neu schreiben, `docs/gameplay*.md` anpassen (`npm run docs`).

## Arbeitspakete
- [x] AP0 – Offene Punkte mit dem User geklärt, Entscheidungen oben festgehalten
- [x] AP1 – game-core: Typen, `STATE_VERSION` 12 mit Migration (Markt leer), `market.ts` neu (Abgleich, Reservierung, Preisband, Durchschnittspreis, Ablauf, Verlauf), Aktionen `PLACE_ORDER`/`CANCEL_ORDER`, Ereignisse, Spielersicht, Protokoll. Tests:
  - Preis-Zeit-Priorität, Teilerfüllung, Rest einstellen oder verwerfen
  - Rundung, Gebühr nur für den Auslösenden
  - Reservierung und Rückgabe, kein Handel mit sich selbst
  - Preisband, Durchschnittspreis, Grenzen, Ablauf
  - Zusammenfassung je Preis, Spielersicht ohne fremde Imperien
  - Migration, Unveränderlichkeit des States
- [x] AP2 – KI: Angebote einstellen, annehmen und zurückziehen. Tests, u. a. dass in einer reinen KI-Partie Handel zustande kommt, und ein Simulationslauf zur Kontrolle des Balancings
- [x] AP3 – Web: Markt-Ansicht neu, Berichtstexte, Fehlertexte, Texte DE/EN; Unit-Tests der Anzeigehilfen
- [x] AP4 – Browser-Tests (Desktop, Smartphone in `mobile.spec.ts`), auch zwei Spieler über den Testserver, die miteinander handeln; Screenshots prüfen
- [x] AP5 – Hilfe, `npm run docs`, README, Version 0.37.0, Changelog, Neuigkeiten, Plan

## Statuslog
| Datum | Schritt | Typecheck | Tests |
|---|---|---|---|
| 2026-12-07 | Phase angelegt, Vorschläge zur Abstimmung | – | – |
| 2026-12-07 | AP0 Entscheidungen bestätigt | – | – |
| 2026-12-07 | AP1/AP2 game-core: Orderbuch, Aktionen, Tick, Migration, Protokoll 15, KI | ✅ game-core, Server; ❌ Web (AP3) | ⚠️ game-core 411/413: KI-Simulationen ohne Angriffe |
| 2026-12-07 | KI-Minenanteil +10 % (Entscheidung des Users), KI-Tests angepasst, Server-Test Migration | ✅ game-core, Server; ❌ Web (AP3) | ✅ game-core 413, Server 169 |
| 2026-12-07 | AP3 Web: Markt-Ansicht, Kursgraph, Berichts- und Fehlertexte, Hilfe DE/EN, Screenshot-Demo | ✅ | ✅ game-core 416, Server 169, Web 206; Build ok |
| 2026-12-07 | AP4 Browser-Tests: lokal (Einstellen/Zurückziehen, Übernehmen/Teilkauf), online (zwei Spieler), Smartphone; Screenshots geprüft | ✅ | ✅ Playwright 122 |
| 2026-12-07 | AP5 Hilfe, README, Screenshots, 0.37.0, Changelog, Neuigkeiten | ✅ | ✅ alle Checks, Build ok |

## Implementierungsnotizen
- **Rundung ohne Verluste:** Credits einer Teilerfüllung = Reservierung vorher − Reservierung nachher (`fillCredits`). Die Summe aller Teilerfüllungen ergibt genau `ceil(Menge × Preis)`; es entsteht kein Rest. Credits verschwinden nur über die Gebühr (Test „Gesamtmenge bleibt erhalten“).
- **Gleiche Prüfung im Browser:** Die Spielersicht enthält fremde Angebote einzeln, aber ohne ID und Imperium, in Vorrangfolge (`MarketView.offers`). So rechnet `planOrder` im Browser genau wie auf dem Server. Die Zusammenfassung je Preis (`getBookLevels`) übernimmt die Anzeige.
- **`RuleContext.market`** ist auf dem vollen Stand ein Getter, der die Sicht erst beim ersten Zugriff baut, damit andere Prüfungen nichts kosten.
- **Durchschnittspreis:** `MARKET_REFERENCE_TICKS` = 2.880 (≈ 1 Tag). Der Spielstand speichert dafür so viele Ticks Verlauf (Menge und Credits); die Spielersicht schickt nur die letzten `MARKET_HISTORY_TICKS` (1000).
- **Berichte:** `MARKET_TRADE` für den Auslösenden sofort. `MARKET_FILL` für den Anbieter zum Tickende, je Angebot zusammengefasst (`MarketState.pendingFills`). `MARKET_CANCELLED` und `MARKET_EXPIRED` jeweils mit Rückgabe.
- **Migration 11 → 12:** Markt leer, alte `TRADE`-Berichte entfernt, alles andere bleibt.
- **KI:**
  - Je Seite höchstens ein Angebot. Preis = Durchschnittspreis ± `marketMargin` des Profils (Standard 5 %, Korund 3 %, Lumen 8 %), begrenzt durch `AI_MARKET_MAX_BUY_FACTOR`/`AI_MARKET_MIN_SELL_FACTOR` × Grundkurs.
  - Sie zieht Angebote nach `AI_MARKET_ORDER_MAX_AGE_TICKS` (120) zurück, Kaufgesuche auch, sobald das Ziel erreicht ist. Schnäppchen bis 0,8 × Grundkurs kauft sie auch ohne Mangel.
  - Verkaufsschwellen von 5/4 auf 2/1,5 × Ziel gesenkt, weil sonst kaum Angebote entstehen (Simulation: 110 statt 32 Handel in 300 Ticks).
- **Web:**
  - Reihenfolge der Panels: Markt (breit), Handeln, Verkaufsangebote, Kaufgesuche, Meine Angebote (breit, sonst war die Tabelle am Desktop zu schmal).
  - Das Preisfeld ist Text in der Schreibweise der Sprache (4,20 bzw. 4.20); `game/marketForm.ts` liest Komma und Punkt.
  - „Rest als Angebot“ ist ein Umschalter (`aria-pressed`) statt einer Checkbox, damit er auf dem Smartphone ≥ 40 px hoch ist.
  - Kursgraph über `getMarketPriceSeries` (game-core): Durchschnitt je Tick, ohne Handel der vorige Wert, letzter Punkt = laufender Tick. Bezugslinie = Durchschnittspreis.
  - „Max“ rechnet mit Rest als Angebot und Mindestmenge (`getMaxCount` mit `min`).
  - Reservierungen und Rückgaben zeigen nur den belegten Teil (`nonZeroResourcesText`).
  - Test-Ausgangslage `marketSession()` in `e2e/fixtures.ts`.
- **Balancing (Entscheidung des Users vom 2026-12-07):**
  - Früher machte der Markt aus Credits beliebig viel Titanium; jetzt kommt Titanium nur aus Minen.
  - Ohne Ausgleich griff in der 4-KI-Simulation (300 Ticks, 12 Startwerte) keine KI mehr an (vorher 0–11 Angriffe).
  - Deshalb haben alle KI-Profile +10 % Minenanteil (−10 % Raumhäfen). Ergebnis: wieder 3–5 Angriffe, aber langsameres Wachstum (≈ 200 statt ≈ 300 Quadranten).
  - Der Wachstumstest verlangt jetzt das 3,5-Fache statt des 4-Fachen der Startgröße. Die aiBuild-Tests rechnen das größte Defizit aus dem Profil.

## Offene Punkte
- Die Laufzeit in Ticks ist an den Standardtakt von 30 s gebunden; bei anderem `TICK_SECONDS` ändert sich die Dauer in Tagen.
