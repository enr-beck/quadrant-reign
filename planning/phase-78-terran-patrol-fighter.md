# Phase 78: Patrouillenjäger der Terraner abschwächen

> Übersicht: [plan.md](plan.md) · Stand: 🚧 in Arbeit (Backlog B „Terraner zu stark?“, Chat; Simulation 2026-12-11; Regeländerung vor dem Season-Start)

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

## Offene Punkte
- Reicht der Jäger allein? Korund (Bohrschneider 50 A / 33 V je 1.000 Credits) und Kollektiv (Wachdrohne) werden ebenfalls selten angegriffen, wachsen aber nicht ausreißerhaft; nach der Simulation beobachten.
- Nach dem Season-Start mit der Rassen-Auswertung der Live-Runde vergleichen (Backlog B).
