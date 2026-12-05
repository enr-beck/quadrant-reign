# So spielt sich Quadrant Reign

<!-- app:skip -->
*English version: [gameplay.md](gameplay.md). Dieselbe Anleitung gibt es im Spiel: „Spielanleitung“ auf dem Startbildschirm und im Reiter „Hilfe“.*
<!-- /app:skip -->

Quadrant Reign ist ein tick-basiertes Weltraum-Strategiespiel. Die Zeit vergeht in **Ticks**. Im Einzelspiel drückst du *Nächster Tick* oder schaltest den Auto-Tick ein; auf einem Server vergeht alle paar Sekunden ein Tick. In jedem Tick produziert dein Imperium Ressourcen, und Bau, Forschung und Flotten rücken einen Schritt weiter. Zwischen den Ticks gibst du deine Befehle.

Die Screenshots zeigen ein Einzelspiel bei Tick 100: das terranische Imperium *Nova Dominion* gegen vier KI-Imperien.

## Ein Spiel beginnen

![Startbildschirm mit Rassenwahl](screenshots/de/01-start.png)

Gib deinem Imperium einen Namen und wähle eine von vier Rassen. Jede Rasse hat eigene Boni und eigene Schiffe:

- **Terraner:** ausgewogen, mit starker Wirtschaft
- **Drakoniden:** stark im Angriff
- **Eloniden:** Meister der Spionage
- **Tech-Kollektiv:** günstige Massenproduktion

Im Einzelspiel wählst du außerdem die Zahl der KI-Gegner und auf Wunsch einen Seed für eine wiederholbare Partie. *Online* tritt stattdessen einem gemeinsamen Spielserver bei.

## Kommandozentrale

![Kommandozentrale mit Auftrag, Imperium, Aufträgen in Arbeit, Ereignissen und Verlauf](screenshots/de/02-command-center.png)

Die Kommandozentrale ist deine Startansicht:

- **Statusleiste** (oben): Tick, Credits und Titanium mit Einnahmen je Tick, Quadranten, Schiffskapazität und Anfängerschutz
- **Auftrag:** die aktuelle Aufgabe einer Kette aus 13 Aufträgen. Die ersten acht sind das Tutorial. Jeder Auftrag bringt eine Belohnung, und *Hingehen* öffnet die passende Ansicht.
- **Imperium, Aufträge in Arbeit und Flottenbewegungen**
- **Letzte Ereignisse:** fertige Gebäude und Schiffe, Handel, Kämpfe, Spionage
- **Verlauf:** ein Liniendiagramm deines Imperiums über die letzten 100 Ticks

Der Verlauf wechselt zwischen Punkten, Platz, Quadranten, Credits und Titanium. Beim Platz steht Platz 1 oben:

![Verlauf des Platzes über 100 Ticks](screenshots/de/03-history-rank.png)

Zeig oder tippe auf das Diagramm für den Wert eines einzelnen Ticks. *Werte als Tabelle* listet alle Werte auf.

## Wirtschaft: Quadranten und Einrichtungen

![Quadranten mit Einrichtungen, Kosten und Bauaufträgen](screenshots/de/04-quadrants.png)

Dein Imperium besteht aus Raum**quadranten**. Auf jedem Quadranten steht eine Einrichtung:

| Einrichtung | Wirkung |
|---|---|
| Weltraumhafen | erzeugt Credits |
| Titanium-Mine | fördert Titanium |
| Dock | erhöht die Schiffskapazität |
| Späher-Station | stärkt Angriff und Verteidigung |
| Konstruktionshalle | macht Schiffe günstiger |

Sind alle Quadranten bebaut, annektierst du neue. Jeder weitere Quadrant kostet etwas mehr als der vorige. *Max* trägt die größte Menge ein, die du dir leisten kannst. Gesperrte Knöpfe nennen immer den Grund.

## Werft und Flotte

![Werft mit Kampf- und Spionageschiffen](screenshots/de/05-shipyard.png)

Jede Rasse hat vier Kampfschiffe und ein Spionageschiff. Schiffe kosten Credits und Titanium, brauchen mehrere Ticks Bauzeit und belegen **Kapazität**, die von Quadranten und Docks kommt.

## Forschung

![Forschungsbaum mit drei Ebenen](screenshots/de/06-research.png)

Der Forschungsbaum hat drei Ebenen. Höhere Ebenen kosten mehr, dauern länger und setzen frühere Forschungen voraus. Es läuft immer nur eine Forschung. Jede Stufe verteuert nur die nächste Stufe derselben Forschung.

## Markt

![Markt mit Kursgraph, Kauf und Verkauf](screenshots/de/07-market.png)

Auf dem Markt tauschst du Titanium gegen Credits, zu einem Kurs, der für alle Imperien gilt. Kaufen hebt den Kurs, Verkaufen senkt ihn. Jeden Tick bewegt er sich ein Stück zurück zum Grundkurs. Das Diagramm zeigt den Schlusskurs der letzten 100 Ticks, und die Vorschau sagt dir vor dem Handel, was er kostet.

## Galaxie: Spionage und Angriffe

![Galaxie mit erreichbaren Zielen und geöffnetem Angriffsformular](screenshots/de/08-galaxy.png)

Die Galaxie listet die anderen Imperien. Ausspionieren oder angreifen darfst du nur Imperien in deinem **Punktekorridor**, von der Hälfte bis zum Doppelten deiner eigenen Punkte. Neu gestartete Imperien stehen eine Zeit lang unter Schutz, und nach einem Angriff gilt für dasselbe Ziel eine Wartezeit. Greift dich jemand an, bekommst du ein **Racherecht**: Eine Zeit lang darfst du den Angreifer auch außerhalb des Korridors angreifen und ausspionieren. Die Galaxie markiert solche Ziele, und dein erster Gegenangriff verbraucht das Recht.

- **Spionage:** Aufklärung zeigt die Stärke eines Ziels, Diebstahl und Sabotage schaden ihm. Der Erfolg hängt von deinem Spionageangriff gegen die Spionageabwehr des Ziels ab; eine gescheiterte Mission kostet Spione und verrät den Absender.
- **Angriff:** Wähle Schiffe und entsende eine Flotte. Sie fliegt zum Ziel, kämpft bei der Ankunft, und die Überlebenden kehren heim. Ein gewonnener Kampf erobert Quadranten.

## Rangliste

![Rangliste mit Imperiums-Treemap und Tabelle](screenshots/de/09-ranking.png)

Die Rangliste ordnet alle Imperien nach Punkten aus Quadranten, Einrichtungen und Schiffen. Die Treemap über der Tabelle zeigt jedes Imperium als Kachel: Ihre Fläche sind die Punkte, ihre Farbe die Rasse. Dein eigenes Imperium ist umrandet.

## Berichte

![Berichte, gefiltert auf Kämpfe, mit geöffnetem Kampfbericht](screenshots/de/10-reports.png)

Die Berichte sammeln alles, was deinem Imperium passiert ist. Filtere nach Kampf, Spionage oder Wirtschaft und öffne einen Kampf- oder Spionagebericht für die Einzelheiten.

## Hilfe und Neuigkeiten

![Hilfe mit Themen und Suche](screenshots/de/11-help.png)

Der Reiter *Hilfe* erklärt jede Regel mit den aktuellen Zahlen des Spiels und hat eine Volltextsuche. *Neuigkeiten* listet, was sich in jeder Version geändert hat. Erscheint eine neue Version, während das Spiel offen ist, bietet ein Hinweis oben auf der Seite einen Link zum Neuladen; dein Spielstand bleibt erhalten.

## Auf dem Smartphone

<p>
  <img src="screenshots/de/12-mobile-command-center.png" alt="Kommandozentrale auf dem Smartphone" width="300">
  <img src="screenshots/de/13-mobile-market.png" alt="Markt mit Kursgraph auf dem Smartphone" width="300">
</p>

Die Oberfläche passt sich schmalen Bildschirmen an: Tabellen werden zu Karten, die Reiter lassen sich seitlich wischen, und alle Bedienelemente sind groß genug zum Tippen.

<!-- app:skip -->
## Über die Screenshots

Die Screenshots sind erzeugt, nicht von Hand gemacht. `npm run screenshots` simuliert mit dem Spielkern eine Partie: 90 Ticks lang steuert die KI das eigene Imperium, danach 10 Ticks ein Skript. Anschließend öffnet es jede Ansicht im Browser und speichert die Bilder in `docs/screenshots/en/` und `docs/screenshots/de/`, einmal je Sprache der Oberfläche. Nach Änderungen an der Oberfläche erneut ausführen, damit die Bilder aktuell bleiben. Vorher `npm run dev` beenden: Der Lauf startet einen eigenen Webserver.
<!-- /app:skip -->
