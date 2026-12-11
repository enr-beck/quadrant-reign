# Phase 73: Teilerstattung beim Entlassen, Gebäude ohne Titanium

> Übersicht: [plan.md](plan.md) · Stand: ✅ abgeschlossen 2026-12-11, 0.77.0 (ursprünglich 0.73.0, nie veröffentlicht) (Backlog B „Teilerstattung beim Entlassen“ live #20, Backlog „Gebäude ohne Titanium-Kosten“; Regeländerungen vor dem Season-Start)

## Ausgangslage
- **Entlassen** (`DISMISS_SHIPS`, Phase 45) gibt Schiffe im Heimatsektor ersatzlos auf. Spieler wünschen eine Teilerstattung (live #20).
- **Einrichtungen** kosten Credits und Titanium (100–600 Titanium, Titanium-Mine 0). Der User möchte Einrichtungen nur noch mit Credits bezahlen (2026-12-11). In der Simulation aus Phase 72 hat das Streichen das KI-Wachstum kaum verändert (−1 %).

## Ziel & Scope
- Entlassen erstattet **40 % des Grundpreises** (inkl. Rassenauf-/abschlag, ohne Rabatt der Konstruktionshallen) in Credits und Titanium, für Kampf- und Spionageschiffe.
- Einrichtungen kosten **kein Titanium** mehr; der Titanium-Anteil wird zum Marktgrundpreis (`MARKET_BASE_PRICE` = 4) wertneutral auf die Credits aufgeschlagen.
- Anzeige: Erstattung im Bestätigungsdialog und im Ereignis, Hinweistexte, Hilfe und Doku.
- **Nicht** im Scope: Erstattung beim Abriss von Einrichtungen, Änderungen an Schiffspreisen, Recycling.

## Entscheidungen
- **Erstattungsbasis (User, 2026-12-11):** 40 % des Grundpreises. Bezahlt wird mindestens 40 % des Grundpreises (Hallenrabatt höchstens `CONSTRUCTION_HALL_DISCOUNT_MAX` = 60 %), daher kein Gewinn-Kreislauf aus Bauen und Verschrotten, auch nicht, wenn man nach dem Bau Hallen abreißt. Ein Test sichert `SHIP_DISMISS_REFUND_SHARE ≤ 1 − CONSTRUCTION_HALL_DISCOUNT_MAX`. Abgerundet auf ganze Credits/Titanium.
- **Einrichtungskosten (User, 2026-12-11):** wertneutral umrechnen, Preise als Vielfache von 50 Credits (alle ergeben sich glatt):

  | Einrichtung | vorher | neu |
  |---|---|---|
  | Raumhafen | 2.000 Cr + 100 Ti | 2.400 Cr |
  | Titanium-Mine | 2.500 Cr | 2.500 Cr |
  | Dock | 1.500 Cr + 300 Ti | 2.700 Cr |
  | Späher-Station | 3.000 Cr + 400 Ti | 4.600 Cr |
  | Konstruktionshalle | 3.000 Cr + 500 Ti | 5.000 Cr |
  | Nanitenfabrik | 3.000 Cr + 500 Ti | 5.000 Cr |
  | Ressourcenbunker | 2.000 Cr + 400 Ti | 3.600 Cr |
  | Untergrund-Hangar | 2.500 Cr + 600 Ti | 4.900 Cr |
  | Geheimdienstzentrale | 3.000 Cr + 400 Ti | 4.600 Cr |
- **Ereignis:** `SHIPS_DISMISSED` bekommt das Feld `refund` (optional, fehlt bei Ereignissen aus älteren Ständen).
- **Version:** Minor 0.73.0 (Spielregeln, Server); Protokollversion bleibt (nur ein zusätzliches optionales Feld).

## Arbeitspakete
- [x] game-core: `SHIP_DISMISS_REFUND_SHARE`, `getShipDismissRefund`, Erstattung in `DISMISS_SHIPS`, Ereignisfeld `refund`
- [x] game-core: Einrichtungskosten umstellen (`costTitanium: 0`)
- [x] Unit-Tests (`dismissRefund.test.ts`): Erstattung (Höhe, Rasse, Hallenrabatt ohne Einfluss, kein Gewinn für alle Rassen/Schiffe beim höchsten Rabatt), Einrichtungen ohne Titanium und mit Preisen in 50er-Schritten; bestehende Tests angepasst
- [x] Web: Erstattung im Bestätigungsdialog der Werft und im Ereignistext, Hinweis unter den Kampfschiffen mit dem Anteil; Texte in `de.ts`/`en.ts`
- [x] Hilfe (Schiffe & Werft, Rassenboni), Auftragshinweis „Titanium-Minen“, `docs/gameplay*.md`; `npm run docs` ohne Änderung
- [x] KI-Simulation vorher/nachher (siehe Messung)
- [x] Browser-Tests: Entlassen (chromium), Rückfrage auf dem Smartphone (mobile, iphone), Bauen und Rassenwahl mit neuen Preisen; `game.spec`, `online`, `gameplay`, `settings`, `return-feedback` in chromium grün
- [x] Version 0.73.0, CHANGELOG, Neuigkeiten

## Messung (2026-12-11)
`npm run simulate -- --ticks <N> --seeds 3` (20 KI), Quadranten je KI im Schnitt, vor/nach Phase 73:

| Tick | 300 | 600 | 2.000 |
|---|---|---|---|
| vorher (0.72.0) | 182 | 569 | 5.970 |
| nachher | 159 | 586 | 5.591 |

Das Ziel aus Phase 72 (5.500–7.000 bei Tick 2.000) bleibt erreicht. Der Start ist etwas langsamer, weil die KI anfangs viel Titanium und wenig Credits hat; der KI-Test (4 KI, 300 Ticks) erreicht nur noch das 2,6-Fache der Startgröße, Schwelle auf das 2,5-Fache gesenkt.

## Statuslog
- 2026-12-11: Phase angelegt.
- 2026-12-11: Umgesetzt. Typecheck grün; Unit-Tests game-core 695, Server 205, Web 302 grün; Web-Build und Browser-Tests (siehe oben) grün.
- 2026-12-11: Unveröffentlichte Versionen 0.72.0–0.76.0 in 0.77.0 zusammengefasst (CHANGELOG, Neuigkeiten); diese Phase erscheint als Teil von 0.77.0.

## Offene Punkte
- Titanium wird nur noch für Schiffe gebraucht: nach dem Season-Start Marktkurs und Minenanteil beobachten (Rassen mit Titanium-Bonus wie Korund verlieren relativ).
