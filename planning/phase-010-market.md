# Phase 10: Markt

> Übersicht: [plan.md](plan.md) · Stand: ✅ abgeschlossen 2026-12-05

## Ziel & Scope
Gruppe D aus dem Ideen-Backlog, erste Stufe: Titanium gegen Credits tauschen, gegen das System und ohne Handel zwischen Spielern.

Entscheidungen des Users:
- Der Kurs ist **dynamisch**: Kaufen hebt ihn, Verkaufen senkt ihn.
- Die **KI nutzt den Markt bei Mangel**.

## Entscheidungen
- **Kurs** (`GameState.market.price`, Logik in `market.ts`, Werte in `constants.ts`):
  - Alle Imperien teilen einen Kurs. Er startet beim Grundkurs `MARKET_BASE_PRICE` = 4 Credits je Titanium.
  - Jede gehandelte Einheit verschiebt den Kurs linear um `MARKET_PRICE_IMPACT_PER_TITANIUM` (0,00002). Bezahlt wird der Durchschnittskurs über die ganze Menge.
  - Dazu kommt eine Gebühr `MARKET_FEE` von 5 %. Ein Kauf mit sofortigem Rückverkauf ist deshalb immer ein Verlust.
  - Der Kurs bleibt zwischen 1 und 16 Credits (`MARKET_MIN_PRICE`, `MARKET_MAX_PRICE`). Ein Handel, der eine Grenze überschreiten würde, wird abgelehnt (`MARKET_PRICE_LIMIT`).
  - In jedem Tick nähert sich der Kurs um `MARKET_RECOVERY_PER_TICK` (2 %) des Abstands wieder dem Grundkurs (`recoverMarket`).
- **Aktion** `TRADE {side: 'buy'|'sell', count}`:
  - `count` ist die Menge Titanium. Geprüft wird über `checkTrade`, das auch die Spielersicht nutzt (`RuleContext.market`).
  - Dadurch funktioniert „Max“ über `getMaxCount`, ohne eigene Formel im Web.
  - Ein Handel erzeugt das Ereignis `TRADE` mit Menge, Credits und neuem Kurs.
- **KI** (`aiTrade`, im KI-Zug nach dem Bauen):
  - Sie kauft, wenn ihr Titanium unter der Hälfte des Ziels liegt. Das Ziel beträgt `AI_TITANIUM_TARGET_PER_QUADRANT` (100) je Quadrant. Sie kauft nur bis zum Ziel, mit höchstens 30 % ihrer Credits und nur bis zum 1,25-fachen Grundkurs.
  - Sie verkauft erst ab dem 5-fachen Ziel und dann bis auf das 4-fache, solange der Kurs nicht unter 90 % des Grundkurses fällt.
  - Mit niedrigeren Schwellen verkaufte die KI ihr Titanium für den Flottenbau und griff in der 300-Tick-Simulation kaum noch an.
- **Spielstände:** `STATE_VERSION` ist jetzt 5. `migrateState` ergänzt den Markt mit dem Grundkurs.
- **Web:**
  - Neuer Reiter „Markt“ nach der Forschung. Er zeigt den Kurs und die Abweichung vom Grundkurs.
  - Es gibt je ein Feld zum Kaufen und zum Verkaufen, jeweils mit „Max“ und einer Vorschau auf Preis bzw. Erlös und den Kurs danach. Gesperrte Knöpfe zeigen den Grund.
  - Kurse werden mit zwei Nachkommastellen formatiert (`fmtPrice`).
  - Das Hilfe-Thema „Markt“ bezieht alle Zahlen aus den Konstanten.

## Arbeitspakete
- [x] AP1 – Kern: Typen, `market.ts`, Aktion `TRADE`, Erholung im Tick, Protokoll, Spielersicht, Migration 4 → 5
- [x] AP2 – KI-Handel und Simulation (Seed 11, 300 Ticks: Kurs bleibt um 3,6, 146 KI-Verkäufe, die KI greift weiter an)
- [x] AP3 – Web: Markt-Reiter, Ereignistext, Gründe, Hilfe-Thema (DE/EN)
- [x] AP4 – Tests: `market.test.ts`, Render-Test DE/EN, Browser-Test (kaufen, Max beim Verkaufen, Kursgrenze, Bericht), Markt in der Smartphone-Prüfung

## Statuslog
| Datum | Schritt | Typecheck | Tests |
|---|---|---|---|
| 2026-12-05 | AP1–AP4 | ✅ 0 Fehler | ✅ core 256, server 47, web 81; Build ✅; E2E 31 bestanden, 8 übersprungen (Breiten der jeweils anderen Engine) |

## Offene Punkte
- In der Simulation kauft die KI nie, weil ihre Minen genug liefern. Der Kauf ist nur über Unit-Tests abgedeckt.
- Handel zwischen Spielern und Anteile an Imperien kommen erst nach den Konten (Phase 14).
- Der Graph des Kursverlaufs kam mit Phase 12 ([phase-012-price-chart.md](phase-012-price-chart.md)).
- Kurswerte und Gebühr sind erste Werte und sollten nach Spieltests justiert werden.
