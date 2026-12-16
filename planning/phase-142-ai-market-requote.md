# Phase 142: KI stellt überbotene Marktangebote neu ein

> Übersicht: [plan.md](plan.md) · Stand: 🚧 in Arbeit (Backlog B, User 2026-12-14)

## Ausgangslage
Eine KI hat je Ware und Seite höchstens ein offenes Angebot. Sie zieht es heute nur zurück, wenn es `AI_MARKET_ORDER_MAX_AGE_TICKS` (120) Ticks alt ist oder (bei Titanium-Kaufgesuchen) das Ziel erreicht ist (`aiCancelOrders`, Nexium in `aiTradeNexium`). Danach stellt sie es zum Durchschnittspreis ± Marge neu ein (`aiTrade`/`aiTradeNexium`). Liegen viele bessere fremde Angebote davor, steht das Angebot bis zu 120 Ticks ungenutzt im Buch.

Code-Befunde:
- Zurückziehen ist kostenlos; die Gebühr (`MARKET_FEE` 2 %) zahlt nur, wer ein wartendes Angebot annimmt.
- Der Durchschnittspreis wird über `MARKET_REFERENCE_TICKS` (2 880) gebildet. Mit der heutigen Preisregel käme ein zurückgezogenes Angebot fast zum selben Preis wieder. Ein einfaches „zurückziehen und nach alter Regel neu einstellen“ würde also nichts ändern.
- Rangfolge im Buch (`compareOrders` in `market.ts`): Preis, bei Gleichstand das ältere Angebot (kleinere ID).
- Nexium-Kaufgesuche stellt die KI nie ein, sie kauft sofort (`keepRest: false`). Angebote im Buch gibt es also bei Titanium-Kauf, Titanium-Verkauf und Nexium-Verkauf.
- `npm run simulate` gibt heute keine Marktkennzahlen aus.

## Ziel & Scope
- Die KI erkennt überbotene eigene Angebote und stellt sie knapp vor das beste fremde Angebot, innerhalb ihrer Preisgrenzen.
- Gilt für alle Angebote, die die KI ins Buch stellt: Titanium-Kauf, Titanium-Verkauf, Nexium-Verkauf.
- `simulate` bekommt Marktkennzahlen, damit die Wirkung messbar ist.
- **Nicht** im Scope: das erste Einstellen eines Angebots (bleibt Durchschnittspreis ± Marge), Profilwerte je Strategie, Änderungen an Marktregeln für Spieler (`market.ts`), Nexium-Kaufgesuche.

## Entscheidungen
- **Auslöser „überboten“ (Menge davor):** Fremde Angebote derselben Seite mit besserem Preis (Verkauf: niedriger, Kauf: höher) haben zusammen mehr als `AI_MARKET_REQUOTE_AHEAD_FACTOR` × die eigene Restmenge. Angebote zum gleichen Preis zählen nicht. Ein einzelnes kleines Angebot davor löst also nichts aus.
- **Neuer Preis (knapp vor das beste):** einen Cent vor das beste fremde Angebot derselben Seite (Verkauf: bester Preis − 1 Cent, Kauf: + 1 Cent), begrenzt durch die bisherigen Grenzen: Verkauf nicht unter `AI_MARKET_MIN_SELL_FACTOR` × Gleichgewichtspreis (Nexium: wie in `aiTradeNexium`), Kauf nicht über `AI_MARKET_MAX_BUY_FACTOR` × Gleichgewichtspreis, immer im Preisband. Erreicht die Grenze das beste Angebot nicht, stellt die KI zur Grenze ein, sofern das ihren Preis verbessert; sonst bleibt das Angebot stehen. Die Menge wird wie bisher neu berechnet (Budget, Überschuss). Zurückziehen und neu einstellen geschieht im selben KI-Zug.
- **Bremse (Mindestalter):** Wegen Überbietung erst ab `AI_MARKET_REQUOTE_MIN_AGE_TICKS` Ticks Alter. Ein gegenseitiges Unterbieten zweier KIs geht damit höchstens einen Cent je Mindestalter weiter und endet an den Preisgrenzen.
- **Konstanten:** global in `constants/ai.ts`, Startwerte `AI_MARKET_REQUOTE_AHEAD_FACTOR = 2`, `AI_MARKET_REQUOTE_MIN_AGE_TICKS = 20` (per `simulate --set` prüfen), kein Profilwert.
- **Höchstalter bleibt:** `AI_MARKET_ORDER_MAX_AGE_TICKS` (120) bleibt als Auffangregel für Angebote ohne Gegenseite; danach wie heute nach der normalen Preisregel neu.
- **Ersteinstellung unverändert:** Neue Angebote weiter zum Durchschnittspreis ± Marge, damit der Preis stabil bleibt; erst ein überbotenes Angebot geht vor das beste.
- **Messung:** `simulate` um Marktkennzahlen ergänzen (je Ware: gehandelte Menge, Anteil ausgeführter KI-Angebotsmenge, Zahl der Neueinstellungen wegen Überbietung, Durchschnittspreis am Ende). Referenzlauf **vor** der ersten Änderung in `game-core`/`apps/server` speichern (sonst landet er in `wip/`), danach Vergleich mit `simulate:compare` und `--set`/`--ab` für die Schwellen.
- **Version:** in die offene Version 0.103.0 eingearbeitet (Tag `v0.103.0` existiert noch nicht); Protokollversion und Spielstand bleiben unverändert.

## Arbeitspakete
- [x] `simulate`: Marktkennzahlen (Menge, Ausführungsanteil der KI-Angebote, Neueinstellungen, Endpreis) in Bericht und Archiv; Vergleich in `simulate:compare`
- [x] Referenzlauf auf unverändertem KI-Code gespeichert: `npm run simulate -- --ticks 1940 --seeds 6 --diagnose 100 --save` → `simulations/v0.103.0/2026-12-16_ed441dd_t1940-s6-ai20-p2-diag100.*`
- [ ] game-core: gemeinsame Funktion für „überboten?“ und „Preis knapp vor das beste“ (`ai.ts`), genutzt in `aiCancelOrders`/`aiTrade` (Titanium) und `aiTradeNexium`; Konstanten in `constants/ai.ts`
- [ ] Unit-Tests: überboten mit viel Menge davor → neu knapp vor dem besten; wenig Menge davor → bleibt; jünger als Mindestalter → bleibt; Grenze verhindert Unterbieten (Verkauf unter Mindestpreis, Kauf über Höchstpreis); Kauf- und Verkaufsseite; Nexium-Verkauf; Höchstalter greift weiter
- [ ] Simulation: Vergleich mit Referenzlauf, Schwellen per `--set`/`--ab` variieren, Werte festlegen, Ergebnis hier eintragen
- [ ] Offene Version 0.103.0: CHANGELOG und Neuigkeiten ergänzen (`/release`)

## Statuslog
- 2026-12-16: Phase angelegt, Entscheidungen mit dem User abgestimmt.
- 2026-12-16: `simulate` zählt den Markt je Ware (`simulateMarket.ts`, Abschnitt „Markt“ im Bericht, `market` in der Zusammenfassung, damit auch in `simulate:compare`); Test in `simulate.test.ts`. Typecheck ok, `simulate.test.ts` 18/18 grün (Commit ed441dd). Referenzlauf (Ø je Seed): Titanium 47,0 Mio. gehandelt, Preis am Ende 2,64; KI-Kaufgesuche 461 (97,2 Mio. eingestellt, 47 % angenommen, 234 zurückgezogen), KI-Verkaufsangebote 26 (3,2 Mio., 45 % angenommen, 22 zurückgezogen); Nexium: 6 KI-Verkaufsangebote, nichts angenommen, kein Handel. In der Simulation handeln nur KIs (aktive Spieler handeln nicht), das Buch besteht also nur aus KI-Angeboten.

## Offene Punkte
- Kaufseite ist der Hauptfall (461 von 487 Titanium-Angeboten): Überbieten unter KIs treibt dort den Preis nach **oben** (Grenze `AI_MARKET_MAX_BUY_FACTOR`). Im Vergleich Endpreis und Wirtschaft der KIs (Credits/Tick, Punkte) beobachten.
- Nexium-Verkäufe finden in der Simulation keine Käufer (KI kauft Nexium nur bei Bedarf, oft beim System-Händler); Wirkung dort voraussichtlich gering.
- Startwerte der Schwellen (Faktor 2, Mindestalter 20 Ticks) per Simulation bestätigen.
- Prüfen, ob die KI den Preis dauerhaft nach unten zieht (Endpreis im Vergleich zum Referenzlauf); falls ja, Mindestalter erhöhen oder Schritt begrenzen.
