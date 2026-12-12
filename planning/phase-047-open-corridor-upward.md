# Phase 47: Größenkorridor nach oben öffnen

> Übersicht: [plan.md](plan.md) · Stand: ✅ umgesetzt 2026-12-08 (Version 0.47.0, veröffentlicht 2026-12-08 zusammen mit dem schnelleren E2E-Workflow) (Backlog N „Angriffsschutz nur nach unten“, Q „Uneinholbares Imperium / Korridor nach oben“, P „Größenkorridor erklären und Spielende“)

## Ausgangslage
Angriffe und Spionage sind nur auf Imperien mit 50–200 % der eigenen Punkte erlaubt (`SIZE_CORRIDOR_MIN`/`SIZE_CORRIDOR_MAX`,
`checkTarget` in `protection.ts`). Wer weit vorne liegt, ist damit für alle anderen unerreichbar und kann sich, z. B.
defensiv gespielt, uneinholbar absetzen (live bestätigt im Chat am 2026-12-08). Das Racherecht hebt den Korridor nur
für den Gegenschlag des Opfers auf.

Bisher schützte die Obergrenze auch den Kleinen vor dem Gegenschlag des Großen. Diese Aufgabe übernimmt seit Phase 46
der Größenschutz: Ist der Angreifer größer, verliert der Verteidiger nur (1/r)² seiner Schiffs- und Quadrantenverluste.

Offenes Risiko: Ein Sieger erobert immer `CONQUEST_RATE` = 10 % der Quadranten des Verteidigers (`getConquestCount` in
`combat.ts`), ohne Bezug zur eigenen Größe. Gewinnt ein Imperium mit 200 Quadranten gegen eines mit 10.000, bekommt es
1.000 Quadranten. Am stärksten betroffen wären Aufbau-Imperien mit vielen Quadranten und wenig Flotte.

## Messung (Simulation, 2026-12-08)
Vorübergehender Eingriff in `protection.ts`/`combat.ts`, nicht committet. 20 KI, je 2 passive und 2 friedlich-aktive
Spieler, 5 Seeds × 3.000 Ticks (`runSimulation`). „Nach oben“ = Verteidiger hat beim Kampf mehr als das Doppelte der
Punkte des Angreifers (heute nur über das Racherecht bzw. Punkteänderungen während des Flugs möglich).

| Variante | Angriffe | Erfolg | nach oben (Erfolg) | Ø erobert nach oben | größtes Verhältnis | KI-Quadranten kleinstes/Median/größtes | Gini | Spitze/Zweiter | friedlich: 1. Angriff |
|---|---|---|---|---|---|---|---|---|---|
| heute | 26.489 | 68 % | 159 (36 %) | 227 | 2,5 | 3.138 / 8.404 / 16.796 | 0,32 | 1,28 | Tick 2.243 |
| offen, ohne Kappung | 26.862 | 68 % | 181 (41 %) | 212 | 3,4 | 3.433 / 8.115 / 16.405 | 0,31 | 1,29 | Tick 1.566 |
| offen, Kappung 25 % | 26.732 | 68 % | 176 (44 %) | 191 | 2,7 | 3.176 / 8.401 / 15.059 | 0,31 | 1,34 | nie |
| offen, Kappung 50 % | identisch mit „ohne Kappung“ (greift erst ab 5-facher Größe) | | | | | | | | |

Befunde:
- Die Öffnung ist in der KI-Welt praktisch neutral (+ ~20 Angriffe nach oben auf ~26.700). Die KI greift nur an, wenn
  ihre Flotte die Verteidigung des Ziels um `attackMargin` übertrifft (`aiAttack`), trifft nach oben also nur schwach
  verteidigte Große. Passive Spieler bleiben unberührt (49 Quadranten), friedliche Aufbauspieler werden nicht nach oben angegriffen.
- Die KI-Welt bildet den Live-Fall nicht ab: Die Spitze ist nur ~1,3-mal so groß wie der Zweite, größtes Verhältnis
  bei einem Kampf 3,4. Einen uneinholbaren Spitzenreiter (Live-Chat) gibt es in der Simulation nicht.
- Die Kappung greift erst, wenn der Verteidiger mehr als das 2,5-fache (25 %) bzw. 5-fache (50 %) der Quadranten hat, also
  fast nur bei Angriffen nach oben und Gegenschlägen. Sie ändert die Kennzahlen kaum; 50 % wirkt gar nicht.
- Die Kappungsfrage ist damit eine Regelentscheidung, keine Messfrage: Ohne Kappung bekäme ein Sieger mit 200 Quadranten
  gegen 10.000 auf einen Schlag 1.000 (×6), mit 25 % höchstens 50.

## Ziel & Scope
- Obergrenze des Korridors entfällt: Jeder darf größere Imperien angreifen und ausspionieren („Angriffsschutz nur nach unten“).
- Untergrenze 50 % bleibt (Schutz vor dem Abfarmen Kleinerer).
- Per Simulation entscheiden, ob die Eroberung relativ zur Angreifergröße gekappt wird, und ggf. umsetzen.
- Galaxie (Abschnitt „Derzeit nicht erreichbar“, Korridor-Hinweis und Info-Text), Hilfe, Kampfrechner und `docs/gameplay*.md` anpassen.
- **Nicht** im Scope: Spielende bzw. Seasons (Backlog P/Q), eigene KI-Zielwahl nach Größenschutz (nur falls die Simulation es erzwingt), Änderung des Racherechts (bleibt, hebt weiterhin die Untergrenze für den Gegenschlag auf).

## Entscheidungen
- **Obergrenze** (User, 2026-12-08): ganz streichen statt nur ausweiten (z. B. ×5). Niemand soll sich über Punkte in eine sichere Zone bringen.
- **Spionage** (User, 2026-12-08): wird wie Angriffe geöffnet; ohne Aufklärung wäre ein Angriff nach oben ein Blindflug. Gemeinsame Prüfung `checkTarget`.
- **KI** (User, 2026-12-08): nutzt die neue Regel automatisch über `checkCanAttack`/`checkCanSpy`; per Simulation prüfen, ob sie sinnlos nach oben angreift. Nur dann nachsteuern.
- **Kappung der Eroberung** (User, 2026-12-08, nach Simulation): vorerst **100 %** der eigenen Quadranten des Angreifers (`CONQUEST_MAX_SHARE_OF_OWN = 1`). Greift ohne Rassenbonus erst gegen ein mehr als zehnmal so großes Ziel (Drakoniden 8,3×, Chitari 7,1×; bei gelbem/rotem Ziel das 2- bzw. 4-fache davon). Verhindert nur den Extremfall (×6 durch einen Sieg); ein Sieg gegen die Spitze lohnt sich weiter voll.
- **Umsetzung der Obergrenze** (User, 2026-12-08): `SIZE_CORRIDOR_MAX` bleibt als Konstante mit `Infinity`. Die Oberfläche prüft `Number.isFinite` und zeigt bei offenem Korridor „erreichbar: ab …“ und eigene Texte (`corridorRangeOpen`, `corridorNoteOpen`, `corridorInfoOpen`, Hilfe mit leerem `corridorMax`); ein endlicher Wert stellt die alte Darstellung wieder her. `TARGET_TOO_LARGE` bleibt als Grund bestehen.
- **Version:** Minor 0.47.0, weil Spielregel auf dem Server betroffen; Protokollversion bleibt voraussichtlich (keine neue Nachricht/Aktion; prüfen, falls ein Grund wegfällt).

## Arbeitspakete
- [x] Simulation (vorübergehender Eingriff, nicht committet, wie Phase 46): heute / Obergrenze offen ohne Kappung / offen + Kappung 25 % / offen + Kappung 50 %; je 20 KI, 2 passive und 2 friedlich-aktive Spieler, 5 Seeds × 3.000 Ticks. Kennzahlen: Angriffe, Erfolg, Angriffe nach oben und deren Erfolg, KI-Quadranten kleinstes/Median/größtes, Gini, passive Spieler, Größe des Spitzenreiters
- [x] Variante mit dem User festlegen und hier eintragen
- [x] game-core: Obergrenze in `getScoreCorridor`/`checkScoreCorridor` entfernen, ggf. Kappung in `getConquestCount` (+ Konstante in `constants.ts`)
- [x] Unit-Tests: Angriff und Spionage auf deutlich größere Ziele erlaubt; Untergrenze, Anfängerschutz und Cooldown gelten weiter; Racherecht unverändert; Kappung der Eroberung (falls gewählt); KI-Zielwahl ohne Fehler
- [x] Web: Galaxie (Erreichbar-Liste, Punktebereich „ab …“, Info-Text), Kampfrechner, Hilfe; Texte in `de.ts`/`en.ts`
- [x] Hilfe und `docs/gameplay*.md` (`npm run docs`)
- [x] Browser-Test Galaxie Desktop und Smartphone (`mobile.spec.ts`), Screenshots prüfen
- [x] Version 0.47.0, CHANGELOG, Neuigkeiten (`/release`)

## Statuslog
- 2026-12-08: Phase angelegt; Entscheidungen zu Obergrenze, Spionage und KI vom User getroffen, Kappung offen bis zur Simulation.
- 2026-12-08: Simulation 4 Varianten × 5 Seeds × 3.000 Ticks (siehe Messung); Öffnung neutral, Kappung 50 % wirkungslos, 25 % greift selten. Eingriff zurückgenommen.
- 2026-12-08: Kappung 100 % und `Infinity` vom User entschieden. Umgesetzt: `SIZE_CORRIDOR_MAX = Infinity`, `CONQUEST_MAX_SHARE_OF_OWN = 1` in `getConquestCount` (wirkt auch im Kampfrechner); Galaxie, Hilfe, Doku, Neuigkeiten. Tests angepasst: Racherecht-Tests (Unit, Render, E2E-Fixture `attackedSession`) nutzen jetzt einen zu kleinen statt zu großen Angreifer; neue Tests für offenen Korridor und Eroberungsgrenze. Typecheck ✅, Unit-Tests ✅ 507 + 172 + 241, Web-Build ✅, E2E ✅ chromium (revenge, „Spionage, Angriff und Kampfbericht“, „Info-Knöpfe“) sowie mobile/iphone (Galaxie mit Racherecht, Info-Knöpfe), Screenshot Info-Text geprüft. Version 0.47.0.

## Offene Punkte
- Nach dem nächsten Live-Match auswerten: Wird die Spitze angegriffen, greift die Eroberungsgrenze (100 %) je, Rückmeldungen der Spieler. Ggf. 50 % oder 25 %.
- Spielende bzw. Seasons bleiben im Backlog (P/Q).
