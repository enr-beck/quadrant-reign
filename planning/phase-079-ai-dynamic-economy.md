# Phase 79: Dynamischer Gebäudemix der KI, Abriss und Schiffstausch

> Übersicht: [plan.md](plan.md) · Stand: ✅ abgeschlossen 2026-12-11, Version 0.72.0 (User, 2026-12-11; Folge der Messungen in [Phase 78](phase-078-terran-patrol-fighter.md))

## Ausgangslage
Der Gebäudemix der KI ist je Rasse fest (`AiProfile.buildingMix` in `constants.ts`, meist 25 % Weltraumhäfen und 25 % Titanium-Minen) und richtet sich nicht nach dem Bedarf. Fehlt Titanium, kauft die KI nur auf dem Markt nach (`aiTrade`). Gebäude baut sie nie ab, Schiffe entlässt sie nie.

Folgen aus den Messungen in Phase 78:
- Die KI-Rassen, deren Hauptschiff nur Credits kostet (Terraner, Chitari, Lumen), waren die stärksten: Ihre Flotte wächst mit den reichlich vorhandenen Credits, die anderen sind durch Titanium begrenzt.
- Bekommt ein solches Schiff Titanium-Kosten, baut die KI trotzdem nicht mehr Minen. Ein Teil der Abschwächung kommt dann vom starren Profil statt von der Regel (Phase 78, Variante B: Chitari-KI 70k → 12k Punkte).
- Ein menschlicher Spieler passt Gebäude an seine Schiffspläne an; die KI sollte das auch tun.

## Ziel & Scope
- **Minen und Weltraumhäfen nach Bedarf:** Die KI leitet das Verhältnis aus ihren geplanten Ausgaben ab statt aus festen Anteilen.
- **Abriss:** Bei großer, anhaltender Schieflage reißt die KI überzählige Minen bzw. Weltraumhäfen ab und baut die anderen.
- **Schiffstausch:** Ist die Kapazität voll und kann die KI deutlich bessere Schiffe bauen, entlässt sie schwache Schiffe (40 % Erstattung, Phase 73) und baut stärkere.
- Gleiche Logik für alle KI-Rassen; die Profile behalten Docks, Spionage-, Schutz- und Sondergebäude.
- **Nicht** im Scope: Änderungen an Spielregeln oder Kosten; menschliche Spieler sind nicht betroffen. Dynamik für Docks, Bunker, Hangar und Spionagegebäude (bleiben profilgesteuert, ggf. später). Angriffsschwelle der KI und „Schildkröten“-Strategie (siehe Phase 78, offene Punkte).

## Entscheidungen
- **Bedarf aus allen geplanten Ausgaben** (User, 2026-12-11): Schiffe (geplanter Typ aus `aiBuildShips`, Flottenziel), Forschung (`getResearchCost`, nächste Stufen im Forschungsplan), Gebäude (Ausbau laut Mix) und Quadranten (`getAnnexCost`). Gerechnet über die vorhandenen Kostenfunktionen mit Rassen- und Konstruktionshallen-Rabatt und mit **beiden** Ressourcen, damit spätere Titanium-Kosten bei Gebäuden oder Forschung automatisch einfließen. Stand heute: Gebäude, Forschung und Quadranten kosten nur Credits, Titanium brauchen nur Schiffe.
- **Umrechnung:** Weltraumhafen 200 Cr/Tick, Mine 50 Ti/Tick; zum Marktgrundpreis (`MARKET_BASE_PRICE` = 4) gleich viel wert. Der Minenanteil unter den Wirtschaftsgebäuden folgt dem Titanium-Anteil am geplanten Bedarf (Wert in Credits), unter Berücksichtigung von Rassenboni auf die Produktion.
- **Stabilität:** Bedarf über mehrere Ticks glätten, Minenanteil in Grenzen halten (Vorschlag 10–60 %, Werte in `constants.ts`), kleine Lücken weiter über den Markt.
- **Abriss nur mit Hysterese:** z. B. erst ab 20 Prozentpunkten Abweichung über 50 Ticks; nie mehr als einen kleinen Teil je Tick. Abriss und Neubau kosten Geld und Bauzeit.
- **Docks nie unter die belegte Kapazität abreißen** (sonst Verfall aus Phase 77).
- **Schiffstausch:** nur wenn der Ersatz sofort bezahlbar ist, nur so viele Schiffe, wie der Ersatz an Kapazität braucht, und Angriff/Verteidigung fallen dabei nicht unter das Flottenziel.
- **Version:** Minor 0.72.0 (KI-Verhalten auf dem Server ändert sich); Protokoll bleibt. Enthält auch die unveröffentlichten Phasen 72–77. Ab 0.72.0 lückenlose Versionsnummern statt Phasennummer (User, 2026-12-11).

## Arbeitspakete
- [x] game-core `ai.ts`: Bedarfsplanung (geplante Ausgaben je Ressource), Zielanteil Minen/Weltraumhäfen, Einbindung in `aiBuild`; Konstanten (Grenzen, Glättung, Hysterese) in `constants.ts`
- [x] Abriss überzähliger Wirtschaftsgebäude (`DEMOLISH` über `validateAction`), mit Hysterese und Kapazitätsschutz für Docks
- [x] Schiffstausch (`DISMISS_SHIPS` + `BUILD_SHIPS`) mit den Bedingungen oben
- [x] Unit-Tests: Mix folgt dem Bedarf (Credits-Schiff → mehr Häfen, Titanium-Schiff → mehr Minen), Forschung/Gebäude/Quadranten zählen mit, Grenzen und Glättung, kein Umbau bei kleiner Abweichung, Abriss bei anhaltender Schieflage, Docks nie unter Kapazität, Tausch nur mit bezahlbarem Ersatz und ohne Unterschreiten des Flottenziels, Determinismus
- [x] Simulation (`npm run simulate -- --seeds 10 --ticks 1200 --players 10`): vorher/nachher je KI-Rasse und je Rasse der aktiven Spieler, Kampfbilanz, Verfall über der Kapazität (Phase 78 verworfen)
- [x] Doku: geprüft, `docs/gameplay*.md` und Hilfe beschreiben das Wirtschaftsverhalten der KI nicht, keine Änderung nötig
- [x] Version 0.72.0 (zuerst als 0.79.0 vorbereitet), CHANGELOG, Neuigkeiten (`/release`)

## Statuslog
- 2026-12-11: Phase angelegt (Idee des Users während Phase 78; Bedarf soll auch Gebäude- und Forschungskosten berücksichtigen).
- 2026-12-11: **Schritt 1 umgesetzt** (dynamische Aufteilung Minen/Weltraumhäfen). Typecheck grün, game-core 747 Tests grün (neu: `test/aiDemand.test.ts`, 18 Tests).
  - `aiPlannedDemand` (ai.ts): Schiffe bis zum Flottenziel für Quadranten + Wachstum eines Zuges (`aiPlannedGrowth`, wie `aiAnnex`): fehlende Spionageschiffe, Angriffslücke mit dem stärksten Angriffsschiff, verbleibende Verteidigungslücke mit dem stärksten Verteidigungsschiff (Bruchteile). Dazu die nächste Forschung (`chooseResearch`; läuft eine, die danach), Gebäude für freie, laufende und geplante Quadranten zum Durchschnittspreis des Profil-Mixes, Annexion des Wachstumsschritts (`getAnnexCost`). Alles über die Kostenfunktionen mit beiden Ressourcen.
  - `aiUpdateDemand` läuft als erster Schritt in `runAiTurn` und glättet in `Empire.aiDemand` (optional, nur KI) per gleitendem Mittelwert über `AI_DEMAND_SMOOTHING_TICKS` = 50.
  - `aiDemandMineShare`: Titanium zum eigenen Gleichgewichtspreis bewertet (`getTitaniumBreakEvenPrice`, Basis 200/50 = 4, Rassen- und Forschungsboni eingerechnet). Danach wirkt der Preisfaktor aus Phase 41 (`aiMineFactor`), begrenzt auf `AI_MINE_SHARE_MIN`/`MAX` = 10 %/60 % des Paars Minen + Raumhäfen; die Summe beider bleibt wie im Profil.
  - Ohne `aiDemand` (Spieler, ältere Spielstände, aktive Spieler der Simulation, die nur `aiBuild` aufrufen) gilt der bisherige feste Mix. `simulateCli.ts` ist unverändert (Entscheidung des Users steht aus).
  - **Entscheidung Schiffstyp:** Geplant wird mit dem Schiff, das `aiBuildShips` anstrebt (stärkstes), nicht mit dem gerade bezahlbaren. Bei jeder Rasse kostet das stärkste Angriffsschiff Titanium, z. B. der Terraner-Schlachtkreuzer 7.480 Cr + 1.062 Ti. Den Patrouillenjäger baut die Terraner-KI nur, weil Titanium für den Kreuzer fehlt. Die Planung nach dem bezahlbaren Schiff würde sich selbst bestätigen (kein Titanium → Jäger → kein Titanium-Bedarf).
- 2026-12-11: **Messung Schritt 1** (10 Seeds × 1200 Ticks, `--players 10`, `--bucket 400`; aktive Spieler noch mit festem Mix). Vorher → nachher:
  - Punkte je KI-Rasse: Terraner 183.851 → 164.655, Lumen 48.152 → 82.610, Collective 18.812 → 75.986, Nyxari 13.787 → 48.151, Korund 37.754 → 47.949, Sylphen 22.313 → 42.431, Umbrite 20.446 → 40.555, Chitari 69.982 → 39.822, Pyrarch 15.532 → 23.699, Drakoniden 15.575 → 19.805. KI im Schnitt 44.620 → 58.566 Punkte, 1.977 → 2.826 Quadranten.
  - Titanium/Tick der Terraner-KI 935 → 20.854. Vorher setzte der Preisfaktor aus Phase 41 (`AI_MIX_FACTOR_MIN` = 0) bei billigem Titanium den Minenanteil auf null; jetzt hält die Untergrenze von 10 % Minen.
  - Angriffe der Terraner-KI auf Spieler je Imperium 18,3 → 7,8; Angriffe auf aktive Spieler insgesamt 413 → 183. Verfall über der Kapazität (KI) 3.701 → 41 Schiffe.
  - Bewertung: Der Ausreißer schrumpft (vorher das 2,6-Fache der zweitstärksten KI-Rasse, jetzt das 2,0-Fache), verschwindet aber nicht. Die übrigen KI-Rassen holen deutlich auf, die Chitari fallen ab. Ausgabe: Scratchpad `sim-before.txt` / `sim-after.txt` (nicht dauerhaft).
- 2026-12-11: **Aktive Spieler der Simulation auch dynamisch** (User): `peacefulTurn` in `simulateCli.ts` ruft vor `aiBuild` `aiUpdateDemand` auf. Server-Typecheck grün, Server-Tests 205 grün. Messung (gleiche Parameter):
  - KI-Rassen (Punkte): Terraner 164.115, Lumen 84.564, Collective 69.015, Sylphen 55.895, Korund 52.612, Nyxari 47.438, Umbrite 45.697, Chitari 41.178, Pyrarch 24.707, Drakoniden 21.256. Terraner-KI damit weiter beim 1,9-Fachen der zweitstärksten; Angriffe der Terraner-KI auf Spieler je Imperium 6,7 (vorher 18,3).
  - Rasse bei gleichem Verhalten (aktive Spieler), vorher → jetzt: Terraner 92.829 → 105.812, Lumen 108.996 → 125.771, Collective 49.284 → 114.038, Sylphen 94.409 → 103.836, Nyxari 63.640 → 98.178, Korund 73.235 → 91.731, Umbrite 43.434 → 85.271, Chitari 77.819 → 77.175, Drakoniden 31.410 → 75.543, Pyrarch 42.354 → 74.192. Spanne 31–109k → 74–126k; aktive Spieler im Schnitt 67.741 → 95.155 Punkte.
  - Verfall über der Kapazität (KI) 179 Schiffe (vorher 3.701).
  - Bewertung: Als Spielerrasse sind die Terraner jetzt unauffällig, im Mittelfeld. Der Ausreißer betrifft nur die Terraner-KI und bleibt beim 1,9-Fachen der zweitstärksten KI-Rasse. Nach der Regel aus Phase 78 folgt Variante A (Patrouillenjäger 300 Cr + 75 Ti); Entscheidung beim User.
- 2026-12-11: Schritt 1 committet (`7be3a91`). **Variante A mit dynamischem Mix gemessen** (Patrouillenjäger 300 Cr + 75 Ti nur temporär, danach zurückgesetzt; gleiche Parameter):
  - KI-Rassen: Terraner 151.270 (ohne A 164.115; vor Phase 79 mit A 44.712), Lumen 82.359, Collective 73.244, Korund 55.720, Sylphen 51.538, Nyxari 45.109, Umbrite 39.789, Chitari 37.570, Pyrarch 24.778, Drakoniden 19.185. Angriffe der Terraner-KI auf Spieler je Imperium 2,4 (ohne A 6,7), Angriffe auf aktive Spieler insgesamt 48 (ohne A 134).
  - Aktive Spieler: Terraner 110.494 (ohne A 105.812), die anderen Rassen ±3 %.
  - Bewertung: Mit dynamischem Mix bremst Titanium die Terraner-KI kaum noch, weil sie jetzt genug Minen baut. Variante A wirkte in Phase 78 vor allem über den fehlenden Minenanteil. Der Ausreißer (1,8-Fache von Lumen) hat also eine andere Ursache. Naheliegend (Messung ohne A): Die Terraner-KI wird kaum angegriffen (2,9 erlittene Angriffe je Imperium, 190 verlorene gegenüber 1.584 eroberten Quadranten), vgl. Diagnose in Phase 78 (Verteidigung je Quadrant, `attackMargin`). Die Schiffskosten sind es nicht.
- 2026-12-11: Phase 78 verworfen (User, `1753f7f`). **Schritt 2 umgesetzt:** `aiDemolish` (vor `aiBuild`) und `aiSwapShips` (nach `aiBuildShips`) in `runAiTurn`, ebenso für die aktiven Spieler der Simulation; `simulate` zählt abgerissene Gebäude und entlassene Schiffe. Konstanten `AI_DEMOLISH_*` und `AI_SWAP_*`, Zähler `Empire.aiImbalanceTicks` (optional, nur KI).
  - Abriss: Der Minenanteil (inkl. Bau) muss 50 Züge in Folge mehr als 20 Punkte in dieselbe Richtung vom Ziel abweichen. Dann reißt die KI, nur ohne freie Quadranten, höchstens 2 % des Paars ab (mindestens 1), nur bis aufs Ziel und nur bei sofort bezahlbarem Ersatz; der Ersatz geht im selben Zug in Bau. Andere Einrichtungen, auch Docks, reißt sie nie ab.
  - Tausch: wenn weniger als 2 % der Kapazität frei sind (mindestens 1 Platz) und Angriff oder Verteidigung unter dem Ziel liegt. Das stärkste ohne Erstattung bezahlbare Schiff muss im fehlenden Wert mindestens doppelt so stark sein. Entlassen werden die schwächsten Schiffe daheim, nur so viele, wie der Ersatz an Plätzen braucht und bis zum Ziel nötig sind; der andere Wert fällt nicht unter das Flottenziel.
  - Typecheck grün; game-core 764 Tests (neu `test/aiRebalance.test.ts`, 17), Server 205, Web 302 grün.
  - Messung (gleiche Parameter): 70 abgerissene Gebäude und 60 entlassene Schiffe über alle 10 Seeds (KI), aktive Spieler 0. Ergebnisse praktisch wie nach Schritt 1: Terraner-KI 162.668, Lumen 86.417, Collective 70.989, Nyxari 53.438, Sylphen 50.046, Korund 48.897, Umbrite 40.739, Chitari 38.427, Pyrarch 25.231, Drakoniden 18.972; aktive Spieler 75–125k, im Schnitt 95.498. Angriffe der Terraner-KI auf Spieler je Imperium 4,9. Verfall (KI) 103 Schiffe.
  - Bewertung: Beide Schritte greifen selten. Der dynamische Mix hält die Schieflage meist schon über Neubau klein, und die Kapazität ist dank der Docks (20 % frei) kaum voll. Sie wirken als Sicherheitsnetz, ändern das Kräfteverhältnis aber nicht.
- 2026-12-11: Schritt 2 committet (`2b07312`). **Laufzeit der Simulation** (User): 10 Seeds × 1200 Ticks von ca. 3 min auf 28 s, Ergebnis bitgleich.
  - `simulateCli.ts`: Seeds parallel in `worker_threads` (`--jobs N`, Standard automatisch: je Seed einer, höchstens Kerne − 1; `--jobs 1` wie bisher). `runSimulateCommand` bleibt synchron für die Tests, die Kommandozeile nutzt `runSimulateCommandParallel`.
  - game-core `protection.ts`: Punkte-Cache je Imperium-Objekt (`WeakMap`). Ein Treffer gilt nur, wenn Quadranten, Gebäude, Schiffe und Flotten noch dieselben sind. Grund: Laut CPU-Profil gingen rund 45 % der Zeit in `getEmpireScore` über `validTargets` der KI. Das hilft auch den KI-Zügen auf dem Server.
  - Typecheck grün; Tests game-core 767 (neu `test/scoreCache.test.ts`), Server 206, Web 302 grün.
- 2026-12-11: **Version 0.79.0** (User): Die unveröffentlichte 0.77.0 (Phasen 72–77, kein Tag seit `v0.71.1`) geht in 0.79.0 auf, wie zuvor 0.72.0–0.76.0 in 0.77.0. CHANGELOG-Abschnitt und Neuigkeit umbenannt und um Phase 79 ergänzt, Phasen 72–77 und `plan.md` verweisen auf 0.79.0. Doku geprüft: `docs/gameplay*.md` und die Hilfe beschreiben das Wirtschaftsverhalten der KI nicht. Nicht getaggt, nicht gepusht.
- 2026-12-11: **Lückenlose Versionen** (User): statt 0.79.0 jetzt **0.72.0**, die nächste Nummer nach der veröffentlichten 0.71.1. Regel in CLAUDE.md, README, CHANGELOG-Kopf und den Skills `release`, `new-phase` und `server-ops` angepasst: Minor = nächste freie `0.<n+1>.0`, unabhängig von der Phasennummer.
- 2026-12-11: `24df7b0` gepusht; vollständiger E2E-Lauf (chromium 1/2 und 2/2, mobile, iphone 1/2 und 2/2) und CI grün. **Tag `v0.72.0` erst beim Season-Reset** (User), nicht vorher.

## Offene Punkte
- Reihenfolge (User, 2026-12-11): Phase 79 vor Phase 78. Schritt 1 ist nur die dynamische Aufteilung Minen/Weltraumhäfen (reicht für die Entscheidung über Phase 78), danach Abriss und Schiffstausch.
- ~~Sollen die aktiven Spieler in der Simulation dieselbe dynamische Logik nutzen?~~ Ja (User, 2026-12-11), umgesetzt.
- ~~Phase 78~~: verworfen (User, 2026-12-11), Variante A bringt mit dynamischem Mix kaum etwas. Weiter mit Schritt 2 (Abriss, Schiffstausch).
- Untergrenze von 10 % Minen hebt den Preisfaktor 0 aus Phase 41 auf (vorher keine neuen Minen bei billigem Titanium). Beobachten, ob der Titaniumpreis dadurch in reinen KI-Partien fällt.
