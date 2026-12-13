# Phase 116: Größenschutz nach Quadranten statt Punkten

> Übersicht: [plan.md](plan.md) · Stand: ✅ umgesetzt 2026-12-13 (Version 0.90.0; Spieler-Feedback #27, Backlog B)

## Ausgangslage
Der Größenschutz (Phase 46, `getSizeProtectionFactor`) senkt Schiffsverluste und Eroberung des Verteidigers um (Verteidiger ÷ Angreifer)^`SIZE_PROTECTION_EXPONENT` (2), gerechnet nach **Punkten**. Der Angriffskorridor rechnet seit 0.76.0 (Phase 81) nach **Quadranten**. Live (0.76.1, Tick 370) brachte ein klar gewonnener Angriff mit etwa 340 gegen 260 Quadranten nur 9 statt der rechnerischen 26 Quadranten: Der Angreifer hatte durch Flotte und Forschung etwa 1,65-mal so viele Punkte, aber nur 1,3-mal so viele Quadranten. Die Regel nach Punkten bestraft damit gerade das Aufrüsten.

## Ziel & Scope
- Größenschutz nach Quadranten beider Seiten, Exponent bleibt 2 (Beispiel: 15 statt 9 Quadranten).
- Kampf (`resolveBattle`), Kampfrechner (`simulateCombat`, Optionen `attackerQuadrants`/`defenderQuadrants`), Hilfe und Texte im Kampfrechner (de/en).
- **Nicht** im Scope: Glutbomber-Untergrenze (`minScoreRatio`, rechnet weiter nach Punkten), Exponent, Korridor.

## Entscheidungen
- **Variante (User, 2026-12-13):** Quadranten mit Exponent 2. Verglichen per Simulation (6 Seeds × 600 Ticks, 20 KI, je 2 aktive/passive Spieler) mit Punkte² (heute), Punkte¹ und Quadranten¹:

  | | Punkte² | Quadr.² | Punkte¹ | Quadr.¹ |
  |---|---|---|---|---|
  | Quadranten je Sieg (alle / mit Schutz) | 8,8 / 5,7 | 9,0 / 6,0 | 9,6 / 7,3 | 9,3 / 7,1 |
  | Schiffsverluste Verteidiger je Sieg | 2,6 | 3,8 | 3,6 | 3,2 |
  | KI-Quadranten Median (P10–P90) | 791 (552–1285) | 780 (537–1263) | 766 (500–1329) | 796 (512–1326) |
  | Passive Spieler: verlorene Quadranten | 0,5 | 0,9 | 0,6 | 1,2 |

  Unter KI sind Punkte- und Quadrantenverhältnis fast gleich (≈ 1,4), die Unterschiede liegen im Rauschen; keine Variante lässt die großen KI schneller wachsen. Exponent 1 hätte den Schiffsschutz kleiner Spieler halbiert (gegen doppelt so große Angreifer 50 % statt 25 % der Verluste), daher verworfen. Begründung für Quadranten: gleiche Größe wie der Korridor, im Kampfrechner leicht vorherzusagen.
- **Kampfbericht:** Das Feld `defenderSizeFactor` bleibt (Wert ändert sich nur), kein neues Protokollfeld.
- **Version:** nächste Minor-Version 0.90.0 (0.89.0 ist getaggt), weil Kampfregel; Protokollversion bleibt.

## Arbeitspakete
- [x] game-core: `getSizeProtectionFactor(attackerQuadrants, defenderQuadrants)`, Aufrufer in `combat.ts` und `calculator.ts`
- [x] Unit-Tests: `sizeProtection.test.ts` (Quadranten statt Punkte, Beispiel 340/260 → 15, mehr Punkte ohne mehr Quadranten → kein Schutz)
- [x] Web: Kampfrechner (eigene/gegnerische Quadranten), Texte `reports.ts` und Hilfe `help.ts` (de/en)
- [x] Browser-Test Kampfrechner (Größenschutz-Zeile)
- [x] `npm run docs`: nicht nötig (keine Rassen/Schiffe geändert, Docs-Test grün)
- [x] Version 0.90.0, CHANGELOG, Neuigkeiten (`/release`)

## Statuslog
- 2026-12-13: Phase angelegt, Varianten per Simulation verglichen (siehe Entscheidungen).
- 2026-12-13: Umgesetzt. `getSizeProtectionFactor(attackerQuadrants, defenderQuadrants)`; `resolveBattle` übergibt die Quadranten, `simulateCombat` hat dafür `attackerQuadrants`/`defenderQuadrants` (Punkte nur noch für die Glutbomber-Untergrenze). Kampfrechner zeigt eigene und gegnerische Quadranten (Gegner aus der Galaxie, sonst Eingabe), Hilfe de/en angepasst. Tests: Beispiel 340/260 → 15 statt 26, mehr Punkte ohne mehr Quadranten → kein Schutz, Kampfrechner = Kampf; E2E-Kampfrechner prüft die Zeile (25 % bei halben Quadranten, „keiner“ bei gleich vielen). Typecheck ✅, Unit-Tests ✅ 1481, Build ✅, E2E chromium: game/combat.spec (alle) + buildings.spec ✅ 24, mobile/build.spec „Hangar“ mobile+iphone ✅ 4. Version 0.90.0.

## Offene Punkte
- Live beobachten, ob die höhere Eroberung bei aufgerüsteten Angreifern kleine Spieler stärker trifft.
