# Phase 48: System-Händler als Notausgang am Markt

> Übersicht: [plan.md](plan.md) · Stand: ✅ umgesetzt 2026-12-09 (Version 0.48.0) (Spieler-Feedback live #17, Backlog R)

## Ausgangslage
Seit Phase 37 handeln die Imperien nur untereinander: Wer Titanium verkaufen oder kaufen will, braucht ein passendes
Angebot eines anderen Imperiums oder muss selbst eines einstellen und warten. Gibt der Markt gerade nichts her, kommt
man nicht an Credits bzw. Titanium, auch nicht zu schlechten Konditionen (Feedback #17).

## Ziel & Scope
- Neue Aktion `SYSTEM_TRADE`: Das System kauft Titanium jederzeit zum **unteren** und verkauft zum **oberen** Rand des
  Preisbands (`getPriceBand`, `MARKET_PRICE_BAND` = ±50 % um den Durchschnittspreis). Sofort, ohne Angebot, in
  beliebiger Menge, solange die eigenen Ressourcen reichen.
- Markt-Ansicht: eigener Bereich „Sofort mit dem System handeln“ mit beiden Kursen, Menge und Vorschau.
- Bericht (Ereignis `SYSTEM_TRADE`) in den Berichten unter „Wirtschaft“.
- **Nicht** im Scope: KI nutzt den System-Händler (→ Backlog-Punkt zum Simulieren), eigene Spanne oder Gebühr,
  Mengenbegrenzung je Tick.

## Entscheidungen
- **Kurse = Bandgrenzen ±50 %** (User, 2026-12-09): Jedes Spielerangebot im Band ist mindestens so gut; das System
  verdrängt den Spielerhandel nicht. Keine zusätzliche Gebühr. Keine neue Konstante – die Kurse folgen aus
  `MARKET_PRICE_BAND`.
- **Nicht in der Kursbildung** (User): Systemgeschäfte zählen weder in `market.current` noch in den Verlauf/Durchschnittspreis.
  Notverkäufe zu 50 % würden sonst den Kurs drücken und das Band verschieben.
- **KI vorerst nicht** (User): Die KI handelt weiter nur auf dem Spielermarkt (Phase 41). Ob sie den Händler als
  Notfall nutzen soll, wird später per Simulation geprüft (Backlog).
- **Rundung zugunsten des Systems:** Kauf kostet `creditsForTitanium` (aufgerundet), Verkauf bringt abgerundete Credits.
  Keine Mindestmenge außer 1 (der Kurs ist ohnehin schlecht; kleine Mengen sind der Notfall).
- **Version:** Minor 0.48.0 – neue Aktion, die der Server prüft und ausführt (Server-Deploy beim Minor-Tag).
  Protokollversion prüfen: Aktionen laufen als `PlayerAction` durch; falls das Protokoll Aktionstypen auflistet, dort ergänzen.

## Arbeitspakete
- [x] game-core: Aktion `SYSTEM_TRADE` (`types.ts`), `getSystemTradeQuote`, `checkSystemTrade`/`applySystemTrade` in `market.ts`, `validateAction`/`applyAction`, Ereignis `SYSTEM_TRADE`
- [x] Unit-Tests: Kurse aus dem Band, Rundung, unzureichende Ressourcen, ungültige Menge/Seite, kein Einfluss auf Verlauf und Durchschnittspreis, Ereignis
- [x] Server/Protokoll: prüfen, ob neue Aktionen freigeschaltet werden müssen; Protokollversion
- [x] Web: Bereich in der Markt-Ansicht, Ereignistext, Berichtsfilter „Wirtschaft“, Texte in `de.ts`/`en.ts`
- [x] Hilfe (Markt) und `docs/gameplay*.md`
- [x] Browser-Test Desktop und Smartphone (`mobile.spec.ts`), Screenshots prüfen
- [x] Version 0.48.0, CHANGELOG, Neuigkeiten (`/release`)

## Statuslog
- 2026-12-09: Phase angelegt; Kurse, Kursbildung und KI mit dem User entschieden.
- 2026-12-09: Umgesetzt. game-core: Aktion und Ereignis `SYSTEM_TRADE`, `getSystemTradeQuote`/`checkSystemTrade`/`applySystemTrade`, `parseAction`, `PROTOCOL_VERSION` 19 → 20. Server unverändert (Aktionen laufen generisch durch `parseAction`/`validateAction`). Web: Panel in der Markt-Ansicht, Ereignistext, Hilfe, `docs/gameplay*.md`. Typecheck grün, Unit-Tests 513/172/241 grün, Browser-Tests Markt (chromium, mobile, iphone) grün.

## Implementierungsnotizen
- `.market-form > .dim` hat einen negativen oberen Rand (für den Preishinweis); die Fußnote des System-Panels steht deshalb außerhalb des Formulars.
- Der Rundungsvorteil des Systems ist höchstens 1 Credit je Handel.

## Offene Punkte
- KI-Nutzung des System-Händlers: Backlog R, per `npm run simulate` prüfen.
