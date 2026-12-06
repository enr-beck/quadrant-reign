# Phase 32: Rassen, Schiffe und Boni überarbeiten

> Übersicht: [plan.md](plan.md) · Stand: ✅ abgeschlossen (0.32.0, noch nicht committet)

## Ziel & Scope
Wunsch des Users vom 2026-12-06: Rassen, ihre Schiffe und Boni überarbeiten. Vorlage ist eine alte Spieldokumentation (lokal in `planning/reference/`, per `.gitignore` nicht im Repo). **Schiffswerte, Schiffskosten und Rassenboni werden genau übernommen; Namen von Rassen und Schiffe sowie alle Texte sind eigene.**

**In dieser Phase:**
- 10 Rassen statt 6: die bisherigen 6 bekommen die Werte je einer Rasse der Vorlage, 4 Rassen kommen neu dazu.
- Je Rasse 4 Kampfschiffe und 1–2 Spionageschiffe mit den Werten und Kosten der Vorlage.
- Neue Bonusarten: kürzere Bauzeiten (Einrichtungen/Quadranten, Schiffe), kürzere Flugzeit, Recycling, mehr gegnerische Verluste, mehr Beute beim Diebstahl, höhere Verluste fremder Spione.
- Angriffe dauern 20 Ticks je Richtung statt 3.
- Neue Namen für alles, was mit der Vorlage übereinstimmt („Eloniden“, „Zerstörer“, „Schattenläufer“) und für Schiffe, deren Name nicht mehr zur Rolle passt.

**Nicht in dieser Phase:** Boni, für die uns Mechaniken fehlen (siehe unten, kommen ins Brainstorming), neue Gebäude und Forschung aus der Vorlage (eigene Phase).

## Entscheidungen (mit dem User abgestimmt am 2026-12-06)
- **Werte, Kosten und Rassenboni genau wie in der Vorlage**, nur Namen anders.
- **Alle 10 Rassen.** Zuordnung: Terraner ← Menschen, Drakoniden ← Drakonier, Nyxari (früher „Eloniden“) ← Eloniden, Tech-Kollektiv ← Space Imps, Korund-Clans ← Titanen, Lumen-Orden ← Talaxianer; neu: Kengari, Xerx, Valkyrianer, Shadows (je mit eigenem Namen).
- **Boni ohne passende Mechanik vorerst weglassen:** Schiffs-Geburten (Space Imps), günstigere Gebäude-Upgrades und General (Talaxianer), getarnte Angriffe und Vernichten gespeicherter Spionageaktionen (Shadows). Sie kommen ins Brainstorming.
- **Flugzeit 20 Ticks** je Richtung.
- **Gebäude und Forschung** aus der Vorlage später in einer eigenen Phase.
- **Neue IDs, neues Spiel:** Die internen IDs dürfen sich ändern; alte Spielstände werden verworfen und eine neue Partie gestartet (User am 2026-12-06).

## Umsetzung

### Technische Regeln
- **Neue IDs:** Rassen- und Schiffs-IDs sind neu (z. B. `nyxari`, `terranEscortFrigate`). `STATE_VERSION` 10 → 11, `PROTOCOL_VERSION` 11 → 12. `migrateState` hebt keine älteren Stände mehr an: Der Server legt einen alten Spielstand beiseite und startet neu, der Browser meldet einen alten lokalen Stand als inkompatibel.
- **Spionage:** Auf Missionen geht das Spionageschiff mit dem höchsten Spionageangriff der Rasse (Agent); das andere bleibt daheim. Die Spionageabwehr zählt wie bisher alle Schiffe daheim. Die Aktion `SPY` bleibt (Anzahl Agenten).
- **Bauzeit** aller Schiffe 20 Ticks, abzüglich Rassenbonus und Modulare Werften (mind. 1). Einrichtungen und Quadrantenkäufe 20 Ticks abzüglich Rassenbonus (mind. 1).
- **Flugzeit** `FLEET_TRAVEL_TICKS` 3 → 20 je Richtung, abzüglich Rassenbonus. Hyperraumantrieb −2 Ticks je Stufe statt −1 (höchstens −4). Mindestens 1 Tick.
- **Laufende Partien** werden nicht übernommen (s. o.).

### Neue Bonusarten (in `RaceModifiers`)
| Bonus | Wirkung |
|---|---|
| `buildingTicks` | −N Ticks für Einrichtungen und Quadrantenkäufe |
| `shipTicks` | −N Ticks für Schiffe |
| `travelTicks` | −N Ticks Flugzeit je Richtung |
| `recycling` | Anteil des Werts aller im Kampf zerstörten Schiffe (eigene und fremde) als Credits; Wert = Credits + Titanium × Grundkurs des Markts |
| `enemyLosses` | Verlustrate des Gegners im Kampf × (1 + Wert), höchstens 100 % |
| `theftAmount` | Beute beim Diebstahl × (1 + Wert), auch die Obergrenzen je Agent |
| `enemySpyLosses` | Verluste fremder Spione bei misslungenen Missionen gegen diese Rasse × (1 + Wert) |

### Rassen (Boni wie in der Vorlage)
| Rasse (Anzeigename) | ID | Vorlage | Boni |
|---|---|---|---|
| Terraner | `terran` | Menschen | Verteidigung +15 %, Quadrantenkosten −15 %, Einrichtungen/Quadranten −5 Ticks, Schiffskapazität +15 %, Recycling 15 % |
| Drakoniden | `drakonid` | Drakonier | Angriff +35 %, Verteidigung +10 %, Kampfverluste −30 %, Flugzeit −10 Ticks, Eroberung +20 % |
| **Nyxari** (bisher Eloniden) | `elonid` | Eloniden | Spionageverluste −50 %, +1 Spionageaktion, Diebstahl +50 %, Quadrantenkosten −20 % |
| Tech-Kollektiv | `collective` | Space Imps | Kampfschiffe −15 %, Quadrantenkosten −10 %, Einrichtungskosten −15 %, Schiffskapazität +70 % (Geburten fehlen) |
| Korund-Clans | `korund` | Titanen | Angriff +50 %, Kampfverluste −40 %, Schiffe −5 Ticks, Forschungsdauer −25 % |
| Lumen-Orden | `lumen` | Talaxianer | Forschungskosten −25 %, Einrichtungskosten −50 %, Forschungsdauer −25 % (Upgrades, General fehlen) |
| **Sylphen** (neu) | `sylph` | Kengari | Flugzeit −5 Ticks, +1 Spionageaktion, Einrichtungen/Quadranten −10 Ticks, Schiffe −9 Ticks |
| **Chitari** (neu) | `chitari` | Xerx | Kampfverluste −60 %, Eroberung +40 %, Schiffskapazität +10 % |
| **Pyrarchen** (neu) | `pyrarch` | Valkyrianer | Angriff +20 %, Flugzeit −5 Ticks, gegnerische Verluste +30 %, Schiffskapazität +10 % |
| **Umbriten** (neu) | `umbrite` | Shadows | Flugzeit −8 Ticks, Spionageabwehr +50 %, fremde Spionageverluste +50 % (getarnte Angriffe u. a. fehlen) |

Die bisherigen Boni (z. B. Credits- oder Titanium-Produktion) entfallen, wo die Vorlage sie nicht hat. Die bisherigen Nachteile (Korund, Lumen) entfallen ebenfalls.

### Schiffe (Werte und Kosten wie in der Vorlage)
Kampfschiffe: Angriff / Verteidigung · Credits / Titanium. Spionageschiffe: Spionageangriff / Spionageabwehr. **A** = Agent (geht auf Missionen).

| Rasse | ID | Name (DE / EN) | Werte | Kosten |
|---|---|---|---|---|
| Terraner | `terranPatrolFighter` | Patrouillenjäger / Patrol Fighter | 2/2 | 600 / 0 |
| | `terranFrigate` | Geleitfregatte / Escort Frigate | 0/3 | 40 / 140 |
| | `terranDestroyer` | Linienkreuzer / Line Cruiser | 5/6 | 3.485 / 272 |
| | `terranBattlecruiser` | Schlachtkreuzer / Battlecruiser | 10/10 | 7.480 / 1.062 |
| | `terranShadowRunner` | Nachtfalke / Nightjar (A) | 2/1 | 400 / 125 |
| | `terranSignalWarden` (neu) | Signalwacht / Signal Warden | 1/2 | 600 / 75 |
| Drakoniden | `drakonidClawFighter` | Klauenjäger / Claw Fighter | 4/0 | 600 / 270 |
| | `drakonidScaleFrigate` | Schuppenfregatte / Scale Frigate | 0/3 | 200 / 150 |
| | `drakonidFlameCruiser` | Flammenkreuzer / Flame Cruiser | 6/4 | 2.000 / 560 |
| | `drakonidWyrmDreadnought` | Lindwurm-Schlachtschiff / Wyrm Dreadnought | 10/8 | 4.720 / 1.344 |
| | `drakonidMistStalker` | Nebelpirscher / Mist Stalker (A) | 2/0 | 500 / 25 |
| | `drakonidHoardWard` (neu) | Hortwache / Hoard Ward | 1/2 | 0 / 225 |
| Nyxari | `elonidLightGlider` | Lichtgleiter / Light Glider | 2/2 | 600 / 40 |
| | `elonidPrismFrigate` | Prismafregatte / Prism Frigate | 0/3 | 280 / 80 |
| | `elonidSpectralCruiser` | Spektralkreuzer / Spectral Cruiser | 4/6 | 2.080 / 560 |
| | `elonidStarArk` | Sternenarche / Star Ark | 7/7 | 3.360 / 1.320 |
| | `elonidWhisperScout` | Flüsterkundschafter / Whisper Scout (A) | 4/0 | 400 / 200 |
| | `elonidVeilKeeper` (neu) | Schleierwahrer / Veil Keeper | 2/2 | 1.000 / 0 |
| Tech-Kollektiv | `collectiveDrone` | Sprengdrohne / Blast Drone | 3/0 | 1.000 / 30 |
| | `collectiveSwarmFighter` | Schutzdrohne / Guard Drone | 0/1 | 0 / 30 |
| | `collectiveMonolith` | Monolith / Monolith | 4/3 | 375 / 450 |
| | `collectiveConstructColossus` | Konstrukt-Koloss / Construct Colossus | 6/5 | 2.700 / 900 |
| | `collectiveProbeNode` | Sondenknoten / Probe Node (A) | 2/1 | 0 / 200 |
| | `collectiveCloakNode` (neu) | Tarnknoten / Cloak Node | 1/2 | 800 / 0 |
| Korund-Clans | `korundDrillCutter` | Bohrkutter / Drill Cutter | 2/2 | 0 / 200 |
| | `korundBastionFrigate` | Bollwerk-Fregatte / Bastion Frigate | 0/4 | 0 / 270 |
| | `korundCrystalCruiser` | Kristallkreuzer / Crystal Cruiser | 4/6 | 0 / 960 |
| | `korundMountainFortress` | Bergfestung / Mountain Fortress | 8/10 | 0 / 2.560 |
| | `korundTremorProbe` | Bebensonde / Tremor Probe (A) | 1/3 | 0 / 450 |
| Lumen-Orden | `lumenLightSeeker` | Lichtsucher / Light Seeker | 4/0 | 900 / 0 |
| | `lumenArchivistFrigate` | Archivar-Fregatte / Archivist Frigate | 0/3 | 0 / 140 |
| | `lumenRefractorCruiser` | Refraktor-Kreuzer / Refractor Cruiser | 6/5 | 0 / 850 |
| | `lumenLightCathedral` | Lichtkathedrale / Light Cathedral | 8/10 | 3.876 / 1.751 |
| | `lumenGlimmerProbe` | Glimmersonde / Glimmer Probe (A) | 2/2 | 1.200 / 100 |
| Sylphen | `sylphGustFighter` | Böenjäger / Gust Fighter | 3/0 | 0 / 120 |
| | `sylphWindShield` | Windschild / Wind Shield | 0/3 | 0 / 150 |
| | `sylphCycloneFrigate` | Zyklonfregatte / Cyclone Frigate | 5/5 | 0 / 935 |
| | `sylphHurricaneDreadnought` | Orkan-Schlachtschiff / Hurricane Dreadnought | 9/9 | 0 / 2.465 |
| | `sylphWhisperwing` | Wisperschwinge / Whisperwing (A) | 3/1 | 800 / 150 |
| | `sylphCalmWarden` | Stillwacht / Calm Warden | 0/3 | 150 / 300 |
| Chitari | `chitariCarapaceDrone` | Panzerling / Carapace Drone | 1/3 | 100 / 200 |
| | `chitariBladewing` | Klingenflügler / Bladewing | 4/0 | 400 / 160 |
| | `chitariBroodCruiser` | Brutkreuzer / Brood Cruiser | 6/5 | 4.880 / 0 |
| | `chitariHiveQueen` | Schwarmkönigin / Hive Queen | 10/9 | 4.920 / 1.728 |
| | `chitariFeeler` | Fühler / Feeler (A) | 2/0 | 300 / 50 |
| | `chitariNestGuard` | Nestwache / Nest Guard | 0/2 | 200 / 100 |
| Pyrarchen | `pyrarchHeatShield` | Hitzeschild / Heat Shield | 0/2 | 300 / 0 |
| | `pyrarchSparkFighter` | Funkenjäger / Spark Fighter | 4/0 | 400 / 150 |
| | `pyrarchEmberBreaker` | Glutbrecher / Ember Breaker | 3/7 | 1.575 / 825 |
| | `pyrarchFireColossus` | Feuerkoloss / Fire Colossus | 12/6 | 4.640 / 1.000 |
| | `pyrarchSmoketongue` | Rauchzunge / Smoketongue (A) | 2/0 | 660 / 0 |
| | `pyrarchAshWatch` | Aschewacht / Ash Watch | 0/3 | 0 / 330 |
| Umbriten | `umbriteDuskBlade` | Dämmerklinge / Dusk Blade | 3/1 | 650 / 80 |
| | `umbriteTwilightScreen` | Zwielichtschirm / Twilight Screen | 0/3 | 500 / 50 |
| | `umbriteNightReaver` | Nachtreißer / Night Reaver | 7/3 | 1.050 / 412 |
| | `umbriteDarkThrone` | Finsterthron / Dark Throne | 10/8 | 0 / 1.955 |
| | `umbriteListener` | Lauscher / Listener (A) | 2/0 | 800 / 40 |
| | `umbriteMirage` | Trugbild / Mirage | 0/3 | 150 / 500 |

### Weiteres je neuer Rasse
- Rassenfarbe in allen Themes (`themes.ts`), Namen und Beschreibung (DE/EN), 5 KI-Imperiumsnamen, KI-Profil.
- KI-Imperiumsname „Elonis Umbra“ ist durch „Nyxara Prime“ ersetzt.

## Arbeitspakete
- [x] AP1 – game-core: neue Rassen und Schiffe, neue Bonusarten (Bau, Flug, Kampf, Recycling, Spionage), Agent je Rasse, Flugzeit, alte Stände verwerfen, Tests
- [x] AP2 – KI: Profile und Namen der neuen Rassen, Schiffswahl mit den neuen Werten; Simulationstests
- [x] AP3 – Web: Namen, Beschreibungen, Farben, Bonus-Texte, Hilfe, Rassenwahl (10 Rassen, auch auf dem Smartphone), Spielanleitung (`npm run docs`)
- [x] AP4 – Browser-Tests (Desktop + Smartphone), Screenshots
- [x] AP5 – Version 0.32.0, CHANGELOG, Neuigkeiten, Plan

## Statuslog
| Datum | Schritt | Typecheck | Tests |
|---|---|---|---|
| 2026-12-06 | AP1–AP5: Rassen, Schiffe, Boni, KI, Web, Hilfe, Spielanleitung, Version 0.32.0 | ✅ | ✅ game-core 379, server 119, web 184, e2e 109 (Desktop + Smartphone), Build ✅ |

## Implementierungsnotizen
- **KI:** baut zuerst Angriffsschiffe bis zum Profilziel, dann Verteidiger (Schiffe mit Angriff 0 bleiben daheim). Fehler behoben: Schiffe, die nur Titanium kosten (Korund), galten als „0 bezahlbar“ – die Korund-KI baute gar keine Schiffe.
- **KI-Wachstum:** Mit den neuen Werten wuchs die Gruppe Terraner/Drakoniden/Nyxari/Kollektiv nur knapp auf das Vierfache (Ø 184–226 Quadranten je Seed). Angepasst (nur KI, keine Rassenwerte): `AI_ANNEX_FREE_SHARE` 0,15 → 0,2, Drakoniden-Profil Flottenziel 20 → 16 und Schiffsbudget 0,6 → 0,5. Danach Ø 205–240 über sechs Seeds und alle drei Rassengruppen.
- **Beobachtung Balancing:** In der KI-Simulation wachsen die Angriffsrassen (Drakoniden, Korund, Chitari, Pyrarchen) aus eigener Kraft am langsamsten (≈ 135–195 Quadranten nach 300 Ticks), Lumen und Terraner am schnellsten (≈ 270–330).
- **Kampfbericht:** `attackerRecycled`/`defenderRecycled` nur, wenn > 0; die Berichtsansicht zeigt sie als eigene Zeilen.
- **Spionage-Formular:** nennt hinter der Zahl verfügbarer Spione den Agenten, z. B. „von 12 (Nachtfalke)“.
- **Geplante Boni:** Boni der Vorlage ohne Mechanik stehen als „geplant“ in Rassenwahl, Hilfe und Spielanleitung (Wunsch des Users nach dem Abschluss). Texte nur in `raceGuide.plannedBonuses` (de/en), keine Werte in game-core: Kollektiv (Schiffsbrut 3 % der Quadranten), Lumen (Ausbaustufen −10 %, Beförderung des Flottenkommandanten −10 %), Umbriten (50 % der angesparten Spionageaktionen vernichten, 80 % getarnte Angriffe ohne eigene Verluste).
- **Rassenwahl:** höchstens zwei Spalten (10 Rassen als 5 × 2); Nachteile gibt es derzeit bei keiner Rasse, die Markierung bleibt im Code.

## Offene Punkte
- Balancing nach der KI-Simulation prüfen (Werte bleiben vorerst wie in der Vorlage; Grundverteidigung je Quadrant ggf. anpassen).
- Fehlende Sonderboni ins Brainstorming (Backlog J).
