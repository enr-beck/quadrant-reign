# Phase 74: Zufallsrundung der Kampfverluste

> Übersicht: [plan.md](plan.md) · Stand: ✅ abgeschlossen 2026-12-11, 0.79.0 (ursprünglich 0.74.0, nie veröffentlicht) (Backlog B „Kleinstflotten und Rundung der Verluste“, Chat, Rest aus Phase 61; Regeländerung vor dem Season-Start)

## Ausgangslage
`applyCombatLosses` rundete die Verluste je Schiffstyp: der Sieger kaufmännisch, der Verlierer auf (`'ceil'`). Das Aufrunden sollte verhindern, dass Kleinstflotten verlustfrei angreifen (1 Jäger × 30 % → 0). Nebenwirkung: Kleine Bestände eines Typs gingen ganz verloren (2 Kreuzer bei 30 % → beide), obwohl die Verlustrate höchstens etwa 60 % beträgt.

## Ziel & Scope
- **Zufallsrundung je Schiffstyp** für Sieger und Verlierer im echten Kampf: Der ganzzahlige Anteil von Anzahl × Rate geht verloren, der Bruchteil ist die Wahrscheinlichkeit für ein weiteres Schiff (Seeded-PRNG aus dem `GameState`). Im Mittel entsprechen die Verluste genau der Rate.
- Kampfrechner (ohne PRNG): kaufmännisch gerundeter Erwartungswert.
- **Nicht** im Scope: Verlustraten selbst, Untergrundhangars, Spionageverluste.

## Entscheidungen
- **Variante (User, 2026-12-11):** Zufallsrundung statt „Runden mit Mindestverlust“ oder „Aufrunden mit Obergrenze“.
- **Umsetzung:** `applyCombatLosses(ships, rate, rng?)` gibt den weitergeschalteten PRNG zurück; `settleBattle(…, sizeFactor, rng?)` reicht ihn durch und liefert `rng` im Ergebnis; `resolveBattle` übergibt den PRNG nach den beiden Glückswürfen. Ganzzahlige Verluste verbrauchen keinen Zufall. `LossRounding` entfällt.
- **Version:** Minor 0.74.0 (Spielregel, Server); Protokollversion bleibt, Spielstand unverändert.

## Arbeitspakete
- [x] game-core: Zufallsrundung in `applyCombatLosses`, PRNG durch `settleBattle`/`resolveBattle`
- [x] Unit-Tests: Mittelwert und Spanne (2,5 → 2 oder 3), Einzelschiff mit Rate als Wahrscheinlichkeit, kein Zufall bei ganzzahligen Verlusten, Determinismus; Flotten-Test: Einzelschiff wird je nach PRNG vernichtet oder überlebt
- [x] Hilfe (Kampf: Verluste) in `de.ts`/`en.ts`
- [x] KI-Simulation, Browser-Tests mit Kämpfen
- [x] Version 0.74.0, CHANGELOG, Neuigkeiten

## Messung (2026-12-11)
`npm run simulate -- --ticks <N> --seeds 3` (20 KI), Quadranten je KI im Schnitt:

| Tick | 600 | 2.000 |
|---|---|---|
| vorher (0.73.0) | 586 | 5.591 |
| nachher | 595 | 5.057 |

KI→KI-Angriffe bei Tick 2.000: 7.876 (77 % erfolgreich). Bei Tick 2.000 liegt die KI knapp unter der Zielspanne aus Phase 72 (5.500–7.000), aber nahe am Median der früh gestarteten Live-KIs (~5.500 bei Tick 2.222); nicht nachgestellt.

## Statuslog
- 2026-12-11: Phase angelegt und umgesetzt. Typecheck grün; Unit-Tests game-core 699, Server 205, Web 302 grün; Web-Build, Browser-Tests `game.spec`, `revenge.spec`, `gameplay.spec`, Hilfe und Kampfrechner (chromium) grün.
- 2026-12-11: Unveröffentlichte Versionen 0.72.0–0.76.0 in 0.77.0 zusammengefasst (CHANGELOG, Neuigkeiten); diese Phase erscheint als Teil von 0.77.0.

## Offene Punkte
- Nach dem Season-Start beobachten, ob Kleinstangriffe (Sondierung mit 1–2 Schiffen) zunehmen; im Mittel kosten sie weiter die volle Rate.
