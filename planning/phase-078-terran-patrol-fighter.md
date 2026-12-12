# Phase 78: Patrouillenjäger der Terraner abschwächen

> Übersicht: [plan.md](plan.md) · Stand: ❌ verworfen (User, 2026-12-11) nach der Messung in Phase 79; vorher zurückgestellt (Backlog B „Terraner zu stark?“, Chat; Simulation 2026-12-11; Regeländerung vor dem Season-Start)

## Ausgangslage
Spieler melden im Chat: Terraner sind defensiv gespielt sehr stark. Die Simulation (0.77.0, `npm run simulate -- --seeds 10 --ticks 1200 --players 10`) bestätigt das für die KI:
- **Terraner-KI** endet bei 184k Punkten, Platz zwei (Chitari) bei 70k. Jede andere KI-Rasse bleibt durch Krieg unter ihrem friedlichen Gegenstück (aktive Spieler, gleiches Verhalten für alle Rassen; Faktor 0,22–0,90), die Terraner-KI erreicht das Doppelte (Faktor 1,98).
- **Als Rasse** liegen die Terraner bei gleichem Verhalten in der Spitzengruppe, aber nicht allein vorn (Lumen 109k, Sylphen 94k, Terraner 93k).
- **Kampfbilanz je Imperium:** Die Terraner-KI erleidet nur 5,9 Angriffe (andere 12–196), erobert 1.767 und verliert 593 Quadranten und greift 18,3-mal Spieler an (andere höchstens 4).

Ursache: Der **Patrouillenjäger** (Angriff 20, Verteidigung 23, 600 Credits) ist das einzige billige Schiff mit viel Angriff *und* viel Verteidigung (≈ 33 A und 38 V je 1.000 Credits). Die billigen Angriffsschiffe der anderen Rassen haben 0 Verteidigung. Die KI greift nur an, wenn ihre Flotte die geschätzte Verteidigung um `attackMargin` übertrifft, also werden Terraner kaum Ziel, während ihre Flotte Schwächere angreifen kann. Das schaukelt sich auf.

## Ziel & Scope
- Patrouillenjäger in `SHIPS` (`constants.ts`) zu einem Angriffsschiff mit wenig Schutz machen: Verteidigung senken, Angriff und Kosten bleiben.
- Varianten per Simulation vergleichen: Verteidigung **15** und **18** (heute 23), gleiche Parameter wie die Messung oben.
- Ziel: Die Terraner-KI wird ähnlich oft angegriffen wie andere Rassen, liegt nicht mehr weit vor allen anderen, und die Terraner als Rasse (aktive Spieler) bleiben im oberen Mittelfeld.
- **Nicht** im Scope: Zielwahl der KI (gemeinsames Angreifen starker Imperien), übrige Terraner-Schiffe und Rassenboni, Spannweite der übrigen Rassen (Drakonid 31k … Lumen 109k bei gleichem Verhalten); bei Bedarf eigene Phase nach dem Reset.

## Entscheidungen
- **Hebel:** Schiffswert statt KI-Profil (User, 2026-12-11). Ein reines Profil-Update würde den Schneeball nicht stoppen, weil die Unangreifbarkeit bleibt; der Wert betrifft auch menschliche Terraner, passt aber zur Rückmeldung aus dem Chat.
- **Punkte:** Schiffspunkte sind die Summe der Schiffswerte (`shipPoints` in `protection.ts`); ein schwächerer Jäger zählt automatisch weniger. Keine Sonderregel.
- **Version:** Minor 0.78.0 (Spielregel, Server). Protokollversion bleibt, wenn sich nur Werte ändern (prüfen). Keine Spielstand-Migration, die Änderung kommt mit dem Reset.

## Arbeitspakete
- [ ] Simulation mit Verteidigung 15 und 18 (je 10 Seeds × 1200 Ticks, `--players 10`), Ergebnis hier festhalten, Wert wählen
- [ ] `SHIPS.terranPatrolFighter.defense` in `constants.ts` anpassen (Kommentar mit Phase 78)
- [ ] Unit-Tests anpassen (Tests mit festen Kampf-/Punktwerten des Patrouillenjägers), ggf. Test für den neuen Wert
- [ ] `npm run docs` (Schiffstabellen in `docs/gameplay*.md`), Fließtext prüfen
- [ ] Browser-Tests mit festen Werten des Patrouillenjägers prüfen (gezielt, chromium)
- [ ] Version 0.78.0, CHANGELOG, Neuigkeiten (`/release`)

## Statuslog
- 2026-12-11: Phase angelegt nach Simulation (Kampfbilanz je KI-Rasse, aktive Spieler je Rasse; Werkzeuge in `simulateCli.ts` seit `04c8d96` und `aa8bbf8`).
- 2026-12-11: **Verteidigung senken wirkt nicht.** 10 Seeds × 1200 Ticks, `--players 10`; Punkte Terraner-KI / erlittene Angriffe / Angriffe auf Spieler je Imperium: V 23 → 183.851 / 5,9 / 18,3; V 18 → 187.857 / 2,4 / 20,0; V 15 → 185.184 / 4,5 / 18,9. Unterschiede im Rauschen.
- 2026-12-11: **Diagnose** (temporärer Probe-Test, 3 Seeds × 1200 Ticks, nur KI; Stichprobe aller Angreifer→Ziel-Paare alle 50 Ticks):
  - Terraner-Flotte am Ende zu 87 % Patrouillenjäger (nach Schiffswertpunkten).
  - Verteidigung je Quadrant (Median): Terraner 63,7, alle anderen 13–36. Kraft der Angreifer ÷ geschätzte Verteidigung (Median) 0,28, nötig wären 1,15–1,3. Die Senkung auf 15 (−35 %) bringt das nicht annähernd über die Schwelle.
  - Prüfung gegen Terraner-Ziele: 85 % kein brauchbarer Bericht, 10 % zu stark, 1 % möglich (Drakonid/Pyrarch als Ziel: 10–11 % möglich). Terraner werden auch am seltensten aufgeklärt (435 gegenüber bis zu 1.180).
  - **Eigentliche Ursache: Der Patrouillenjäger kostet kein Titanium** (600 Cr, 0 Ti). Alle anderen Rassen rüsten mit Titanium-Schiffen und sind durch Titanium begrenzt (Terraner-KI 935 Ti/Tick, aber 1 Mio. Cr/Tick). Die Terraner-KI erreicht ihr Flottenziel (Angriff *und* Verteidigung ≥ `fleetPowerPerQuadrant` × Quadranten) allein mit Credits. Die drei stärksten KI-Rassen sind genau die, deren Hauptschiff nur Credits kostet: Terraner (Patrouillenjäger), Chitari (Brutkreuzer, 4.880 Cr), Lumen (Lichtsucher, 900 Cr).

- 2026-12-11: **Titanium-Kosten, Batch 1** (10 Seeds × 1200 Ticks, `--players 10`, KI-Gebäudemix unverändert). Variante A: Patrouillenjäger 300 Cr + 75 Ti (wertneutral zu `MARKET_BASE_PRICE` 4). Variante B: dazu Lichtsucher 448 Cr + 113 Ti, Brutkreuzer 2.440 Cr + 610 Ti.
  - Punkte Terraner-KI: heute 183.851 → A 44.712 → B 51.445; Angriffe der Terraner-KI auf Spieler je Imperium 18,3 → 0,4 → 0,8.
  - Chitari-KI 69.982 → A 59.031 → B 12.062; Lumen-KI 48.152 → 39.158 → 19.216.
  - Rasse bei gleichem Verhalten (aktive Spieler): Terraner 92.829 → 102.822 → 102.322; Lumen 108.996 → 107.451 → 61.112; Chitari 77.819 → 82.346 → 39.721.
  - Bewertung: A beseitigt den Ausreißer, ohne die Rasse für Spieler zu schwächen; B ist zu hart für Chitari und Lumen. Offen: ob das am starren Minenanteil der KI liegt (Batch 2 mit 35 % Minen, siehe Phase 79).
- 2026-12-11: **Fregatten-Strategie** (temporärer Probe-Test, 5 Seeds × 1200 Ticks, 20 KI, je 4 Terraner je Verhalten, greifen nie an): nur Geleitfregatten 122.079 Punkte, 0,1 erlittene Angriffe, 23 Quadranten verloren; bis Tick 400 Fregatten 116.175 / 2,3 / 222; normal 97.706 / 6,8 / 637. Mit Variante A gleiches Bild (F 122.570). Wer genug Verteidigung baut, wird von der KI praktisch nie angegriffen (Angriff erst ab `attackMargin` 1,15–1,3 der geschätzten Verteidigung).

- 2026-12-11: **Zurückgestellt** (User): Erst Phase 79 (dynamischer Gebäudemix der KI) umsetzen, dann ohne Änderung am Patrouillenjäger neu messen. Verschwindet der Ausreißer, wird diese Phase verworfen; sonst Variante A ohne festen Minenanteil. Batch 2 (KI mit 35 % Minen): A 60.802 Punkte Terraner-KI, Chitari 67.208, Lumen 51.076, Angriffe auf Spieler 1,1; B lässt die Chitari auch mit mehr Minen abstürzen (KI 14.045, aktiv 40.736). Fregatten mit 40 % Minen 118.919 Punkte.

- 2026-12-11: **Verworfen** (User). Mit dem dynamischen Gebäudemix aus Phase 79 bremst Titanium die Terraner-KI kaum noch: Variante A senkt sie nur von 164.115 auf 151.270 Punkte (1,8-Fache der zweitstärksten KI-Rasse), als Spielerrasse liegen die Terraner im Mittelfeld. Der Ausreißer kommt nicht von den Schiffskosten; Messungen in [Phase 79](phase-079-ai-dynamic-economy.md). Der Patrouillenjäger bleibt bei 600 Cr.

## Offene Punkte
- **Terraner-KI weiter beim 1,8- bis 1,9-Fachen** der zweitstärksten KI-Rasse: wird kaum angegriffen (Verteidigung je Quadrant, `attackMargin` der Angreifer). Bei Bedarf eigene Untersuchung über die Angriffsschwelle der KI, nicht über die Schiffskosten.
- **„Schildkröte“ für alle Rassen?** Fast jede Rasse hat ein billiges reines Verteidigungsschiff mit ähnlich viel oder mehr Verteidigung je Credit (Lumen 71 je 1.000 Cr, Sylphen 67, Pyrarch 67 und nur Credits). Nicht Teil dieser Phase; bei Bedarf für alle Rassen messen und als Backlog-Punkt aufnehmen.
- Reicht der Jäger allein? Korund (Bohrschneider 50 A / 33 V je 1.000 Credits) und Kollektiv (Wachdrohne) werden ebenfalls selten angegriffen, wachsen aber nicht ausreißerhaft; nach der Simulation beobachten.
- Nach dem Season-Start mit der Rassen-Auswertung der Live-Runde vergleichen (Backlog B).
