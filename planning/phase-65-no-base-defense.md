# Phase 65: Keine Grundabwehr und KI lernt aus Kampfberichten

> Übersicht: [plan.md](plan.md) · Stand: 🚧 in Arbeit (User-Todos 2026-12-10, Backlog B)

## Ausgangslage
- Jeder Quadrant gibt Kampf-Grundverteidigung `QUADRANT_BASE_DEFENSE` (1) und Spionageabwehr `SPY_BASE_DEFENSE_PER_QUADRANT` (0,5), auch ohne Schiffe. Große Imperien sind dadurch allein über ihre Fläche geschützt.
- Die Forschung **Planetare Bollwerke** gibt +0,5 Grundverteidigung je Quadrant und Stufe (bis Stufe 10 also +5 je Quadrant).
- Die KI schätzt die Abwehr eines Ziels nur aus Aufklärungsberichten (`aiEstimatedDefense` in `ai.ts`, fehlende Schiffe aus der Punktzahl per `guessShipsFromScore`). Kampfberichte wertet sie nicht aus, obwohl der Angreifer die Verteidigungskraft samt Aufschlüsselung (Schiffe, Grundabwehr, Bonus, Glück) **auch bei einer Niederlage** sieht (`combatBreakdownFor` in `combat.ts`). Ergebnis: Sie greift mit derselben Fehleinschätzung erneut an.

## Ziel & Scope
- `QUADRANT_BASE_DEFENSE` = 0 und `SPY_BASE_DEFENSE_PER_QUADRANT` = 0: Kampf- und Spionageabwehr kommen nur noch aus Schiffen und Forschung.
- `planetaryBulwarks.effectPerLevel` 0,5 → 0,1 (Verteidigung je Quadrant und Stufe).
- Die KI merkt sich nach jedem eigenen Angriff die beobachtete Verteidigung des Ziels und nutzt sie bei der nächsten Zielwahl.
- **Nicht** im Scope: Rassenboni, Schiffswerte, `attackMargin` der KI-Profile (erst nach der Simulation entscheiden), live #19 (siehe Offene Punkte).

## Entscheidungen
- **Beobachtete Verteidigung:** gespeichert ohne Glücksfaktor (`defensePower ÷ luck` aus der Aufschlüsselung) mit Tick, je Angreifer und Ziel. Nur für KI-Imperien, damit der Spielstand nicht für jeden Spieler wächst.
- **Nutzung:** Ist die Beobachtung höchstens `AI_INTEL_MAX_AGE_TICKS` alt, nimmt die KI `max(Schätzung aus Bericht, Beobachtung)`; neuere Aufklärung ersetzt sie nicht, die Beobachtung bleibt Untergrenze, bis sie veraltet. Ohne Aufklärungsbericht reicht die Beobachtung allein als Schätzung.
- **Rückfall „höhere Verteidigung annehmen“:** entfällt, weil der Angreifer die Verteidigung immer im Bericht sieht (am 2026-12-10 im Code geprüft).
- **Spionage ohne Abwehr:** Mit Abwehr 0 gilt `SPY_MAX_SUCCESS_CHANCE` (95 %), `getReconLevel` liefert „full“. Gewollt: Wer sich nicht schützt, ist durchschaubar.
- **Version:** Minor 0.65.0, weil Spielregeln und Spielstand (neues optionales Feld) betroffen sind; Protokollversion bleibt (optionales Feld, alte Spielstände laden ohne Migration).

## Arbeitspakete
- [ ] game-core: Konstanten in `constants.ts` ändern
- [ ] game-core: Feld für beobachtete Verteidigung am Imperium, Eintrag beim Kampf in `tick.ts`, Nutzung in `aiEstimatedDefense`
- [ ] Unit-Tests: Abwehr ohne Schiffe = 0, Bollwerke 0,1, Spionage ohne Abwehr, KI merkt sich Verteidigung und greift ein zu starkes Ziel nicht erneut an, Beobachtung veraltet
- [ ] Bestehende Tests anpassen, die mit Grundabwehr rechnen; Quest `defendEmpire` (500 Verteidigung) prüfen
- [ ] Web: Texte zu Grundabwehr und Bollwerken in `de.ts`/`en.ts` (Formelhilfe, Forschungsbeschreibung, Rechner), betroffene Browser-Tests
- [ ] Simulation vorher/nachher (`npm run simulate -- --ticks 600 --seeds 3`)
- [ ] Hilfe und `docs/gameplay*.md` (`npm run docs`)
- [ ] Version 0.65.0, CHANGELOG, Neuigkeiten (`/release`)

## Statuslog
- 2026-12-10: Phase angelegt.

## Offene Punkte
- Backlog live #19 (Grund-Spionageabwehr erklären): Die Grundabwehr fällt weg, eine Aufklärung ohne gegnerische Spione scheitert aber weiterhin mit 5 % (`SPY_MIN_SUCCESS_CHANCE`). Nach der Phase den Eintrag darauf umschreiben.
- Neueinsteiger ohne Schiffe haben Verteidigung 0; reicht der Anfängerschutz? In der Simulation beobachten.
