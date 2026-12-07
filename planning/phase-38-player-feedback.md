# Phase 38: Spieler-Feedback – Tutorial-Aufträge und KI-Aggressivität

> Übersicht: [plan.md](plan.md) · Stand: ✅ abgeschlossen 2026-12-07 (Version 0.38.0) (Wunsch des Users vom 2026-12-07, Backlog K: Feedback #2, #3, #4)

## Ziel & Scope
Zwei Punkte aus dem Spieler-Feedback beheben bzw. klären:

1. **Tutorial-Aufträge zählen den Startbestand mit** (Feedback #2, #3). `MISSIONS[0]` „Baue 15 Weltraumhäfen“ vergleicht mit dem Bestand, das Imperium startet aber schon mit 10 (`STARTING_BUILDINGS.spaceport`): Es sind nur 5 zu bauen, der Text verspricht 15. Genauso bei „Baue 8 Minen“ (Start 5) und „Annektiere bis 60 Quadranten“ (Start 50).
2. **KI-Aggressivität prüfen** (Feedback #4, „Bots sind sehr aggressiv“, gemeldet bei Tick 7). Erst messen, dann gezielt anpassen.

Außerdem gehen die beiden KI-Bau-Fixes nach 0.37.0 (Docks nur bei knapper Kapazität, Prozent-Einrichtungen bis zur Wirkungsgrenze; Commits `8142b71`, `2520d26`) mit dieser Version online. Ihre Einträge in `CHANGELOG.md` und den Neuigkeiten wandern von 0.37.0 nach 0.38.0, weil 0.37.0 schon ohne sie veröffentlicht ist.

**Nicht in dieser Phase:** Spionage-Schiffswahl (Feedback #5), Anzeige der Spionzahl bei abgewehrter Spionage (Feedback #6), KI-Baulogik aus Backlog M.

## Entscheidungen
- **Tutorial: Ziel als „n weitere“, gemessen am Startbestand** (vom User gewählt am 2026-12-07): Fortschritt = Bestand − Startwert (`STARTING_BUILDINGS`, `STARTING_QUADRANTS`), Text z. B. „Baue 5 weitere Weltraumhäfen“. Kein neues Feld im State, keine Migration. Wer vor dem Auftrag schon mehr gebaut hat, hat ihn sofort erfüllt – wie heute auch. Verworfen: Stand beim Start des Auftrags merken (bräuchte `STATE_VERSION` 13 mit Migration) und nur Texte anpassen („Erreiche 15 …“).
- **Angriffs-Status gegen Gruppenüberfälle** (vom User festgelegt am 2026-12-07, nach der Messung in AP2): Jedes Imperium hat einen Status aus den verlorenen Verteidigungen der letzten 48 Ticks (`SIEGE_WINDOW_TICKS`, wie Anfängerschutz und Racherecht):
  - **weiß:** keine – volle Verluste
  - **gelb:** genau eine – eroberte Quadranten und Schiffsverluste des Verteidigers × 0,5
  - **rot:** mehr als eine – × 0,25
  - Es zählen nur Angriffe, die der Angreifer gewonnen hat. Abgewehrte richten wenig Schaden an, und so kann man sich nicht mit einem Zweitkonto per Mini-Angriff rot färben. Maßgeblich ist der Status vor dem Kampf; der erste Angriff trifft also voll.
  - Mindestens 1 eroberter Quadrant bleibt bei einem Sieg (wie bisher), solange der Verteidiger mehr als das Minimum hat.
  - Die Regel gilt für alle Imperien (Spieler und KI) und ist in der Galaxie für jedes Imperium sichtbar.
  - Spielstand-Version 13: neues Feld mit den Ticks der verlorenen Verteidigungen; alte Stände starten mit leerer Liste. Protokoll-Version steigt (Status in der Spielersicht).
- **Gezieltere KI-Spionage** (vom User bestätigt am 2026-12-07): Statt zufälliger Ziele und Missionen spioniert die KI nur mit Zweck:
  - **Aufklärung** nur bei möglichen Angriffszielen
  - **Raub** nur bei Zielen mit großem Vorrat, das reichste zuerst
  - **Sabotage** nur bei Zielen, deren Flotte stärker ist als die eigene Abwehr
  - dasselbe Ziel höchstens alle 24 Ticks; ohne passendes Ziel keine Mission
  - Umsetzung der Zielsperre: Sie gilt über alle KI hinweg (ein Ziel, das irgendeine KI in den letzten 24 Ticks ausspioniert hat, lassen alle KI aus). Eine Sperre nur je KI hätte die Spionage auf aktive Spieler sogar erhöht (Messung: 18 → 30 je 100 Ticks), weil reiche Imperien mit starker Heimatflotte für alle KI das beste Raub- und Sabotageziel sind. Spieler sind von der Sperre nicht betroffen.
  - Vorher/nachher mit `npm run simulate` messen.

## Arbeitspakete
- [x] **AP1 – Tutorial-Aufträge:** gewählte Variante in `missions.ts`/`constants.ts`, Texte in `de.ts`/`en.ts` (Titel und Hinweise), Anzeige in der Kommandozentrale prüfen. Unit-Tests: Startbestand zählt nicht, Fortschritt und Erfüllung für Häfen, Minen und Quadranten; Browser-Test für die Auftragsanzeige anpassen.
- [x] **AP2 – Messung der KI-Angriffe:** Simulation (`npm run simulate`, `apps/server/src/simulateCli.ts`) über einige hundert Ticks mit Spielern und KI-Imperien: Angriffe je Tick, erster Angriff, Ziele (Spieler/KI), Stärkeverhältnis, Erfolg. Mit Anfängerschutz (`NEWBIE_PROTECTION_TICKS` 48, Nachzügler-Schutz) und Flugzeit seit Phase 32 abgleichen. Klären, was der Spieler bei Tick 7 gesehen hat (Angriffe auf andere Imperien? Berichte? Galaxie?).
- [x] **AP3a – Angriffs-Status im Kern:** Feld am Imperium, Status-Funktion, Verlustfaktor in `resolveBattle`, Konstanten in `constants.ts`, Migration auf Spielstand 13. Unit-Tests: Statusstufen und Fenster, nur gewonnene Angriffe zählen, Verluste bei gelb/rot, Migration.
- [x] **AP3b – Status in Spielersicht und Galaxie:** Status in `PublicEmpire`, Protokoll-Version, Anzeige in der Galaxie (Farben über Theme-Variablen, Text für Screenreader, Legende), Hilfe-Text, Kampfbericht nennt die Verringerung. Playwright-Test (Desktop und Smartphone) und Screenshots.
- [x] **AP3c – Gezieltere KI-Spionage:** `aiSpy` nach den obigen Regeln, Konstanten in `constants.ts`, Unit-Tests je Missionsart und Zielsperre. Simulation vorher/nachher.
- [x] **AP4 – Abschluss:** Version 0.38.0 in allen `package.json` (danach `npm install`), `CHANGELOG.md` (inkl. der verschobenen KI-Bau-Fixes), Neuigkeiten (`news.ts`, `news.entries` in `de.ts`/`en.ts`), `npm run docs` falls Tabellen betroffen, Backlog K in `plan.md` abhaken.

## Statuslog
- 2026-12-07: Phase angelegt; Tutorial-Variante „n weitere ab Start“ gewählt.
- 2026-12-07: AP1 fertig. Neues optionales Feld `beyondStart` an den Zielen `buildings` und `quadrants`; die ersten drei Aufträge sind jetzt 5 weitere Weltraumhäfen, 3 weitere Minen und 10 weitere Quadranten (vorher 15/8/60 insgesamt – gleiche Endstände). Texte DE/EN „Baue n weitere …“ / „Annektiere n weitere Quadranten“. Typecheck ✅, Unit-Tests 800 ✅ (game-core 425, server 169, web 206), Build ✅, E2E 122 ✅ (64 übersprungen).
- 2026-12-07: AP2 fertig. Simulation als `npm run simulate` (README), Tests in `apps/server/test/simulate.test.ts`. Ergebnisse siehe „Messergebnisse“. Typecheck ✅, Simulationstests 3 ✅.
- 2026-12-07: AP3 festgelegt: Angriffs-Status weiß/gelb/rot (48 Ticks, ×0,5/×0,25, nur verlorene Verteidigungen) und gezieltere KI-Spionage; aufgeteilt in AP3a–c.
- 2026-12-07: AP3a fertig. Feld `lostDefenseTicks` am Imperium, `getSiegeStatus`/`getSiegeLossFactor`/`recordLostDefense` in `protection.ts`, Faktor in `resolveBattle` (Schiffsverluste und Eroberung des Verteidigers), `defenderSiege` im Kampfbericht. `STATE_VERSION` 13, Migration verkettet (11 → 12 → 13). Tests `siege.test.ts` (10). Simulation: passive Spieler behalten im Schnitt 37 statt 23 Quadranten, Zahl der Angriffe unverändert (74). Typecheck ✅, Unit-Tests ✅.
- 2026-12-07: AP3b fertig. `PublicEmpire.siege` (zum Tick der Sicht; `toPublicEmpire` und der Verlauf bekommen den Tick), `PROTOCOL_VERSION` 16. Galaxie: Spalte „Angriffs-Status“ in beiden Tabellen (Etikett Weiß/Gelb/Rot mit Tooltip, Farben über die Theme-Variablen `dim`/`warn`/`bad`), eigener Status mit „weiß ab Tick n“ (`getSiegeEndTick`), Legende. Kampfbericht: Zeile „Angriffs-Status Verteidiger“. Hilfe „Schutzregeln“ ergänzt. E2E: `game.spec.ts` (Galaxie und Kampfbericht, Fixture `siegeSession`), `mobile.spec.ts` (alle vier Breiten); `revenge.spec.ts` findet die Status-Zelle jetzt über `data-label`. Screenshots geprüft (Desktop, 360 px, Kampfbericht).
- 2026-12-07: AP3c fertig. `chooseSpyTarget`/`isSpiedRecentlyByAi` in `ai.ts`, Feld `lastSpyTickByTarget` am Imperium (gesetzt bei jeder Spionagemission, Migration 12 → 13), Konstanten `AI_SPY_RECON_MARGIN_SHARE` 0,7, `AI_SPY_THEFT_MIN_VALUE_PER_QUADRANT` 2.000, `AI_SPY_TARGET_COOLDOWN_TICKS` 24. Tests in `ai.test.ts` (6). Typecheck ✅, Unit-Tests 820 ✅ (game-core 442, server 172, web 206), Build ✅, E2E 127 ✅ (68 übersprungen).
- 2026-12-07: AP4 fertig, Phase abgeschlossen. Version 0.38.0 in allen `package.json` und `package-lock.json`, `CHANGELOG.md` (die KI-Bau-Fixes nach 0.37.0 von 0.37.0 nach 0.38.0 verschoben), Neuigkeiten DE/EN, Backlog K in `plan.md` abgehakt. `npm run docs` nicht nötig (keine Rassen-/Schiffsänderung).

## Messergebnisse (AP2, 2026-12-07)

**Server-Protokoll** (`hostility.db`, laufende Partie, Tick 48–121, 20 KI + 2 Spieler): 11 Angriffe, alle KI → KI; 274 Spionagemissionen, davon 21 gegen die beiden Spieler (fast alle abgewehrt). Spieler wurden nie angegriffen. Bei Tick 7 (Feedback #4) gilt noch für alle der Anfängerschutz – was der Spieler da als aggressiv empfand, lässt sich nicht mehr klären (vermutlich Berichte oder Ranglisten-Bewegung, oder eine frühere Partie).

**Simulation** (`npm run simulate`: 5 Seeds × 600 Ticks, 20 KI, je 2 passive und 2 friedlich-aktive Spieler):

| Ziel | Angriffe je Imperium und 100 Ticks | Spionage je Imperium und 100 Ticks | Quadranten am Ende |
|---|---|---|---|
| KI | 2,44 (77 % erfolgreich) | 16,1 | 470 |
| passiver Spieler | 1,30 – aber fast alle in Tick 48–99 | 0,6 | **23** (Start 50) |
| aktiver Spieler | 0,02 | **18,1** | 759 |

Nach AP3 (gleiche Simulation):

| Ziel | Angriffe je 100 Ticks | Spionage je 100 Ticks | Quadranten am Ende |
|---|---|---|---|
| KI | 2,53 (vorher 2,44) | 2,6 (vorher 16,1) | 497 (vorher 470) |
| passiver Spieler | 1,27 (vorher 1,30) | 0,3 (vorher 0,6) | **37** (vorher 23) |
| aktiver Spieler | 0 (vorher 0,02) | **3,5** (vorher 18,1) | 780 (vorher 759) |

Befunde vor AP3:
1. **Überfall nach dem Anfängerschutz:** Passive Spieler (keine Flotte) werden direkt nach Tick 48 von mehreren KI gleichzeitig angegriffen: 74 Angriffe auf 10 passive Imperien in Tick 48–99, also gut 7 je Spieler in rund 50 Ticks, alle erfolgreich. Sie verlieren mehr als die Hälfte ihrer Quadranten und fallen danach aus dem Größenkorridor (dann Ruhe). Ursache: `aiAttack` wählt das Ziel mit dem besten Stärkeverhältnis – ein Imperium ohne Flotte ist für jede KI das beste Ziel. `ATTACK_COOLDOWN_TICKS` (12) gilt nur je Paar Angreifer → Ziel, viele KI können also gleichzeitig dasselbe Ziel angreifen.
2. **Spionage-Dauerfeuer:** Jedes Imperium ist im Schnitt alle 5–6 Ticks Ziel einer KI-Spionage (bei 30-s-Ticks etwa alle 3 Minuten). Rund 75 % scheitern und erzeugen beim Opfer einen Bericht mit dem Absender. Ursache: `spyChancePerTick` 0,15–0,4 je KI, unabhängig von der Zahl der Imperien; Ziel zufällig.
3. **Aktive Spieler** mit Flotte werden praktisch nie angegriffen (1 Angriff in 3.000 Spieler-Ticks).

## Implementierungsnotizen
- Missionsfortschritt: `getMissionProgress()` in `packages/game-core/src/missions.ts`, Ziele in `MISSIONS` (`constants.ts`).
- KI-Angriff: `aiAttack()` in `packages/game-core/src/ai.ts` – Würfel gegen `attackChancePerTick`, Flotte = `AI_ATTACK_FLEET_SHARE` der Kampfschiffe, Ziel mit dem besten Stärkeverhältnis ≥ `attackMargin`, Rache-Ziele zuerst.
- Laufende Spielstände brauchen keine Migration: Die Endstände der drei Aufträge sind dieselben wie vorher, nur Fortschritt und Text zählen ab dem Start.
- Nachzügler starten mit zusätzlichen Quadranten (`LATE_JOIN_QUADRANT_SHARE`); bei ihnen kann der Quadranten-Auftrag wie bisher sofort erfüllt sein. Bewusst so gelassen (Startbestand je Imperium wäre Variante (b)).

## Offene Punkte
