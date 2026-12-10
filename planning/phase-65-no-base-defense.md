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
- **Kampfbericht des Angreifers ohne genaue Verteidigung (User, 2026-12-10):** Bisher sieht der Angreifer die Verteidigungskraft samt Aufschlüsselung, das macht Spionage überflüssig. Künftig sieht er nur eine **grobe Einschätzung des Kräfteverhältnisses** in Stufen (z. B. weit/deutlich/knapp unterlegen bzw. überlegen; Grenzen in `constants.ts`), keine Zahl und keine Aufschlüsselung (Schiffe, Grundabwehr, Boni, Glück) der Gegenseite. Die gegnerischen Schiffsverluste bleiben sichtbar. Das Filtern passiert in game-core beim Erzeugen des Ereignisses; alte gespeicherte Berichte filtert zusätzlich die Spielersicht, damit der Server die Zahl nie an den Angreifer schickt.
- **Bericht des Verteidigers bleibt (User, 2026-12-10):** Er sieht weiter die Angriffskraft als Zahl (Schiffskraft, Bonus in Summe, Glück) und die Verluste des Angreifers, aber nicht die angreifende Flotte. Die Zahl beschreibt nur die geschickte Flotte, nicht das ganze Imperium, und hilft beim Planen der eigenen Abwehr, nicht beim Gegenangriff. Ob auch hier nur eine Stufe angezeigt wird, ist im Backlog B zur späteren Diskussion vorgemerkt.
- **KI-Erinnerung:** Aus der Stufe folgt eine Spanne der gegnerischen Verteidigung (eigene Angriffskraft ÷ Stufengrenzen). Die KI merkt sich je Ziel die **Mindestverteidigung** aus dieser Spanne mit Tick (nur KI-Imperien, damit der Spielstand nicht für jeden Spieler wächst). Nach einer Niederlage liegt sie damit automatisch über der eigenen Angriffskraft, also höher als die alte Schätzung.
- **Nutzung:** Ist die Beobachtung höchstens `AI_INTEL_MAX_AGE_TICKS` alt, nimmt die KI `max(Schätzung aus Bericht, Mindestverteidigung)`; sie bleibt Untergrenze, bis sie veraltet. Ohne Aufklärungsbericht reicht sie allein als Schätzung.
- **Spionage ohne Abwehr:** Mit Abwehr 0 gilt `SPY_MAX_SUCCESS_CHANCE` (95 %), `getReconLevel` liefert „full“. Gewollt: Wer sich nicht schützt, ist durchschaubar.
- **Version:** Minor 0.65.0, weil Spielregeln und Spielstand (neues optionales Feld) betroffen sind; Protokollversion bleibt (optionales Feld, alte Spielstände laden ohne Migration).

## Arbeitspakete
- [ ] game-core: Konstanten in `constants.ts` ändern
- [ ] game-core: Kampfbericht für den Angreifer: Stufe statt `defensePower`, Aufschlüsselung der Verteidigung entfernen (`combatBreakdownFor`, `tick.ts`), alte Berichte in `getPlayerView` filtern
- [ ] game-core: Feld für Mindestverteidigung am Imperium, Eintrag beim Kampf in `tick.ts`, Nutzung in `aiEstimatedDefense`
- [ ] Web: Kampfbericht (`Reports.tsx`) zeigt die Stufe statt Zahl und Verhältnis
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
