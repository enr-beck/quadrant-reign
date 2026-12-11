# Phase 79: Dynamischer Gebäudemix der KI, Abriss und Schiffstausch

> Übersicht: [plan.md](plan.md) · Stand: 🚧 in Arbeit (User, 2026-12-11; Folge der Messungen in [Phase 78](phase-78-terran-patrol-fighter.md))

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
- **Version:** Minor 0.79.0 (KI-Verhalten auf dem Server ändert sich); Protokoll bleibt.

## Arbeitspakete
- [ ] game-core `ai.ts`: Bedarfsplanung (geplante Ausgaben je Ressource), Zielanteil Minen/Weltraumhäfen, Einbindung in `aiBuild`; Konstanten (Grenzen, Glättung, Hysterese) in `constants.ts`
- [ ] Abriss überzähliger Wirtschaftsgebäude (`DEMOLISH` über `validateAction`), mit Hysterese und Kapazitätsschutz für Docks
- [ ] Schiffstausch (`DISMISS_SHIPS` + `BUILD_SHIPS`) mit den Bedingungen oben
- [ ] Unit-Tests: Mix folgt dem Bedarf (Credits-Schiff → mehr Häfen, Titanium-Schiff → mehr Minen), Forschung/Gebäude/Quadranten zählen mit, Grenzen und Glättung, kein Umbau bei kleiner Abweichung, Abriss bei anhaltender Schieflage, Docks nie unter Kapazität, Tausch nur mit bezahlbarem Ersatz und ohne Unterschreiten des Flottenziels, Determinismus
- [ ] Simulation (`npm run simulate -- --seeds 10 --ticks 1200 --players 10`): vorher/nachher je KI-Rasse und je Rasse der aktiven Spieler, Kampfbilanz, Verfall über der Kapazität; mit der Regel aus Phase 78
- [ ] Doku: Abschnitt zur KI in `docs/gameplay*.md` bzw. Hilfe, falls dort beschrieben
- [ ] Version 0.79.0, CHANGELOG, Neuigkeiten (`/release`)

## Statuslog
- 2026-12-11: Phase angelegt (Idee des Users während Phase 78; Bedarf soll auch Gebäude- und Forschungskosten berücksichtigen).

## Offene Punkte
- Reihenfolge (User, 2026-12-11): Phase 79 vor Phase 78. Schritt 1 ist nur die dynamische Aufteilung Minen/Weltraumhäfen (reicht für die Entscheidung über Phase 78), danach Abriss und Schiffstausch.
- Sollen die aktiven Spieler in der Simulation dieselbe dynamische Logik nutzen (sie verwenden die KI-Bausteine)? Dann ändert sich auch die Vergleichsbasis „Rasse bei gleichem Verhalten“.
