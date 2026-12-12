# Konzept: Neuer Rohstoff und rassenspezifische Spezialschiffe

> Übersicht: [plan.md](plan.md) · Backlog A, Thema 4 ([backlog.md](backlog.md)) · Stand: ✅ Konzept entschieden (Enrico, 2026-12-12), noch kein Spielcode. Teil 1 → [Phase 89](phase-089-nexium.md) (0.85.0); Teil 2 → [Phase 92](phase-092-special-ships.md) (0.86.0); Teil 3 → [Phase 93](phase-093-special-ships-part-2.md) mit angepassten Werten (Bergungsträger nur bei Sieg, max. 15 %; Hortplünderer 15 %, Nexium ohne Laderaum; Assimilator max. 5 %; Glutbomber max. 6 je Kampf und Punkte-Schutz; Abfangnetz max. 20 %; User, 2026-12-12).

Rohstoff: **Nexium**. Alle Zahlen sind Startwerte für `npm run simulate`, keine fertigen Balancing-Werte.

## Ausgangslage (Stand 0.84.1)
- Zwei Rohstoffe: Credits (Weltraumhafen 200/Tick) und Titanium (Mine 50/Tick, Marktpreis um 4 Cr). Ein Tick = 30 s.
- Einrichtungen kosten nur Credits, Schiffe Credits und Titanium. Kämpfe erbeuten keine Rohstoffe, nur Quadranten (der Verlierer verliert dabei seine häufigste Einrichtung).
- Diebstahl (Spionage) raubt Credits/Titanium (je Spion höchstens 1.000 Cr bzw. 250 Ti), der Ressourcenbunker schützt 5.000 Cr und 1.500 Ti je Bunker.
- Der Markt ist fest auf Titanium ↔ Credits gebaut (`MARKET_*`, Ereignisse `MARKET_TRADE`/`SYSTEM_TRADE` mit Feld `titanium`).
- Lumen-Orden hat zwei „geplante“ Boni ohne Mechanik (Ausbaustufen, Flottenkommandant) – Nexium und der Leitstern ersetzen sie.

## Entscheidungen (Enrico, 2026-12-12)
| Frage | Entscheidung |
|---|---|
| Variante | **B + C**: Veredlung in der Raffinerie mit Rassenunterschieden; Unterhalt (D) erst später, Förderung (A) verworfen |
| Name | Nexium; Einrichtung **Raffinerie**, Forschung 1 **Nexium-Synthese**, Forschung 2 **Sonderprojekte**, Oberbegriff **Spezialschiffe** |
| Kampfbeute | Nur mit dem Drakoniden-Hortplünderer; sonst wird Nexium ausschließlich per Diebstahl geraubt |
| Forschungsplatz | Sonderprojekte belegt einen der 4 Plätze der Ebene 3 (keine Sonderregel) |
| Startkurs System-Händler | 100 Cr |
| Raffinerie bei Mangel | wandelt anteilig um, so viel vorhanden ist |
| Pausieren | Schalter „Raffinerien pausieren“ |
| Ressourcenbunker | schützt zusätzlich 60 Nexium je Bunker (≈ 6.000 Cr-Wert, wie Titanium) |
| Diebstahl | höchstens 10 Nexium je Spion (≈ 1.000 Cr-Wert, wie die anderen Rohstoffe) |
| Verwendung | Spezialschiffe, Forschungen der Ebene 3 ab Stufe 6, später Ausbaustufen von Einrichtungen |
| Startbestand | immer 0, kein Ausgleich für späte Einsteiger |
| Einführung | sofort, mit Migration des laufenden Spielstands (nicht erst zum Season-Start) |
| Spezialschiffe | je Rasse eines, jeweils die ★-Empfehlung (Tabelle in Teil 2) |

## Teil 1: Der Rohstoff

### Raffinerie (Veredlung)
- Forschung **Nexium-Synthese** (Ebene 2, braucht Tiefenbohrer 3) schaltet die Einrichtung **Raffinerie** frei (Kosten und Bauzeit wie andere Einrichtungen, Startwert 6.000 Cr, 20 Ticks).
- Jede Raffinerie wandelt jeden Tick **50 Ti + 200 Cr → 6 Nexium** um.
  - Rechnung: Einsatz 400 Cr-Wert, dazu entgeht der Raumhafen auf dem Quadranten (200 Cr). 600 Cr / 6 = 100 Cr je Nexium, also genau der Startkurs. Damit lohnt die Raffinerie für eine Rasse ohne Bonus gerade so, mit Bonus deutlich; Rassen mit Malus kaufen lieber zu.
  - (Ursprünglich 5 Nexium; auf 6 angehoben, damit der Startkurs von 100 Cr Einsatz und entgangenen Raumhafen deckt.)
- Fehlen Titanium oder Credits, wandelt sie anteilig um (der knappere Rohstoff bestimmt den Anteil). Der Schalter „Raffinerien pausieren“ hält alle Raffinerien an (eigene Aktion, im Spielstand gespeichert).
- Vorteil: Titanium bekommt eine dauernde Nachfrage, Credits einen Abfluss; der Nexium-Preis hat einen natürlichen Boden.

### Rassenunterschiede (Variante C)
| Rasse | Raffinerie-Ertrag |
|---|---|
| Lumen-Orden | +50 % (ersetzt die beiden geplanten Boni) |
| Korund-Clans | +25 % |
| Drakoniden, Pyrarchen | −25 % |
| alle anderen | ±0 |

Die Spezialschiffe gerade der kriegerischen Rassen brauchen Nexium → Handel lohnt sich. Der Rassenwert kommt in `RACES` und wird per Simulation geprüft.

### Regeln rund um Nexium
| Frage | Regel |
|---|---|
| Raub | Diebstahl höchstens 10 Nexium je Spion (`THEFT_NEXIUM_CAP_PER_SPY`); im Kampf nur mit dem Hortplünderer |
| Ressourcenbunker | schützt zusätzlich 60 Nexium je Bunker |
| Aufklärung | Nexium-Bestand ab der Stufe „erweitert“ sichtbar, Raffinerien wie andere Einrichtungen |
| Markt | zweites Orderbuch Nexium ↔ Credits mit eigenem Durchschnittspreis und Kursgraph; Gebühr, Preisband ±50 %, Laufzeit wie bei Titanium |
| System-Händler | Startkurs 100 Cr, gleiche Regel −50 %/+50 % |
| Punkte | Rohstoffe zählen wie bisher nicht; Spezialschiffe über ihre Schiffspunkte |
| Startbestand | 0, auch für späte Einsteiger |
| Migration | `STATE_VERSION` und Protokollversion erhöhen; bestehende Spieler bekommen Nexium 0, Raffinerie-Pause aus, leeres Nexium-Orderbuch, Händlerkurs 100 Cr |

## Teil 2: Spezialschiffe

### Rahmen
- Forschung **Sonderprojekte** (Ebene 3, braucht Nexium-Synthese 2) schaltet das Schiff der eigenen Rasse frei; belegt einen der 4 Forschungsplätze der Ebene 3.
- Kosten: Credits + Titanium + Nexium (Startwert 2.000 Cr, 500 Ti, 300 Nexium ≈ 34.000 Cr-Wert), Bauzeit 40 Ticks, **5 Kapazität** je Schiff.
- Grenze: höchstens 1 Spezialschiff je 50 Quadranten (mindestens 1), damit die Fähigkeiten nicht explodieren.
- Jede Fähigkeit ist ein Feld an `ShipDef` (z. B. `ability: { kind: 'salvage', ... }`) mit eigener Regel in `game-core` und eigenen Tests; Werte in `constants.ts`.
- Kampfbericht und Werft zeigen die Fähigkeit und ihre Wirkung (eigene Zeile im Bericht).
- KI: je Fähigkeit eine einfache Heuristik (wann bauen, wann mitschicken), Gewichtung in `AI_PROFILES`.

### Gewählte Schiffe (ein Spezialschiff je Rasse)
| Rasse | Schiff | Fähigkeit | Aufwand |
|---|---|---|---|
| Terraner | Bergungsträger | Reparatur nach dem Kampf: bringt je Schiff bis zu 5 zerstörte eigene Kampfschiffe zurück (höchstens 25 % der Verluste) | mittel |
| Drakoniden | Hortplünderer | Plünderung: ein gewonnener Angriff raubt 10 % der ungeschützten Vorräte (auch Nexium), höchstens 10.000 Cr-Wert Laderaum je Schiff (Bunker schützt) | mittel |
| Nyxari | Schattenkurier | Diebstahl mit ihm umgeht 50 % des Bunkers (für alle drei Rohstoffe) | niedrig |
| Tech-Kollektiv | Assimilator | Nach gewonnenem Kampf werden je Assimilator 2,5 % (höchstens 10 %) der zerstörten Gegnerschiffe zu eigenen Sprengdrohnen (bis zur freien Kapazität) | mittel |
| Korund-Clans | Tiefenbohrschiff | Fördert zu Hause selbst 1 Nexium und 20 Titanium je Tick (Produktion ohne Quadrant) | niedrig |
| Lumen-Orden | Leitstern | Flottenkommandant: +2 % Angriff und Verteidigung der Flotte, in der er fliegt (höchstens 1 je 100 Schiffe zählt) | niedrig |
| Sylphen | Sprungkorvette | Halbiert die Flugzeit einer Flotte mit mindestens 1 Korvette je 250 Schiffe | niedrig |
| Chitari | Nestschiff | Vermehrung: alle 10 Ticks 1 Panzerling je Nestschiff (bis zur freien Kapazität) | niedrig |
| Pyrarchen | Glutbomber | Verbrannte Erde: ein gewonnener Angriff zerstört zusätzlich 2 Einrichtungen je Bomber auf nicht eroberten Quadranten | mittel |
| Umbriten | Abfangnetz | Abfangen von Spionage: je Netz +3 % Chance (höchstens 30 %), dass eine feindliche Mission vor der Ausführung abgefangen wird | mittel |

### Kandidaten für ein späteres zweites Schiff
| Rasse | Kandidat | Fähigkeit |
|---|---|---|
| Terraner | Kolonieträger | Expedition: kehrt nicht zurück, erschließt 2–4 Quadranten (Seeded-PRNG) ohne Annexionskosten |
| Terraner | Handelsfrachter | Je Frachter −0,2 Prozentpunkte Marktgebühr und engere Spanne beim System-Händler |
| Drakoniden | Sturmdrache | Erstschlag: zerstört vor dem Kampf einen Anteil der kleinsten gegnerischen Schiffe |
| Nyxari | Spiegelauge | Aufklärung mit ihm erreicht immer die volle Stufe (inkl. Warteschlangen und Forschung) |
| Tech-Kollektiv | Schwarmknoten | Mobiles Dock: +40 Schiffskapazität je Knoten |
| Tech-Kollektiv | Replikatorkern | Verstärkt die Schiffsbrut um +1 Prozentpunkt je Kern (höchstens +3) |
| Korund-Clans | Festungsbrecher | Belagerung: Planetare Bollwerke und Basisverteidigung des Ziels zählen nur halb |
| Lumen-Orden | Observatorium | −2 % Forschungsdauer je Schiff zu Hause (höchstens −20 %) |
| Sylphen | Böenkurier | Spionagemissionen mit ihm brauchen 1 statt 2 Ticks hin und zurück |
| Chitari | Landungsbrut | Eroberte Quadranten behalten ihre Einrichtung |
| Pyrarchen | Flammenwall | In der Verteidigung verliert der Angreifer vor dem Kampf 1 % seiner Schiffe je Flammenwall (höchstens 10 %) |
| Umbriten | Schattenkreuzer | Unsichtbar für fremde Aufklärung (fehlt in Berichten und in der KI-Schätzung) |

### Beispielrechnung (Startwerte, vor der Simulation)
Annahmen: Imperium mit 200 Quadranten → höchstens 4 Spezialschiffe (1 je 50 Quadranten). Ein Spezialschiff kostet 2.000 Cr + 500 Ti + 300 Nexium ≈ 34.000 Cr-Wert (Ti 4 Cr, Nexium 100 Cr), 4 Stück ≈ 136.000 Cr und 20 Kapazität. Flotte rund 1.000 Kampfschiffe, Kampfkraft ≈ 50.000. Sieger verliert ~10 %, Verlierer ~30 % der Schiffe. 1 Tick = 30 s, 120 Ticks = 1 Std.

| Schiff | Wirkung mit 4 Schiffen |
|---|---|
| Bergungsträger | Sieg mit 100 Verlusten → 20 Schiffe zurück (höchstens 25). Bei Linienkreuzern (≈ 4.600 Cr-Wert) ≈ 92.000 Cr je Kampf: nach ≈ 1,5 Kämpfen bezahlt |
| Hortplünderer | Ziel mit 150.000 Cr, 10 Bunkern (50.000 geschützt) → 10 % von 100.000 = 10.000 Cr Beute je Sieg (Laderaum 40.000 reicht); ≈ 14 Siege bis bezahlt, gedacht für Dauerangriffe |
| Schattenkurier | Diebstahl beim selben Ziel: ungeschützt 125.000 statt 100.000 → Beute 9.400 statt 7.500 Cr (+25 %, mit Nyxari-Bonus +50 %) |
| Assimilator | Sieg, Gegner verliert 300 Schiffe → 30 Sprengdrohnen (≈ 34.000 Cr-Wert) je Kampf, nach ≈ 4 Kämpfen bezahlt |
| Tiefenbohrschiff | 4 Nexium + 80 Ti je Tick ≈ 720 Cr/Tick ≈ 86.000 Cr/Std. (≈ 3,6 Minen, ohne Quadrant); bezahlt nach ≈ 190 Ticks (1,6 Std.) |
| Leitstern | Flotte 1.000 Schiffe: 4 zählen (Grenze 10) → +8 % ≈ +4.000 Kampfkraft; kippt knappe Kämpfe (Verhältnis 0,95 → 1,03) |
| Sprungkorvette | deckt 1.000 Schiffe; Flugzeit Sylphen 15 → 8 Ticks, Hin- und Rückflug 30 → 16 Ticks (15 → 8 Min.), also fast doppelt so viele Angriffe pro Stunde |
| Nestschiff | 4 Panzerlinge je 10 Ticks = 48/Std. ≈ 43.000 Cr-Wert/Std., 1.150 Schiffe/Tag (bis zur Kapazität); zum Vergleich: Kollektiv-Schiffsbrut bei 200 Quadranten 6/Tick = 720/Std. |
| Glutbomber | Sieg zerstört zusätzlich 8 Einrichtungen ≈ 30.000 Cr Schaden + 20 Ticks Neubau beim Gegner |
| Abfangnetz | 12 % Abfangchance: von 50 feindlichen Missionen am Tag scheitern 6 zusätzlich (wie eine gescheiterte Mission, mit Spionverlusten und Umbriten-Bonus) |

Auffällig für die Simulation: Tiefenbohrschiff und Nestschiff amortisieren sich ohne Kampf schnell; Hortplünderer am langsamsten.

## Teil 3: Umsetzung in Phasen
1. **Rohstoff:** Nexium im Spielstand mit Migration, Forschung Nexium-Synthese, Raffinerie (anteilige Umwandlung, Pause-Schalter), Rassenwert, Diebstahl/Bunker/Aufklärung, zweites Orderbuch + System-Händler, KI-Wirtschaft (Raffinerie-Anteil wie `AI_MINE_SHARE_*`, Nexium-Handel). Protokollversion und `STATE_VERSION` erhöhen, Migrationstest. Nexium-Kosten für Ebene-3-Forschungen ab Stufe 6.
2. **Spezialschiffe, einfache Fähigkeiten:** Rahmen (Forschung Sonderprojekte, Grenze, `ability`-Feld, Werft, Bericht) + Schattenkurier, Tiefenbohrschiff, Leitstern, Sprungkorvette, Nestschiff.
3. **Spezialschiffe, komplexe Fähigkeiten:** Bergungsträger, Hortplünderer, Assimilator, Glutbomber, Abfangnetz. Danach Balancing per Simulation und `npm run docs`.

Später: Unterhalt (Variante D), Ausbaustufen von Einrichtungen mit Nexium, zweites Spezialschiff je Rasse.
