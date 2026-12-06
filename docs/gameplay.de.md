# So spielt sich Quadrant Reign

<!-- app:skip -->
*English version: [gameplay.md](gameplay.md). Dieselbe Anleitung gibt es im Spiel: „Spielanleitung“ auf dem Startbildschirm und im Reiter „Hilfe“.*
<!-- /app:skip -->

Quadrant Reign ist ein tick-basiertes Weltraum-Strategiespiel. Die Zeit vergeht in **Ticks**. Im Einzelspiel drückst du *Nächster Tick* oder schaltest den Auto-Tick ein; auf einem Server vergeht alle paar Sekunden ein Tick. In jedem Tick produziert dein Imperium Ressourcen, und Bau, Forschung und Flotten rücken einen Schritt weiter. Zwischen den Ticks gibst du deine Befehle.

Die Screenshots zeigen ein Einzelspiel bei Tick 100: das terranische Imperium *Nova Dominion* gegen vier KI-Imperien.

## Ein Spiel beginnen

![Startbildschirm mit Rassenwahl](screenshots/de/01-start.png)

Gib deinem Imperium einen Namen und wähle eine von sechs Rassen. Jede Rasse hat eigene Boni und eigene Schiffe:

- **Terraner:** ausgewogen, mit starker Wirtschaft
- **Drakoniden:** stark im Angriff
- **Eloniden:** Meister der Spionage
- **Tech-Kollektiv:** günstige Massenproduktion
- **Korund-Clans:** viel Titanium, günstige Einrichtungen und starke Verteidigung, dafür schwächer im Angriff
- **Lumen-Orden:** schnelle und günstige Forschung, dafür weniger Schiffskapazität

Alle Boni und Schiffe stehen weiter unten im Abschnitt „Rassen und ihre Schiffe“.

Im Einzelspiel wählst du außerdem die Zahl der KI-Gegner und auf Wunsch einen Seed für eine wiederholbare Partie. *Online* tritt stattdessen einem gemeinsamen Spielserver bei. Dort meldest du dich mit einem Konto an (Benutzername und Passwort, keine E-Mail-Adresse) und spielst dein Imperium so auf jedem Gerät; im Reiter *Chat* schreibst du allen Spielern der Partie. Im Reiter *Konto* änderst du dein Passwort, lädst alle Daten herunter, die der Server zu dir speichert, oder löschst dein Konto. Dann übernimmt die KI dein Imperium unter einem KI-Namen, und deine Chatnachrichten werden entfernt.

## Kommandozentrale

![Kommandozentrale mit Auftrag, Imperium, Aufträgen in Arbeit, Ereignissen und Verlauf](screenshots/de/02-command-center.png)

Die Kommandozentrale ist deine Startansicht:

- **Statusleiste** (oben): Tick, Credits und Titanium mit Einnahmen je Tick, Quadranten, Schiffskapazität und Anfängerschutz
- **Auftrag:** die aktuelle Aufgabe einer Kette aus 13 Aufträgen. Die ersten acht sind das Tutorial. Jeder Auftrag bringt eine Belohnung, und *Hingehen* öffnet die passende Ansicht.
- **Imperium, Aufträge in Arbeit und Flottenbewegungen**
- **Letzte Ereignisse:** fertige Gebäude und Schiffe, Handel, Kämpfe, Spionage
- **Verlauf:** ein Liniendiagramm deines Imperiums über bis zu 1.000 Ticks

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

## Rassen und ihre Schiffe

Jede Rasse hat feste Boni, vier eigene Kampfschiffe und ein Spionageschiff. Was die Boni bewirken:

- **Angriff** und **Verteidigung** gelten für alle Kampfschiffe und kommen zu Forschung und Späher-Stationen hinzu. Mit geringeren **Kampfverlusten** verlierst du in jedem Kampf weniger eigene Schiffe, mit mehr **eroberten Quadranten** gewinnst du bei einem erfolgreichen Angriff mehr Land.
- **Spionageangriff** stärkt deine Missionen, **Spionageabwehr** schützt dich vor fremden. Geringere **Spionageverluste** kosten dich weniger Spione je Mission, eine zusätzliche **Spionageaktion** erlaubt eine Mission mehr je Tick.
- **Kostenboni** senken den Preis von Schiffen und neuen Quadranten, zusätzlich zum Rabatt der Konstruktionshallen. Günstigere **Einrichtungskosten** gelten für Credits und Titanium jeder Einrichtung.
- Mehr **Titanium-Produktion** kommt zum Bonus der Tiefenbohrer hinzu. Geringere **Forschungskosten** und kürzere **Forschungsdauer** gelten für jede Stufe jeder Forschung.
- **Nachteile** sind als solche markiert. Bisher haben nur die Korund-Clans und der Lumen-Orden welche.

Die Tabellen zeigen die Werte mit Rassenbonus, in Klammern den Grundwert, wenn er abweicht. Forschung, Späher-Stationen und Konstruktionshallen kommen im Spiel noch hinzu. Beim Spionageschiff stehen unter Angriff und Verteidigung sein Spionageangriff und seine Spionageabwehr. Dieselben Angaben findet die Hilfe im Spiel unter „Rassen & ihre Schiffe“.

<!-- races:start -->
<!-- Generated by `npm run docs` from the game constants. Do not edit by hand. -->

### Terraner

*Ausgewogen mit starker Wirtschaft.*

**Boni:** +25 % Verteidigung, +20 % Credits-Produktion, −25 % Quadranten-Kosten, +10 % Schiffskapazität

<table class="data race-ships">
<thead><tr><th>Schiff</th><th>Art</th><th class="num">Angriff</th><th class="num">Verteidigung</th><th class="num">Credits</th><th class="num">Titanium</th><th class="num">Bauzeit</th></tr></thead>
<tbody>
<tr><td>Patrouillenjäger</td><td data-label="Art">Kampf</td><td class="num" data-label="Angriff">4</td><td class="num" data-label="Verteidigung">5 (4)</td><td class="num" data-label="Credits">1.500</td><td class="num" data-label="Titanium">100</td><td class="num" data-label="Bauzeit">4 Ticks</td></tr>
<tr><td>Geleitfregatte</td><td data-label="Art">Kampf</td><td class="num" data-label="Angriff">9</td><td class="num" data-label="Verteidigung">12,5 (10)</td><td class="num" data-label="Credits">4.000</td><td class="num" data-label="Titanium">400</td><td class="num" data-label="Bauzeit">8 Ticks</td></tr>
<tr><td>Zerstörer</td><td data-label="Art">Kampf</td><td class="num" data-label="Angriff">20</td><td class="num" data-label="Verteidigung">25 (20)</td><td class="num" data-label="Credits">9.000</td><td class="num" data-label="Titanium">1.000</td><td class="num" data-label="Bauzeit">12 Ticks</td></tr>
<tr><td>Schlachtkreuzer</td><td data-label="Art">Kampf</td><td class="num" data-label="Angriff">45</td><td class="num" data-label="Verteidigung">56,25 (45)</td><td class="num" data-label="Credits">20.000</td><td class="num" data-label="Titanium">2.500</td><td class="num" data-label="Bauzeit">16 Ticks</td></tr>
<tr><td>Schattenläufer</td><td data-label="Art">Spionage</td><td class="num" data-label="Angriff">5</td><td class="num" data-label="Verteidigung">5</td><td class="num" data-label="Credits">2.500</td><td class="num" data-label="Titanium">200</td><td class="num" data-label="Bauzeit">6 Ticks</td></tr>
</tbody>
</table>

### Drakoniden

*Offensive Kriegerrasse.*

**Boni:** +40 % Angriff, +20 % Verteidigung, −30 % Kampfverluste, +20 % eroberte Quadranten

<table class="data race-ships">
<thead><tr><th>Schiff</th><th>Art</th><th class="num">Angriff</th><th class="num">Verteidigung</th><th class="num">Credits</th><th class="num">Titanium</th><th class="num">Bauzeit</th></tr></thead>
<tbody>
<tr><td>Klauenjäger</td><td data-label="Art">Kampf</td><td class="num" data-label="Angriff">8,4 (6)</td><td class="num" data-label="Verteidigung">3,6 (3)</td><td class="num" data-label="Credits">1.600</td><td class="num" data-label="Titanium">120</td><td class="num" data-label="Bauzeit">4 Ticks</td></tr>
<tr><td>Schuppenfregatte</td><td data-label="Art">Kampf</td><td class="num" data-label="Angriff">16,8 (12)</td><td class="num" data-label="Verteidigung">9,6 (8)</td><td class="num" data-label="Credits">4.200</td><td class="num" data-label="Titanium">450</td><td class="num" data-label="Bauzeit">8 Ticks</td></tr>
<tr><td>Flammenkreuzer</td><td data-label="Art">Kampf</td><td class="num" data-label="Angriff">36,4 (26)</td><td class="num" data-label="Verteidigung">19,2 (16)</td><td class="num" data-label="Credits">9.500</td><td class="num" data-label="Titanium">1.100</td><td class="num" data-label="Bauzeit">12 Ticks</td></tr>
<tr><td>Lindwurm-Schlachtschiff</td><td data-label="Art">Kampf</td><td class="num" data-label="Angriff">81,2 (58)</td><td class="num" data-label="Verteidigung">43,2 (36)</td><td class="num" data-label="Credits">21.000</td><td class="num" data-label="Titanium">2.700</td><td class="num" data-label="Bauzeit">16 Ticks</td></tr>
<tr><td>Nebelpirscher</td><td data-label="Art">Spionage</td><td class="num" data-label="Angriff">4</td><td class="num" data-label="Verteidigung">4</td><td class="num" data-label="Credits">2.500</td><td class="num" data-label="Titanium">200</td><td class="num" data-label="Bauzeit">6 Ticks</td></tr>
</tbody>
</table>

### Eloniden

*Meister der Spionage.*

**Boni:** −20 % Spionageschiff-Kosten, +25 % Spionageangriff, +15 % Spionageabwehr, −50 % Spionageverluste, +1 Spionageaktion/Tick

<table class="data race-ships">
<thead><tr><th>Schiff</th><th>Art</th><th class="num">Angriff</th><th class="num">Verteidigung</th><th class="num">Credits</th><th class="num">Titanium</th><th class="num">Bauzeit</th></tr></thead>
<tbody>
<tr><td>Lichtgleiter</td><td data-label="Art">Kampf</td><td class="num" data-label="Angriff">3</td><td class="num" data-label="Verteidigung">4</td><td class="num" data-label="Credits">1.400</td><td class="num" data-label="Titanium">90</td><td class="num" data-label="Bauzeit">4 Ticks</td></tr>
<tr><td>Prismafregatte</td><td data-label="Art">Kampf</td><td class="num" data-label="Angriff">8</td><td class="num" data-label="Verteidigung">9</td><td class="num" data-label="Credits">3.800</td><td class="num" data-label="Titanium">380</td><td class="num" data-label="Bauzeit">8 Ticks</td></tr>
<tr><td>Spektralkreuzer</td><td data-label="Art">Kampf</td><td class="num" data-label="Angriff">18</td><td class="num" data-label="Verteidigung">19</td><td class="num" data-label="Credits">8.600</td><td class="num" data-label="Titanium">950</td><td class="num" data-label="Bauzeit">12 Ticks</td></tr>
<tr><td>Sternenarche</td><td data-label="Art">Kampf</td><td class="num" data-label="Angriff">40</td><td class="num" data-label="Verteidigung">42</td><td class="num" data-label="Credits">19.000</td><td class="num" data-label="Titanium">2.400</td><td class="num" data-label="Bauzeit">16 Ticks</td></tr>
<tr><td>Flüsterkundschafter</td><td data-label="Art">Spionage</td><td class="num" data-label="Angriff">8,75 (7)</td><td class="num" data-label="Verteidigung">6,9 (6)</td><td class="num" data-label="Credits">2.000 (2.500)</td><td class="num" data-label="Titanium">160 (200)</td><td class="num" data-label="Bauzeit">6 Ticks</td></tr>
</tbody>
</table>

### Tech-Kollektiv

*Masse und günstiger Bau.*

**Boni:** −40 % Quadranten-Kosten, −35 % Kampfschiff-Kosten, −40 % Spionageschiff-Kosten

<table class="data race-ships">
<thead><tr><th>Schiff</th><th>Art</th><th class="num">Angriff</th><th class="num">Verteidigung</th><th class="num">Credits</th><th class="num">Titanium</th><th class="num">Bauzeit</th></tr></thead>
<tbody>
<tr><td>Arbeitsdrohne</td><td data-label="Art">Kampf</td><td class="num" data-label="Angriff">3</td><td class="num" data-label="Verteidigung">3</td><td class="num" data-label="Credits">975 (1.500)</td><td class="num" data-label="Titanium">65 (100)</td><td class="num" data-label="Bauzeit">4 Ticks</td></tr>
<tr><td>Schwarmjäger</td><td data-label="Art">Kampf</td><td class="num" data-label="Angriff">7</td><td class="num" data-label="Verteidigung">7</td><td class="num" data-label="Credits">2.600 (4.000)</td><td class="num" data-label="Titanium">260 (400)</td><td class="num" data-label="Bauzeit">8 Ticks</td></tr>
<tr><td>Monolith</td><td data-label="Art">Kampf</td><td class="num" data-label="Angriff">15</td><td class="num" data-label="Verteidigung">17</td><td class="num" data-label="Credits">5.850 (9.000)</td><td class="num" data-label="Titanium">650 (1.000)</td><td class="num" data-label="Bauzeit">12 Ticks</td></tr>
<tr><td>Konstrukt-Koloss</td><td data-label="Art">Kampf</td><td class="num" data-label="Angriff">34</td><td class="num" data-label="Verteidigung">38</td><td class="num" data-label="Credits">13.000 (20.000)</td><td class="num" data-label="Titanium">1.625 (2.500)</td><td class="num" data-label="Bauzeit">16 Ticks</td></tr>
<tr><td>Sondenknoten</td><td data-label="Art">Spionage</td><td class="num" data-label="Angriff">4</td><td class="num" data-label="Verteidigung">5</td><td class="num" data-label="Credits">1.500 (2.500)</td><td class="num" data-label="Titanium">120 (200)</td><td class="num" data-label="Bauzeit">6 Ticks</td></tr>
</tbody>
</table>

### Korund-Clans

*Bergleute und Festungsbauer.*

**Boni:** +15 % Verteidigung, +30 % Titanium-Produktion, −20 % Einrichtungskosten, −15 % Angriff (Nachteil)

<table class="data race-ships">
<thead><tr><th>Schiff</th><th>Art</th><th class="num">Angriff</th><th class="num">Verteidigung</th><th class="num">Credits</th><th class="num">Titanium</th><th class="num">Bauzeit</th></tr></thead>
<tbody>
<tr><td>Bohrkutter</td><td data-label="Art">Kampf</td><td class="num" data-label="Angriff">2,55 (3)</td><td class="num" data-label="Verteidigung">5,75 (5)</td><td class="num" data-label="Credits">1.400</td><td class="num" data-label="Titanium">160</td><td class="num" data-label="Bauzeit">4 Ticks</td></tr>
<tr><td>Bollwerk-Fregatte</td><td data-label="Art">Kampf</td><td class="num" data-label="Angriff">5,95 (7)</td><td class="num" data-label="Verteidigung">13,8 (12)</td><td class="num" data-label="Credits">3.700</td><td class="num" data-label="Titanium">550</td><td class="num" data-label="Bauzeit">8 Ticks</td></tr>
<tr><td>Kristallkreuzer</td><td data-label="Art">Kampf</td><td class="num" data-label="Angriff">13,6 (16)</td><td class="num" data-label="Verteidigung">29,9 (26)</td><td class="num" data-label="Credits">8.400</td><td class="num" data-label="Titanium">1.400</td><td class="num" data-label="Bauzeit">12 Ticks</td></tr>
<tr><td>Bergfeste</td><td data-label="Art">Kampf</td><td class="num" data-label="Angriff">30,6 (36)</td><td class="num" data-label="Verteidigung">64,4 (56)</td><td class="num" data-label="Credits">19.000</td><td class="num" data-label="Titanium">3.400</td><td class="num" data-label="Bauzeit">16 Ticks</td></tr>
<tr><td>Bebensonde</td><td data-label="Art">Spionage</td><td class="num" data-label="Angriff">3</td><td class="num" data-label="Verteidigung">7</td><td class="num" data-label="Credits">2.400</td><td class="num" data-label="Titanium">260</td><td class="num" data-label="Bauzeit">6 Ticks</td></tr>
</tbody>
</table>

### Lumen-Orden

*Gelehrte mit schneller Forschung.*

**Boni:** +10 % Spionageabwehr, −25 % Forschungskosten, −20 % Forschungsdauer, −10 % Schiffskapazität (Nachteil)

<table class="data race-ships">
<thead><tr><th>Schiff</th><th>Art</th><th class="num">Angriff</th><th class="num">Verteidigung</th><th class="num">Credits</th><th class="num">Titanium</th><th class="num">Bauzeit</th></tr></thead>
<tbody>
<tr><td>Lichtsucher</td><td data-label="Art">Kampf</td><td class="num" data-label="Angriff">4</td><td class="num" data-label="Verteidigung">3</td><td class="num" data-label="Credits">1.400</td><td class="num" data-label="Titanium">100</td><td class="num" data-label="Bauzeit">4 Ticks</td></tr>
<tr><td>Archivar-Fregatte</td><td data-label="Art">Kampf</td><td class="num" data-label="Angriff">9</td><td class="num" data-label="Verteidigung">9</td><td class="num" data-label="Credits">3.900</td><td class="num" data-label="Titanium">400</td><td class="num" data-label="Bauzeit">8 Ticks</td></tr>
<tr><td>Refraktor-Kreuzer</td><td data-label="Art">Kampf</td><td class="num" data-label="Angriff">21</td><td class="num" data-label="Verteidigung">18</td><td class="num" data-label="Credits">9.000</td><td class="num" data-label="Titanium">1.000</td><td class="num" data-label="Bauzeit">12 Ticks</td></tr>
<tr><td>Lichtdom</td><td data-label="Art">Kampf</td><td class="num" data-label="Angriff">46</td><td class="num" data-label="Verteidigung">42</td><td class="num" data-label="Credits">20.000</td><td class="num" data-label="Titanium">2.500</td><td class="num" data-label="Bauzeit">16 Ticks</td></tr>
<tr><td>Schimmersonde</td><td data-label="Art">Spionage</td><td class="num" data-label="Angriff">5</td><td class="num" data-label="Verteidigung">6,6 (6)</td><td class="num" data-label="Credits">2.500</td><td class="num" data-label="Titanium">200</td><td class="num" data-label="Bauzeit">6 Ticks</td></tr>
</tbody>
</table>

<!-- races:end -->

## Forschung

![Forschungsbaum mit drei Ebenen](screenshots/de/06-research.png)

Der Forschungsbaum hat drei Ebenen. Höhere Ebenen kosten mehr, dauern länger und setzen frühere Forschungen voraus. Es läuft immer nur eine Forschung. Jede Stufe verteuert nur die nächste Stufe derselben Forschung.

## Warteschlangen

Für Einrichtungen, Schiffe, Quadranten und Forschung gibt es je eine Warteschlange mit bis zu 10 Einträgen. *Einreihen* neben *Bauen*, *Annektieren* oder *Starten* stellt einen Auftrag ans Ende, statt ihn sofort zu beginnen. Am Ende jedes Ticks startet der erste Eintrag, sobald Ressourcen, freie Quadranten und Schiffskapazität reichen; erst dann wird bezahlt, zu den üblichen Kosten und Bauzeiten. Die Einträge starten strikt der Reihe nach, mit den Pfeilen und ✕ änderst du die Reihenfolge oder entfernst sie. Eine eingereihte Forschung beginnt, sobald die laufende fertig ist.

## Markt

![Markt mit Kursgraph, Kauf und Verkauf](screenshots/de/07-market.png)

Auf dem Markt tauschst du Titanium gegen Credits, zu einem Kurs, der für alle Imperien gilt. Kaufen hebt den Kurs, Verkaufen senkt ihn. Jeden Tick bewegt er sich ein Stück zurück zum Grundkurs. Das Diagramm zeigt den Schlusskurs der letzten bis zu 1.000 Ticks, und die Vorschau sagt dir vor dem Handel, was er kostet.

## Galaxie: Spionage und Angriffe

![Galaxie mit erreichbaren Zielen und geöffnetem Angriffsformular](screenshots/de/08-galaxy.png)

Die Galaxie listet die anderen Imperien. Ausspionieren oder angreifen darfst du nur Imperien in deinem **Punktekorridor**, von der Hälfte bis zum Doppelten deiner eigenen Punkte. Neu gestartete Imperien stehen eine Zeit lang unter Schutz (den eigenen kannst du in der Galaxie vorzeitig beenden, aber nicht wieder einschalten), und nach einem Angriff gilt für dasselbe Ziel eine Wartezeit. Greift dich jemand an, bekommst du ein **Racherecht**: Eine Zeit lang darfst du den Angreifer auch außerhalb des Korridors angreifen und ausspionieren. Die Galaxie markiert solche Ziele, und dein erster Gegenangriff verbraucht das Recht.

- **Spionage:** Aufklärung zeigt die Stärke eines Ziels, Diebstahl und Sabotage schaden ihm. Der Erfolg hängt von deinem Spionageangriff gegen die Spionageabwehr des Ziels ab; eine gescheiterte Mission kostet Spione und verrät den Absender.
- **Angriff:** Wähle Schiffe und entsende eine Flotte. Sie fliegt zum Ziel, kämpft bei der Ankunft, und die Überlebenden kehren heim. Ein gewonnener Kampf erobert Quadranten.

## Rangliste

![Rangliste mit Imperiums-Treemap und Tabelle](screenshots/de/09-ranking.png)

Die Rangliste ordnet alle Imperien nach Punkten aus Quadranten, Einrichtungen und Schiffen. Die Treemap über der Tabelle zeigt jedes Imperium als Kachel: Ihre Fläche sind die Punkte, ihre Farbe die Rasse. Dein eigenes Imperium ist umrandet.

## Berichte

![Berichte, gefiltert auf Kämpfe, mit geöffnetem Kampfbericht](screenshots/de/10-reports.png)

Die Berichte sammeln alles, was deinem Imperium passiert ist. Filtere nach Kampf, Spionage oder Wirtschaft und öffne einen Kampf- oder Spionagebericht für die Einzelheiten.

## Während du weg warst

Kommst du nach mindestens drei Ticks zurück – nach dem Neuladen, beim Öffnen der Online-Partie oder wenn du zum Tab zurückwechselst –, steht über dem Reiter eine Zusammenfassung: wie oft du angegriffen wurdest und wie viele Angriffe du abgewehrt hast, ein neues Racherecht, deine eigenen Angriffe, Spionage gegen dich und deine Spionageberichte, fertige Einrichtungen, Schiffe und Forschungsstufen, Platz und Punkte vorher und nachher sowie die neuesten Berichte als Links. Steht der Bau oder die Forschung still, führt ein Knopf direkt dorthin. *Verstanden* schließt die Zusammenfassung.

Läuft das Spiel in einem Tab im Hintergrund, zählt der Tab-Titel neue Angriffe auf dich und bemerkte Spionage, z. B. „(2) Quadrant Reign“.

## Feedback

*Feedback* oben in der Leiste (auch auf dem Startbildschirm) öffnet einen Dialog für Fehler, Ideen, Balancing und Sonstiges. Der Dialog zeigt, was mitgeschickt wird: Version, Einzelspiel oder online, Sprache, Tick, Rasse, offener Reiter und ob der Bildschirm schmal ist. Online kennt der Server zusätzlich deinen Benutzernamen und dein Imperium; im Einzelspiel geht das Feedback ohne Anmeldung an den voreingestellten Spielserver.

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
