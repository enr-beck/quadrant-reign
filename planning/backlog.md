# Ideen-Backlog

> Übersicht: [plan.md](plan.md). Aus `plan.md` ausgelagert (2026-12-09). Ursprüngliche Überschrift: „Ideen-Backlog (Stand 2026-12-05, noch keine Phasen)“.

Gesammelte Ideen, grob gruppiert. Erst bei Beginn bekommen sie eine Phasennummer und eine eigene Plan-Datei. E setzt Phase 24 (Konten) voraus, ebenso der Handel zwischen Spielern in D.

**A. Balancing & KI** – umgesetzt als Phase 7.

**B. Forschung ausbauen** – umgesetzt als Phase 8.

**C. Einstieg & Orientierung** – umgesetzt als Phase 9.

**D. Markt** – erste Stufe (Tausch Credits ↔ Titanium gegen das System) umgesetzt als Phase 10.
- Kursverlauf als Graph im Markt-Reiter – umgesetzt als Phase 12.
- Handel zwischen Spielern über Kauf- und Verkaufsangebote (ersetzt den Handel mit dem System) – umgesetzt als Phase 37.
- Später vielleicht Aktien bzw. Anteile an Imperien. Spieler handeln dabei untereinander, das braucht einen Online-Betrieb und Schutz gegen Missbrauch (Ressourcen an Zweitkonten verschieben).

**E. Soziales (nach Phase 24)**
- Allianzen/Gilden: gründen, einladen, verlassen, Rollen. Allianzmitglieder sind gegenseitig nicht angreifbar.
- Racherecht: Der Teil für das Opfer selbst ist umgesetzt als Phase 15. Offen:
  - Für Allianzmitglieder des Opfers gilt in dieser Zeit ein erweiterter Korridor gegen den Angreifer.
  - Das ist eine Schutzregel in `protection.ts` und braucht Tests.
- Chat: globaler Chat je Partie umgesetzt als Phase 19 (kleine Fassung); eigene Räume, Direktnachrichten, Blockieren auf dem Server und Melden als Phase 36. Offen: Allianz-Kanäle, Moderation/Sanktionen.
  - Technik: Der Chat läuft über die bestehende WebSocket-Verbindung als eigene Nachrichtentypen im Protokoll. Er gehört nicht zum `GameState`, weil er keine Spielregel ist.
  - Die Nachrichten speichert der Server, mit Limits gegen Spam (wie in Phase 6).
  - Meldungen brauchen eine Moderationsansicht.
  - Chat ist erst mit Konten sinnvoll, damit Blockieren und Melden an Personen hängen und nicht an Tokens.

**F. Mehrere Server mit unterschiedlichem Tempo (Online)**
- Verschiedene Server bzw. Spielwelten mit eigener Tickzeit:
  - **Hardcore:** sehr schnelle Ticks
  - **Normal**
  - **Easy:** langsame Ticks für Gelegenheitsspieler
- Die Tickzeit ist schon heute Serverkonfiguration (`TICK_SECONDS`). Dazu kommen:
  - eine Serverauswahl im Web, mit Name, Tempo und Spielerzahl je Welt
  - eventuell je Welt eigene Werte wie Anfängerschutz oder Bauzeiten in Ticks. Dafür müsste ein Teil des Balancings je Welt konfigurierbar werden und nicht nur in `constants.ts` stehen.
- Mit Konten (Phase 24) kann ein Konto in mehreren Welten je ein Imperium haben.

**G. Dokumentation & Changelog** – umgesetzt als Phase 11.
- `README.md` im Projektwurzelverzeichnis: Spielidee, Aufbau des Monorepos, Installation, Start (Einzelspiel, Server), Tests.
- `CHANGELOG.md` im Projektwurzelverzeichnis mit den Änderungen je Version bzw. Phase.
- Changelog im Spiel: eine Ansicht „Neuigkeiten“ mit den Änderungen, eventuell mit Hinweis nach einem Update. Die Texte kommen wie alle Anzeigetexte über die Sprachdateien.

**H. Visualisierung** – Cushion-Treemap umgesetzt als Phase 13 (in der Rangliste), Verlaufsdiagramme des eigenen Imperiums als Phase 14.
- Größe der Imperien als Cushion-Treemap, etwa in der Galaxie oder der Rangliste:
  - Jedes Imperium ist eine Kachel. Ihre Fläche entspricht seinen Punkten.
  - Die Farbe zeigt die Rasse (Fraktionsfarben aus Phase 8).
  - Die Kissen-Schattierung grenzt die Kacheln voneinander ab.
  - Mögliche Ergänzungen: Hervorhebung des eigenen Imperiums, Tooltip mit Name, Rasse und Größe, Klick führt zu Spionage oder Angriff.
- Technik:
  - Layout (z. B. squarified) und SVG-Schattierung nur in `apps/web`. Die Daten kommen aus der Spielersicht: Punkte und Rasse sind öffentlich (`PublicEmpire`). Die Quadrantenzahl fremder Imperien gehört nicht zur Spielersicht. Sie öffentlich zu machen, wäre eine Entscheidung über die Spielregeln.
  - Es braucht eine Tabellenansicht als Alternative und Beschriftungen, damit Größe und Rasse nicht nur über Fläche und Farbe erkennbar sind.

**I. Bedienung & Neuigkeiten (Stand 2026-12-05)**
- **Art der Änderung in den Neuigkeiten** – umgesetzt als Phase 18. Jeder Punkt im Reiter „Neuigkeiten“ bekommt ein Präfix bzw. Etikett: *Neu*, *Geändert*, *Behoben* (EN: Added, Changed, Fixed). „Aktualisiert“ und „Geändert“ sind dasselbe und werden als *Geändert* geführt, passend zum CHANGELOG.
  - Die Art steht als Feld an jedem Punkt in `news.entries` (`de.ts`/`en.ts`), die Bezeichnungen in den Sprachdateien. Anzeige als farbiges Etikett über Theme-Variablen.
  - `news.test.ts` prüft, dass jeder Punkt eine Art hat und DE/EN je Version dieselben Arten in derselben Reihenfolge haben.
  - Die bisherigen Einträge (0.1.0–0.17.0) werden nachträglich eingeordnet und bekommen ebenfalls eine Art; Grundlage sind die Abschnitte Added/Changed/Fixed im CHANGELOG. Rein technische Punkte erscheinen weiterhin nicht in den Neuigkeiten.
- **Ansichten über die Adresse erreichbar** – umgesetzt als Phase 20. Jeder Reiter und jede eigenständige Seite hat einen eigenen Hash, z. B. `#market`, `#galaxy`, `#help`, wie schon `#gameplay`.
  - Damit gehen Lesezeichen, Links von außen (z. B. aus der Anleitung oder den Neuigkeiten), die Zurück-Taste des Browsers zwischen Reitern, und ein Neuladen bleibt im selben Reiter.
  - Später auch Unterziele, etwa ein Hilfe-Thema (`#help/combat`) oder ein Bericht. Hilfe-Themen kamen mit Phase 20, Berichte und Versionen der Neuigkeiten mit Phase 21. Die heutigen Sprungmarken der Hilfe (`#help-<thema>`) müssen dazu passen.
  - Ohne Spiel (Startbildschirm) führt ein Reiter-Hash zuerst zum Start und nach dem Spielstart in den gewünschten Reiter. Unbekannte Hashes landen in der Kommandozentrale.
  - Umsetzung nur in `apps/web` (Routing ist keine Spielregel), Browser-Tests für Direktaufruf, Zurück-Taste und Neuladen.
- **Große Zahlen abkürzen** (Idee des Users vom 2026-12-06) → umgesetzt in 0.61.1: ab 100.000 mit k/M/B/T/Q (in DE gleich), genaue Zahl als Tooltip, Antippen/Klicken schaltet um (`fmtShort`, `<Num>`):
  - Zahlen, die zu viel Platz brauchen, werden mit k, M, B, T, Q … abgekürzt (z. B. 12,3 M); die genaue Zahl erscheint als Tooltip beim Darüberfahren.
  - Offen: ab wann abgekürzt wird (feste Schwelle oder je nach Platz), ob die Kürzel in DE gleich bleiben (statt Mio./Mrd.), und wie man die genaue Zahl auf dem Smartphone ohne Hover sieht (Antippen).

**J. Rassen & Gebäude (Stand 2026-12-06)**
- **Brainstorming Sonderboni:** Der User möchte nach Phase 32 weitere besondere Rassenboni sammeln (Ideen aus der Vorlage, die bewusst noch fehlen: getarnte Angriffe, Schiffe, die mit der Zeit von selbst entstehen, gespeicherte Spionageaktionen).
- **Neue Gebäude und Forschung** – Gebäudeteil umgesetzt als Phase 40 (Nanitenfabrik, Ressourcenbunker, Untergrundhangar); Forschungsabgleich begonnen in Phase 51 (Dockerweiterung, Spurenanalyse); Spionage-Aktionspool in Phase 52 (Schnelle Einsatzplanung, Einsatzreserve); Kolonisierungsversorgung als Pionierprogramm in Phase 53 – damit ist die Forschungsliste der Vorlage abgeglichen. Nach der Vorlage in `planning/reference/`: ein Gebäude, das Einrichtungen günstiger und schneller macht, ein Bunker, der Ressourcen vor Diebstahl und Sonden schützt, ein Hangar, der Kampfverluste senkt; die Forschungsliste der Vorlage mit unserer vergleichen (z. B. vergrößerte Docks, Quadranten durch Pioniere je Tick).

**K. Spieler-Feedback (Stand 2026-12-07, aus `npm run feedback -- all`)**
- [x] **Fehler: Tutorial-Auftrag „Baue 15 Weltraumhäfen“ zählt die Starthäfen mit** (Feedback #2, #3) → umgesetzt in Phase 38 (0.38.0). `MISSIONS[0]` (`buildSpaceports`, `count: 15`) vergleicht mit dem Bestand, `STARTING_BUILDINGS.spaceport` ist aber schon 10 – es sind nur 5 zu bauen. Optionen: Ziel als „n weitere“ formulieren (Stand beim Start des Auftrags merken) oder Zielwert und Text anpassen. Gleiches für andere `buildings`-/`quadrants`-Ziele mit Startbestand prüfen (Minen: 5, Quadranten: 50). Unit-Test dazu.
- [x] **Spionage: Schiffe für eine Mission wählen** → umgesetzt in Phase 43 (0.43.0). (Feedback #5, erneut gewünscht als lokal #10 am 2026-12-07: „alle Sondentypen zur Auswahl wie beim Angriff“). Hat eine Rasse mehrere Spionageschiffe mit Spionageangriff, soll man wählen können, welche (und wie viele je Typ) man schickt. Heute nimmt `getSpyShipType` immer das mit dem höchsten Spionageangriff. Braucht Aktions-/Protokolländerung, Validierung, Tests und eine Formularanpassung.
- [x] **KI-Aggressivität prüfen** (Feedback #4, „Bots sind sehr aggressiv“, gemeldet bei Tick 7) → umgesetzt in Phase 38 (0.38.0): Messung per Simulation, Angriffs-Status, gezieltere KI-Spionage. Angriffshäufigkeit der KI messen (z. B. Simulation über einige hundert Ticks), mit Anfängerschutz und Flugzeit seit Phase 32 abgleichen; ggf. `AI_ATTACK_FLEET_SHARE`, Angriffsschwelle oder Abstand zwischen KI-Angriffen anpassen.
- [x] **Besprechen: abgewehrte Spionage – Anzahl der Spione anzeigen?** → umgesetzt in Phase 44 (0.44.0): geschickte und getötete Spione je Typ, nur bei Misserfolg. (Feedback #6). Soll das Opfer bei abgewehrter Spionage sehen, wie viele Spione geschickt und/oder getötet wurden? Abwägen: mehr Information für den Verteidiger vs. Geheimhaltung des Angreifers; Daten (`spiesSent`, `spiesLost`) liegen im `SpyReport` schon vor.
- Feedback #1 war ein Test, keine Aufgabe.

**L. Server-Daten aus `game.json` in SQLite (Stand 2026-12-07)**
Messung am lokalen Spielstand (Tick 122, 22 Imperien): 496 KB, davon Ereignisse 246 KB (höchstens 100 je Imperium) und Imperiumsverlauf 189 KB (bis 1.000 Ticks je Imperium, hochgerechnet ≈ 1,5 MB). Speichern dauert ≈ 5 ms (Phase 29) – kein akuter Bedarf.
- ~~**Chat in eine eigene Datenbank**~~ → umgesetzt als Phase 35 (wie Feedback): kein Teil von `game-core`, nur Anhängen. Erlaubt längeren Verlauf statt `CHAT_HISTORY` 100, Suche und später Melden/Moderation (siehe E). Gehört in Sicherungen und `restore` (mit `--game-only`: Chat der Partie gehört zum Spielstand – bei Beginn klären).
- **Admin-Änderungsprotokoll in eine eigene Datenbank** (Muster wie `hostility.db` aus Phase 33): unbegrenzt bzw. mit Aufbewahrungsdauer statt `ADMIN_LOG_SIZE` 200, Filter in der Admin-Ansicht. Beim Start an den geladenen Spielstand angleichen (`matchId`).
- **Beobachten: Imperiumsverlauf** – größter und am stärksten wachsender Teil. Erst auslagern, wenn Speichern spürbar langsam wird (Warnung über `SAVE_WARN_MS`): Tabelle `(Imperium, Tick, Werte)`, der Server nimmt den Verlauf nach jedem Tick aus dem State und setzt ihn für die Spielersicht wieder ein.
- **Bewusst in `game.json`:** Kern des Spiels (Imperien, Flotten, Warteschlangen, Markt, PRNG, Tick – `advanceTick()` braucht den vollständigen deterministischen State, gespeichert atomar als Ganzes) und `players` (Konto → Imperium muss genau zum Spielstand passen, Grundlage von `restore --game-only`). Ereignisse bleiben im State; ein Berichtsarchiv in SQLite nur, falls Spieler ältere Berichte wollen.

**M. KI-Baulogik nach Gebäudewirkung (Stand 2026-12-07)**
Schon umgesetzt (nach 0.37.0, ohne eigene Phase): Docks baut die KI nur bei knapper Schiffskapazität (`AI_DOCK_FREE_CAPACITY_SHARE`). Späher-Stationen und Konstruktionshallen plant sie höchstens bis zur Wirkungsgrenze (`getBuildingEffectCap`: 40 % bzw. 20 % der Quadranten). Was übrig bleibt, geht anteilig an die anderen Einrichtungen. Offene Ideen:
- ~~**Raumhäfen ↔ Minen nach Titanium-Vorrat verschieben**~~ → ersetzt durch Phase 41 (Verschiebung nach Titaniumpreis und eigenem Gleichgewichtspreis statt nach Vorrat, per Simulation geprüft).
- **Konstruktionshallen nach Schiffsausgaben bewerten (eher Balancing-Frage):** Eine Halle spart 2,5 % / (Quadranten / 100) der Schiffskosten. Mit wachsendem Reich bringt jede einzelne Halle also weniger. Grob überschlagen (KI-Mix, 50 % Schiffsbudget) spart eine Halle etwa 75 Credits je Tick plus etwas Titanium, ein Raumhafen auf demselben Quadranten bringt 200 Credits je Tick. Erst per Simulation prüfen; falls sich das bestätigt, eher den Hallen-Bonus im Balancing anpassen als die KI-Logik.
  - **Gemessen 2026-12-09** (20 KI, 5 Seeds, 600 Ticks, Hallen-Anteil der KI-Mischung variiert, Rest auf Raumhäfen): heute (≈ 12 % Hallen, ≈ 31 % Rabatt) 11.572 Punkte / 41.798 Cr je Tick / Angriff daheim 2.256; **ohne Hallen 15.994 / 94.115 / 2.900 (+38 % Punkte)**; doppelter Anteil (≈ 18 %, ≈ 45 % Rabatt) 9.328 / 23.432 / 1.853. Bestätigt: Hallen lohnen sich nicht, Raumhäfen wachsen über den Zinseszins davon. → Phase 62: Bonus auf 5 %/75 % (bei 15 %), KI rechnet, ob sich Hallen lohnen.
- ~~**Späher-Stationen nach Bedrohung**~~ → **gemessen und verworfen** (2026-12-09, siehe unten): mehr Stationen, wenn die KI angegriffen wird oder Angriffe plant. Wahrscheinlich wenig Nutzen: Der Bonus wirkt ohnehin im Angriff und in der Verteidigung, der Bau dauert Ticks und der Bonus hängt vom Anteil ab.
- ~~**KI-Forschung nach Lage**~~ (aus Phase 50) → **gemessen und verworfen** (2026-12-09, siehe unten): Wer in letzter Zeit oft angegriffen wurde, zieht Verteidigungsgürtel und Verstärkte Schilde vor; wer oft ausspioniert wurde, das Abwehrnetz. Baut auf den Forschungsplänen aus Phase 50 auf (z. B. einen Schritt vor den Plan schieben); per Simulation prüfen.
  - **Messung 2026-12-09** (als Phase 63 angefangen, dann verworfen; Stand 0.62.0, `npm run simulate`, 5 Seeds × 600 Ticks, 20 KI). Umsetzung zum Test: Bedrohung aus den eigenen Ereignissen der letzten 100 Ticks (Angriffe als Verteidiger, bemerkte Spionage); ab N Angriffen Verteidigungsgürtel/Verstärkte Schilde vorziehen, ab 2 Spionagen das Abwehrnetz (nur Planschritte unter den nächsten 5 offenen); Späher-Stationen mit Mix-Anteil × Faktor.

    | Variante | Punkte KI | Angriffe KI→KI je Ziel/100 Ticks | Erfolgsquote |
    |---|---|---|---|
    | ohne Reaktion (0.62.0) | 17.586 | 7,05 | 59 % |
    | Forschung + Späher ×2, ab 2 Angriffen | 15.966 (−9 %) | 6,34 | 60 % |
    | nur Forschung, ab 2 Angriffen | 17.573 (±0 %) | 6,86 | 59 % |
    | Forschung + Späher ×2, ab 6 Angriffen | 17.172 (−2 %) | 6,64 | 60 % |
    | nur Forschung, ab 6 Angriffen | 17.647 (+0,3 %) | 6,85 | 58 % |

    Ergebnis: Eine KI wird im Schnitt ≈ 7-mal je 100 Ticks angegriffen, eine Schwelle von 2 ist also fast immer erreicht. Mehr Späher-Stationen kosten Raumhäfen und damit Wachstum, ohne die Erfolgsquote der Angreifer zu senken. Die Forschung nach Lage ist kostenneutral, aber ohne messbaren Nutzen. Angriffe auf Spieler ändert keine Variante. Verworfen; neu aufgreifen nur mit einer Idee, die die Verteidigung messbar verbessert.

**N. Spieler-Feedback (Stand 2026-12-08)**
Quellen: lokale Datenbank (`npm run feedback -- all`, „lokal #“) und Live-Server (Hetzner, „live #“; eigene Nummerierung). Lokal #9 („Alle“-Button für Sonden) ist mit 0.40.1 erledigt. Live #1–#14 abgeglichen am 2026-12-08.
- [ ] **Gemeinsame Bau-Warteschlange** (live #1, #2, #3): Alles, was man einreiht (Forschung, Quadranten, Gebäude, Schiffe), landet in einer globalen Liste, die der Spieler umsortieren kann. Zusätzlich ein Schalter: Reihenfolge streng einhalten oder immer den ersten Eintrag bauen, für den Ressourcen, Kapazität und freie Quadranten reichen. Großer Umbau von `queues.ts`, Aktionen und Protokoll; eigene Phase.
- [ ] **Quadranten per Expedition statt Kauf** (lokal #8): Spezialschiffe auf Expedition schicken, sie kehren nicht zurück; die gewonnenen Quadranten hängen von der Schiffszahl und einer zufälligen Varianz (Seeded-PRNG) ab. Ersetzt oder ergänzt den Kauf – Spielregel-Entscheidung, Balancing per Simulation.
- [x] **Angriffsschutz nur nach unten** (lokal #11, erneut live #14, Balancing) → Phase 47: Kleinere dürfen Größere immer angreifen; heute gilt der Korridor `SIZE_CORRIDOR_MIN`–`SIZE_CORRIDOR_MAX` (0,5–2) in beide Richtungen. Ziel: niemand soll sich über Punkte in eine sichere Zone bringen. Schutzregel in `protection.ts`, braucht Tests; Wirkung auf KI und Spionage mitbedenken.
- [ ] **Rassenboni für Angriff/Verteidigung in die Schiffswerte verlegen** (live #7): Da jede Rasse eigene Schiffe hat, sind Kampfboni doppelt; stattdessen die Schiffswerte anpassen. Ändert Anzeige, Doku (`npm run docs`) und Balancing.
- [x] **Schiffe entlassen** (live #8) → umgesetzt in Phase 45 (0.45.0): Kampf- und Spionageschiffe abbauen können, ähnlich wie „Abreißen“ bei Gebäuden. Neue Aktion mit Validierung und Tests.
- [x] **Quadrantenzahl in Galaxie und Rangliste** (live #9): mit 0.45.1 rein im Client umgesetzt – eigene Zahl genau, fremde nur aus dem letzten eigenen Aufklärungsbericht mit Alter, sonst „?“. Öffentlich (in `PublicEmpire`) bleibt sie bewusst nicht, damit Spionage ihren Wert behält (siehe H).
- [x] **Tutorial-Auftrag Verteidigung** (lokal #7) → Phase 55 (Verteidigungskraft 500 vor dem ersten Angriff): Ein Auftrag, einen bestimmten Verteidigungswert für Kampf und Spionage aufzubauen; heute gibt es in `MISSIONS` keinen.
- [ ] **Verständlichkeit für neue Spieler** (live #4, #5, #6, Rückmeldungen eines Mitspielers):
  - Man merkt nicht, wenn man angegriffen wurde; unklar, wie man sich wehrt, ohne viel Text zu lesen, und wozu der Punkt „Verteidigung“ dient.
  - Unklar, woher „Leveling / Bias“ kommt und wie es wirkt.
  - Unklar, ob der Markt nur lokal für einen Spieler gilt.
  - Mögliche Antworten: deutlicher Hinweis bei Angriffen (Statusleiste, Kommandozentrale), kurze Hilfe direkt an den Begriffen.
  - Hinweis bei Angriffen und bemerkter Spionage mit Tipps zur Verteidigung → umgesetzt in 0.44.3. Kurze Hilfe per Info-Knopf für Verteidigung (Werft) und Markt → 0.45.2. Offen: Leveling/Bias (Begriff im Spiel nicht gefunden – beim Mitspieler nachfragen, was gemeint ist).
- [x] **Menü aufräumen** (live #10) → umgesetzt in 0.44.3 (Gruppen Imperium, Militär, Handel, Gemeinschaft, Info; Sprache, Theme, Konto, Admin und Partie verlassen im „Menü“ rechts): Die 14 Reiter stehen flach nebeneinander. Idee: in Oberkategorien gruppieren (z. B. Imperium, Militär, Handel, Gemeinschaft, Info) oder anders anordnen. Nur `apps/web`; Smartphone-Navigation und Hash-Adressen (Phase 20) mitbedenken.
- [x] **Flottenbewegungen auch in der Galaxie** (live #11) → umgesetzt in 0.44.1: Gewünscht ist, in der Flottenansicht zu sehen, welche Schiffe wohin unterwegs sind und wann sie ankommen. Die Liste gibt es schon in der Kommandozentrale („Flottenbewegungen“), die Werft zeigt die Spalte „Unterwegs“. Vorschlag: dieselbe Liste in der Galaxie bzw. beim Angriffsformular anzeigen. Reine Client-Änderung (Patch).
- [x] **Admin: alle Angaben zu einem Imperium** (live #12) → Phase 49: Die Admin-Ansicht zeigt Ressourcen, Quadranten und Schiffe, aber z. B. keine Forschung. Nur anzeigen wäre klein; Forschung bearbeiten braucht Server und Protokoll.
- [x] **Bau- und Annexionsliste kompakter** (live #13) → umgesetzt in 0.44.1: Auf der Quadranten-Seite liegen „Im Bau“/Warteschlange der Gebäude und der Annexion weit auseinander (Tabelle dazwischen). Wunsch: direkt untereinander, ausgeblendet, wenn leer; laufende Gebäude und Annexionen in einer gemeinsamen Liste. Hängt mit der gemeinsamen Bau-Warteschlange (live #1–#3) zusammen – kommt die bald, dort mit erledigen.

**O. Ausbau der Spionage (Ideen eines Mitspielers, Stand 2026-12-08)**
- [ ] **Forschungen oder Gebäude für Spionageangriff/-abwehr** → Phase 63 (Geheimdienstzentrale): Heute gibt es die Forschungen Tarnfelder (+5 % Spionageangriff je Stufe) und Abwehrnetz (+5 % Spionageabwehr je Stufe), aber kein Gebäude. Denkbar: ein Gebäude analog zur Späher-Station (Bonus nach Anteil an den Quadranten, mit Obergrenze) oder weitere Forschungsstufen bzw. eine Forschung in Stufe 3. Balancing per Simulation (KI-Spionage, Erfolgschancen).
- [ ] **Abgestufte Aufklärungsberichte nach Überlegenheit** → Phase 63: Je stärker der Spionageangriff im Verhältnis zur Spionageabwehr des Ziels, desto mehr enthält der Bericht. Vorschlag: gleich stark → Minimalbericht (Quadranten, Gebäude); ab 25 % mehr → erweitert (zusätzlich Ressourcen, Forschung); ab 50 % mehr → vollständig (zusätzlich Schiffe daheim, evtl. Flottenbewegungen).
  - Offen: ob der Erfolg weiter gewürfelt wird und die Stufe nur den Inhalt bestimmt, oder ob die Stufe die Erfolgschance ersetzt; ob Sonden (Anzahl) oder Angriffskraft zählt (Angriffskraft passt besser zu gemischten Missionen seit Phase 43); Schwellen in `constants.ts`.
  - Auswirkungen: `SpyIntel` mit optionalen Teilen, Kampfrechner und Austauschformat `[QR-INTEL v1 …]` müssen unvollständige Berichte verkraften, KI-Zielwahl nutzt Aufklärung. Flottenbewegungen wären neue Information in der Spielersicht.

**P. Ideen des Users und Feedback eines Mitspielers (doslow), Stand 2026-12-08**
Abgeglichen mit dem bestehenden Backlog; Punkte, die schon woanders stehen, sind dort ergänzt bzw. hier nur verwiesen.
- [x] **Mehr KI-Gegner im Einzelspiel, Rassen wählbar** → umgesetzt in 0.61.2 (bis 15 Gegner, Rassen reihum/zufällig aus dem Seed/je Gegner wählbar; gemessen ≈ 3 ms je Tick mit 15 KI): Heute 3–5 Gegner (`MIN_OPPONENTS`/`MAX_OPPONENTS` in `apps/web/src/game/setup.ts`), Rassen reihum nach der Spielerrasse. Wunsch: höhere Obergrenze, Rassen zufällig (Seed) oder je Gegner vom Spieler gewählt. Nur Client (Startbildschirm); Leistung von `advanceTick()` bei vielen KIs messen. Die Grenzen gehören dann eher nach `constants.ts`.
- [x] **Tooltip mit effektiven Schiffswerten** → Phase 57 (ⓘ am Schiffsnamen in der Werft): Angriff, Verteidigung, Kosten, Bauzeit usw. je Schiff mit allen Boni (Rasse, Forschung, Gebäude) und einer Aufschlüsselung, woher sie kommen. Die Rechnung muss aus `game-core` kommen (`modifiers.ts`), der Client zeigt nur an. Passt zu „kurze Hilfe direkt an den Begriffen“ (N) und zu „Rassenboni in die Schiffswerte verlegen“ (N, live #7).
- [ ] **Größenkorridor erklären und Spielende** (doslow): Warum 50 %/200 % gelten, ist nicht ersichtlich → Erklärung direkt am Angriffsformular bzw. an der Rangliste. Ist ein Imperium uneinholbar vorn, lohnt das Weiterspielen nicht → Idee einer Siegbedingung bzw. eines Partie-Endes (z. B. Anteil an allen Punkten, feste Laufzeit, danach neue Runde). Spielregel-Entscheidung, eigene Phase. Erklärung per Info-Knopf an der Galaxie umgesetzt in 0.45.2; offen ist das Spielende. Verwandt: „Angriffsschutz nur nach unten“ (N).
- [x] **Annexion braucht Zeit** (doslow): Seit Phase 31 dauert der Quadrantenkauf `ANNEX_TICKS` (20 Ticks), nur die Bezahlung ist sofort. Der Eindruck „sofort annektiert“ spricht für eine deutlichere Anzeige (Ankunftszeit beim Kauf). Die Expedition statt Kauf (N, lokal #8) wäre die größere Lösung. → Ankunftszeit (Ticks, Ziel-Tick, online Uhrzeit) im Annexionsformular umgesetzt in 0.45.2, ebenso Ankunft und Rückkehr im Angriffsformular.
- [ ] **Forschungsbaum ausbauen** (doslow): zu überschaubar; es fehlen Forschungen, die gebaute Dinge direkt weiterentwickeln (z. B. Schiffstyp-Verbesserungen, Gebäude-Upgrades, Abhängigkeiten Forschung → neue Schiffe/Gebäude). Hängt mit dem Forschungsabgleich aus J und den Spionage-Forschungen aus O zusammen. Erster Schritt: Expansionszweig Siedlungslogistik → Phase 54.
- [x] **Zeiten und Größenordnungen verständlich machen** → Phase 57 (Hilfe-Thema „Formeln & Zeiten“ mit eigenen Dauern) (doslow): unklar, wie stark Schiffe im Verhältnis sind (gerade bei Spionage und Angriff), welche Aktionen Zeit brauchen (Flugzeit, Bau, Annexion, Forschung) und wovon das abhängt. Antwort: Dauer und Ankunftstick an jedem Formular, Übersicht „Was dauert wie lange“ in der Hilfe. Ergänzt „Verständlichkeit für neue Spieler“ (N).
- [x] **Bau-Warteschlange** (doslow): keine Priorisierung, Blockaden, unübersichtlich, unklar was als Nächstes gebaut wird → bestätigt „Gemeinsame Bau-Warteschlange“ (N, live #1–#3). Kleiner Vorgriff möglich: in der Liste anzeigen, welcher Eintrag als nächster startet und warum ein Eintrag wartet (Ressourcen, Kapazität, Quadranten). → umgesetzt in 0.45.2 (Status an jedem Eintrag, Hinweis auf die strenge Reihenfolge).
- [x] **PWA** → umgesetzt in 0.57.2 (Manifest, Symbol, Service Worker, Einzelspiel offline) (doslow): Web-App-Manifest, Icons und Service Worker, damit das Spiel installierbar ist und das Einzelspiel offline läuft (läuft heute schon ohne Server im Browser, braucht aber das Laden der Seite). Später Grundlage für Push-Benachrichtigungen (siehe Premium) und Chat-Hinweise. Update-Verhalten des Service Workers → 0.60.1 (siehe T). Persistenz bleibt `localStorage` bzw. später IndexedDB.
- [ ] **Grafiken für Rassen, Schiffe und Gebäude** (doslow): Bilder bzw. Symbole je Rasse (Startbildschirm, Rangliste, Galaxie), mehr grafische Elemente insgesamt. Eigene Assets nötig; Farben über Theme-Variablen.
- [ ] **Weniger Textwüste: Icons, Alt-Texte, Info-Buttons** (doslow): Ressourcen, Schiffe, Gebäude und Kennzahlen mit Icons; Info-Buttons (ⓘ) mit kurzer Erklärung, die auch auf dem Smartphone per Antippen gehen; Alt-Texte bzw. `aria-label` über die Sprachdateien. Gemeinsame Komponente für Info-Buttons, auf der die Tooltips oben aufbauen. → Komponente `InfoButton` mit ersten Erklärungen (Größenkorridor, Markt, Angriff/Verteidigung in der Werft) umgesetzt in 0.45.2; Icons und weitere Stellen offen.

**Q. Diskussion im allgemeinen Chat der Live-Partie (Stand 2026-12-08, ca. 21:50–22:35 Uhr)**
Drei Spieler, darunter ein neuer. Punkte, die schon im Backlog stehen, sind dort ergänzt bzw. hier verwiesen.
- [x] **Kampfbericht verständlicher** (wichtigster Kritikpunkt) → Phase 49: Ein Angreifer hat seine ganze Flotte verloren, der Verteidiger nichts, und er konnte nicht nachvollziehen, warum. Der Bericht enthält Angriffs- und Verteidigungskraft (`CombatReport`), aber keine Aufschlüsselung. Wunsch: Verteidigungskraft zerlegt in Schiffe, Grundverteidigung der Quadranten (`QUADRANT_BASE_DEFENSE`), Forschung, Späher-Stationen und Rasse; Verhältnis der Kräfte und warum die Verluste so ausfielen. Prüfen, ob der Bericht für den Angreifer sofort beim Kampf erscheint (Flotte noch auf dem Rückweg) und gut zu finden ist.
- [x] **Verluste nach Unterlegenheit abstufen** (Vorschlag eines Spielers) → Phase 61 (Anzeige statt neuer Regel): Wer knapp unterliegt, soll nicht alles verlieren. Das ist schon so: Der Verlierer verliert höchstens etwa 60 % (`getBaseLossRates`, `LOSER_LOSS_RATIO_CAP`), die Überlebenden fliegen heim. Der Kampfbericht zeigte aber weder Überlebende noch Rückkehr; vermutlich hat der Spieler die heimkehrende Flotte übersehen. Phase 61 ergänzt die Rückkehr im Bericht. Offen bleibt nur, dass die Rundung `'ceil'` sehr kleine Flotten ganz vernichten kann.
- [x] **Spionagebericht mit geschätzter Verteidigungskraft** → Phase 49: Spieler fragen, ob der Bericht die Verteidigung aus Quadranten und Forschung zeigt. Der Wert steht heute nur im Angriffsformular und im Kampfrechner (`estimateDefense`), nicht im Bericht selbst. Außerdem wurde die Erfolgschance der Spionage (97 %) für eine Siegchance im Kampf gehalten → Begriffe deutlicher trennen.
- [x] **Spionageschiffe als „Wegwerfware“?** → Phase 49 (Rückkehr im Bericht, Info-Knopf): Unklar, was mit Spionageschiffen bei Missionen passiert (Verluste, Rückkehr). Erklären (Info-Knopf, Bericht) oder Mechanik überdenken.
- [x] **Spionage braucht Zeit** (Spieler und Betreiber sehen das ähnlich) → Phase 49: Missionen wirken sofort, Flotten brauchen eine feste Flugzeit. Vorschlag: mindestens 1 Tick, evtl. abhängig von Rasse und Forschung. Aktion, Tick-Logik, Protokoll und Berichte betroffen → eher eigene Phase.
- [ ] **Kapazität nach Schiffsgröße** (von zwei Spielern gewünscht): Große Schiffe belegen heute genauso viel Platz in den Docks wie kleine. Die Absicht (erst billig auffüllen, später auf große umsteigen) erklären oder Kapazitätsbedarf je Schiffstyp in `constants.ts` einführen. Balancing per Simulation.
- [ ] **Balancing: Terraner zu stark?** Defensiv gespielt sehr stark, dazu Recycling. Mit `npm run simulate` prüfen (Rassen gegeneinander, defensive Spielweise).
- [x] **Grundverteidigung der Quadranten senken oder streichen** (Idee des Betreibers) → Phase 46: Sie macht große Imperien schwer angreifbar. Wirkung auf KI, Anfängerschutz und Kampfrechner per Simulation prüfen.
- [x] **Uneinholbares Imperium / Korridor nach oben** → Phase 47: Bestätigt erneut „Angriffsschutz nur nach unten“ (N, lokal #11, live #14) – ein Spieler ist gerade selbst außerhalb jeder Reichweite. Dabei das Racherecht mitbedenken (hebt heute nur den Korridor auf). Siehe auch „Spielende“ (P).
- [ ] **Virtuelle Abstände zwischen Imperien:** Flugzeit (und ggf. Spionagezeit) hängt von einer Entfernung ab, z. B. Position in der Galaxie aus dem Seed. Weitergedacht als Sternsysteme bzw. Knoten mit Abständen und eigenen Eigenschaften, um mehr Strategie hineinzubringen (Richtung 4X: erkunden, ausdehnen, ausbeuten, auslöschen). Offene Frage des Betreibers: Wo lägen dann neu erworbene Quadranten? Platz wäre endlich; heute begrenzt nur der steigende Preis das Wachstum. Große Spielregel-Änderung, eigene Phase.
- [ ] **Seasons (Partien mit fester Laufzeit):** So ist es vom Betreiber gedacht. Jede Season endet, die nächste startet frisch, mit Balancing-Änderungen dazwischen. Wer zu Beginn einsteigt, hat keinen Späteinsteiger-Nachteil, und die begrenzte Zeit deckelt das Wachstum. Braucht Ende, Abschlussrangliste und Neustart auf dem Server; verwandt mit „Spielende“ (P).
- [ ] **Kurze Sessions bzw. Turbo-Seasons:** Vorschlag eines Spielers: Partien für einen Abend (z. B. 4 Stunden) mit schnellen Ticks. Der Betreiber erinnert an das alte Vorbild mit drei Servern (15, 30 und 60 Minuten je Tick). Ergänzt F (mehrere Server mit unterschiedlichem Tempo). Zu bedenken: Bei langen Ticks dauern Flüge sehr lange, offensive Rassen (Drakoniden) passen dann schlecht; Rassenbalance hängt vom Tempo ab.
- [x] **Berechnungen offenlegen** → Phase 57: Neue Spieler wollen wissen, auf welchen Formeln Kampf, Korridor und Punkte beruhen. Hilfe-Thema bzw. Info-Knöpfe mit den Formeln (Werte aus `constants.ts`), passend zu P („Zeiten und Größenordnungen verständlich machen“).
- Betrieb, kein Backlog-Punkt: Neustart der Live-Partie mit mehr KI-Gegnern (`AI_PER_RACE`) wurde angesprochen – Entscheidung des Betreibers.

**R. Spieler-Feedback (Stand 2026-12-08, live #15–#18)**
- [x] ~~**Kampfrechner: sinnvollere Vorauswahl der eigenen Flotte**~~ → erledigt in 0.47.1: Flotte startet leer, nur Schiffe mit Angriff; Knopf „Mindestflotte“ (`getMinimumFleetForSureWin`, kleinere Schiffe zuerst). (live #15)
- [x] ~~**„Während du weg warst“ genauer**~~ → erledigt in 0.47.1: `AwaySummary.completed.shipsByType` und `research` (Stufe vorher → nachher), eigene Zeilen im Panel. (live #16)
- [x] ~~**System-Händler als Notausgang am Markt**~~ (live #17) → erledigt in Phase 48 (0.48.0): Das System kauft zum unteren und verkauft zum oberen Rand des Preisbands, sofort und ohne Gebühr; zählt nicht zum Durchschnittspreis.
- [ ] **KI und System-Händler** (aus Phase 48): Soll die KI den System-Händler als Notfall nutzen (überschüssiges Titanium verkaufen, fehlendes kaufen, wenn der Spielermarkt nichts hergibt)? Vorher per `npm run simulate` prüfen, wie sich Wirtschaft, Marktumsatz und Kräfteverhältnis der KI verändern.
- [x] ~~**Screenshots der Anleitung veraltet**~~ → erledigt in 0.47.1: Screenshot-Skript an Reiter-Gruppen und Neulingsschutz angepasst, alle Bilder neu; Schritt im `/release`-Skill. (live #18)

**S. Ideen des Users (Stand 2026-12-09)**
- [x] **Weitere Aufträge** (aus Phase 55 übrig) → Phase 56: 3 Nanitenfabriken (nach 100 Quadranten), Spionageabwehr erreichen (nach den Späher-Stationen), einen Angriff abwehren (braucht Zähler für gewonnene Verteidigungen, ans Ende der Kette), eine Forschung auf Stufe 10, 500 Quadranten. Belohnungen nach `MISSION_REWARD_COST_FACTOR`; das Kostenmodell in `test/missionCosts.ts` muss neue Zieltypen kennen.
- [ ] **Achievements (Erfolge):** Dauerhafte Abzeichen für besondere Leistungen, unabhängig von der Auftragskette (Phase 55), z. B. erster gewonnener Angriff, 10 abgewehrte Angriffe, eine Forschung auf Stufe 10, alle Forschungen ausgeforscht, 1.000 Quadranten, Platz 1 der Rangliste, erfolgreicher Ressourcenraub. Anzeige in einer eigenen Ansicht und evtl. neben dem Namen in Rangliste und Galaxie. Offen: ob es Belohnungen gibt (eher nur Ehre, damit sie das Balancing nicht verschieben), ob sie je Partie oder je Konto gelten (je Konto bräuchte Server und Datenbank, passend zu den Seasons in Q), und welche Zähler dafür neu in `EmpireStats` müssen. Eigene Phase.
- [x] **Warteschlange komplett leeren:** → umgesetzt in 0.54.1 als reine Client-Lösung (je Eintrag ein `QUEUE_REMOVE`, Rückfrage im Panel). An jeder Warteschlange (Einrichtungen, Annexion, Werft, Forschung) ein Knopf „Warteschlange leeren“, der alle Einträge auf einmal entfernt statt einzeln über `QUEUE_REMOVE`. Mit Rückfrage, damit kein versehentliches Antippen alles löscht. Entweder eine neue Aktion (z. B. `QUEUE_CLEAR` mit Art der Warteschlange: Validierung, Tests, Protokoll → Server, Minor-Version) oder im Client mehrere `QUEUE_REMOVE` nacheinander (nur Client, Patch; online aber viele Nachrichten und Nachrichtenlimit beachten). Hängt mit der gemeinsamen Bau-Warteschlange (N, live #1–#3) zusammen – kommt die zuerst, dort einen Knopf für alles bzw. je Art vorsehen.
- [ ] **Mehr Themes** (Entscheidung des Betreibers 2026-12-09: für alle, nicht Premium): Weitere Farbthemes neben den vier vorhandenen (Retro-Sci-Fi Blau, Terminal Grün, Imperial Rot/Gold, Hell). Jedes neue Theme muss alle Variablen aus `apps/web/src/theme/themes.ts` belegen und genug Kontrast haben (Text, gut/schlecht, Diagramme, Forschungsbaum). Nur `apps/web` → Patch-Version. Abgrenzung zur Premium-Idee „Zusätzliche Themes“: Entscheidung des Betreibers, ob neue Themes für alle oder nur mit Premium.
- [ ] **Mehr Sprachen** (Spanisch, Französisch, Russisch – vom Betreiber am 2026-12-09 gewählt): je Sprache eine Sprachdatei neben `de.ts`/`en.ts` mit allen Schlüsseln (der Wörterbuch-Test prüft Gleichheit), Auswahl im Menü, Standard nach Browsersprache. Zu klären:
  - Übersetzung und Pflege: Jede neue Version braucht dann `news.entries` in allen Sprachen.
  - Anleitung `docs/gameplay*.md` mit Screenshots je Sprache (`npm run screenshots`).
  - Zahlen- und Datumsformate je Sprache.
  - Pluralregeln, im Russischen mit mehreren Formen.
  - Kyrillische Schrift in der Monospace-Schrift.
  - Längere Texte im Smartphone-Layout.
  - Meldungen des Servers (Gründe) kommen schon als Codes und sind damit sprachunabhängig.
- [x] **Text- und Tonbenachrichtigungen zu Ereignissen** → umgesetzt in 0.57.1 (Ansicht „Einstellungen“ im Menü): Bei wichtigen Ereignissen im Spiel erscheint ein kurzer Hinweis (Toast) mit Text, wahlweise mit Ton. Beispiele: Angriff auf dich, Kampfbericht, bemerkte Spionage, fertiger Bau oder fertige Forschung, Auftrag erfüllt oder neu, Markt-Handel, Direktnachricht.
  - **Einstellungen im Menü:** je Ereignisart Text an/aus und Ton an/aus, dazu Lautstärke und „alles stumm“. Gespeichert in `localStorage`.
  - **Nur Client:** Grundlage sind die vorhandenen Ereignisse (`GameEvent`) der Spielersicht, also nur `apps/web` und eine Patch-Version. Texte in `de.ts`/`en.ts`, Farben über Theme-Variablen.
  - **Töne:** eigene oder frei lizenzierte Klangdateien oder per Web Audio erzeugt. Browser spielen Ton erst nach einer Nutzeraktion ab (Autoplay-Sperre).
  - **Bei mehreren Ereignissen in einem Tick:** zusammenfassen statt eine Flut von Hinweisen.
  - **Barrierefreiheit:** Hinweise per `aria-live`.
  - **Abgrenzung:** Benachrichtigungen bei geschlossenem Tab (System-Benachrichtigungen, Push, E-Mail) stehen unter Premium bzw. PWA und brauchen Server oder Service Worker.
- [ ] **Icons im Spiel, um Text zu sparen** (2026-12-09, knüpft an P „Weniger Textwüste“ an): Zuerst eine Bestandsaufnahme, wo Icons Sinn ergeben und Text ersetzen oder verkürzen können. Kandidaten: Ressourcen (Credits, Titanium, Nanit …) in Statusleiste, Kosten und Berichten, Schiffs- und Gebäudetypen, Kennzahlen (Angriff, Verteidigung, Bauzeit, Kapazität), Reiter der Navigation (vor allem auf dem Smartphone), Status von Warteschlangen-Einträgen und Ereignisarten in Hinweisen und Berichten. Je Stelle festhalten: Icon statt Text, Icon neben Text oder lieber Text lassen (wo ein Icon mehrdeutig wäre).
  - Regeln: Icons bekommen immer einen zugänglichen Namen (`aria-label`/`title` aus `de.ts`/`en.ts`), Farben über Theme-Variablen, eigene oder frei lizenzierte Grafiken (z. B. SVG-Sprite), gut erkennbar auch bei 16 px und in allen Themes. In `table.data` bleibt `data-label` für die Kartenansicht.
  - Gewinn messen: Platz auf schmalen Bildschirmen (360 px) vorher/nachher per Screenshot vergleichen. Nur Client → Patch-Versionen, schrittweise je Bereich.
- [ ] **Töne je Benachrichtigungsart wählbar** (2026-12-09, baut auf 0.57.1 auf): Heute gibt es drei feste Klänge (`alert`, `good`, `info` in `apps/web/src/game/sound.ts`, per Web Audio erzeugt); welcher spielt, hängt vom Ereignis ab (`notifyToneOf`), nicht von der Einstellung. Wunsch: je Art (Angriff, Kampf, Spionage, Fertig, Auftrag, Markt, Direktnachricht) einen Ton aus einer Auswahl festlegen.
  - Auswahl: eine Handvoll weiterer Tonfolgen per Web Audio (keine Klangdateien nötig) mit Namen aus `de.ts`/`en.ts`, dazu „Automatisch“ (heutiges Verhalten: Gefahr/Erfolg/neutral nach Ausgang) als Voreinstellung.
  - Einstellungen: in der Spalte „Ton“ neben An/Aus ein selbst gestaltetes Auswahlfeld (Smartphone-Regeln: ≥ 40 px, 16 px Schrift) und ein Knopf zum Probehören je Art; gespeichert in `NotifyChannel` (z. B. `tone`), `parseNotificationSettings` nimmt unbekannte Werte als „Automatisch“.
  - Bei mehreren Arten in einem Tick spielt weiter nur ein Ton (`soundFor`): der der dringendsten Art.
  - Optional später: eigene Klangdateien bzw. frei lizenzierte Töne. Nur Client → Patch-Version; Unit-Tests für Einstellungen und Auswahl, Browser-Test für die Einstellungen (Desktop und Smartphone).
- [x] **Werft: Tooltip je Schiffswert statt ⓘ am Schiffsnamen** → umgesetzt in 0.60.4 (2026-12-09, Rückmeldung des Users zu Phase 57): Die ⓘ-Knöpfe neben den Schiffsnamen in der Werft gefallen nicht. Stattdessen öffnet jeder einzelne Wert in der Zeile (Angriff, Verteidigung, Spionageangriff/-abwehr, Kosten, Bauzeit) beim Überfahren einen Tooltip mit Grundwert, den Boni (Rasse, Forschung, Gebäude bzw. Konstruktionshallen, Mindestdauer) und dem endgültigen Wert. Die ⓘ am Schiffsnamen entfallen.
  - Daten wie bisher aus `getShipStatsBreakdown` (game-core); die Aufteilung von `ShipBreakdown` in eine Zeile je Wert wiederverwenden.
  - Entschieden (User, 2026-12-09): Alle Wertspalten zeigen den endgültigen Wert mit allen Boni (heute zeigen Angriff/Verteidigung/Spionage den Grundwert aus `SHIPS[id]`, Kosten und Bauzeit schon den effektiven); der Tooltip erklärt, wie er entsteht. Werte mit Bonus evtl. dezent markieren (z. B. unterstrichen), damit man sieht, wo es etwas zu erklären gibt. Nachkommastellen wie im Tooltip (`fmtDecimal`).
  - Bedienung ohne Maus: Auf dem Smartphone gibt es kein Überfahren → Antippen öffnet denselben Tooltip (wie `InfoButton`), Tastatur per Fokus; zugänglicher Name je Wert über `de.ts`/`en.ts`. Kartenansicht (`data-label`) beibehalten; Tooltip darf auf 360 px nicht seitlich überstehen.
  - Nur Client → Patch-Version; Browser-Tests (Werft auf Desktop, `mobile` und `iphone`) anpassen, die heute „Effektive Werte: …“ antippen.
- [ ] **Chat: Trennlinie mit Datum bei Tageswechsel** (2026-12-09): Liegen zwei aufeinanderfolgende Nachrichten an verschiedenen Tagen, steht dazwischen eine Trennlinie mit dem Datum der folgenden Nachricht (auch vor der ersten Nachricht der Liste). Heute zeigt jede Nachricht nur die Uhrzeit (`fmtTime`), das Datum steht nur im `title` der Zeitangabe (`apps/web/src/views/Chat.tsx`).
  - Tag in der Zeitzone des Spielers bestimmen (nicht UTC); Datum über die Sprachdateien formatieren, evtl. „Heute“/„Gestern“ statt Datum.
  - Zugänglich: Trenner als Überschrift bzw. `role="separator"` mit Text, Farben über Theme-Variablen; auf dem Smartphone (360 px) prüfen.
  - Reine Logik (Tagesgrenzen zwischen Nachrichten) als Funktion mit Unit-Test, dazu ein Browser-Test im Chat. Nur Client → Patch-Version.
- [x] **Neuigkeiten und Hilfe auch außerhalb des Spiels** → umgesetzt in 0.63.1 (eigene Seiten `InfoPage` ohne Spiel, Links auf dem Startbildschirm; GitHub-Pages-Seiten außerhalb der App nicht umgesetzt, die App-Adressen `#help`/`#news` sind direkt verlinkbar) (2026-12-09): Heute ist ohne laufendes Spiel nur die Anleitung (`#gameplay`) als eigene Seite erreichbar; `#news` und `#help` führen ohne Spiel erst zum Startbildschirm und öffnen sich erst nach dem Spielstart. Interessierte sollen vor dem ersten Spiel sehen, was sich zuletzt geändert hat und wie das Spiel funktioniert.
  - Wie `#gameplay` als eigenständige Seiten ohne Spielstand, mit Zurück-Link; auf dem Startbildschirm sichtbare Links (Neuigkeiten mit „Neu“-Hinweis, Hilfe).
  - Hilfe-Themen mit eigenen Werten (`HelpValues`: „Deine Dauern jetzt“ usw.) ohne Spiel mit den Grundwerten bzw. ohne diesen Absatz anzeigen; Neuigkeiten erst als gelesen markieren, wenn sie wirklich geöffnet wurden (heute nur im Spiel, siehe `App.tsx`).
  - Evtl. auch außerhalb der App erreichbar, z. B. als Seiten bzw. Abschnitte auf GitHub Pages neben der Anleitung (`docs/gameplay*.md`, `CHANGELOG.md`).
  - Nur Client → Patch-Version; Browser-Tests Desktop und Smartphone (Startbildschirm → Neuigkeiten/Hilfe → zurück).

**T. Ausbau der PWA (Stand 2026-12-09, nach 0.57.2)**
Grundlage: Manifest, Symbole, Service Worker und Einzelspiel offline (0.57.2), Text-/Tonhinweise im Spiel (0.57.1).
- [x] **Update-Ablauf des Service Workers** → umgesetzt in 0.60.1 (wartender Worker, `SKIP_WAITING` über „Jetzt neu laden“, andere Fenster laden beim Wechsel neu) (offener Punkt aus P „PWA“): Ein neuer Service Worker übernimmt heute sofort (`skipWaiting`) und löscht den alten Cache, während noch alte Seiten laufen; nachgeladene Teile (z. B. die Anleitung) können dann fehlen. Stattdessen wartet er, bis der Spieler im Hinweis „Neue Version“ auf „Jetzt neu laden“ tippt; dann übernimmt er und die Seite lädt neu. Bei erkannter neuer Version (`version.json`) sofort `registration.update()`. Nur Client → Patch.
- [x] **System-Benachrichtigungen bei Tab im Hintergrund** → umgesetzt in 0.60.3 (Spalte „System“ in den Einstellungen): Die Ereignisse aus `useNotifications` zusätzlich per `registration.showNotification()`, wenn das Fenster nicht sichtbar ist; Klick öffnet den passenden Reiter. Neuer Kanal „System“ in den Einstellungen, Erlaubnis erst nach Nutzeraktion anfragen. Wirkt nur, solange die App läuft. Nur Client → Patch.
- [x] **Zähler auf dem App-Symbol** → umgesetzt in 0.60.3 (ungelesener Chat plus verpasste Meldungen) (`navigator.setAppBadge`): ungelesene Nachrichten und Berichte. Chromium und iOS ab 16.4 (installiert). Zusammen mit den System-Benachrichtigungen umsetzbar.
- [x] **Eigener Installieren-Knopf** → umgesetzt in 0.60.2 (Einstellungen → App): `beforeinstallprompt` abfangen und im Menü bzw. in den Einstellungen anbieten; auf iOS eine kurze Anleitung („Teilen → Zum Home-Bildschirm“). Ausblenden, wenn bereits installiert (`display-mode: standalone`).
- [x] **Shortcuts im Manifest** → umgesetzt in 0.60.2 (Manifest je Sprache, beim Build aus den Sprachdateien erzeugt): langer Druck auf das App-Symbol springt zu Flotte, Berichten oder Nachrichten (vorhandene Hash-Adressen). Texte der Shortcuts im Manifest sind nur einsprachig – Sprache klären.
- [x] **Dauerhafter Speicher** → umgesetzt in 0.60.2 (automatisch als installierte App, sonst Knopf in Einstellungen → App): `navigator.storage.persist()`, damit der Browser den Einzelspiel-Stand nicht beim Aufräumen löscht (wichtig auf iOS).
- [ ] **Teilen (Web Share API):** Kampf- und Spionageberichte als Text teilen (Austauschformat `[QR-INTEL v1 …]` gibt es schon); ohne Unterstützung weiter Kopieren.
- [ ] **Einzelspiel-Stand in IndexedDB:** mehr Platz, asynchron, mehrere Spielstände möglich; Übernahme bestehender Stände aus `localStorage`.
- [ ] **Web-Push-Benachrichtigungen** (eigene Phase, Server): Angriff, Spionage, fertiger Bau, Chat auch bei geschlossener App. VAPID-Schlüssel, Push-Zugang je Konto in der Datenbank, Versand beim Tick (z. B. Paket `web-push`), Auswahl der Ereignisse je Konto, Abmelden. Auf iOS nur bei installierter App. Offen: für alle oder Premium (siehe Premium-Funktionen).

**Wartung & Betrieb (offen, Stand 2026-12-05)**
- ~~**GitHub Actions anheben**~~ → erledigt 2026-12-05: checkout@v7, setup-node@v7, configure-pages@v6, upload-pages-artifact@v5, deploy-pages@v5 (jeweils neueste Hauptversion laut GitHub-Releases).
- **Veröffentlichung nur per Versions-Tag** (2026-12-05): Der Pages-Workflow läuft nur bei Tags `v*` (und manuell). Ein Schritt prüft, dass der Tag zur Version in `package.json` passt. In der Umgebung `github-pages` sind Tags `v*` zum Veröffentlichen freigegeben.
- **Sicherungszweig aufräumen:** Der lokale Zweig `backup-before-email-rewrite` enthält die Historie vor dem Umschreiben der Commit-Adresse. Er ist nicht gepusht und kann gelöscht werden, sobald die neue Historie geprüft ist. Dazu gehört auch `refs/original/`, das `git filter-branch` hinterlassen hat.
- ~~**Dauerhafter Online-Betrieb**~~ → erledigt mit Phase 39 (Spielserver auf Hetzner, feste Adresse im Client).
- ~~**Browser-Tests in CI**~~ → erledigt 2026-12-05: eigener Workflow `.github/workflows/e2e.yml` bei Pushes auf master, die die App betreffen (und manuell). Linux-Runner mit Chromium und WebKit, Browser-Cache je Playwright-Version, veraltete Läufe werden abgebrochen, in CI eine Wiederholung bei Fehlschlag (als „flaky“ gemeldet), Bericht als Artefakt bei Fehlern. Für öffentliche Repositories kostenlos; würde das Repository privat, nur noch manuell oder bei Tags starten.

**Bereits woanders eingeplant**
- Datenbank: Sie kommt mit Phase 24 (Konten, Sitzungen), voraussichtlich zuerst SQLite und später bei Bedarf PostgreSQL. Den Spielstand dorthin zu übernehmen, entscheidet sich dann.
- Bau-/Annex- und Forschungs-Warteschlange: umgesetzt in Phase 25 für alle; ob sie Premium werden, entscheidet sich beim Premium-Account.
