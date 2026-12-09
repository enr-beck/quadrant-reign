# Phase 50: KI-Forschungsstrategien je Rasse

> Übersicht: [plan.md](plan.md) · Stand: ✅ umgesetzt 2026-12-09 (Version 0.50.0) (Wunsch des Betreibers, 2026-12-09)

## Ausgangslage
`chooseResearch` in `ai.ts` nimmt unter den freigeschalteten Forschungen immer die mit der **niedrigsten Stufe**;
die Prioritätsliste des Profils entscheidet nur bei Gleichstand. Folgen:
- Alle Rassen forschen fast gleich: reihum alles auf Stufe 1, dann 2 usw.
- Unpassendes wird erforscht (Drakoniden mit 0,05 Spionen je Quadrant forschen Tarnfelder, Nyxari mit kleiner Flotte
  Waffentechnik genauso tief wie alle).
- Teure Forschungen der Ebene 3 auf Stufe 0 (300k) kommen vor billiger Wirtschaftsforschung (z. B. 90k).
- Sechs Rassen (Terraner, Kollektiv, Sylphen, Chitari, Pyrarchen, Umbriten) nutzen die Basisliste.
- Die Sparschwelle `AI_RESEARCH_SAVING_TICKS` gilt für alle Rassen gleich.

## Ziel & Scope
- **Forschungsplan je Profil** (`researchPlan`): Liste von Schritten „Forschung auf Stufe X“; die KI nimmt den ersten
  freigeschalteten, noch nicht erreichten Schritt. Forschungen ohne Schritt im Plan erforscht sie nie; alle Pläne enden
  aber mit dem ganzen Baum (siehe Entscheidungen).
- **Forschung zuerst:** Im KI-Zug startet die Forschung vor Ausbau, Handel und Schiffen; solange die KI spart, lassen
  Ausbau, Schiffe und Expansion die Kosten der nächsten Forschung liegen (`spendableAfterResearch`).
- **Amortisation für Wirtschaftsforschung:** Wirtschaftsentwicklung und Tiefenbohrung zieht die KI vor, sobald sich die
  nächste Stufe innerhalb von `researchPaybackTicks` (Profil) bezahlt macht – höchstens bis zur Stufe, die ihr Plan
  vorsieht.
- **Rassenspezifische Pläne** für alle 10 Rassen, abgeleitet aus den Rassenboni.
- **Sparschwelle je Profil** (`researchSavingTicks`) statt der globalen Konstante.
- **Simulation:** `npm run simulate` gibt je KI-Rasse Quadranten, Punkte, Einnahmen und Forschungsstufen am Ende aus;
  Vergleich vorher/nachher.
- **Nicht** im Scope: Reaktion auf die Lage (nach Angriffen Verteidigung, nach Spionage Abwehrnetz vorziehen) → Backlog.

## Entscheidungen
- **Plan statt Gewichte:** deterministisch, lesbar, leicht zu testen und zu balancieren.
- **Amortisation nur für Wirtschaftsentwicklung und Tiefenbohrung:** deren Ertrag ist direkt messbar
  (Raumhäfen bzw. Minen × Grundertrag × Stufenbonus). Titanium wird zum Referenzpreis des Marktes bewertet.
  Amortisationszeit = Forschungsdauer + Kosten / Mehrertrag je Tick. Kolonialverwaltung bleibt im Plan, weil ihr
  Nutzen von künftiger Expansion abhängt.
- **Pläne enden mit dem ganzen Baum** (`researchPlan(steps, finish)` in `constants.ts`): Liefe die Forschung ohne
  Pause, wäre der ganze Baum nach rund 1.800 Ticks (≈ 15 h bei 30 s) fertig. Der Plan bestimmt also vor allem die
  Reihenfolge am ersten Tag; was eine Rasse kaum braucht, kommt zuletzt statt nie.
- **Forschung vor Ausbau:** Die Baseline zeigte, dass die KI fast nie forschte (Drakoniden 0,7 Stufen in 600 Ticks),
  obwohl eine Stufe nur wenige Ticks an Einnahmen kostet: Ausbau und Schiffe gaben das Geld vorher aus. Forschung ist
  durch ihre Dauer begrenzt, jeder Tick ohne laufende Forschung ist verloren.
- **Werte:** Amortisation 80 Ticks (Lumen 120), Sparschwelle 10 Ticks (Lumen 20; Korund und Sylphen 6, weil sie
  wenig Credits haben bzw. sehr schnell bauen und sonst der Ausbau stockt). Korund und Sylphen beginnen mit
  Wirtschaftsentwicklung, weil Annexion, Einrichtungen und Forschung Credits kosten.
- **Version:** Minor 0.50.0, weil sich das Verhalten der KI auf dem Server ändert; Protokoll und Spielstand bleiben
  gleich (Profile stehen nur in `constants.ts`).

## Arbeitspakete
- [x] Simulation: Auswertung je KI-Rasse (Quadranten, Punkte, Credits/Titanium je Tick, Forschungsstufen); Baseline
- [x] game-core: `AiProfile.researchPlan`, `researchPaybackTicks`, `researchSavingTicks`; `chooseResearch` neu
- [x] constants.ts: Pläne und Werte für alle Rassen
- [x] Unit-Tests: Plan-Reihenfolge, ausgelassene Forschungen, Amortisation, Sparschwelle je Profil, Pläne gültig
- [x] Simulation vorher/nachher vergleichen, Werte anpassen
- [x] Hilfe/Doku prüfen (KI-Verhalten): beschreiben das Forschungsverhalten der KI nicht, keine Änderung
- [x] Version 0.50.0, CHANGELOG, Neuigkeiten (`/release`)

## Statuslog
- 2026-12-09: Phase angelegt.
- 2026-12-09: Umgesetzt. Typecheck grün, Tests grün (game-core 538, server 241, web 173).
  Simulation (20 KI, 5 Seeds × 600 bzw. 3 Seeds × 1500 Ticks), Quadranten je KI-Rasse alt → neu:

  | Rasse | 600 Ticks | 1500 Ticks | Forschungsstufen 1500 |
  |---|---|---|---|
  | Terraner | 677 → 865 | 3055 → 4399 | 47 → 60 |
  | Drakoniden | 277 → 467 | 2065 → 6155 | 19 → 58 |
  | Nyxari | 575 → 677 | 2513 → 3978 | 42 → 54 |
  | Kollektiv | 270 → 645 | 1336 → 5392 | 24 → 58 |
  | Korund | 310 → 345 | 666 → 1620 | 21 → 35 |
  | Lumen | 434 → 611 | 2188 → 3530 | 52 → 72 |
  | Sylphen | 402 → 477 | 1451 → 1798 | 34 → 37 |
  | Chitari | 179 → 326 | 619 → 1955 | 14 → 54 |
  | Pyrarchen | 243 → 363 | 924 → 2438 | 24 → 53 |
  | Umbriten | 593 → 590 | 3056 → 3630 | 44 → 60 |

  KI-Durchschnitt 1500 Ticks: 1787 → 3524 Quadranten. Angriffe und Spionage auf Spieler je 100 Ticks praktisch
  unverändert (passiv 0,06 → 0,08 Angriffe). Korund und Sylphen bleiben die schwächsten KI-Rassen (Werte der
  Vorlage, Schiffe nur aus Titanium).

## Offene Punkte
- Lageabhängige Forschung (nach Angriffen/Spionage) → Backlog.
- Die KI wächst deutlich schneller; auf dem Live-Server beobachten, ob Spieler dadurch abgehängt werden.
