# Phase 143: KI-Aufbauphase im Anfängerschutz

> Übersicht: [plan.md](plan.md) · Stand: ✅ umgesetzt 2026-12-16 (in offene Version 0.103.0 eingearbeitet; User nach Season-Start: „Pseudonormalo ist schon wieder weit voraus bei den Quadranten“)

## Ausgangslage
Die KI forschte, baute vom ersten Tick an ihren breiten Endspiel-Mix (nur ~17–24 % Raumhäfen) und Schiffe und annektierte erst, wenn ihre Flotte `AI_ANNEX_MIN_FLEET_SHARE` (50 %) des Flottenziels erreichte. Im Anfängerschutz (`NEWBIE_PROTECTION_TICKS` = 96) kann sie aber niemand angreifen; die KI kannte ihren Schutz nicht. Simulation vorher: 50 Quadranten bis etwa Tick 50, 65 bei Tick 100, 175 bei Tick 300, 741 bei Tick 600. Menschen wie Pseudonormalo bauen in dieser Zeit fast nur Raumhäfen und Quadranten.

## Ziel & Scope
Ablauf nach Vorgabe des Users (2026-12-16):
1. Keine Forschung im Schutz starten.
2. Jeden Tick Raumhäfen bauen, wenn Platz ist.
3. Ohne freien Platz Quadranten kaufen.
4. Planen, welche Flotte man nach dem Schutz haben will (günstige Schiffe).
5. Daraus Titanium/Credits berechnen.
6. Anhand der Bauzeiten berechnen, wann Titanium-Minen und Konstruktionshallen gebaut werden müssen, damit sie beim Flottenbau fertig sind; dafür ansparen. Fehlendes Titanium dürfen alle Rassen mit Credits zukaufen (User: z. B. Korund, deren Schiffe nur Titanium kosten).
7. Bei Tick 96 − Schiffsbauzeit die Schiffe bauen.

**Nicht** im Scope: Abriss überzähliger Raumhäfen nach dem Schutz, Änderungen an der Schutzregel selbst.

## Entscheidungen
- **Flottenplan** (`aiProtectionPlan`): Angriffs- und Verteidigungskraft je `AI_PROTECTION_FLEET_SHARE` (= `AI_ANNEX_MIN_FLEET_SHARE`, 0,5) × `fleetPowerPerQuadrant` × Quadranten inkl. laufender Käufe – genau so viel, wie `aiAnnex` nach dem Schutz zum Weiterwachsen braucht. Erst das günstigste Angriffsschiff (Kraft je Kosten, Titanium zum Kurs), seine Verteidigung zählt mit, den Rest das günstigste Verteidigungsschiff; Spionageschiffe nach `spiesPerQuadrant`; keine Spezialschiffe (brauchen eine im Schutz unerreichbare Stufe-3-Forschung).
- **Konstruktionshallen** bis zur Wirkungsgrenze, wenn ihr Rabatt auf diese Flotte mindestens ihre Baukosten spart (`AI_PROTECTION_HALL_MIN_GAIN` = 1; mit 2 lohnten sie sich bei Terranern nie). Der Plan rechnet dann mit dem Rabatt; beim Bestellen zählen die tatsächlichen Kosten (`costNow`).
- **Docks** nach Kapazität der geplanten Flotte.
- **Zeitplan:** Bestellen bei Schutzende − längste Bauzeit der geplanten Schiffe (`aiTicksToShipOrder`; Rasse und `modularShipyards` eingerechnet). Hallen und Docks ab Bauzeit + Kaufzeit eines Quadranten (`getAnnexTicks`) davor, damit Platz für sie rechtzeitig ankommt; Hallen nur, solange sie noch fertig werden.
- **Ansparen** (`aiProtectionGrowthCredits`): Für Raumhäfen und Quadranten nur, was über die Flottenkosten (plus fehlende Hallen, Docks, Minen) hinausgeht, gerechnet mit den Einnahmen bis zum Bestellen.
- **Minen** (`aiProtectionMinesNeeded`): Fehlbetrag an Titanium beim Bestellen (Vorrat über der Rücklage + Förderung, auch der Minen im Bau) geteilt durch die Förderung einer neuen Mine ab ihrer Fertigstellung; keine, wenn sie nicht mehr rechtzeitig fördert. Minen gehen vor Raumhäfen.
- **Titanium zukaufen:** Was Minen nicht decken, kauft die KI vorher per Kaufgesuch mit den Credits für Wachstum; beim Bestellen aus dem Orderbuch bis zum oberen Bandrand, den Rest beim System-Händler. Im Schutz verkauft sie kein Titanium unter dem Bedarf der Flotte.
- **Quadranten:** nur ohne freien Platz, ohne Flottenbedingung, höchstens `AI_PROTECTION_MAX_PENDING_SHARE` × Quadranten laufende Käufe. Gemessen 0,2 / 0,5 / 1 (600 Ticks): 1004 / 1064 / 1086 Quadranten → 1.
- **Nach dem Bestellen** bis Schutzende normale Regeln (Mix, Annexion mit Flottenbedingung), Forschung erst nach dem Schutz; vorzeitiges Schutzende (`END_PROTECTION`) beendet den Ablauf.
- **Verworfene Vorstufe** (gleicher Tag): feste Stufen Aufbau/Vorbereitung/Aufrüsten mit Puffer-Konstanten (Tick 600: 1037 Quadranten, Flotte bei Tick 100 nur 4 %). Der Plan-Ablauf wächst stärker und hat die Flotte zum Schutzende fertig.
- **Version:** in die offene Version 0.103.0 eingearbeitet (Tag `v0.103.0` existiert noch nicht); Spielstand und Protokoll unverändert, betrifft die Server-KI.

## Arbeitspakete
- [x] game-core: `aiProtectionPlan`, `aiTicksToShipOrder`, `aiProtectionGrowthCredits`, `aiProtectionMinesNeeded`, `aiProtectionTitaniumShortfall`, Bauen/Annexion/Schiffe/Titanium-Zukauf im Schutz; Einstieg in `aiResearch`, `spendableAfterResearch`, `aiDemolish`, `aiBuild`, `aiAnnex`, `aiBuildShips`, `aiTrade`; Werte `AI_PROTECTION_*` in `constants/ai.ts`
- [x] Unit-Tests: `test/aiBuildup.test.ts`; bestehende KI- und Markttests für das Verhalten nach dem Schutz mit `protectionOver: true` (Altersprüfung der Marktangebote relativ zum Starttick, Preis-Langlauf prüft das Minimum statt des Endwerts)
- [x] `simulate`: Quadranten Ø je Gruppe im Verlauf (`Qu.`)
- [x] Server-Test Siegbedingung: Sieg nicht mehr tick-genau bei `SEASON_VICTORY_MIN_TICK` erwartet (Führungswechsel durch die neue KI)
- [x] CHANGELOG, Neuigkeiten (de/en) in 0.103.0

## Statuslog
- 2026-12-16: Phase angelegt. Simulation vorher (6 Seeds, 300 Ticks, Abschnitte 25): KI-Quadranten 50/50/58/65 bei Tick 25–100, 175 bei Tick 300; 600 Ticks (4 Seeds): 741.
- 2026-12-16: Vorstufe mit festen Stufen umgesetzt und committet (2513ec9), danach nach Vorgabe des Users auf den Plan-Ablauf umgebaut.
- 2026-12-16: Plan-Ablauf mit Titanium-Zukauf. Simulation (6 Seeds, 300 Ticks): 50/57/104/122 bei Tick 25–100, 397 bei Tick 300; Schiffe bei Tick 100 17 % der Punkte; 600 Ticks: 1116 Quadranten (aktive Simulationsspieler nutzen dieselbe KI: 1004 → 1548). Angriffe auf die KI 2,05 je 100 Ticks (unverändert), kein Verfall. Titanium gehandelt 0,18 → 2,36 Mio. je Seed, Preis am Ende 2,93 → 3,57. Typecheck grün, Unit-Tests 1851/1851.
- 2026-12-16: Veröffentlicht als v0.103.0 (Tag auf b53d73c, Screenshots erneuert; E2E 49881867061 voll grün). Release, Pages, Deploy web und Deploy server grün, /health meldet 0.103.0 (Protokoll 53). Die laufende Season steht bei Tick 140, ihre KIs sind schon aus dem Schutz: Der neue Ablauf greift erst bei neuen KIs bzw. der nächsten Season.

## Offene Punkte
- Live beobachten: Abstand der KI zu Spitzenspielern bei Schutzende und danach; werden KIs direkt nach Schutzende häufiger erobert?
- Nach dem Schutz bleiben viele Raumhäfen; `aiDemolish` gleicht nur Minen/Raumhäfen an. Falls das live auffällt, Umbau in andere Einrichtungen prüfen (Backlog „KI reißt gezielt Gebäude ab“).
- Die Flotte ist auf `AI_PROTECTION_FLEET_SHARE` des Flottenziels ausgelegt; ob mehr Verteidigung zum Schutzende lohnt, per `simulate` und live prüfen.
- **Live-Prüfung 2026-12-19** (Season ab 2026-12-16, Tick 500, 0.107.0, 50 KI + 2 Spieler): Bei Schutzende (Tick 100) haben die KIs 102–171 Quadranten, die Spieler 100 und 77; der Plan greift. Danach häufen sich Angriffe auf einzelne KIs: Eine Nyxari-KI wurde zwischen Tick 115 und 132 33-mal angegriffen. Ab Tick ≈ 225 führt ein Spieler, bei Tick 500 mit dem 1,15-Fachen der besten KI.
