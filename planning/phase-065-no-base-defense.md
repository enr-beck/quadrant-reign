# Phase 65: Keine Grundabwehr und KI lernt aus Kampfberichten

> Übersicht: [plan.md](plan.md) · Stand: ✅ umgesetzt 2026-12-10 (Version 0.65.0) (User-Todos 2026-12-10, Backlog B)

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
- [x] game-core: Konstanten in `constants.ts` ändern
- [x] game-core: Kampfbericht für den Angreifer: Stufe statt `defensePower`, Aufschlüsselung der Verteidigung entfernen (`combatBreakdownFor`, `tick.ts`), alte Berichte in `getPlayerView` filtern
- [x] game-core: Feld für Mindestverteidigung am Imperium, Eintrag beim Kampf in `tick.ts`, Nutzung in `aiEstimatedDefense`
- [x] Web: Kampfbericht (`Reports.tsx`) zeigt die Stufe statt Zahl und Verhältnis
- [x] Unit-Tests: Abwehr ohne Schiffe = 0, Bollwerke 0,1, Spionage ohne Abwehr, KI merkt sich Verteidigung und greift ein zu starkes Ziel nicht erneut an, Beobachtung veraltet
- [x] Bestehende Tests anpassen, die mit Grundabwehr rechnen; Quest `defendEmpire` (500 Verteidigung) prüfen
- [x] Web: Texte zu Grundabwehr und Bollwerken in `de.ts`/`en.ts` (Formelhilfe, Forschungsbeschreibung, Rechner), betroffene Browser-Tests
- [x] Simulation vorher/nachher (`npm run simulate -- --ticks 600 --seeds 3`)
- [x] Hilfe und `docs/gameplay*.md` (`npm run docs`)
- [x] Version 0.65.0, CHANGELOG, Neuigkeiten (`/release`)

## Statuslog
- 2026-12-10: Phase angelegt.
- 2026-12-10: Umgesetzt. Konstanten auf 0 bzw. 0,1; Stufen in `COMBAT_FORCE_TIERS` (≥ 2 weit, ≥ 1,25 deutlich, > 1 knapp überlegen; ≥ 0,8 knapp, ≥ 0,5 deutlich, darunter weit unterlegen). Bericht des Angreifers ohne `defensePower` und ohne `breakdown.defense`, dafür `forceTier` (`combatReportFor`, alte Berichte filtert `getPlayerView`). KI-Erinnerung in `aiDefenseFloor.ts`, Feld `Empire.aiDefenseFloors` (optional, keine Migration). Aufträge „Imperium verteidigen“ (150.000 → 170.000 Cr) und „Spionageabwehr“ (200.000 → 230.000 Cr) teurer belohnt, weil ohne Grundabwehr mehr Schiffe nötig sind (`missionRewards.test.ts`). Typecheck ok; Unit-Tests game-core 662, server 176, web 291 grün; Web-Build ok; E2E Kampfbericht chromium (4), mobile/iphone (8) grün.
- Simulation `npm run simulate -- --ticks 600 --seeds 3` (20 KI), vorher → nachher: Angriffe auf KI 724 (77 % Erfolg) → 2.438 (68 %); Aufklärung 34 % → 76 % Erfolg, Sabotage 30 % → 74 %; Quadranten je KI am Ende 681 → 531; passive Spieler erstmals angegriffen (3 Angriffe, Quadranten 50 → 49,5); aktive Spieler 835 → 743 Quadranten.
- 2026-12-10: E2E auf GitHub rot (3 Tests): Auftragsbelohnung 150.000 statt 170.000 erwartet; Kampfrechner-Szene (`reconSession`) ohne Grundabwehr zu schwach (1 Jäger = sicherer Sieg). Fix: 5 starke Verteidiger zusätzlich in `reconSession`, Erwartung 170.000. Lokal chromium 13, mobile/iphone 8 grün. Lehre: Balancing-Änderungen treffen auch Fixtures fremder Tests – vor dem Push nach betroffenen Werten in `e2e/` suchen.

## Offene Punkte
- Backlog B „KI greift seit Phase 63 kaum noch an“: durch die fehlende Grundabwehr gut verdreifachte Angriffszahl; nach dem Live-Einsatz prüfen, ob der Punkt damit erledigt ist.
- Der Angreifer sieht weiterhin „Durch Untergrundhangars gerettet“ (verrät Hangars des Ziels) – zur Diskussion.
- Mobile 375 px: Spaltenüberschrift „Kräfteverhältnis“ bricht mitten im Wort um (schon vorher beim Verteidiger).
- Backlog live #19 (Grund-Spionageabwehr erklären): Die Grundabwehr fällt weg, eine Aufklärung ohne gegnerische Spione scheitert aber weiterhin mit 5 % (`SPY_MIN_SUCCESS_CHANCE`). Nach der Phase den Eintrag darauf umschreiben.
- Neueinsteiger ohne Schiffe haben Verteidigung 0; reicht der Anfängerschutz? In der Simulation beobachten.
