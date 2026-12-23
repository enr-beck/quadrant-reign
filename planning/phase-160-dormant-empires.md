# Phase 160: Ruhende Imperien und Späteinsteiger-Auftrag

> Übersicht: [plan.md](plan.md) · Stand: 🚧 PR offen, Version 0.113.0 (0.112.0 wurde während der Arbeit getaggt; mit dieser Server-Änderung wird die offene 0.112.1 zu 0.113.0) (Auftrag des Users über den Koordinator, 2026-12-21; Backlog A „Dauerhaft inaktive Spieler“ und „Einstiegshilfe für Späteinsteiger, Rest“)

## Ausgangslage
- Inaktive Imperien bleiben unbegrenzt in der Partie (offener Punkt aus Phase 4). Season-Analyse 2026-12-14: Ein Späteinsteiger war nur ≈ 20 Ticks aktiv und wurde danach von KIs abgegrast (9 verlorene Verteidigungen); die Beute füttert die KI und die Spitzenspieler.
- Späteinsteiger-Hilfe: Hinweis auf ungenutztes Startkapital seit 0.107.0 (Phase 147). Offen waren ein eigener Auftrag und die Frage, ob die Schutzdauer reicht.

## Entscheidungen (in der Nacht ohne Rückfrage getroffen, alle leicht umkehrbar)
- **Ruhen statt Entfernen, KI-Übernahme oder „Freiwild“:** Ein Spieler ohne eigene Aktion und ohne Anmeldung seit `DORMANT_AFTER_INACTIVE_HOURS` (72 h) ruht. Ein ruhendes Imperium kann weder angegriffen noch ausspioniert werden (auch nicht mit Racherecht), anfliegende Flotten und Spione kehren um. Dafür produziert es nichts (Rohstoffe, Pioniere, Schiffsbrut, Nestschiffe); schon begonnene Bau-, Schiffs- und Forschungsaufträge werden fertig. Die nächste Aktion oder Anmeldung weckt es sofort. Gründe: verlassene Imperien füttern niemanden mehr, wer zurückkommt, findet sein Imperium unverändert vor, nichts geht verloren. Weil die Produktion ruht, lohnt es sich nicht, absichtlich zu ruhen.
- **Zustand wird abgeleitet, nicht gespeichert:** `isDormant(empire, tick, afterTicks)` aus `lastActionTick` (seit Phase 134 vorhanden). Keine Migration; Spielstände ohne `lastActionTick` beginnen beim nächsten Tick zu zählen, Späteinsteiger ab dem Beitritt.
- **72 Stunden je Welt in Ticks:** Der Server setzt die Regel `dormantAfterTicks` aus der Tickdauer (`dormantTicksForInterval`, Untergrenze `DORMANT_MIN_TICKS` = 24): Vega (60 min) 72 Ticks, Altair (30 min) 144, 10 min 432. Ändert der Admin die Tickdauer, zieht die Regel nach. Ohne Regel (Einzelspiel, Tests) gilt `DORMANT_AFTER_INACTIVE_TICKS` = 432.
- **Anmeldung zählt als Aktivität:** `GameRoom.join`/`joinAccount` rufen beim Wiederverbinden `markEmpireActive` auf (nicht nach Season-Ende). Aufträge aus der Warteschlange zählen dagegen nicht mehr als Aktivität (`applyQueuedAction`), sonst würde eine lange Warteschlange ein verlassenes Imperium nie ruhen lassen. Das betrifft auch die Mitgliederübersicht und die Gründerübergabe der Allianzen (vorher hielt die Warteschlange den Gründer „aktiv“).
- **Öffentlich sichtbar:** `PublicEmpire.dormant`; Galaxie (Grund „Ziel ruht“, Etikett „ruht“) und Rangliste (Etikett). Die Rangliste behält ruhende Imperien.
- **Späteinsteiger-Auftrag `lateJoinDefense`:** neues Ziel `defensePerQuadrant` (Verteidigungskraft ≥ Quadranten × `LATE_JOIN_DEFENSE_PER_QUADRANT` = 100, etwa das Flottenziel einer KI gleicher Größe), nur für Späteinsteiger (`requires.lateJoin`, Erkennung über das späte Schutzende wie beim Hinweis aus 0.107.0), sofort neben dem Tutorial. Belohnung 100.000 Credits als Anreiz; die Kosten deckt das Zusatzkapital je Quadrant für jede Rasse (Unit-Test), deshalb nicht im Kostenmodell der Auftragskette. „n von m Aufträgen“ zählt ihn nur für Späteinsteiger (`getAvailableMissions`).
- **Schutzdauer für Späteinsteiger bleibt:** Messung aus Phase 131 (erster Angriff im Median 223 Ticks nach Beitritt, passive Späteinsteiger verlieren ≈ 6 % ihrer Quadranten); das eigentliche Problem war der inaktive Späteinsteiger, den jetzt das Ruhen schützt. Siehe Messung unten.

## Arbeitspakete
- [x] game-core: `isDormant`, `getDormantAfterTicks`, `dormantTicksForInterval`, `REASONS.TARGET_DORMANT`, Tick (Produktion, Flotten, Startzeitpunkt), `markEmpireActive`, `applyQueuedAction`, `PublicEmpire.dormant`, `GameRules.dormantAfterTicks`
- [x] game-core: Auftrag `lateJoinDefense`, Ziel `defensePerQuadrant`, `isLateJoiner`, `getAvailableMissions`
- [x] Server: Anmeldung weckt, Regel aus der Tickdauer (Start, Season-Neustart, Admin-Änderung)
- [x] Web: Etikett „ruht“ (Galaxie, Rangliste), Grund in „Derzeit nicht erreichbar“, Auftragstexte, Hilfe (Schutzregeln, Späteinsteiger), Anleitung de/en, alle 8 Sprachen
- [x] Tests: `dormant.test.ts`, `lateJoin.test.ts`, `room.test.ts`, `server/admin.test.ts`, Browser-Test in `game/app.spec.ts`, Smartphone in `mobile/galaxy.spec.ts`
- [x] Simulation vorher/nachher

## Statuslog
- 2026-12-21: umgesetzt. Typecheck grün, Unit-Tests game-core 1199/1199, Server room/admin grün, Web-Build grün, Browser-Tests chromium (app, missions, combat, espionage: 53/53) und mobile (galaxy, 4/4) grün; iphone läuft nur auf GitHub.

## Messung
`npm run simulate -- --ticks 1500 --seeds 3 --late 1000 --late-players 2`, vorher (origin/master) und nachher, 10-min-Standard (432 Ticks):
- KI-Wachstum, Angriffe und Spionage unverändert (Angriffe auf KI 1213, auf spät-passiv 9, auf spät-aktiv 35 in beiden Läufen; spät-aktiv 4.279 Quadranten / 90.888 Punkte gegen 4.278 / 90.868).
- Passive Spieler vom Spielstart ruhen ab Tick 432: Vorrat bleibt bei 457 Cr statt auf 1.525 zu wachsen (Punkte 737 statt 788). Sie wurden in der Simulation schon vorher nie angegriffen.
- Passive Späteinsteiger (Beitritt Tick 1000) erreichen das Ruhen erst bei Tick 1432; bis dahin gleiche Zahlen (0,30 Angriffe je Imperium, erster Angriff Tick 1206). Das Ruhen greift also erst nach drei Tagen; der Anfängerschutz der Späteinsteiger (bis +96 Ticks) bleibt deshalb unverändert, die Phase-131-Werte (≈ 6 % Quadrantenverlust passiver Späteinsteiger) gelten weiter.
- Ergebnis: Die Regel verschiebt das KI-Balancing nicht; sie nimmt verlassene Imperien nur aus dem Spiel.

## Offene Punkte
- Ruhende Imperien nach sehr langer Zeit (z. B. 30 Tagen) ganz entfernen oder der KI übergeben? Bisher nicht nötig, weil sie niemandem schaden; zur Season-Analyse beobachten.
- Backlog „Urlaubsmodus“: Das Ruhen ist ein automatischer Urlaubsmodus ohne Produktion. Ein freiwilliger, sofort wirksamer Urlaubsmodus bräuchte eine Sperrfrist gegen Missbrauch (z. B. kurz vor einem Angriff).
