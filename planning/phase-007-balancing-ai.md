# Phase 7: Balancing & KI

> Übersicht: [plan.md](plan.md) · Stand: ✅ abgeschlossen 2026-12-05

## Ziel & Scope
Gruppe A aus dem Ideen-Backlog:
1. Die KI ist zu langsam. Sie soll früher und mehr Quadranten kaufen.
2. Bauzeiten werden länger.
3. Die Werft trennt Kampf- und Spionageschiffe.

Nicht in dieser Phase: Forschungsbaum und Forschungsstufen (Gruppe B), Tutorial und Hilfe (Gruppe C).

## Ausgangslage (Messung vor der Änderung)
Simulation mit 300 Ticks, Seed 5: ein Spieler, der nur Häfen und Minen baut und sofort annektiert, gegen eine Terraner-KI.

| | Tick 100 | Tick 200 | Tick 300 |
|---|---|---|---|
| Spieler (nur Wirtschaft) | 619 | 1.647 | 2.790 |
| KI vorher | 125 | 225 | 325 |
| KI nachher (mit doppelten Bauzeiten) | 144 | 304 | 591 |

Ursache: Die KI annektierte nur, wenn alle Quadranten bebaut waren **und** keine Bauaufträge liefen, immer nur 5 Stück. Gebäude gab sie einzeln in Auftrag (höchstens 10 pro Zug).

Der Spieler in der Messung baut keine Schiffe und forscht nicht. Er liegt deshalb weiter vorn. Die KI rüstet dagegen auf, forscht und greift an.

## Entscheidungen
- **Expansion der KI** (`aiAnnex`):
  - Die KI annektiert, sobald weniger als `AI_ANNEX_FREE_SHARE` (5 %) ihrer Quadranten frei sind, auch während noch gebaut wird.
  - Pro Zug kauft sie höchstens `AI_ANNEX_MAX_GROWTH_PER_TURN` (10 %) ihrer Quadranten dazu und gibt dafür höchstens `annexBudgetShare` (Profilwert, 0,8) der verfügbaren Credits aus.
  - Die Anzahl sucht sie über `getMaxCount` und `validateAction`, also mit denselben Regeln wie Spieler.
- **Reihenfolge im KI-Zug:** Ausbau → Forschung → Schiffe → Expansion → Spionage → Angriff. Mit Expansion an zweiter Stelle verbrauchte die KI alle Credits für Quadranten und forschte, spionierte und kämpfte in 300 Ticks gar nicht mehr.
- **Sparen auf Forschung** (`isSavingForResearch`):
  - Kostet die nächste Forschung höchstens `AI_RESEARCH_SAVING_TICKS` (10) Ticks an Credits-Einnahmen, lässt `aiAnnex` diese Summe liegen.
  - Früh im Spiel ist Forschung im Verhältnis teuer. Dann geht Expansion vor.
- **Gebäude** (`aiBuild`): Je Auftrag nimmt die KI den Typ mit dem größten Defizit und baut so viele, wie Defizit, freie Quadranten und Budget erlauben. Das sind höchstens `AI_MAX_BUILD_ORDERS_PER_TURN` (5) Aufträge pro Zug. Dafür entfällt `AI_ANNEX_BATCH`, und `AI_MAX_BUILDINGS_PER_TURN` ist durch `AI_MAX_BUILD_ORDERS_PER_TURN` ersetzt.
- **Bauzeiten verdoppelt:**

  | | vorher | nachher |
  |---|---|---|
  | Hafen, Mine | 3 | 6 |
  | Dock | 2 | 4 |
  | Späher-Station, Konstruktionshalle | 4 | 8 |
  | Kampfschiffe | 2/4/6/8 | 4/8/12/16 |
  | Spionageschiffe | 3 | 6 |
  | Forschung | 12 | 24 |

  Die Ticklänge selbst bleibt unverändert: Server 30 s, lokal Auto-Tick wählbar. Die Werte lassen sich in `constants.ts` weiter justieren.
- **Werft:**
  - Zwei Panels, „Kampfschiffe“ (Angriff, Verteidigung, Unterwegs) und „Spionageschiffe“ (Spionageangriff, Spionageverteidigung).
  - Die Spalte „Typ“ entfällt.
  - Spionageschiffe haben keine Spalte „Unterwegs“, weil sie nie in Angriffsflotten fliegen (`NOT_A_COMBAT_SHIP`).
  - Die Kapazität steht in beiden Panels.

## Arbeitspakete
- [x] AP1 – KI-Expansion, Sparen auf Forschung, Gebäude in größeren Aufträgen (`ai.ts`, `constants.ts`, `AiProfile.annexBudgetShare`)
- [x] AP2 – Bauzeiten verdoppeln
- [x] AP3 – Tests:
  - Tests mit festen Tickzahlen lesen die Bauzeiten jetzt aus `BUILDINGS` und `SHIPS`, damit späteres Balancing sie nicht bricht.
  - Neue KI-Tests für Schwelle, Wachstumsdeckel, Budgetanteil, Sparen und größere Bauaufträge.
  - Die Simulation verlangt im Schnitt mindestens das Vierfache der Startquadranten nach 300 Ticks.
  - Der Immutability-Test läuft 300 statt 200 Ticks, damit trotz längerer Bauzeiten ein Kampf vorkommt.
- [x] AP4 – Werft getrennt; der Browser-Test prüft beide Tabellen und ihre Spalten; die Browser-Tests mit Tickzahlen sind angepasst

## Statuslog
| Datum | Schritt | Typecheck | Tests |
|---|---|---|---|
| 2026-12-05 | AP1–AP4 | ✅ 0 Fehler | ✅ core 205, server 46, web 76; Build ✅; E2E 27 bestanden, 8 übersprungen (Breiten der jeweils anderen Engine) |

## Offene Punkte
- Ein Spieler, der nur in Wirtschaft investiert, wächst weiter etwa viermal so schnell wie die KI. Wird er dadurch mehr als doppelt so groß wie die KI, verlässt er deren Punktekorridor und kann von ihr nicht mehr angegriffen werden. Das lässt sich mit dem Racherecht (Gruppe E) oder einer Korridorregel für sehr große Imperien angehen.
- Die KI wertet ihre Ausgaben nicht nach Rendite aus. Eine klügere Wirtschafts-KI wäre ein eigener Schritt.
