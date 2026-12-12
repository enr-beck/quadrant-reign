# Konzept: Neuer Rohstoff und rassenspezifische Spezialschiffe

> Übersicht: [plan.md](plan.md) · Backlog A, Thema 4 ([backlog.md](backlog.md)) · Stand: 📝 Konzept zur Auswahl (2026-12-12), noch kein Spielcode. Vorgesehen als Phase 88 (86 = Admin-Label, 87 = Server-Refactoring); weitere Phasen bei der Umsetzung.

Arbeitsname des Rohstoffs: **Nexium** (Alternativen: Aetherit, Quantenkristall, Voidstein). Alle Zahlen sind Startwerte für `npm run simulate`, keine fertigen Balancing-Werte.

## Ausgangslage (Stand 0.81.1)
- Zwei Rohstoffe: Credits (Weltraumhafen 200/Tick) und Titanium (Mine 50/Tick, Marktpreis um 4 Cr). Ein Tick = 30 s.
- Einrichtungen kosten nur Credits, Schiffe Credits und Titanium. Kämpfe erbeuten keine Rohstoffe, nur Quadranten (der Verlierer verliert dabei seine häufigste Einrichtung).
- Diebstahl (Spionage) raubt Credits/Titanium, der Ressourcenbunker schützt einen Sockel.
- Der Markt ist fest auf Titanium ↔ Credits gebaut (`MARKET_*`, Ereignisse `MARKET_TRADE`/`SYSTEM_TRADE` mit Feld `titanium`).
- Lumen-Orden hat zwei „geplante“ Boni ohne Mechanik (Ausbaustufen, Flottenkommandant) – der neue Rohstoff kann sie ersetzen.

## Teil 1: Der Rohstoff – vier Varianten

### Variante A „Förderung“ (einfachster Weg)
- Forschung **Nexium-Extraktion** (Ebene 2, braucht Tiefenbohrung 3) schaltet die Einrichtung **Nexium-Förderturm** frei (6.000 Cr, 20 Ticks).
- Förderung 3,5 Nexium/Tick je Turm (≈ 210 Cr bei Startkurs 60 Cr, also gleichwertig zum Weltraumhafen).
- Vorteil: passt 1:1 zu Mine und Hafen, wenig neue Regeln. Nachteil: nur „noch ein Rohstoff“, belebt den Markt kaum.

### Variante B „Veredlung“ (Idee von Enrico)
- Die Einrichtung **Raffinerie** wandelt jeden Tick Titanium und Credits in Nexium um, z. B. 50 Ti + 200 Cr → 5 Nexium.
- Fehlt der Rohstoff, steht die Raffinerie still (keine Teilproduktion oder anteilig – Entscheidung). Ein Schalter „Raffinerien pausieren“ wäre nützlich.
- Vorteil: Titanium bekommt eine dauernde Nachfrage, Credits einen Abfluss; der Nexium-Preis hat einen natürlichen Boden (Einsatzkosten ≈ 80 Cr je Nexium + belegter Quadrant). Markt wird spürbar lebendiger.
- Nachteil: Spieler mit wenig Titanium müssen zukaufen; die KI muss Zu- und Abfluss planen.

### Variante C „Rassenmonopol“
- Wie A oder B, aber die Rassen fördern unterschiedlich: z. B. Lumen-Orden +50 % (ersetzt die geplanten Boni), Korund-Clans +25 %, Drakoniden und Pyrarchen −25 %.
- Die Spezialschiffe gerade der kriegerischen Rassen brauchen viel Nexium → Handel lohnt sich zwingend.
- Vorteil: stärkster Anreiz zum Handel, gibt dem Lumen-Orden endlich echte Boni. Nachteil: ein weiterer Rassenwert, den die Balance-Simulation prüfen muss.

### Variante D „Unterhalt“ (Zusatz zu A/B/C)
- Spezialschiffe verbrauchen jeden Tick Nexium (z. B. 0,2 je Schiff). Ohne Nexium fallen ihre Sonderfähigkeiten aus, die Schiffe kämpfen normal weiter.
- Vorteil: dauerhafte Nachfrage statt einmaliger Baukosten. Nachteil: mehr Buchhaltung, Kampf mitten in einer Nexium-Flaute fühlt sich unfair an.

**Empfehlung:** B + C, D erst später. Veredlung bindet Titanium und Credits, der Rassenbonus erzeugt Handel, und die Einrichtung ist trotzdem nur eine neue Zeile in `BUILDINGS`.

### Gemeinsame Regeln (für alle Varianten)
| Frage | Vorschlag |
|---|---|
| Wofür gebraucht? | Spezialschiffe (Baukosten), Forschungen ab Stufe 6 der Ebene 3, später evtl. Ausbaustufen von Einrichtungen |
| Raubbar? | Ja, per Diebstahl (`THEFT_NEXIUM_CAP_PER_SPY` ≈ 20). Kämpfe erbeuten weiterhin nichts, außer mit dem Drakoniden-Plünderer (Teil 2) |
| Ressourcenbunker | schützt zusätzlich 150 Nexium je Bunker |
| Aufklärung | Nexium-Bestand ab der Stufe „erweitert“ sichtbar, Raffinerien wie andere Einrichtungen |
| Markt | zweites Orderbuch Nexium ↔ Credits mit eigenem Durchschnittspreis und Kursgraph; Gebühr, Preisband ±50 %, Laufzeit wie bei Titanium |
| System-Händler | Startkurs 60 Cr (Variante B: knapp über den Einsatzkosten), gleiche Regel −50 %/+50 % |
| Punkte | Rohstoffe zählen wie bisher nicht; Spezialschiffe über ihre Schiffspunkte |
| Startbestand | 0; Spieler, die spät einsteigen, bekommen keinen Nexium-Ausgleich (prüfen) |

## Teil 2: Spezialschiffe

### Rahmen
- Forschung **Sonderprojekte** (Ebene 3, braucht Nexium-Extraktion 2) schaltet die Schiffe der eigenen Rasse frei; zählt zu den 4 Forschungsplätzen der Ebene 3 (oder bekommt einen eigenen Platz – Entscheidung).
- Kosten: Credits + Titanium + Nexium (z. B. 2.000 Cr, 500 Ti, 300 Nexium), Bauzeit 40 Ticks, **5 Kapazität** je Schiff.
- Grenze: je Typ höchstens 1 Schiff je 50 Quadranten (mindestens 1), damit die Fähigkeiten nicht explodieren.
- Jede Fähigkeit ist ein Feld an `ShipDef` (z. B. `ability: { kind: 'salvage', ... }`) mit eigener Regel in `game-core` und eigenen Tests; Werte in `constants.ts`.
- Kampfbericht und Werft zeigen die Fähigkeit und ihre Wirkung (eigene Zeile im Bericht).
- KI: je Fähigkeit eine einfache Heuristik (wann bauen, wann mitschicken), Gewichtung in `AI_PROFILES`.

### Vorschläge je Rasse (Enrico, 2026-12-12: zunächst **ein** Spezialschiff je Rasse, ein zweites evtl. später)
Je Rasse 2–3 Kandidaten zur Wahl, ★ = Empfehlung. Die nicht gewählten bleiben Kandidaten für das spätere zweite Schiff.

| Rasse | Kandidat | Fähigkeit | Aufwand |
|---|---|---|---|
| Terraner | ★ Bergungsträger | Reparatur nach dem Kampf: bringt je Schiff bis zu 5 zerstörte eigene Kampfschiffe zurück (höchstens 25 % der Verluste) | mittel |
| Terraner | Kolonieträger | Expedition: kehrt nicht zurück, erschließt 2–4 Quadranten (Seeded-PRNG) ohne Annexionskosten | mittel |
| Terraner | Handelsfrachter | Je Frachter −0,2 Prozentpunkte Marktgebühr und engere Spanne beim System-Händler (belebt den Handel) | niedrig |
| Drakoniden | ★ Hortplünderer | Plünderung: ein gewonnener Angriff raubt 10 % der ungeschützten Vorräte, höchstens 10.000 Cr-Wert Laderaum je Schiff (Bunker schützt) | mittel |
| Drakoniden | Sturmdrache | Erstschlag: zerstört vor dem Kampf einen Anteil der kleinsten gegnerischen Schiffe | hoch |
| Nyxari | ★ Schattenkurier | Diebstahl mit ihm umgeht 50 % des Bunkers und kann Nexium erbeuten | niedrig |
| Nyxari | Spiegelauge | Aufklärung mit ihm erreicht immer die volle Stufe (inkl. Warteschlangen und Forschung) | niedrig |
| Tech-Kollektiv | ★ Assimilator | Nach gewonnenem Kampf werden je Assimilator 2,5 % (höchstens 10 %) der zerstörten Gegnerschiffe zu eigenen Sprengdrohnen (bis zur freien Kapazität) | mittel |
| Tech-Kollektiv | Schwarmknoten | Mobiles Dock: +40 Schiffskapazität je Knoten | niedrig |
| Tech-Kollektiv | Replikatorkern | Verstärkt die Schiffsbrut um +1 Prozentpunkt je Kern (höchstens +3) | niedrig |
| Korund-Clans | ★ Tiefenbohrschiff | Fördert zu Hause selbst 1 Nexium und 20 Titanium je Tick (Produktion ohne Quadrant) | niedrig |
| Korund-Clans | Festungsbrecher | Belagerung: Planetare Bollwerke und Basisverteidigung des Ziels zählen nur halb | mittel |
| Lumen-Orden | ★ Leitstern | Flottenkommandant: +2 % Angriff und Verteidigung der Flotte, in der er fliegt (höchstens 1 je 100 Schiffe zählt) | niedrig |
| Lumen-Orden | Observatorium | −2 % Forschungsdauer je Schiff zu Hause (höchstens −20 %) | niedrig |
| Sylphen | ★ Sprungkorvette | Halbiert die Flugzeit einer Flotte mit mindestens 1 Korvette je 250 Schiffe | niedrig |
| Sylphen | Böenkurier | Spionagemissionen mit ihm brauchen 1 statt 2 Ticks hin und zurück | niedrig |
| Chitari | ★ Nestschiff | Vermehrung: alle 10 Ticks 1 Panzerling je Nestschiff (bis zur freien Kapazität) | niedrig |
| Chitari | Landungsbrut | Eroberte Quadranten behalten ihre Einrichtung | mittel |
| Pyrarchen | ★ Glutbomber | Verbrannte Erde: ein gewonnener Angriff zerstört zusätzlich 2 Einrichtungen je Bomber auf nicht eroberten Quadranten | mittel |
| Pyrarchen | Flammenwall | In der Verteidigung verliert der Angreifer vor dem Kampf 1 % seiner Schiffe je Flammenwall (höchstens 10 %) | mittel |
| Umbriten | ★ Abfangnetz | Abfangen von Spionage: je Netz +3 % Chance (höchstens 30 %), dass eine feindliche Mission vor der Ausführung abgefangen wird | mittel |
| Umbriten | Schattenkreuzer | Unsichtbar für fremde Aufklärung (fehlt in Berichten und in der KI-Schätzung) | niedrig |

### Beispielrechnung (Startwerte, vor der Simulation)
Annahmen: Imperium mit 200 Quadranten → höchstens 4 Spezialschiffe (1 je 50 Quadranten). Ein Spezialschiff kostet 2.000 Cr + 500 Ti + 300 Nexium ≈ 22.000 Cr-Wert (Ti 4 Cr, Nexium 60 Cr), 4 Stück ≈ 88.000 Cr und 20 Kapazität. Flotte rund 1.000 Kampfschiffe, Kampfkraft ≈ 50.000. Sieger verliert ~10 %, Verlierer ~30 % der Schiffe. 1 Tick = 30 s, 120 Ticks = 1 Std.

| Schiff | Wirkung mit 4 Schiffen |
|---|---|
| Bergungsträger | Sieg mit 100 Verlusten → 20 Schiffe zurück (höchstens 25). Bei Linienkreuzern (≈ 4.600 Cr-Wert) ≈ 92.000 Cr je Kampf: nach einem Kampf bezahlt |
| Hortplünderer | Ziel mit 150.000 Cr, 10 Bunkern (50.000 geschützt) → 10 % von 100.000 = 10.000 Cr Beute je Sieg (Laderaum 40.000 reicht); ≈ 9 Siege bis bezahlt, gedacht für Dauerangriffe |
| Schattenkurier | Diebstahl beim selben Ziel: ungeschützt 125.000 statt 100.000 → Beute 9.400 statt 7.500 Cr (+25 %, mit Nyxari-Bonus +50 %) |
| Assimilator | Sieg, Gegner verliert 300 Schiffe → 30 Sprengdrohnen (≈ 34.000 Cr-Wert) je Kampf |
| Tiefenbohrschiff | 4 Nexium + 80 Ti je Tick ≈ 560 Cr/Tick ≈ 67.000 Cr/Std. (≈ 2,8 Minen, ohne Quadrant); bezahlt nach ≈ 160 Ticks (1,3 Std.) |
| Leitstern | Flotte 1.000 Schiffe: 4 zählen (Grenze 10) → +8 % ≈ +4.000 Kampfkraft; kippt knappe Kämpfe (Verhältnis 0,95 → 1,03) |
| Sprungkorvette | deckt 1.000 Schiffe; Flugzeit Sylphen 15 → 8 Ticks, Hin- und Rückflug 30 → 16 Ticks (15 → 8 Min.), also fast doppelt so viele Angriffe pro Stunde |
| Nestschiff | 4 Panzerlinge je 10 Ticks = 48/Std. ≈ 43.000 Cr-Wert/Std., 1.150 Schiffe/Tag (bis zur Kapazität); zum Vergleich: Kollektiv-Schiffsbrut bei 200 Quadranten 6/Tick = 720/Std. |
| Glutbomber | Sieg zerstört zusätzlich 8 Einrichtungen ≈ 30.000 Cr Schaden + 20 Ticks Neubau beim Gegner |
| Abfangnetz | 12 % Abfangchance: von 50 feindlichen Missionen am Tag scheitern 6 zusätzlich (wie eine gescheiterte Mission, mit Spionverlusten und Umbriten-Bonus) |

## Namensvorschläge
| Was | Vorschläge |
|---|---|
| Rohstoff | Nexium, Aetherit, Quantenkristall, Voidstein, Solarit, Kryonit, Prismit, Astralerz |
| Gebäude (Veredlung) | Raffinerie, Veredelungsanlage, Kristallschmiede, Fusionsraffinerie, Transmutator, Verdichter |
| Forschung 1 (schaltet das Gebäude frei) | Materietransmutation, Kristallsynthese, Exotische Materie, Subraum-Veredlung, Nexium-Extraktion |
| Forschung 2 (schaltet die Spezialschiffe frei) | Sonderprojekte, Prototypenbau, Geheimwerften, Meisterwerften, Flaggschiff-Doktrin, Erbe der Ahnen |
| Oberbegriff der Schiffe | Spezialschiffe, Prototypen, Flaggschiffe, Meisterschiffe |

## Teil 3: Umsetzung in Phasen
1. **Rohstoff:** Nexium im Spielstand, Forschung, Einrichtung (Variante wählen), Diebstahl/Bunker/Aufklärung, zweites Orderbuch + System-Händler, KI-Wirtschaft (Raffinerie-Anteil wie `AI_MINE_SHARE_*`, Nexium-Handel). Protokollversion und `STATE_VERSION` erhöhen; am besten zum Season-Start, dann ohne Migration.
2. **Spezialschiffe, einfache Fähigkeiten:** Rahmen (Forschung, Grenze, `ability`-Feld, Werft, Bericht) + die „niedrig“-Schiffe.
3. **Spezialschiffe, komplexe Fähigkeiten:** Plünderung, Reparatur, Assimilation, Abfangen, Expedition, Erstschlag. Danach Balancing per Simulation und `npm run docs`.

## Offene Entscheidungen für Enrico
1. Welche Rohstoff-Variante (A, B, C, D oder Kombination)? Empfehlung B + C.
2. Name des Rohstoffs.
3. Welcher Kandidat je Rasse? (Entschieden: ein Schiff je Rasse.)
4. Darf Nexium im Kampf erbeutet werden (nur mit Plünderer) oder bleibt Raub ausschließlich Spionage?
5. Sonderprojekte als Forschungsplatz der Ebene 3 oder außerhalb der Plätze?
