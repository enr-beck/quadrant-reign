/**
 * Neuigkeiten: Einträge je Version, neueste zuerst (deutsch). Eigenes Bündel, das erst beim Öffnen des
 * Reiters „Neuigkeiten“ geladen wird. Diese Datei legt den Typ `NewsEntries` fest.
 */
import { added, changed, fixed, value } from '../newsItems.ts';

export const newsEntries = {
  '0.116.1': {
    title: 'Neue Seite auf softcapgames.com',
    items: [changed('Quadrant Reign bekommt auf softcapgames.com eine hellere Seite: mit der Startszene, allen Rassen samt Boni und Einblicken ins Spiel. Im Spiel selbst ändert sich nichts.')],
  },
  '0.116.0': {
    title: 'Hellere Oberfläche und neuer Startbildschirm',
    items: [
      changed('Der Startbildschirm ist heller: Die Weltraumszene mit Ringplanet, Mond und Flotte reicht jetzt über das ganze Fenster, in jedem Farbschema mit eigenem Himmel.'),
      changed('Bei der Rassenwahl leuchtet jede Karte in der Farbe ihrer Rasse, und die Flotten stehen vor einem farbigen Himmel.'),
      changed('Auch im Spiel ist alles heller: Panels haben farbige Köpfe, der offene Menüpunkt und „Nächster Tick“ leuchten, und Schiffe, Einrichtungen und Forschungen stehen auf farbigem Grund. Das gilt in allen Farbschemas, „Hoher Kontrast“ bleibt fast schwarz.'),
      changed('Die Hilfe beschreibt jetzt auch die Erfolge und die Seite „Lizenzen“.'),
    ],
  },
  '0.115.0': {
    title: 'Welten ohne festen Eröffnungstermin',
    items: [added('Steht für eine neue Welt noch kein Eröffnungstermin fest, zeigt die Startseite „Termin folgt“. Bis zur Eröffnung ruht die Welt, danach starten alle gleichzeitig.')],
  },
  '0.114.2': {
    title: 'Logo auf der Startseite',
    items: [changed('Unten auf der Startseite steht jetzt das Logo von Soft Cap Games, dem Studio hinter dem Spiel.')],
  },
  '0.114.1': {
    title: 'Eigene Adresse',
    items: [
      changed('Das Spiel hat jetzt eine eigene Adresse: quadrant-reign.softcapgames.com. Die bisherige nimmt dein Einzelspiel, deine Einstellungen und Lesemarken mit. Online meldest du dich einmal neu an, dein Imperium bleibt, wie es ist.'),
      changed('Benachrichtigungen schaltest du am neuen Ort einmal neu ein. Hast du das Spiel als App installiert, installiere es dort neu.'),
      changed('Datenschutz, Impressum und Lizenzen öffnen einen eigenen Tab, dein Spiel bleibt offen.'),
    ],
  },
  '0.114.0': {
    title: 'Erfolge und Lizenzseite',
    items: [
      added('Im neuen Reiter „Erfolge“ sammelst du Abzeichen für besondere Leistungen, von den ersten 10.000 Punkten bis zum Sieg in einer Season. Die meisten gibt es in Bronze, Silber, Gold und Platin. Sie sind reine Ehrensache und bringen keine Vorteile.'),
      added('Online bleiben Erfolge für immer an deinem Konto, über alle Welten und Seasons hinweg. Deine Ergebnisse aus beendeten Seasons zählen rückwirkend mit. Im Einzelspiel merkt sie sich dein Browser.'),
      added('Erreichst du etwas Neues, zeigt dir das Spiel einen Hinweis, spätestens beim nächsten Besuch.'),
      added('Neben Datenschutz und Impressum findest du jetzt die Seite „Lizenzen“ mit den freien Bibliotheken, die im Spiel stecken.'),
      changed('Der Datenschutztext nennt jetzt auch die Erfolge, die zu deinem Konto gespeichert werden.'),
    ],
  },
  '0.113.1': {
    title: 'Verstecke, Sammelalbum und Warteschlangen mit Tag',
    items: [
      added('Im Spiel ist jetzt einiges versteckt. Klick doch einmal auf dein Wappen in der Kommandozentrale, auf die Weihnachtsmütze oder auf die Bilder zu Weihnachten und Neujahr. Alles ist nur Spaß und ändert nichts an deinem Imperium.'),
      added('Was du findest, landet im Sammelalbum „Fundstücke“ unter Einstellungen → Spiel. Wo der Rest steckt, verrät es nicht.'),
      changed('In den Warteschlangen steht online jetzt auch der Tag, wenn ein Eintrag nicht mehr heute fertig wird, zum Beispiel „Fr., 25. Dez., gegen 20:57“. „Frühestens“ steht nur noch einmal in der Zeile.'),
      changed('Der Datenschutztext nennt jetzt auch die verschlüsselten Kopien der Sicherungen, die der Betreiber 14 Tage lang auf einem eigenen Rechner aufbewahrt.'),
    ],
  },
  '0.113.0': {
    title: 'Welten auf einen Blick, stabiler Markt',
    items: [
      added('Neue Startseite mit allen Welten und dem Einzelspiel. Beim nächsten Besuch landest du gleich dort, wo du zuletzt gespielt hast; „Zur Weltauswahl“ bringt dich zurück.'),
      added('Mit dem Auswahlfeld „Welt: …“ wechselst du ohne neue Anmeldung direkt in eine andere Welt oder ins Einzelspiel. Ein angefangener Chattext bleibt erhalten.'),
      added('Ist der Speicher deines Browsers voll, läuft das Einzelspiel weiter und zeigt dir einen Hinweis. Lässt sich eine Ansicht nicht darstellen, kannst du sie mit einem Knopf neu laden.'),
      changed('Jede Welt läuft jetzt mit ihrer eigenen Version des Spiels: Neuerungen kommen in Vega und Altair erst an, wenn sie sich auf Prisma bewährt haben.'),
      changed('Der Durchschnittspreis am Markt schwankt nicht mehr so stark: Er bleibt zwischen der Hälfte und dem Doppelten des Startpreises und ändert sich je Tick um höchstens 1 %. Das System kauft Titanium für höchstens 2 und Nexium für höchstens 50 Credits.'),
      changed('Der Server läuft auch bei Fehlern weiter und schützt den Spielstand und das Archiv der Seasons besser. Geht bei einem Befehl etwas schief, bekommst du einen Hinweis.'),
      changed('Die Spielanleitung beschreibt jetzt auch Einstellungen, Push-Meldungen und Zifferntasten.'),
      changed('Löschst du dein Konto, übernimmt die KI deine Imperien in allen Welten, und auch deine Chatnachrichten aus früheren Seasons verschwinden. Nach einer Passwortänderung enden Anmeldungen auf anderen Geräten in allen Welten. Der Datenschutztext beschreibt das.'),
      changed('Aktionen im Online-Spiel gehen schneller. Was andere Spieler tun, siehst du höchstens eine Sekunde später.'),
      changed('Allianzen: Für die Übergabe eines inaktiven Gründers zählen jetzt nur noch eigene Befehle, auch das Einreihen. Was die Warteschlange später von selbst startet, zählt nicht mehr.'),
      changed('Gesperrte Forschungen sind in allen Farbschemas besser lesbar. Screenreader finden in jeder Ansicht eine Überschrift und lesen bei Kennzahlen den Wert mit vor.'),
      fixed('Formulare bleiben nach einem Fehler im Server nicht mehr gesperrt.'),
    ],
  },
  '0.112.5': {
    title: 'Geschenke und mehr Komfort',
    items: [
      added('Klick den Weihnachtsmann oder seinen Sack an, wenn der Schlitten vorbeifliegt: Dann fallen Pakete herunter und bleiben kurz liegen. Pack sie aus! Sie sind nur Schmuck und ändern nichts an deinem Imperium.'),
      added('Mit Tastatur öffnest du die ersten zehn Reiter jetzt mit den Ziffern 1 bis 9 und 0. Welche Ziffer wohin führt, steht unter Einstellungen → Spiel; dort schaltest du es auch ab.'),
      added('Mehr Kontrast in jedem Farbschema: Unter Einstellungen → Darstellung hebst du die Schrift stärker hervor, auf Wunsch auch Rahmen und Linien.'),
      added('Den Chat stellst du unter Einstellungen → Spiel ein: Allianz-Kürzel und Uhrzeit ein- oder ausblenden und die Schriftgröße der Nachrichten wählen.'),
      added('Auch auf dem Smartphone gibt es jetzt im Spiel eine Weihnachtsmütze, auf dem Planeten im Menü.'),
      changed('Der Schlitten fliegt jetzt häufiger vorbei, bis zu alle fünf Minuten.'),
    ],
  },
  '0.112.4': {
    title: 'Saisonale Effekte',
    items: [
      changed('Die Wintereffekte heißen in den Einstellungen jetzt „Saisonale Effekte“: Der Schalter gilt künftig auch für Schmuck zu anderen Jahreszeiten. Hast du die Effekte abgeschaltet, bleiben sie aus.'),
    ],
  },
  '0.112.3': {
    title: 'Einstellungen übersichtlicher',
    items: [
      changed('Die Einstellungen sind jetzt in vier Seiten aufgeteilt: Darstellung, Benachrichtigungen, Spiel und App. Sprache und Farbschema findest du auch unter „Darstellung“, „Aufklärung mit der Allianz teilen“ steht jetzt unter „Spiel“.'),
    ],
  },
  '0.112.2': {
    title: 'Winter und Festtage im All',
    items: [
      added('Es schneit: Bis Ende Februar fallen Flocken hinter den Panels, und auf ihren Kanten liegt Schnee. Bis zum 6. Januar kommen eine Lichterkette, Weihnachtsmützen und ein Schlitten dazu, der ab und zu vorbeifliegt. Abschalten kannst du das unter Einstellungen → Darstellung.'),
      added('Zu Weihnachten und zum Jahreswechsel begrüßt dich in der Kommandozentrale eine Grußkarte, die du wegklicken kannst.'),
    ],
  },
  '0.112.1': {
    title: 'Oberfläche im Stil deiner Rasse',
    items: [
      added('Menü, Panels und Knöpfe tragen jetzt den Stil deiner Rasse, etwa Krallenspuren bei den Drakoniden oder Waben bei den Chitari. Unter Einstellungen → Darstellung wählst du „Aus“, „Dezent“ (voreingestellt) oder „Voll“; bei „Voll“ ändert sich auch die Form von Panels und Knöpfen.'),
    ],
  },
  '0.112.0': {
    title: 'Push-Meldungen bei geschlossenem Spiel',
    items: [
      added('Push-Meldungen: Mit Konto meldet dir das Spiel Angriffe, eigene Kämpfe und Direktnachrichten jetzt auch, wenn es geschlossen ist, aus jeder Welt, in der du ein Imperium hast. Einschalten unter „Einstellungen“; dort wählst du in der neuen Spalte „Push“ auch weitere Ereignisse. Auf iPhone und iPad geht das in der installierten App.'),
      added('In der Weltauswahl steht bei jeder Welt, welche Version des Spiels dort läuft. Die Welten bekommen neue Versionen nicht immer gleichzeitig.'),
      changed('Die Spielanleitung zeigt jetzt auch das Online-Spiel: die Wahl der Welt, eine Allianz mit ihrem Profil und den Allianz-Chat.'),
    ],
  },
  '0.111.0': {
    title: 'Zuverlässigere Server-Überwachung',
    items: [
      fixed('Die Überwachung der Server hält Welten, die noch nicht geöffnet sind, nicht mehr für ausgefallen. So fallen echte Störungen schneller auf. Am Spiel ändert sich nichts.'),
    ],
  },
  '0.110.2': {
    title: 'Flacherer Kopf am Desktop',
    items: [
      changed('Am Desktop ist der Kopf im Spiel deutlich flacher: Alle Werte stehen in einer Zeile, das Menü darunter ist schlanker. So bleibt mehr Platz für dein Imperium.'),
      fixed('Bei ausgebauten Einrichtungen zeigt der Anteil jetzt, wie viel deiner Quadranten wirklich bebaut ist. So passt er zur Angabe, ab wann die volle Wirkung erreicht ist. Am Bonus ändert sich nichts.'),
    ],
  },
  '0.110.1': {
    title: 'Schnellere Warteschlangen, klarere Weltauswahl',
    items: [
      added('In allen Warteschlangen setzt du einen Eintrag jetzt mit einem Klick ganz nach oben (⤒) oder ganz nach unten (⤓), auch in Quadranten, Werft und Forschung.'),
      changed('Auf der Startseite ist jetzt eine Welt vorausgewählt, die schon geöffnet ist.'),
      changed('Prisma ist in der Weltauswahl als Dev-Welt (Test) gekennzeichnet: Ihre Tickzeit kann sich kurzfristig ändern.'),
      changed('Jede Welt hat in der Auswahl eine eigene Farbe und ein eigenes Motiv.'),
    ],
  },
  '0.110.0': {
    title: 'Mehrere Welten und hohe Panels',
    items: [
      added('Es gibt jetzt mehrere Welten mit eigenem Tempo: Vega mit einer Stunde je Tick, Altair mit 30 Minuten und Prisma, die bisherige Welt. Jede Welt hat ihre eigene Galaxie, Seasons, Chat und Hall of Fame.'),
      added('Auf der Startseite wählst du die Welt und siehst je Welt Tempo, Spielerzahl und Ende der Season. Dein Konto gilt in allen Welten; in jeder gründest du ein eigenes Imperium.'),
      added('Im Spiel wechselst du mit dem Auswahlfeld „Welt“ neben der Tick-Anzeige direkt zwischen den Welten, in denen du ein Imperium hast, ohne dich neu anzumelden.'),
      added('Eine neue Welt kann zu einem festen Termin öffnen. Bis dahin zeigt die Startseite, wann es losgeht; zur Eröffnung starten alle gleichzeitig.'),
      added('Panels der Kommandozentrale können jetzt bis zu drei Zeilen hoch sein. Auf breiten Bildschirmen stellst du das unter „Anordnen“ ein, zum Beispiel ein hohes Panel links und mehrere kleine daneben.'),
      changed('Hilfe und Spielanleitung sind auf dem neuesten Stand.'),
      fixed('„Leerlauf“ und „Schutz & Bedrohung“ lassen sich wieder einblenden, wenn du sie über ihre Einstellungen automatisch ausblenden lässt: Unter „Anordnen“ sind sie jetzt immer mit ihren Einstellungen zu sehen.'),
    ],
  },
  '0.109.1': {
    title: 'Mehr Platz auf dem Smartphone',
    items: [
      changed('Der Kopf braucht auf dem Smartphone nur noch gut halb so viel Platz. Der Knopf für den nächsten Tick zeigt dort zugleich den aktuellen Tick.'),
      changed('Rohstoffe und Quadranten bleiben auf dem Smartphone beim Scrollen oben sichtbar.'),
    ],
  },
  '0.109.0': {
    title: 'Manipulationsversuche fallen auf',
    items: [
      added('Der Spielserver hält auffällige Anfragen fest, zum Beispiel Befehle, die das Spiel selbst nie schickt. Wirkungslos waren sie schon immer, jetzt sieht die Spielleitung sie auch.'),
      changed('Die Datenschutzerklärung beschreibt, was der Server dabei speichert: Art und Anzahl der Anfragen, nie ihren Inhalt.'),
      fixed('Eine einzelne Meldung im Panel „Leerlauf“ der Kommandozentrale nutzt jetzt die ganze Breite, statt früh umzubrechen.'),
    ],
  },
  '0.108.1': {
    title: 'Hilfe-Icon wieder am richtigen Platz',
    items: [
      fixed('Das Hilfe-Icon im Panel „Aufträge“ der Kommandozentrale steht wieder direkt hinter der Überschrift.'),
    ],
  },
  '0.108.0': {
    title: 'Weniger Spionageverluste bei Übermacht, wachsamere KI',
    items: [
      added('Zieht ein Imperium bei den Quadranten davon, reagieren KI-Imperien: Sie expandieren schneller und nehmen es bei Spionage und Angriffen bevorzugt ins Visier.'),
      added('Mitglieder deiner Allianz sind in der Rangliste jetzt hervorgehoben und mit „Verbündet“ markiert, auch im Ranglisten-Panel der Kommandozentrale.'),
      changed('Spionageverluste richten sich jetzt nach dem Kräfteverhältnis: Je schwächer die Spionageabwehr des Ziels gegenüber deinem Angriff, desto weniger Spione verlierst du. Raub und Sabotage kosten immer einen kleinen Teil, und eine gescheiterte Mission kostet mindestens einen Spion.'),
      changed('Es läuft jetzt immer nur ein Ausbau von Einrichtungen gleichzeitig, egal welcher Typ. Weitere kannst du einreihen, sie starten nacheinander. Schon laufende Ausbauten werden normal fertig.'),
    ],
  },
  '0.107.0': {
    title: 'Berichte-Kanal für Allianzen und Punkte im Detail',
    items: [
      added('Die Rangliste schlüsselt deine Punkte auf: „Deine Punkte im Detail“ zeigt je Einrichtung, Schiffstyp und Forschung, wie viele Punkte sie bringen.'),
      added('Die Mitgliederliste deiner Allianz zeigt jetzt die Rasse jedes Mitglieds, ebenso die Bewerbungen beim Gründer.'),
      added('Deine Allianz hat im Chat einen eigenen Kanal „Berichte“: Das System meldet dort, wenn ein Mitglied eine Aufklärung teilt, mit Link zum Bericht. Auch Angriffe auf Mitglieder und entdeckte Flotten stehen jetzt dort statt im Allianz-Chat.'),
      added('Wer spät in eine laufende Season einsteigt, bekommt in der Kommandozentrale einen Hinweis, solange viel Startkapital ungenutzt liegt, mit direkten Wegen zu Bau, Forschung und Werft.'),
      added('Die Spielleitung sieht im Admin-Bereich, zu welchem Konto ein Imperium gehört, kann danach suchen, die Liste sortieren und das Passwort direkt von dort zurücksetzen.'),
      changed('In Tabellen steht der Rassenname jetzt auf einer Linie mit dem übrigen Text, ebenso die Knöpfe in den Formularen der Allianz.'),
      changed('Hilfe und Spielanleitung geprüft: Bei der strengen Warteschlange steht jetzt auch, dass Einträge auf fehlendes Nexium warten.'),
    ],
  },
  '0.106.1': {
    title: 'Hinweis bei der Nexium-Synthese',
    items: [changed('Die Forschung Nexium-Synthese nennt jetzt auch, dass sie die Ausbaustufen von Einrichtungen freischaltet.')],
  },
  '0.106.0': {
    title: 'Ausbaustufen für Einrichtungen',
    items: [
      added('Ausbaustufen: Mit Nexium-Synthese baust du Späher-Stationen, Geheimdienstzentralen, Konstruktionshallen, Nanitenfabriken und Docks je Typ auf Stufe 2 und 3 aus (Panel „Ausbaustufen“ unter Quadranten). Bonus-Einrichtungen zählen dann beim Anteil ×1,5 bzw. ×2 – gleiche Höchstwirkung mit weniger Quadranten, die übrigen kannst du zu Weltraumhäfen oder Minen umbauen. Docks fassen 24 bzw. 28 statt 20 Plätze.'),
      added('Ein Ausbau dauert 24 Ticks und kostet Nexium je vorhandener Einrichtung (Bonus-Einrichtungen 100 bzw. 200, Docks 30 bzw. 60). Jede später gebaute Einrichtung eines ausgebauten Typs kostet diese Beträge zusätzlich. Ausbauten lassen sich einreihen und laufen parallel zu anderen Aufträgen.'),
      added('Aufklärungsberichte zeigen die Ausbaustufen des Ziels, und der Kampfrechner rechnet damit.'),
      changed('Die KI baut ebenfalls aus und ersetzt dann überzählige Bonus-Einrichtungen nach und nach durch Weltraumhäfen und Minen.'),
      changed('Ein Eintrag in der Warteschlange, dem Nexium fehlt, wartet jetzt darauf, statt verworfen zu werden.'),
      changed('Spionageberichte zeigen Meisterstufen der Forschung wie die Forschungsansicht als „Stufe 10 + M2“ statt „Stufe 12“.'),
    ],
  },
  '0.105.0': {
    title: 'Meisterstufen für die Forschung',
    items: [
      added('Meisterstufen: Steht eine Forschung der Ebene 3 auf Stufe 10, kannst du sie gegen Nexium weiter ausbauen (M1, M2 …), ohne Obergrenze. Jede Meisterstufe wirkt etwa ein Drittel einer normalen Stufe und kostet das 1,4-Fache der vorigen (M1: 10.000 Nexium). Ausgenommen sind Spurenanalyse, Hyperraumantrieb und Sonderprojekte.'),
      added('Im Forschungsbaum zeigt jede Forschung ihre Wirkung, wenn du mit der Maus darüberfährst. Wählst du eine gesperrte Forschung, sind die fehlenden Voraussetzungen und ihre Linien hervorgehoben, auch über mehrere Stufen.'),
      changed('Die KI erforscht Meisterstufen, sobald ihr Forschungsplan erfüllt ist und sie Nexium übrig hat.'),
      changed('Einsatzreserve speichert je Stufe nur noch 3 statt 5 Spionageaktionen (Stufe 10: 30 statt 50). Wer viele Aktionen angespart hatte, konnte ein Ziel in einem einzigen Tick mit Diebstählen oder Sabotage fast leer räumen. Aktionen über der neuen Grenze verfallen beim nächsten Tick.'),
      changed('Nexium-Synthese setzt jetzt zusätzlich Wirtschaftsentwicklung 2 voraus.'),
    ],
  },
  '0.104.0': {
    title: 'KI rüstet nach Niederlagen gezielt auf',
    items: [
      added('Unten neben Datenschutz und Impressum steht jetzt die Version des Spiels, die du gerade nutzt.'),
      changed('Verliert ein KI-Imperium eine Verteidigung, merkt es sich die Stärke des Angriffs und rüstet daheim gezielt dagegen auf. Bis die Abwehr steht, kauft es keine Quadranten, startet keine Forschung und greift selbst nicht an. Wer immer wieder dieselbe KI angreift, trifft deshalb bald auf deutlich mehr Gegenwehr.'),
      changed('KI-Imperien klären ihre Ziele jetzt kurz vor einem Angriff gezielt auf, Imperien mit Racherecht zuerst. Einen Bericht von vor einer verlorenen Verteidigung des Ziels nehmen sie nicht mehr als aktuell.'),
    ],
  },
  '0.103.0': {
    title: 'Sechs neue Sprachen',
    items: [
      added('Quadrant Reign gibt es jetzt auch auf Französisch, Spanisch, Polnisch, Portugiesisch (Brasilien), Türkisch und Russisch. Du wählst die Sprache im Menü; beim ersten Start nimmt das Spiel die Sprache deines Browsers, wenn es sie kennt.'),
      changed('Spielanleitung und Neuigkeiten gibt es weiterhin auf Deutsch und Englisch; in den neuen Sprachen erscheinen sie auf Englisch.'),
      changed('KI-Imperien stellen Angebote am Markt neu ein, wenn viele bessere Angebote vor ihnen liegen: Sie setzen sich knapp vor das beste, aber nie über ihre eigene Preisgrenze hinaus. Ihre Angebote bleiben so seltener ungenutzt liegen, und am Markt wird mehr gehandelt.'),
      changed('KI-Imperien nutzen ihren Anfängerschutz zum Wachsen: Sie forschen noch nicht, bauen Raumhäfen auf jeden freien Quadranten und kaufen neue, sobald keiner mehr frei ist. Dabei planen sie ihre Flotte für das Schutzende, legen das Geld dafür zurück, bauen rechtzeitig Konstruktionshallen und Titanium-Minen, kaufen fehlendes Titanium dazu und bestellen die Schiffe so, dass sie zum Schutzende fertig sind.'),
    ],
  },
  '0.102.1': {
    title: 'App fühlt sich mehr nach App an',
    items: [
      changed('In der installierten App öffnet ein Rechtsklick bzw. langes Antippen nicht mehr das Menü des Browsers. In Eingabefeldern und auf markiertem Text bleibt es, damit du weiter kopieren und einfügen kannst.'),
      changed('In der installierten App lädt das Herunterziehen am Seitenanfang das Spiel nicht mehr neu.'),
      changed('Langes Drücken auf Knöpfe und Reiter markiert keinen Text mehr. Tabellen, Berichte und Chat kannst du weiter markieren und kopieren.'),
    ],
  },
  '0.102.0': {
    title: 'Schattenkurier: mehr Beute je Kurier',
    items: [
      changed('Der Schattenkurier der Nyxari wirkt jetzt je Kurier: Jeder Kurier, der bei einem Diebstahl mitfliegt, erhöht die Beute um 20 %, mit 10 Kurieren also bis aufs Dreifache. Die Umgehung der Ressourcenbunker entfällt dafür. Bei erfolgreichen Missionen gehen Kuriere nicht mehr verloren. Spionagebericht und Spionagerechner zeigen den Zuschlag.'),
      changed('Nyxari-KIs schicken ihre Schattenkuriere nur noch beim Diebstahl mit und bauen dadurch endlich genug davon auf.'),
    ],
  },
  '0.101.0': {
    title: 'KI hält Flotte zur Verteidigung zurück',
    items: [
      changed('Die KI-Imperien schicken nur noch eine Angriffsflotte zur Zeit los und starten keinen neuen Angriff, solange sie eine feindliche Flotte im Anflug auf sich bemerkt haben. Daheim bleibt dadurch deutlich mehr Verteidigung: Eine KI, deren Flotte gerade unterwegs ist, ist keine leichte Beute mehr. Aggressive KIs dürfen zwei Flotten gleichzeitig schicken, verteidigungsbereite KIs schicken weniger Schiffe pro Angriff.'),
      changed('Hilfe und Spielanleitung erklären jetzt auch die Darstellungsgröße und wo du Datenschutzerklärung und Impressum findest.'),
    ],
  },
  '0.100.0': {
    title: 'Neue Adresse, Datenschutz und Impressum',
    items: [
      added('Datenschutzerklärung und Impressum: Unten auf dem Startbildschirm und unter jeder Ansicht im Spiel steht jetzt, welche Daten das Spiel speichert, wofür und wie lange.'),
      changed('Neue Adresse: Das Spiel läuft jetzt unter quadrant-reign.5-222-85-223.sslip.io, direkt beim Spielserver. Die alte Adresse nimmt dein Einzelspiel, deine Einstellungen und Lesemarken per Knopfdruck mit. Online meldest du dich dort einmal neu an; dein Imperium bleibt, wie es ist. Stell Lesezeichen und installierte App am besten gleich um.'),
      changed('Chatnachrichten und Meldungen werden nach 90 Tagen gelöscht, jetzt auch nach dem Ende einer Season.'),
    ],
  },
  '0.99.0': {
    title: 'Darstellungsgröße, neue Wappenfarben und kurzer Aufklärungs-Code',
    items: [
      added('Darstellungsgröße: Unter Einstellungen → Darstellung machst du die ganze Oberfläche kleiner oder größer (80 bis 150 %, Standard 100 %). Auf dem Smartphone wirkt sie bis 125 %, damit nichts seitlich überläuft.'),
      added('Vier neue Wappenfarben: Rosa, Bordeaux, Braun und Lavendel. Im Wappen-Editor liegen ähnliche Farbtöne jetzt nebeneinander.'),
      changed('Wappen: Farben, die sich kaum vom Feld abheben (z. B. Magenta auf Rot oder Gold auf Weiß), sind für Muster und Symbol gesperrt, auch beim Würfeln. Vorhandene Wappen bleiben, wie sie sind.'),
      changed('Aufklärungs-Code: Berichte enden jetzt mit einem viel kürzeren Code. Ein Doppelklick markiert ihn ganz, das erleichtert das Kopieren aus dem Chat. Der Kampfrechner liest auch die alte lange Form weiter.'),
      fixed('Admins: Die Zahl ungelesener Rückmeldungen aktualisiert sich jetzt auch, wenn Rückmeldungen außerhalb des Spiels als gelesen markiert werden (spätestens beim nächsten Tick). Danke für den Hinweis!'),
    ],
  },
  '0.98.0': {
    title: 'Allianz-Bewerbungen, Spionagerechner und faire Rückrufe',
    items: [
      added('Spionagerechner: Im Kampfrechner schaltest du oben auf „Spionage“ um. Mit dem Gegner aus einem Bericht siehst du Erfolgschance, Berichtsstufe, Verluste und die Beute, bevor du Spione schickst, und wie viele Spione für einen vollständigen Bericht nötig sind. Mit einem Klick übernimmst du Spione und Mission ins Spionageformular.'),
      added('Der Kampfrechner rechnet Flotten des Gegners mit, die laut vollständigem Bericht bis zu deiner Ankunft heimkehren. So zeigt er nicht mehr zu wenig Abwehr, wenn die Flotte beim Ausspionieren gerade unterwegs war (abschaltbar).'),
      added('Allianzen haben jetzt ein Profil mit Beschreibung und Aufnahme: offen (jeder darf direkt beitreten), auf Bewerbung oder nur auf Einladung. In der Liste aller Allianzen, jetzt nach Punkten sortiert, trittst du offenen Allianzen bei oder bewirbst dich; der Gründer nimmt Bewerbungen an oder lehnt sie ab.'),
      added('Die Mitgliederliste deiner Allianz zeigt Quadranten, wann jemand zuletzt aktiv war und wie lange der Anfängerschutz noch läuft. Ist der Gründer 432 Ticks lang inaktiv, übernimmt das am längsten dabei gebliebene aktive Mitglied.'),
      changed('Hinter den Kulissen: Für das Balancing lässt sich das Spiel jetzt viel genauer simulieren, etwa wofür Punkte vergeben werden, wie sich Vorräte entwickeln, wie es Späteinsteigern ergeht und wie unterschiedliche Spielweisen der KI abschneiden. Am Spiel selbst ändert sich dadurch noch nichts.'),
      changed('Hilfe und Spielanleitung sind wieder auf dem neuesten Stand: Ein neues Hilfe-Thema erklärt Allianzen, das Thema zu Online-Partien jetzt auch Seasons und die Hall of Fame. Dazu kommen die Kommandozentrale, der Spionagerechner, Flotten im Anflug und Chat-Reaktionen. In der Spielanleitung fehlten außerdem Nexium, fünf Einrichtungen und der Kampfrechner, und die Zahl der Tutorial-Aufträge stimmte nicht.'),
      changed('Berichte: „Bericht kopieren“ und „Teilen“ liefern bei Aufklärungsberichten jetzt den ganzen Bericht als lesbaren Text, auch die Flotten unterwegs, und darunter den Code für den Kampfrechner. Kampfberichte enthalten zusätzlich die Zusammensetzung der Kampfkraft und deine Verlustquote.'),
      changed('Flotte zurückrufen nimmt jetzt zurück, was der Start ausgelöst hat: Die Angriffssperre auf das Ziel endet, ein dabei verbrauchtes Racherecht gilt wieder bis zu seinem ursprünglichen Ablauf, und zurückgerufene Spione geben dir die Spionageaktion zurück. Danke für den Hinweis aus dem Feedback!'),
      fixed('Das Startdatum der laufenden Season stimmt wieder (es stand fälschlich auf dem 3. Dezember).'),
      fixed('Online gehen schnelle Klicks jetzt nacheinander an den Server, jeder geprüft gegen den neuesten Stand. Was nicht mehr geht (etwa eine volle Warteschlange), meldet ein Hinweis unten statt eines Textes oben neben „online“.'),
    ],
  },
  '0.97.1': {
    title: 'Allianz-Infos, Icons und mehr Überblick',
    items: [
      added('Das Panel „Schutz & Bedrohung“ in der Kommandozentrale zeigt entdeckte feindliche Flotten im Anflug mit Angreifer und Ankunft, bis sie ankommen, auch wenn du den Hinweis oben ausgeblendet hast.'),
      added('Die Warteschlangen für Einrichtungen, Schiffe und Quadranten zeigen wie die Forschung je Eintrag die Dauer und das früheste Ende.'),
      added('Kommandozentrale: Im Panel „Imperium“ steht hinter der Anzahl, wie viele Einrichtungen und Quadranten gerade im Bau sind (abschaltbar).'),
      added('Die Reiter im Untermenü haben jetzt Icons.'),
      added('Eingeklappte Panels „In Arbeit“ und Warteschlangen zeigen hinter dem Titel eine Kurzfassung (auf größeren Bildschirmen).'),
      added('Notizen: Zeilen mit „- [ ]“ erscheinen als Checkliste zum Abhaken.'),
      added('Allianz-Kürzel überall hinter dem Namen, auch in Ereignissen, Berichten und im Chat; ein Klick auf das Kürzel zeigt Gründer, Platz und Mitglieder der Allianz.'),
      changed('Galaxie: Wartezeit und Racherecht stehen jetzt als Etikett neben dem Namen; die Spalte „Status“ entfällt. Ziele ohne Etikett sind sofort angreifbar.'),
    ],
  },
  '0.97.0': {
    title: 'Feindliche Flotten im Anflug erkennen',
    items: [
      added('Vollständige Aufklärungsberichte zeigen jetzt auch die Flotten des Ziels, die gerade unterwegs sind: wohin, mit welchen Schiffen und wann sie ankommen.'),
      added('Entdeckst du dabei eine Flotte, die auf dich oder ein Mitglied deiner Allianz zufliegt, erscheint beim Ziel ein unübersehbarer Hinweis „Feindliche Flotte im Anflug!“ mit Angreifer, Ankunft und Schiffen. Bist du in einer Allianz, steht die Warnung auch im Allianz-Chat, egal ob du die Flotte selbst entdeckt hast oder ein Verbündeter.'),
    ],
  },
  '0.96.0': {
    title: 'Stärkere Allianzen, gemeinsame Warteschlange und Siegbedingung',
    items: [
      added('Allianzen: Wird ein Mitglied angegriffen, erfahren die anderen nach dem Kampf, wer angegriffen hat und wie es ausging, auch im Allianz-Chat (getarnte Angreifer bleiben unbekannt). Aufklärungsberichte teilst du gezielt: per Häkchen beim Start der Spionage (Vorgabe in den Einstellungen) oder nachträglich mit „Mit Allianz teilen“ am Bericht. Geteilte Berichte stehen unter „Allianz“ in den Berichten und mit Quelle in der Aufklärung, im Angriffsformular und im Kampfrechner.'),
      added('Seasons: Im Konto siehst du unter „Meine Seasons“ deine beendeten Seasons mit Platz und Punkten. Die Spielleitung kann eine Siegbedingung einschalten: Wer lange genug einen großen Teil aller Punkte hält, gewinnt die Season vorzeitig. Der Season-Hinweis zeigt, wer gerade darauf zusteuert.'),
      added('Seasons: Endet eine Season, startet danach automatisch die nächste – sofort oder nach einer kurzen Pause, in der die alte Galaxie eingefroren sichtbar bleibt. Der Season-Hinweis nennt den Start der nächsten Season. Nach einem Wechsel begrüßt dich ein Hinweis „Neue Season gestartet“ mit Verweis auf die Abschlussrangliste und „Meine Seasons“, auch wenn du beim Wechsel nicht online warst.'),
      added('Warteschlange: Alles, was du einreihst, steht jetzt in einer gemeinsamen Liste im neuen Reiter „Warteschlange“. Sortiere sie, indem du Einträge am Griff ⠿ ziehst (mit Maus oder Finger, auch in den Warteschlangen von Quadranten, Werft und Forschung), oder mit den Pfeilen (⤒ ganz nach oben) und wähle, ob streng der Reihe nach gebaut wird oder jeweils der erste machbare Eintrag startet.'),
      added('KI-Imperien schließen sich jetzt untereinander zu kleinen Allianzen zusammen und teilen ihre Aufklärung. Mit Spielern verbünden sie sich nicht; in der Allianz-Rangliste sind KI-Allianzen gekennzeichnet.'),
      changed('Allianzen: Nach Austritt oder Rauswurf greift ihr euch 24 Ticks lang nicht an, und in dieselbe Allianz geht es erst nach 96 Ticks zurück. Fliegt eine Flotte einer Allianz auf dich zu, kannst du ihr erst danach beitreten.'),
    ],
  },
  '0.95.0': {
    title: 'Alle Panels der Kommandozentrale einstellbar',
    items: [
      added('Jedes Panel der Kommandozentrale hat jetzt ein Zahnrad mit Einstellungen. Imperium: Abschnitte, Produktion je Tick, Anteile und Wappen ein- oder ausblenden. Flottenbewegungen: nur Angriffe oder Spione, ohne Rückflüge oder Heimatflotte, nach Ankunft sortiert.'),
      added('Verlauf merkt sich deine Kennzahl und zeigt auf Wunsch einen kürzeren Zeitraum und den Trend je Tick. Schutz & Bedrohung lässt sich auf das Nötige kürzen und erscheint auf Wunsch nur bei Gefahr.'),
      added('Prognose: Warteschlangen und Rohstoffe wählen, ganze Warteschlange zusammenrechnen, nur Fehlendes zeigen. Rangliste: mehr Nachbarn, nach Quadranten, nur angreifbare Imperien oder die Allianz-Rangliste. Markt: Waren wählen, Ablauf deiner Angebote, Zeitraum der Kursänderung. Dazu Aufträge ohne Blättern und Belohnung sowie die Höhe der Notizen.'),
    ],
  },
  '0.94.0': {
    title: 'Kommandozentrale nach Wunsch, Notizen am Imperium und Markt-Panel',
    items: [
      added('Panels der Kommandozentrale lassen sich jetzt einstellen: Ein Zahnrad im Kopf öffnet die Einstellungen. „Letzte Ereignisse“: Anzahl, Arten, neue Ereignisse seit deinem letzten Besuch hervorheben und Zeit als Tick, „vor X Ticks“ oder online als Uhrzeit. „In Arbeit“: Gruppen auswählen, kompakt, Ende als Uhrzeit und Fortschrittsbalken. „Leerlauf“: einzelne Warnungen abschalten, ohne Warnung ausblenden, Werft-Warnung erst ab einer freien Kapazität, kompakte Darstellung.'),
      added('Jedes Panel lässt sich über seine Überschrift einklappen und einzeln auf Standard zurücksetzen.'),
      added('Neues Panel „Markt“ in der Kommandozentrale: Kurs mit Trend, beste Angebote anderer Imperien und deine offenen Angebote für Titanium und Nexium. Einblenden unter „Anordnen“.'),
      changed('Anordnung und Einstellungen der Kommandozentrale werden an deinem Imperium gespeichert und sind auf jedem Gerät gleich. Deine bisherige Anordnung aus dem Browser wird übernommen.'),
      changed('Deine Notizen in der Kommandozentrale werden jetzt an deinem Imperium gespeichert und sind damit auf jedem Gerät da; nur du siehst sie. Bisherige Notizen aus dem Browser werden übernommen.'),
      changed('Das Panel „Leerlauf“ ist jetzt von Anfang an sichtbar und zeigt seine Hinweise nebeneinander über die ganze Breite.'),
      fixed('„Kopieren“ beim Kampfbericht übernimmt jetzt alles, was der Bericht zeigt, auch Rückflug, Bergung, Beute und niedergebrannte Gebäude.'),
      fixed('Im Kampfrechner lassen sich die Forschungsstufen des Gegners nicht mehr über die Höchststufe hinaus eintragen, auch nicht über eingefügte Berichte.'),
    ],
  },
  '0.93.0': {
    title: 'Neue Panels für die Kommandozentrale',
    items: [
      added('Fünf neue Panels für die Kommandozentrale, die du unter „Anordnen“ mit „Anzeigen“ einblendest: Leerlauf zeigt, was gerade brachliegt (leere Bauschleife, keine Forschung, untätige Werft, Schiffe über der Kapazität), jeweils mit Sprung in die passende Ansicht.'),
      added('Schutz & Bedrohung zeigt deinen Anfängerschutz, deinen Angriffs-Status, den Größenkorridor, wie viele Imperien du angreifen kannst und wie viele dich, offene Racherechte und die letzten feindlichen Aktionen.'),
      added('Die Ressourcen-Prognose zeigt die Änderung je Tick und wann der nächste geplante Auftrag jeder Warteschlange frühestens bezahlbar ist; die Rangliste zeigt deinen Platz mit deinen Nachbarn; in den Notizen hältst du Pläne fest, gespeichert in deinem Browser.'),
    ],
  },
  '0.92.2': {
    title: 'Panels der Kommandozentrale ausblenden',
    items: [
      added('Unter „Anordnen“ kannst du jedes Panel der Kommandozentrale mit „Anzeigen“ aus- und wieder einblenden. Die Auswahl merkt sich dein Browser, „Standard“ zeigt wieder alle an.'),
    ],
  },
  '0.92.1': {
    title: 'Kommandozentrale passt sich der Spaltenbreite an',
    items: [
      changed('Die Panels der Kommandozentrale passen ihren Inhalt an die gewählte Breite von 1, 2 oder 3 Spalten an: In breiteren Panels stehen z. B. Ressourcen und Einrichtungen, die Gruppen unter „In Arbeit“ oder Flotten und Heimatsektor nebeneinander, die letzten Ereignisse zweispaltig.'),
    ],
  },
  '0.92.0': {
    title: 'Flotten zurückrufen',
    items: [
      added('Flotten und Spione auf dem Hinflug kannst du bei den Flottenbewegungen zurückrufen. Sie kehren ohne Kampf um und brauchen für den Rückweg so lange, wie sie schon unterwegs waren. Racherecht und Angriffssperre auf das Ziel bleiben dabei verbraucht.'),
    ],
  },
  '0.91.6': {
    title: 'Anzahl direkt vor den Knöpfen',
    items: [
      fixed('Das Anzahl-Feld steht in den Tabellen jetzt direkt vor den Knöpfen, ohne Lücke dazwischen.'),
    ],
  },
  '0.91.5': {
    title: 'Tabellen in voller Breite',
    items: [
      fixed('Tabellen nutzen am Desktop jetzt die volle Breite: Die Knöpfe stehen am rechten Rand, die Werte verteilen sich auf den übrigen Platz.'),
    ],
  },
  '0.91.4': {
    title: 'Spionageschiffe unterwegs',
    items: [
      fixed('Die Werft zeigt jetzt auch bei Spionageschiffen in der Spalte „Unterwegs“, wie viele gerade auf Mission sind.'),
    ],
  },
  '0.91.3': {
    title: 'Muster auch hinter der Kopfzeile',
    items: [
      fixed('Das Muster deiner Rasse liegt jetzt auch hinter Statuszeile und Menü, statt dort zu enden.'),
    ],
  },
  '0.91.2': {
    title: 'Hintergrundmuster abschaltbar',
    items: [
      added('Das Muster deiner Rasse im Spielhintergrund lässt sich jetzt einzeln abschalten: unter Einstellungen → Darstellung, unabhängig von den übrigen Zusatzgrafiken.'),
    ],
  },
  '0.91.1': {
    title: 'Hinweis bei Reaktionen',
    items: [
      added('Reagiert jemand auf deine Chatnachricht, erscheint ein Hinweis mit Name, Emoji und deiner Nachricht; „Zum Chat“ führt direkt ins Gespräch. Unter Einstellungen → Benachrichtigungen kannst du ihn wie die anderen Hinweise mit Ton oder als System-Benachrichtigung einstellen oder abschalten.'),
      added('Die Karten der Rassenwahl zeigen im Hintergrund ein dezentes Muster ihrer Rasse, etwa Schuppen bei den Drakoniden oder Waben bei den Chitari. Zu sehen mit eingeschalteten Zusatzgrafiken.'),
      added('Ordne die Kommandozentrale selbst an: Über „Anordnen“ wählst du für jedes Panel die Reihenfolge und auf breiten Bildschirmen die Breite von 1 bis 3 Spalten. Die Anordnung bleibt gespeichert, „Standard“ stellt die ursprüngliche wieder her.'),
      added('Ein Klick auf „QUADRANT REIGN“ oben links führt zurück in die Kommandozentrale.'),
      added('Auch im Spiel liegt das Muster deiner Rasse jetzt dezent im Hintergrund hinter den Panels. Zu sehen mit eingeschalteten Zusatzgrafiken.'),
    ],
  },
  '0.91.0': {
    title: 'Reaktionen im Chat',
    items: [
      added('Reagiere im Chat auf Nachrichten mit 👍 ❤️ 😂 😮 😢 oder 🔥 – im allgemeinen Chat, in Räumen, Direktgesprächen und im Allianz-Kanal. Unter der Nachricht siehst du jede Reaktion mit ihrer Anzahl; deine eigene ist hervorgehoben und lässt sich per Tippen ein- und ausschalten. Wer reagiert hat, zeigt der Tooltip bzw. langes Drücken. Je Nachricht kannst du bis zu drei verschiedene Reaktionen vergeben.'),
      added('Bei der Rassenwahl und in der Hilfe startet jede Flotte jetzt vor ihrer Heimatwelt: von der Vulkanwelt der Drakoniden bis zur verfinsterten Welt der Umbriten. Zu sehen mit eingeschalteten Zusatzgrafiken.'),
    ],
  },
  '0.90.5': {
    title: 'Embleme für alle Rassen',
    items: [
      added('Jede Rasse hat jetzt ein eigenes Emblem in ihrer Farbe: bei der Rassenwahl, in der Hilfe, in der Rangliste und in der Galaxie. So erkennst du auf einen Blick, welche Rasse ein Imperium spielt.'),
    ],
  },
  '0.90.4': {
    title: 'Kommandozentrale auf großen Bildschirmen',
    items: [
      changed('Auf großen Bildschirmen nutzt die Kommandozentrale die Breite besser: Der aktuelle Auftrag steht ganz oben, dein Imperium dreispaltig mit den Einrichtungen auf zwei Spalten, darunter „In Arbeit“, Flottenbewegungen und letzte Ereignisse nebeneinander.'),
    ],
  },
  '0.90.3': {
    title: 'Dauer in der Forschungs-Warteschlange',
    items: [
      added('Die Forschungs-Warteschlange zeigt bei jedem Eintrag, wie lange die Forschung dauert und in wie vielen Ticks sie frühestens fertig ist – der Reihe nach gerechnet. Online siehst du zusätzlich die ungefähre Uhrzeit.'),
    ],
  },
  '0.90.2': {
    title: 'Bilder im Forschungsbaum',
    items: [
      changed('Im Forschungsbaum zeigt jetzt jede Kachel links das Bild der Forschung, rechts daneben den Namen und darunter Stufe und Kosten in einer Zeile – so findest du dich schneller zurecht und der Baum wird kompakter. Auf dem Smartphone steht das Bild über dem Namen. Wie alle Bilder lässt es sich unter Einstellungen → Darstellung an- oder ausschalten.'),
    ],
  },
  '0.90.1': {
    title: 'Forschungsbilder, Strategie-Tipps und kürzere Seiten',
    items: [
      added('Jede Forschung hat jetzt ein eigenes Bild, z. B. einen Bohrturm für den Tiefenbohrer, ein halb getarntes Schiff für die Tarnfelder oder einen Bauplan für die Sonderprojekte. In der Tabelle steht es neben dem Namen, im Baum bei der ausgewählten Forschung. Wie die Bilder für Gebäude und Schiffe lässt es sich unter Einstellungen → Darstellung an- oder ausschalten.'),
      added('Hilfe: Das neue Thema „Strategien“ stellt sieben Spielstile vor – Wirtschaftsaufbau, früher Angriff, Spionage & Raub, Masse statt Klasse, Verteidigung, Handel und Technologie – jeweils mit Vorgehen, Schwachpunkt und passenden Rassen. Eine Tabelle zeigt, was gegen welche Strategie hilft, und bei jeder Rasse stehen ihre passenden Strategien.'),
      changed('Forschung auf dem Smartphone: Ein Umschalter zeigt jeweils nur eine Ebene statt alle drei untereinander, das spart viel Scrollen. Vorausgewählt ist die Ebene deiner laufenden Forschung, sonst die höchste, in der du etwas erforschen kannst. Am großen Bildschirm bleibt alles wie bisher.'),
      changed('Kampfrechner auf dem Smartphone: Ein Umschalter wechselt zwischen „Gegner“ und „Eigene Flotte“, das Ergebnis steht immer darunter.'),
      changed('Einstellungen auf dem Smartphone: Bei den Benachrichtigungen wählst du oben „Text“, „Ton“ oder „System“ und siehst je Ereignis nur diese Einstellung.'),
      changed('Quadranten auf dem Smartphone: Die Einrichtungen sind in drei Gruppen aufgeteilt – Wirtschaft (Weltraumhafen, Mine, Raffinerie, Nanitenfabrik, Bunker), Flotte (Dock, Konstruktionshalle, Hangar) und Spionage (Späher-Station, Geheimdienstzentrale). Ein Umschalter zeigt jeweils eine Gruppe.'),
      changed('Werft auf dem Smartphone: Ein Umschalter „Kampf | Spionage | Spezial“ zeigt nur die gewählte Schiffsart. Flotten, laufende Bauten und Warteschlange bleiben immer sichtbar. Am großen Bildschirm bleibt alles wie bisher.'),
      changed('Neuigkeiten: Ältere Versionen sind eingeklappt und zeigen nur ihre Überschrift, ein Tippen darauf klappt sie auf. „Alle aufklappen“ öffnet die ganze Seite. Die Überschriften älterer Versionen nennen dafür jetzt alle wichtigen Änderungen.'),
      fixed('Forschung: Die Stufe („0 / 10“) bricht nicht mehr auf zwei Zeilen um.'),
    ],
  },
  '0.90.0': {
    title: 'Bilder, Allianz-Rangliste, Größenschutz nach Quadranten und bessere Hilfe',
    items: [
      added('Bilder für Gebäude und Schiffe: Unter „Quadranten“ hat jedes Gebäude ein eigenes Bild, in der Werft jedes Schiff – jede Rasse mit eigenem Baustil, die Größe zeigt die Rolle, Spezialschiffe zeigen ihre Fähigkeit. Bei der Rassenwahl und in der Hilfe siehst du die Flotte jeder Rasse. Unter Einstellungen → Darstellung kannst du sie an- oder ausschalten; automatisch erscheinen sie nur auf großen Bildschirmen.'),
      added('Allianz-Rangliste: Im Reiter „Rangliste“ stehen jetzt auch alle Allianzen nach Punkten, mit Mitgliedern und Quadranten. Punkte und Quadranten sind die Summe aller Mitglieder; deine Allianz ist hervorgehoben.'),
      added('Neues helles Theme „Biosphäre Grün“. Die Theme-Auswahl ist jetzt nach „Dunkel“ und „Hell“ gruppiert; das bisherige „Hell“ heißt „Labor Grau“ und ist jetzt neutral grau, „Hell Sand“ heißt „Wüste Sand“, „Hell Arktis“ heißt „Polar Violett“.'),
      added('Neben vielen Überschriften steht jetzt ein kleines „?“. Es öffnet direkt das passende Thema der Hilfe, z. B. in der Werft „Schiffe & Werft“ oder beim Angriff „Angriff & Kampf“.'),
      added('Tippe in der Statusleiste auf Credits, Titanium oder Nexium: Ein Fenster zeigt, woher die Änderung je Tick kommt – Gebäude, Rassen- und Forschungsbonus, Förderschiffe und Raffinerien. In der Rangliste zeigen deine Punkte, wie sie sich zusammensetzen. Jedes Hilfe-Thema endet außerdem mit „Siehe auch“-Links zu verwandten Themen.'),
      added('Die Galaxie zeigt je Ziel, wie viele Quadranten du bei einem Sieg ungefähr eroberst – auch im Angriffsformular. Antippen schlüsselt auf, was die Zahl senkt: Angriffs-Status, Größenschutz oder die Obergrenze.'),
      added('Auch der Preis beim Annektieren und die Kosten jeder Forschung lassen sich antippen: Du siehst Grundpreis und Aufschlag je Quadrant bzw. die Verteuerung je Stufe, Rassen- und Forschungsrabatte, ab welcher Stufe Nexium dazukommt und wie lange es dauert.'),
      added('Neues Hilfe-Thema „Häufige Fragen“ unter „Einstieg“: Antworten auf Fragen, die ihr uns über das Feedback geschickt habt – etwa warum ein klarer Sieg nur wenige Quadranten bringt, wie du dich verteidigst oder wo du deine Flotten siehst. Jede Antwort führt zum passenden Thema.'),
      added('Neues Hilfe-Thema „Erste Schritte“ ganz vorn in der Hilfe: eine Checkliste für den Anfang, von den ersten Weltraumhäfen bis zum Anfängerschutz. Im Spiel siehst du, welche Schritte schon erledigt sind; jeder Schritt führt zum passenden Thema.'),
      added('Neues Hilfe-Thema „Glossar“: Fachbegriffe wie Größenkorridor, Angriffs-Status, Racherecht oder Schiffskapazität kurz erklärt, alphabetisch und durchsuchbar.'),
      changed('Der Größenschutz zählt jetzt Quadranten statt Punkte, wie schon die Auswahl der Angriffsziele. Eine große Flotte oder viel Forschung senkt also nicht mehr deine eigene Eroberung: Bei 340 gegen 260 Quadranten eroberst du 15 statt bisher 9 Quadranten. Gegen ein doppelt so großes Imperium verliert der Verteidiger weiterhin nur ein Viertel.'),
      changed('Der Kampfrechner zeigt beim Größenschutz deine und die gegnerischen Quadranten.'),
      changed('Quadranten haben jetzt das Kürzel „Q“: In Galaxie, Rangliste und Hall of Fame heißt die Spalte kurz „Q“, der volle Name steht im Tooltip. Auch die Hilfe sagt überall „Quadranten“ statt teils „Raumquadranten“.'),
      changed('Auf dem Smartphone liegen Sprache, Theme und Grafiken auf der Startseite und den Infoseiten jetzt im Menü, wie im Spiel. So bleibt oben mehr Platz.'),
      changed('Bei den Neuigkeiten steht unter „Seite x von y“ jetzt, welche Versionen auf der Seite sind.'),
      changed('Die Hilfe ist übersichtlicher: Die Themen sind in Gruppen sortiert, und es wird immer nur ein Thema angezeigt – mit Links zum vorherigen und nächsten. Bei den Rassen wählst du eine Rasse aus, statt alle zehn untereinander zu sehen. Die Suche zeigt weiterhin alle passenden Themen.'),
      changed('Jedes Hilfe-Thema beginnt jetzt mit „Kurz gesagt“ und den wichtigsten Werten; der ausführliche Text steht aufklappbar unter „Alle Details“. Bedienung und Einstellungen haben ein eigenes Thema.'),
      changed('Ändern sich mehrere Spielwerte, stellen die Neuigkeiten alten und neuen Wert jetzt untereinander gegenüber, statt sie im Satz aufzuzählen – auch bei älteren Einträgen wie den Spezialschiffen in 0.89.0.'),
      changed('Das Spiel startet schneller: Die einzelnen Reiter werden erst geladen, wenn du sie zum ersten Mal öffnest. Als installierte App funktioniert weiterhin alles auch offline.'),
      fixed('Auf dem iPhone schließt sich ein angetipptes Wert-Fenster jetzt, sobald du woanders hintippst. Bisher blieb es offen, und beim nächsten Antippen lagen zwei übereinander.'),
    ],
  },
  '0.89.0': {
    title: 'Hall of Fame, stärkere Spezialschiffe und Aufträge abbrechen',
    items: [
      added('Hall of Fame: Für jede beendete Season siehst du den Sieger und die komplette Endrangliste, auf der Startseite und im Spiel unter Rangliste.'),
      added('Der Kampfrechner zeigt, was Spezialschiffe nach dem Kampf bewirken: zurückgeholte Schiffe der Bergungsträger, assimilierte Schiffe, die Beute der Hortplünderer und die von Glutbombern niedergebrannten Einrichtungen.'),
      added('Läuft ein Racherecht bald ab, erscheint ein Hinweis mit der Restzeit und einem Knopf zum Angriff.'),
      added('Die Karte in der Rangliste ist anklickbar: Eine Kachel öffnet das Imperium in der Galaxie, von dort geht es weiter zu Spionage oder Angriff. Auf dem Smartphone zweimal tippen.'),
      added('Im Chat holt „Ältere Nachrichten laden“ frühere Nachrichten eines Gesprächs nach, bis zum Anfang des Verlaufs.'),
      added('Laufende Aufträge lassen sich abbrechen: Einrichtungen, Schiffe, Quadrantenkäufe und Forschung. Schiffe bringen dabei so viel zurück wie beim Entlassen, alles andere nichts.'),
      added('Ein Konto ohne Imperium kann sich auf dem Bildschirm „Imperium gründen“ löschen.'),
      changed('Nach einem getarnten Angriff sieht der Verteidiger die Verluste des Angreifers nur noch als Summe, ohne Schiffstypen.'),
      changed('Wie viele Schiffe Untergrundhangars gerettet haben, steht nur noch im Bericht des Verteidigers; der Angreifer erfährt es nicht.'),
      changed('Setzt die Spielleitung dein Passwort zurück, wirst du auf allen Geräten sofort abgemeldet.'),
      changed('Nach dem Ende einer Season heißt die Rangliste „Endstand der Season“.'),
      changed('Vier Spezialschiffe wirken stärker, jeweils als Höchstwert:', [
        value('Bergungsträger: eigene Verluste zurückgeholt', '15 %', '30 %'),
        value('Assimilator: zerstörte Gegnerschiffe übernommen', '5 %', '20 %'),
        value('Glutbomber: Einrichtungen je Kampf niedergebrannt', '6', '20'),
        value('Abfangnetz: Spionage abgefangen', '20 %', '30 %'),
      ]),
      changed('Den Bergungsträger kannst du im Kampfrechner jetzt mit in die Flotte nehmen.'),
      changed('Was ein Bericht nicht aufgeklärt hat (Schiffe oder Forschung), markiert der Kampfrechner als unbekannt; die Verteidigung gilt dann als Untergrenze.'),
      fixed('Eingefügter Text eines Basisberichts mit „nicht aufgeklärt“ wurde im Kampfrechner als „keine Schiffe“ gelesen.'),
      fixed('Computergegner bauen Raffinerien nur noch, wenn sie Nexium brauchen, und pausieren sie bei vollem Lager. Bisher fraßen zu viele Raffinerien ihr Titanium auf, und manche Rassen hörten in längeren Runden fast auf zu wachsen. Die KI wird dadurch im späteren Verlauf einer Season stärker.'),
    ],
  },
  '0.88.1': {
    title: 'Spezialschiffe aller Rassen im Blick',
    items: [
      added('Die Rassenwahl und die Spielanleitung (Rassen & ihre Schiffe) nennen das Spezialschiff jeder Rasse mit seiner Fähigkeit.'),
      changed('Die Forschung Sonderprojekte nennt das Spezialschiff deiner Rasse und was es kann.'),
    ],
  },
  '0.88.0': {
    title: 'Nexium bei Spezialschiffen und schnellerer Start',
    items: [
      added('Die Kommandozentrale zeigt, wie viel deine Tiefenbohrschiffe je Tick fördern.'),
      changed('Das Spiel startet schneller: Es lädt nur noch die Texte deiner Sprache, die Neuigkeiten erst, wenn du ihren Reiter öffnest.'),
      changed('Die Bilder der Spielanleitung sind kleiner und laden schneller.'),
      changed('Die Spielleitung kann die Tickdauer und weitere Server-Einstellungen jetzt im laufenden Spiel ändern; die Statusleiste zeigt eine neue Tickdauer sofort.'),
      fixed('Die Rückfrage beim Entlassen und der Kosten-Tooltip in der Werft nennen bei Spezialschiffen jetzt auch Nexium; die Nexium-Anzeige erscheint auch, wenn nur Tiefenbohrschiffe Nexium fördern.'),
    ],
  },
  '0.87.0': {
    title: 'Spezialschiffe für alle Rassen',
    items: [
      added('Jetzt hat jede Rasse ihr Spezialschiff: Bergungsträger (Terraner) holt nach einem Sieg zerstörte eigene Schiffe zurück, Hortplünderer (Drakoniden) raubt Vorräte samt Nexium, Assimilator (Tech-Kollektiv) macht zerstörte Gegnerschiffe zu eigenen Sprengdrohnen, Glutbomber (Pyrarchen) brennt Einrichtungen nieder und Abfangnetz (Umbriten) fängt feindliche Spionage ab.'),
      added('Kampf- und Spionageberichte zeigen, was die Spezialschiffe bewirkt haben.'),
      changed('Die Forschung Sonderprojekte steht damit allen Rassen offen. Der Glutbomber wirkt nicht gegen Ziele mit weniger als der Hälfte deiner Punkte.'),
      fixed('Das angekündigte Season-Ende wurde manchmal eine Millisekunde zu früh vermerkt.'),
    ],
  },
  '0.86.0': {
    title: 'Spezialschiffe',
    items: [
      added('Die Forschung Sonderprojekte (Ebene 3) schaltet das Spezialschiff deiner Rasse frei: Schattenkurier (Nyxari), Tiefenbohrschiff (Korund-Clans), Leitstern (Lumen-Orden), Sprungkorvette (Sylphen) und Nestschiff (Chitari). Jedes hat eine eigene Fähigkeit und kostet zusätzlich Nexium.'),
      added('Je volle 50 Quadranten darfst du ein Spezialschiff haben (mindestens eines); es belegt 5 Plätze Kapazität. Die Werft zeigt es in einem eigenen Bereich mit Fähigkeit und Grenze, die Hilfe erklärt die Regeln.'),
      added('Die übrigen fünf Rassen bekommen ihr Spezialschiff mit einer späteren Version; Werft und Rassenführer beschreiben es schon als geplant.'),
      added('Der Kampfbericht nennt den Bonus der Leitsterne, der Spionagebericht den Anteil der Bunker, den Schattenkuriere umgangen haben.'),
      fixed('Der Spionagebericht nennt erbeutetes Nexium jetzt mit.'),
    ],
  },
  '0.85.0': {
    title: 'Nexium, Season-Ende und Allianzen',
    items: [
      added('Nexium ist ein seltener Rohstoff. Die Forschung Nexium-Synthese schaltet die Raffinerie frei, die jeden Tick Titanium und Credits in Nexium umwandelt. In „Quadranten“ kannst du deine Raffinerien pausieren.'),
      added('Forschungen der Ebene 3 kosten ab Stufe 6 zusätzlich Nexium.'),
      added('Nexium hat einen eigenen Markt: Oben im Markt wählst du die Ware. Auch der System-Händler kauft und verkauft Nexium.'),
      added('Lumen und Korund gewinnen mehr Nexium, Drakoniden und Pyrarchen weniger.'),
      added('Bunker schützen Nexium, Spione können es stehlen, und erweiterte Aufklärung zeigt den Vorrat des Ziels.'),
      added('Die Spielleitung kann jetzt das Ende einer Season ankündigen. Im Spiel steht dann über jedem Reiter, wann die Season endet und wie lange es noch dauert; die Startseite zeigt das geplante Ende ebenfalls.'),
      added('Zum angekündigten Zeitpunkt endet die Season: Es gibt keine Ticks mehr, und die Rangliste zu diesem Zeitpunkt ist der Endstand. Du kannst dich weiter anmelden und Rangliste, Berichte und Chat ansehen, bis die nächste Season startet.'),
      added('Neu im Reiter „Allianz“ (Gemeinschaft): Gründe mit Name und Kürzel eine Allianz und lade bis zu vier weitere Spieler ein. Mitglieder können sich nicht angreifen und nicht ausspionieren. Das Kürzel steht in Rangliste und Galaxie neben dem Namen.'),
      added('Jede Allianz hat einen eigenen Kanal im Chat, den nur ihre Mitglieder sehen.'),
      added('Der Gründer lädt ein und entfernt Mitglieder. Verlässt er die Allianz, übernimmt das am längsten dabei gebliebene Mitglied. Die KI ist in keiner Allianz.'),
      changed('Die Statusleiste zeigt die Änderung je Tick nach Abzug dessen, was die Raffinerien verbrauchen.'),
    ],
  },
  '0.84.1': {
    title: 'Angriffs-Status auch am Namen',
    items: [
      changed('In Galaxie und Rangliste steht der Name eines Imperiums mit gelbem oder rotem Angriffs-Status jetzt in derselben Farbe wie sein Schild. So fällt auf einen Blick auf, wer bei einer weiteren Niederlage weniger verliert.'),
    ],
  },
  '0.84.0': {
    title: 'Season-Übersicht auf der Startseite',
    items: [
      added('Unter „Online“ zeigt die Startseite jetzt schon vor der Anmeldung die laufende Season: Spieler, Imperien, aktueller Tick, Tickdauer, Start und geplantes Ende. Darunter stehen die beendeten Seasons mit Start, Ende und Spielerzahl.'),
    ],
  },
  '0.83.0': {
    title: 'Aufgeräumter Spielserver',
    items: [
      changed('Hinter den Kulissen: Der Spielserver und die Online-Verbindung sind neu geordnet, damit künftige Neuerungen schneller und mit weniger Fehlern kommen. Für dich ändert sich am Spiel nichts.'),
    ],
  },
  '0.82.0': {
    title: 'Admin-Etikett',
    items: [
      added('Imperien der Spielleitung tragen jetzt ein Etikett „Admin“ am Namen, in der Rangliste, in der Galaxie und im Chat. So erkennst du, wer zur Spielleitung gehört.'),
    ],
  },
  '0.81.1': {
    title: 'Galaxie und Rangliste: Quadranten zuerst, Schild am Namen',
    items: [
      changed('Galaxie und Rangliste zeigen die Quadranten jetzt vor den Punkten.'),
      changed('Der Angriffs-Status hat keine eigene Spalte mehr: Ein Schild mit Prozentwert direkt neben dem Imperiumsnamen zeigt, wie viel ein Imperium bei einer weiteren Niederlage noch verliert (50 % oder 25 %). Ohne Schild verliert es wie gewohnt voll. Der Tooltip erklärt den Wert, dein eigener Status steht wie bisher unter den Zielen.'),
    ],
  },
  '0.81.0': {
    title: 'Punkte für Forschung, Schiffsbrut in der Werft',
    items: [
      added('Tech-Kollektiv: Die Werft zeigt jetzt, wie viele Schiffe die Schiffsbrut pro Tick bringt, insgesamt und je Schiffstyp in der Spalte „Brut/Tick“. Ist die Schiffskapazität voll, steht dort, dass die Brut ruht.'),
      changed('Forschung zählt jetzt zu deinen Punkten: Jede erforschte Stufe bringt Punkte nach ihren Kosten, die erste Stufe einer Ebene-1-Forschung zum Beispiel 24, eine komplett erforschte Ebene-1-Forschung 510 und eine komplette Ebene-3-Forschung 2.550. Ein Rassenrabatt auf Forschung kostet dich keine Punkte. Das wirkt auf Rangliste und Größenschutz, nicht auf den Größenkorridor (der richtet sich weiter nach Quadranten).'),
    ],
  },
  '0.80.2': {
    title: 'Ruhigere Zielliste',
    items: [
      changed('Galaxie: Unter „Status“ stehen nur noch Einschränkungen wie Wartezeit oder Racherecht. Ein leeres Feld heißt: sofort angreifbar.'),
    ],
  },
  '0.80.1': {
    title: 'Übersichtlichere Listen',
    items: [
      changed('Neuigkeiten: zehn Versionen je Seite, neueste zuerst; mit „Vorherige“ und „Nächste“ blätterst du zu älteren Versionen.'),
      changed('Galaxie: Die Punkte stehen jetzt direkt neben den Quadranten.'),
      changed('Rangliste: neue Spalte mit dem Angriffs-Status (Weiß, Gelb, Rot) wie in der Galaxie.'),
      changed('Werft & Flotte: Deine Flotten unterwegs stehen jetzt ganz oben.'),
    ],
  },
  '0.80.0': {
    title: 'Stärkere Schiffsbrut',
    items: [
      changed('Tech-Kollektiv: Die Schiffsbrut bringt jetzt jeden Tick kostenlose Schiffe in Höhe von 3 % deiner Quadranten statt 3 % pro 120 Ticks, also 120-mal so viele. Bei 250 Quadranten sind das 7,5 Schiffe pro Tick, bis deine Schiffskapazität voll ist.'),
    ],
  },
  '0.79.0': {
    title: 'Schiffsbrut jeden Tick',
    items: [
      changed('Tech-Kollektiv: Die Schiffsbrut wirkt jetzt laufend jeden Tick statt einmal pro Stunde. Die Menge bleibt 3 % deiner Quadranten pro 120 Ticks, Bruchteile werden angesammelt, sodass auch kleine Reiche Schiffe bekommen. Welche Schiffe entstehen, richtet sich nach dem Anteil deiner Schiffstypen (auch der Flotten unterwegs); ohne Schiffe entstehen Sprengdrohnen. Die neuen Schiffe erscheinen ohne eigene Meldung im Heimatsektor, solange Platz in der Schiffskapazität ist.'),
    ],
  },
  '0.78.1': {
    title: 'Flottenbewegungen in der Werft',
    items: [
      changed('Werft & Flotte: Deine Flotten unterwegs, auch Spionageflotten, stehen jetzt auch hier unter „Flottenbewegungen“, mit Ziel, Hin- oder Rückflug, Restdauer und Schiffen.'),
    ],
  },
  '0.78.0': {
    title: 'Neue Rassenboni',
    items: [
      added('Tech-Kollektiv: Schiffsbrut. Alle 120 Ticks entstehen kostenlos Sprengdrohnen, so viele wie 3 % deiner Quadranten, solange Platz in der Schiffskapazität ist.'),
      added('Umbriten: Ein gewonnener Angriff vernichtet die Hälfte der angesparten Spionageaktionen des Ziels.'),
      added('Umbriten: 80 % ihrer Angriffe sind getarnt. Das Ziel erfährt nicht, wer angegriffen hat, und bekommt kein Racherecht; gewinnen die Umbriten, verlieren sie dabei keine Schiffe. Der Kampfbericht zeigt die Tarnung an.'),
    ],
  },
  '0.77.0': {
    title: 'KI expandiert schneller',
    items: [
      changed('KI-Imperien kaufen jetzt deutlich schneller Quadranten, solange die Imperien, die sie angreifen könnten, gemessen an Punkten je Quadrant schwach wirken (höchstens das 1,25-Fache der eigenen). Wer stark aufrüstet, bremst die KI-Expansion in seiner Reichweite. Werte in dieser Lage:', [
        value('Wachstum je Zug (höchstens)', '10 %', '20 %'),
        value('Kauft nach, wenn weniger Quadranten frei sind als', '20 %', '40 %'),
        value('Nötiger Anteil der Zielflotte', 'die Hälfte', 'ein Viertel'),
      ]),
    ],
  },
  '0.76.1': {
    title: 'Galaxie: Flotten und gewähltes Ziel zuerst',
    items: [
      changed('Galaxie: Oben stehen jetzt die Flottenbewegungen, danach das gewählte Ziel für Spionage oder Angriff und erst dann die erreichbaren und die nicht erreichbaren Imperien. Das Formular steht damit nicht mehr zwischen den beiden Listen.'),
    ],
  },
  '0.76.0': {
    title: 'Größenkorridor nach Quadranten, Quadrantenzahl öffentlich',
    items: [
      changed('Test: Der Größenkorridor für Angriff und Spionage richtet sich jetzt nach den Raumquadranten statt nach den Punkten. Ein Ziel braucht mindestens die Hälfte deiner Quadranten, nach oben gibt es weiter keine Grenze. Einrichtungen und Schiffe verschieben den Korridor nicht mehr.'),
      changed('Die Quadrantenzahl aller Imperien ist jetzt öffentlich und steht in Galaxie und Rangliste, ohne Aufklärung.'),
    ],
  },
  '0.75.0': {
    title: 'Schnellere Annexion, Kampfberichte teilen',
    items: [
      added('Berichte: Auch Kampfberichte lassen sich jetzt kopieren und auf dem Smartphone teilen, als gut lesbarer Text mit Gegner, Kampfkraft, Verlusten und eroberten Quadranten.'),
      added('Startseite: Eine kleine Weltraum-Grafik mit Sternen, Planet und Schiffen begrüßt dich, passend zu deinem Farbthema.'),
      changed('Siedlungslogistik verkürzt die Annexion von Quadranten jetzt um 1 Tick je Stufe statt um 5 % (mindestens 1 Tick). Das gilt für neue Annexionen; laufende behalten ihre Restzeit. Dauer auf Stufe 10:', [
        value('Die meisten Rassen', '20 Ticks', '10 Ticks'),
        value('Terraner', '15 Ticks', '5 Ticks'),
        value('Sylphen', '10 Ticks', '1 Tick'),
      ]),
    ],
  },
  '0.74.3': {
    title: 'Kommandozentrale: dein Imperium zuerst, Kapazität erklärt',
    items: [
      added('Berichte: Aufklärungsberichte lassen sich auf dem Smartphone über „Teilen“ direkt an andere Apps schicken, zum Beispiel an einen Messenger.'),
      changed('Die Übersicht deines Imperiums mit Ressourcen, Gebiet und Einrichtungen steht in der Kommandozentrale jetzt immer an erster Stelle, die Aufträge folgen danach.'),
      changed('Werft: Ein ⓘ neben der Kapazität erklärt, warum jedes Schiff genau einen Platz belegt, egal wie groß: erst günstig mit kleinen Schiffen auffüllen, später durch große ersetzen.'),
    ],
  },
  '0.74.2': {
    title: 'Kommandozentrale: „In Arbeit“ geordnet',
    items: [
      changed('In der Kommandozentrale stehen laufende Aufträge jetzt nach Art getrennt: Quadranten, Einrichtungen, Schiffe und Forschung, jeweils mit eigener Überschrift.'),
    ],
  },
  '0.74.1': {
    title: 'Chat: direkt lostippen',
    items: [
      changed('Wenn du den Chat öffnest oder den Kanal wechselst, steht der Cursor gleich im Nachrichtenfeld. Auf Smartphones und Tablets bleibt die Tastatur zu, bis du ins Feld tippst.'),
    ],
  },
  '0.74.0': {
    title: 'KI klärt auch starke Imperien auf',
    items: [
      changed('Die KI wählt ihre Aufklärungsziele nicht mehr nach der kleinsten Punktzahl, sondern nach dem ältesten eigenen Bericht. Starke Imperien bleiben so nicht mehr unbeobachtet und werden auch von der KI angegriffen; das Feld der KI-Imperien wird ausgeglichener.'),
      fixed('Im Chat erscheinen Wappen jetzt vollständig mit ihrem Muster, wie in Rangliste und Galaxie.'),
    ],
  },
  '0.73.0': {
    title: 'Neue Season',
    items: [
      changed('Die Season startet neu, mit fünf KI-Imperien je Rasse. Außerdem eine kleine Korrektur in den Server-Protokollen.'),
    ],
  },
  '0.72.0': {
    title: 'Schiffswerte ×10, Schiffsverfall, Einrichtungen ohne Titanium und eine klügere KI',
    items: [
      added('Liegt deine Flotte über der Schiffskapazität, verfallen jeden Tick 10 % der überzähligen Schiffe (mindestens eins) aus dem Heimatsektor, anteilig je Schiffstyp. Das gilt nach dem Abriss von Docks ebenso wie nach dem Verlust von Quadranten. Flotten unterwegs und Schiffe im Bau zählen mit, verfallen aber nicht.'),
      added('Werft und Statusleiste warnen, solange du über der Kapazität liegst, und nennen, wie viele Schiffe zu viel sind. Jeder Verfall erscheint als Meldung.'),
      added('Der Anteil einer Einrichtung an deinen Quadranten (Kommandozentrale und Einrichtungen) zeigt beim Überfahren oder Antippen den genauen Wert. Bei Späher-Stationen, Geheimdienstzentralen, Konstruktionshallen und Nanitenfabriken steht dort auch, ab wie vielen Gebäuden die volle Wirkung erreicht ist und wie viele noch fehlen.'),
      changed('Alle Kampf- und Spionagewerte der Schiffe sind zehnmal so groß. Die Rassenboni auf Angriff, Verteidigung und Spionageabwehr stecken jetzt direkt in den Schiffswerten, statt noch einmal obendrauf zu kommen. Die Stärke im Kampf bleibt gleich; nur die Geleitfregatte der Terraner ist durch die Rundung minimal stärker.'),
      changed('Mitgewachsen sind alle Größen, die in Kampf- oder Spionagekraft rechnen. Ein Schiffswertpunkt bringt ein Zehntel so viele Ranglistenpunkte wie bisher.', [
        value('Planetare Bollwerke: Verteidigung je Quadrant und Stufe', '+0,1', '+1'),
        value('Auftrag Verteidigungskraft', '500', '5.000'),
        value('Auftrag Spionageabwehr', '250', '2.500'),
      ]),
      changed('Schiffe der Rassen mit früherem Kampf- oder Spionagebonus zählen dadurch etwas mehr Punkte, weil ihre stärkeren Werte jetzt in die Punktzahl eingehen.'),
      changed('Kampfverluste werden nicht mehr zu deinen Ungunsten aufgerundet. Bruchteile entscheidet der Zufall: Verlierst du rechnerisch 2,4 Schiffe, sind es 2 und mit 40 % Wahrscheinlichkeit ein drittes. Kleine Flotten gehen so nicht mehr sicher ganz verloren.'),
      changed('Entlässt du Schiffe, bekommst du 40 % ihres Grundpreises in Credits und Titanium zurück. Die Rückfrage zeigt dir vorher, wie viel.'),
      changed('Einrichtungen kosten kein Titanium mehr, dafür etwas mehr Credits. Titanium brauchst du nur noch für Schiffe. Zum Beispiel beim Dock:', [
        value('Credits', '1.500', '2.700'),
        value('Titanium', '300', 'keine'),
      ]),
      changed('KI-Imperien richten Minen und Raumhäfen nach ihren Plänen aus: Brauchen ihre Schiffe viel Titanium, bauen sie mehr Minen, sonst mehr Raumhäfen. Bei großer Schieflage reißen sie überzählige ab, und ist die Werft voll, ersetzen sie schwache Schiffe durch deutlich stärkere.'),
      changed('KI-Imperien erweitern ihr Gebiet erst, wenn ihre Flotte mithält. Sie wachsen dadurch deutlich langsamer und sind für ihre Größe besser gerüstet.'),
      changed('KI-Imperien bekommen in jeder Partie neue Namen: Sie werden aus Silben im Klang ihrer Rasse zusammengesetzt, manchmal mit einem Beinamen. Laufende Partien behalten ihre bisherigen Namen.'),
      changed('Die Kommandozentrale zeigt dein Imperium in drei Gruppen: Ressourcen, Gebiet (jetzt mit freien Quadranten) und Einrichtungen. Auf dem Smartphone brechen die Namen der Einrichtungen dadurch seltener um.'),
      fixed('Leerst du eine eingeklappte Warteschlange, klappt sie für die Rückfrage auf, statt die Frage unsichtbar zu lassen.'),
      fixed('Prozentwerte brechen nicht mehr zwischen Zahl und %-Zeichen um.'),
    ],
  },
  '0.71.1': {
    title: 'Kommandozentrale: Anteile der Einrichtungen',
    items: [
      added('Die Kommandozentrale zeigt hinter jeder Einrichtung, wie viel Prozent deiner Quadranten sie belegt. Davon hängen ihre Boni ab.'),
      changed('Hast du alle Aufträge erledigt, erscheint der Glückwunsch nur noch kurz und verschwindet dann aus der Kommandozentrale.'),
    ],
  },
  '0.71.0': {
    title: 'Wappen im Season-Archiv',
    items: [
      added('Die Abschlussrangliste einer Season speichert jetzt auch das Wappen jedes Imperiums. Für die Spielleitung erscheint es in der Season-Ansicht vor dem Namen.'),
    ],
  },
  '0.70.0': {
    title: 'Seasons im Admin-Bereich',
    items: [
      added('Für die Spielleitung: Der Admin-Bereich hat einen neuen Untertab „Seasons“. Er zeigt die laufende Partie und alle archivierten Seasons mit Rangliste, Auswertung je Rasse und dem Verlauf der zehn besten Imperien. Ein Zwischenstand lässt sich dort per Knopfdruck archivieren.'),
    ],
  },
  '0.69.1': {
    title: 'Admin-Ansicht aufgeräumt',
    items: [
      changed('Für die Spielleitung: Die Ansicht eines Imperiums im Admin-Bereich ist jetzt auf Untertabs verteilt (Übersicht, Bearbeiten, Bau & Forschung, Flotte, Angriffe & Spionage, Chat, Änderungen) statt auf einer langen Seite.'),
    ],
  },
  '0.69.0': {
    title: 'Ergebnisse der Runde bleiben erhalten',
    items: [
      added('Vorbereitung auf die nächste Runde: Endet eine Runde, bleiben die Abschlussrangliste und der Verlauf aller Imperien auf dem Server gespeichert, ebenso Chat und Angriffsprotokoll dieser Runde.'),
    ],
  },
  '0.68.0': {
    title: 'KI legt Rücklagen an',
    items: [
      changed('Die KI-Imperien geben nicht mehr fast alles sofort aus: Sie behalten Credits und Titanium für etwa 10 Ticks ihres Einkommens auf Vorrat. Ein Diebstahl bei der KI lohnt sich dadurch deutlich mehr. Umgekehrt bestehlen sich die KI-Imperien jetzt auch untereinander öfter.'),
    ],
  },
  '0.67.1': {
    title: 'Chat-Hinweise verbessert',
    items: [
      fixed('Wenn du einer Partie erneut beitrittst, meldet der Hinweis „neue Nachrichten“ nicht mehr den schon bekannten Chatverlauf, sondern nur wirklich neue Nachrichten – auch solche, die kamen, während du weg warst.'),
      fixed('„Zum Chat“ im Hinweis öffnet jetzt direkt das Gespräch, aus dem die Nachricht kam.'),
    ],
  },
  '0.67.0': {
    title: 'Imperiums-Wappen',
    items: [
      added('Gestalte beim Start das Wappen deines Imperiums aus Form, Muster, Symbol und drei Farben – oder würfle eins. Es gilt für die ganze Partie, damit dich andere immer wiedererkennen.'),
      added('Wappen stehen in Rangliste, Galaxie, Aufklärung, Kampf- und Spionageberichten, im Chat und in deiner Kommandozentrale neben dem Namen.'),
    ],
  },
  '0.66.0': {
    title: 'Berichtsarchiv und Aufklärungsübersicht',
    items: [
      added('Unter „Berichte“ zeigt die neue Tafel „Aufklärung“ deinen letzten Aufklärungsstand zu jedem Imperium: Alter des Berichts, Quadranten, Ressourcen und geschätzte Verteidigung und Spionageabwehr. Von dort springst du direkt zu Spionage oder Angriff.'),
      added('Mit „Verlauf“ siehst du alle bisherigen Aufklärungen eines Imperiums und wie sich Quadranten, Ressourcen und Verteidigung seit dem vorigen Bericht verändert haben – online auch aus dem Archiv.'),
      added('„Alle Berichte“ zeigt in „Berichte“ nur die Kämpfe und Spionagen mit einem bestimmten Imperium.'),
      added('Online gehen Kampf- und Spionageberichte nicht mehr verloren: Mit „Ältere Berichte laden“ holst du sie aus dem Archiv des Servers, auch wenn sie längst aus der Liste gefallen sind. Sie stehen auch im Datenexport deines Kontos und lassen sich im Kampfrechner öffnen.'),
      changed('Die Quadrantenzahl fremder Imperien in Galaxie und Rangliste bleibt sichtbar, auch wenn der Aufklärungsbericht schon aus der Liste gefallen ist.'),
    ],
  },
  '0.65.0': {
    title: 'Keine Grundabwehr mehr, Kampfberichte ohne genaue Verteidigung, lernende KI',
    items: [
      added('Computergegner lernen aus verlorenen Angriffen: Scheitern sie an dir, merken sie sich eine Weile, dass du mindestens so stark warst, und greifen erst mit einer größeren Flotte wieder an.'),
      changed('Quadranten verteidigen sich nicht mehr selbst. Kampf- und Spionageabwehr kommen nur noch aus deinen Schiffen. Ohne Spionageschiffe gelingt fremde Spionage fast immer, und Aufklärungsberichte über dich sind vollständig.'),
      changed('Planetare Bollwerke geben jetzt +0,1 Verteidigung je Quadrant und Stufe (bisher +0,5).'),
      changed('Als Angreifer siehst du im Kampfbericht die Verteidigung des Ziels nicht mehr genau, sondern nur, ob deine Flotte knapp, deutlich oder weit über- bzw. unterlegen war. Genaue Werte liefert ein Aufklärungsbericht. Als Verteidiger siehst du die Angriffskraft weiter genau.'),
      changed('Zwei Aufträge belohnen dich mit mehr Credits, weil du dafür jetzt mehr Schiffe brauchst:', [
        value('500 Verteidigungskraft', '150.000', '170.000'),
        value('250 Spionageabwehr', '200.000', '230.000'),
      ]),
    ],
  },
  '0.64.0': {
    title: 'Bergung und Konstruktionshallen abgeschwächt, KI raubt früher',
    items: [
      changed('Konstruktionshallen senken die Schiffskosten weniger stark. Das Maximum erreichst du weiter bei 15 % Hallen. Hallen lohnen sich für Flottenbauer weiterhin, sind aber kein Muss mehr.', [
        value('Senkung je Prozent deiner Quadranten mit Hallen', '5 %', '4 %'),
        value('Höchstens', '75 %', '60 %'),
      ]),
      changed('Bergungsteams holen je Stufe 1,5 % des Titaniums deiner zerstörten Kampfschiffe zurück (bisher 5 %), auf Stufe 10 also 15 %.'),
      changed('Computergegner rauben jetzt schon Reiche mit halb so großen Vorräten je Quadrant aus wie bisher. Wer viel hortet, sollte Ressourcenbunker und Spionageabwehr im Blick behalten.'),
      fixed('Mit vielen Konstruktionshallen und Bergungsteams brachte ein verlorenes Schiff mehr Titanium zurück, als es gekostet hatte. Absichtlich Schiffe zu verlieren, lohnt sich jetzt nicht mehr.'),
    ],
  },
  '0.63.5': {
    title: 'Warteschlangen ohne Fehlklicks',
    items: [
      added('Warteschlangen und die Listen „Im Bau“ lassen sich über ihre Überschrift einklappen; dein Browser merkt sich das.'),
      changed('Beim Bauen und Einreihen bleibt der Knopf unter deiner Maus bzw. deinem Finger: Wächst die Warteschlange oder die Liste „Im Bau“ darüber, scrollt die Seite mit. So triffst du beim schnellen Klicken keinen anderen Knopf mehr.'),
    ],
  },
  '0.63.4': {
    title: 'Icons für Ereignisse, Berichte und Gebäude',
    items: [
      changed('Ereignisse in der Kommandozentrale, in den Berichten und in der Rückkehr-Zusammenfassung haben ein Icon für ihre Art, etwa Kampf, Spionage, Bau, Forschung oder Markt.'),
      changed('Bei Kampf und Spionage zeigt ✓ bzw. ✗, ob es für dich gut oder schlecht ausging.'),
      changed('Die Berichtsfilter haben Icons; auf dem Smartphone stehen dort nur noch die Icons.'),
      changed('Jedes Gebäude hat ein eigenes Icon, in der Kommandozentrale und unter „Quadranten“.'),
    ],
  },
  '0.63.3': {
    title: 'Icons statt Beschriftungen',
    items: [
      changed('Die Statusleiste zeigt Icons statt Beschriftungen (Tick, Credits, Titanium, Quadranten, Kapazität, Schutz); der Name erscheint beim Überfahren.'),
      changed('Kosten und Belohnungen stehen mit Ressourcen-Icons statt „Cr“ und „Ti“; Werft, Galaxie und Kampfrechner zeigen Icons für Angriff, Verteidigung, Spionage und Bauzeit.'),
      changed('Die Menügruppen, Feedback und Menü haben Icons. Auf dem Smartphone stehen sie nur als Icons in einer Zeile, so bleibt mehr Platz für das Spiel.'),
    ],
  },
  '0.63.2': {
    title: 'Chat-Datum, eigene Töne und neue Themes',
    items: [
      added('Im Chat trennt eine Linie mit dem Datum (oder „Heute“/„Gestern“) die Nachrichten verschiedener Tage.'),
      added('Unter Menü → Einstellungen wählst du je Ereignisart einen eigenen Ton aus neun Klängen und hörst ihn probe; „Automatisch“ klingt wie bisher.'),
      added('Fünf neue Farbthemes: Hell Sand, Hell Arktis, Nebel Violett, Bernstein und Hoher Kontrast.'),
      changed('Im Theme „Hell“ ist das Grün für gute Werte etwas dunkler und damit besser lesbar.'),
    ],
  },
  '0.63.1': {
    title: 'Hilfe und Neuigkeiten vor dem Spiel',
    items: [
      added('Hilfe und Neuigkeiten erreichst du jetzt auch ohne laufendes Spiel: über die Knöpfe auf dem Startbildschirm oder einen Link. Ungelesene Neuigkeiten sind dort markiert.'),
    ],
  },
  '0.63.0': {
    title: 'Geheimdienstzentrale und Aufklärung nach Überlegenheit',
    items: [
      added('Neue Einrichtung Geheimdienstzentrale: Sie stärkt deinen Spionageangriff und deine Spionageabwehr, je größer ihr Anteil an deinen Quadranten ist (+2 % je Prozent, höchstens +40 %).'),
      changed('Aufklärungsberichte zeigen nur so viel, wie deine Spionage überlegen ist: sonst Quadranten, Einrichtungen und Ressourcen, ab 25 % Überlegenheit auch die Schiffe, ab 50 % auch die Forschung. Das Spionageformular nennt die erwartete Berichtsstufe.'),
      changed('Die KI kennt dein Imperium nur noch aus ihren Aufklärungsberichten und deiner Punktzahl. Eine starke Spionageabwehr schützt dich damit auch vor KI-Angriffen. Die KI greift seltener, aber gezielter an.'),
    ],
  },
  '0.62.0': {
    title: 'Konstruktionshallen lohnen sich',
    items: [
      changed('Konstruktionshallen senken die Schiffskosten stärker. Bisher brachte ein Raumhafen auf demselben Platz fast immer mehr; wer viele Schiffe baut, fährt mit Hallen jetzt besser.', [
        value('Senkung je Prozent deiner Quadranten mit Hallen', '2,5 %', '5 %'),
        value('Höchstens', '50 %', '75 %'),
        value('Maximum erreicht bei Hallen-Anteil', '20 %', '15 %'),
      ]),
      changed('KI-Imperien bauen Konstruktionshallen nur noch, wenn sie sich bei ihren Schiffsausgaben lohnen – dann bis zum Maximum. Sie werden dadurch etwas stärker.'),
    ],
  },
  '0.61.2': {
    title: 'Mehr Gegner im Einzelspiel',
    items: [
      added('Beim Start eines Einzelspiels legst du fest, welche Rassen deine KI-Gegner spielen: reihum wie bisher, zufällig (mit demselben Seed immer gleich) oder für jeden Gegner selbst gewählt.'),
      changed('Im Einzelspiel kannst du jetzt gegen bis zu 15 KI-Gegner antreten statt höchstens 5.'),
    ],
  },
  '0.61.1': {
    title: 'Große Zahlen auf einen Blick',
    items: [
      changed('Große Zahlen ab 100.000 werden abgekürzt, z. B. 12,3 M statt 12.300.000 – in der Statusleiste, der Kommandozentrale, der Rangliste, der Galaxie, am Markt und bei den Kosten. Die genaue Zahl siehst du beim Darüberfahren; Antippen oder Klicken schaltet zwischen Kurzform und genauer Zahl um.'),
    ],
  },
  '0.61.0': {
    title: 'Kampfbericht zeigt die Heimkehr deiner Flotte',
    items: [
      added('Kampfberichte deiner Angriffe zeigen jetzt, welche Schiffe überlebt haben und bei welchem Tick sie wieder daheim sind – oder dass keines überlebt hat. Auch nach einem verlorenen Angriff kehrt meist ein Teil der Flotte zurück.'),
    ],
  },
  '0.60.4': {
    title: 'Schiffswerte erklären sich selbst',
    items: [
      changed('Werft: Statt des ⓘ am Schiffsnamen erklärt jeder Wert sich selbst. Fahre mit der Maus darüber oder tippe ihn an: Der Hinweis zeigt Grundwert, Boni und endgültigen Wert. Gepunktet unterstrichen sind Werte, auf die ein Bonus wirkt.'),
      changed('Angriff, Verteidigung und Spionagewerte in der Werft zeigen jetzt den endgültigen Wert mit allen Boni, wie schon Kosten und Bauzeit.'),
    ],
  },
  '0.60.3': {
    title: 'Benachrichtigungen im Hintergrund',
    items: [
      added('Liegt das Spiel im Hintergrund, meldet dein Gerät Angriffe, eigene Kämpfe und Direktnachrichten als System-Benachrichtigung; Antippen öffnet den Bericht bzw. den Chat. Einstellbar je Ereignis in der neuen Spalte „System“ (Einstellungen), nach einmaliger Erlaubnis.'),
      added('Installierte App: Auf dem App-Symbol steht die Zahl ungelesener Chat-Nachrichten und verpasster Meldungen.'),
      changed('Mehrere offene Aufträge stehen in der Kommandozentrale nicht mehr untereinander: Mit ‹ und › blätterst du von einem zum nächsten.'),
      fixed('Der Lautstärke-Schieber reicht bei 100 % bis ganz ans Ende.'),
    ],
  },
  '0.60.2': {
    title: 'App installieren und Shortcuts',
    items: [
      added('Einstellungen → App: Knopf „App installieren“, wo der Browser es anbietet, sonst eine kurze Anleitung (z. B. für iPhone und iPad).'),
      added('Installierte App: Ein langer Druck auf das Symbol springt direkt zu Kommandozentrale, Werft & Flotte, Galaxie oder Berichten – in deiner Sprache.'),
      added('Dein Einzelspiel-Stand kann dauerhaft gespeichert werden, damit der Browser ihn nicht beim Aufräumen löscht. In der installierten App geschieht das automatisch.'),
    ],
  },
  '0.60.1': {
    title: 'Sauberere Updates der App',
    items: [
      fixed('Installierte App: Eine neue Version übernimmt erst, wenn du im Hinweis „Jetzt neu laden“ wählst. Vorher konnte sie die alte Fassung mitten im Spiel stören, z. B. ließ sich die Anleitung nicht mehr öffnen. Andere offene Fenster laden dabei ebenfalls neu.'),
    ],
  },
  '0.60.0': {
    title: 'Schnellere Tests',
    items: [
      changed('Hinter den Kulissen: Der Spielserver hat eine Testhilfe bekommen, mit der unsere automatischen Tests schneller laufen. Am Spiel ändert sich nichts.'),
    ],
  },
  '0.59.0': {
    title: 'Forschungsplätze auf Ebene 3',
    items: [
      added('Auf Ebene 3 hast du jetzt 4 Plätze: Höchstens vier der zehn Forschungen kannst du gleichzeitig haben. Tabelle und Baum zeigen, wie viele Plätze belegt sind.'),
      added('Mit „Aufgeben“ machst du einen Platz frei. Alle Stufen der Forschung gehen verloren, nichts wird erstattet.'),
      changed('Hast du schon mehr als vier Ebene-3-Forschungen, behältst du alle und kannst sie weiter ausbauen. Neue beginnst du erst, wenn du unter vier bist.'),
      changed('Die Computer-Imperien wählen je Rasse vier passende Ebene-3-Forschungen.'),
    ],
  },
  '0.58.0': {
    title: 'Vier neue Forschungen auf Ebene 3',
    items: [
      added('Planetare Bollwerke (Verstärkte Schilde 3, Erweiterte Planetenkapazität 2): +0,5 Grundverteidigung je Quadrant und Stufe.'),
      added('Bergungsteams (Verstärkte Schilde 3, Waffentechnologie 3): Nach jedem Kampf bekommst du je Stufe 5 % des Titaniums deiner zerstörten Kampfschiffe zurück. Der Kampfbericht und der Kampfrechner zeigen die Bergung.'),
      added('Orbitale Trägerdocks (Dockerweiterung 3, Erweiterte Planetenkapazität 3): +3 % gesamte Schiffskapazität je Stufe.'),
      added('Invasionsdoktrin (Waffentechnologie 3, Verstärkte Schilde 2): Siege erobern je Stufe 0,5 Prozentpunkte mehr Quadranten.'),
      changed('Damit führt jede Forschung der Ebene 2 zu einer Forschung der Ebene 3. Hilfe und Formeln nennen die neuen Werte.'),
    ],
  },
  '0.57.2': {
    title: 'Als App installieren',
    items: [
      added('Quadrant Reign lässt sich als App installieren – am Rechner über das Browser-Menü, auf dem Smartphone über „Zum Home-Bildschirm“. Mit eigenem Symbol und einer Leistenfarbe passend zum Theme.'),
      added('Einmal geöffnet, läuft das Einzelspiel auch ohne Internetverbindung.'),
    ],
  },
  '0.57.1': {
    title: 'Hinweise mit Text und Ton',
    items: [
      added('Bei Angriffen, Kampfberichten, Spionage, Aufträgen, Markthandel und Direktnachrichten erscheint unten ein kurzer Hinweis, auf Wunsch mit Ton. Mehrere Ereignisse eines Ticks werden zusammengefasst.'),
      added('Neue Ansicht „Einstellungen“ im Menü: je Ereignis Text und Ton an oder aus, Lautstärke und „Alle Töne stumm“.'),
    ],
  },
  '0.57.0': {
    title: 'Werte und Formeln erklärt',
    items: [
      added('In der Werft zeigt ⓘ am Schiffsnamen die effektiven Werte jedes Schiffs – Angriff, Verteidigung, Spionage, Kosten und Bauzeit – und woher sie kommen: Rasse, Forschung und Gebäude.'),
      added('Neues Hilfe-Thema „Formeln & Zeiten“: deine aktuellen Bau-, Forschungs- und Flugzeiten sowie die Formeln für Punkte, Kampf, Verluste und Spionage.'),
    ],
  },
  '0.56.1': {
    title: 'Preise im Forschungsbaum',
    items: [
      added('Der Forschungsbaum zeigt bei jeder Forschung, was die nächste Stufe kostet – rot, wenn deine Credits nicht reichen.'),
    ],
  },
  '0.56.0': {
    title: 'Mehrere Aufträge gleichzeitig, Statistik',
    items: [
      added('Nach dem Tutorial kannst du mehrere Aufträge gleichzeitig haben. Jeder erscheint, sobald seine Voraussetzungen erfüllt sind, und bleibt, bis du ihn erledigst. Die Kommandozentrale zeigt alle offenen Aufträge.'),
      added('Fünf neue Aufträge: Nanitenfabriken bauen, Spionageabwehr aufbauen, einen Angriff abwehren, eine Forschung auf Stufe 10 bringen und 500 Quadranten erreichen.'),
      added('Statistik in den Berichten: deine Angriffe und Spionagemissionen sowie Angriffe und bemerkte Spionage gegen dich – jeweils erfolgreich oder verloren.'),
      changed('Dein Auftragsstand bleibt erhalten. Neue Aufträge, die du schon erfüllst, werden im nächsten Tick gutgeschrieben.'),
    ],
  },
  '0.55.0': {
    title: 'Neue Aufträge, höhere Belohnungen',
    items: [
      added('Vier neue Aufträge: etwas in eine Warteschlange einreihen, am Markt handeln, eine Verteidigungskraft von 500 aufbauen (bevor dein Anfängerschutz endet) und Siedlungslogistik erforschen.'),
      changed('Aufträge, für die du baust, kaufst oder forschst, geben jetzt mehr zurück, als sie kosten – zum Beispiel 70.000 Credits für die erste Forschung statt 20.000. Du bleibst bei deinem aktuellen Auftrag; neue Aufträge davor gelten als übersprungen.'),
    ],
  },
  '0.54.1': {
    title: 'Warteschlangen leeren',
    items: [
      added('Jede Warteschlange hat jetzt einen Knopf „Leeren“: Nach einer Rückfrage entfernt er alle Einträge auf einmal. Bezahlt war noch nichts, es geht also nichts verloren.'),
    ],
  },
  '0.54.0': {
    title: 'Siedlungslogistik',
    items: [
      added('Neue Forschung Siedlungslogistik (Ebene 2, nach Wirtschaftsentwicklung 2): Annexionen dauern je Stufe 5 % kürzer, auf Stufe 10 nur noch halb so lange.'),
      changed('Kolonialverwaltung braucht jetzt Siedlungslogistik 2 und das Pionierprogramm Siedlungslogistik 3 statt Wirtschaftsentwicklung. Bereits erforschte Stufen behältst du.'),
    ],
  },
  '0.53.1': {
    title: 'Forschungsbaum',
    items: [
      added('Die Forschung lässt sich jetzt auch als Baum anzeigen: Linien verbinden jede Forschung mit ihren Voraussetzungen – durchgezogen, wenn die Voraussetzung erfüllt ist, gestrichelt, wenn noch nicht. Tippe eine Forschung an, um sie zu starten oder einzureihen. Oben schaltest du zwischen Tabelle und Baum um.'),
    ],
  },
  '0.53.0': {
    title: 'Pioniere erschließen Quadranten',
    items: [
      added('Neue Forschung Pionierprogramm (nach Wirtschaftsentwicklung 5): Pioniere erschließen kostenlos Quadranten – je Stufe 0,1 pro Tick, bei großen Imperien weniger. Bei 500 Quadranten ist es noch die Hälfte.'),
      added('Unter „Quadranten annektieren“ siehst du, wie viele Quadranten die Pioniere pro Tick erschließen und wann der nächste dazukommt.'),
    ],
  },
  '0.52.0': {
    title: 'Spionageaktionen auf Vorrat',
    items: [
      added('Neue Forschung Schnelle Einsatzplanung: Jede Stufe bringt 0,1 Spionageaktionen pro Tick dazu; die Bruchteile sammeln sich zu ganzen Aktionen.'),
      added('Neue Forschung Einsatzreserve: Nicht genutzte Spionageaktionen verfallen nicht mehr ganz – jede Stufe speichert bis zu 5 davon, sodass du später mehrere Missionen auf einmal schicken kannst. Außerdem verlieren gescheiterte feindliche Spione bei dir mehr Schiffe.'),
      changed('Die Spionage in der Galaxie zeigt, wie viele Aktionen bereitstehen, wie viele du speichern kannst und wie viele pro Tick dazukommen.'),
    ],
  },
  '0.51.0': {
    title: 'Zwei neue Forschungen, alle bis Stufe 10',
    items: [
      added('Neue Forschung Dockerweiterung: Jede Stufe gibt jedem Dock einen Platz mehr für Schiffe.'),
      added('Neue Forschung Spurenanalyse: Jede Stufe gibt 10 % Chance, den Auftraggeber erfolgreicher Spionage gegen dich zu erkennen – auch bei Aufklärung, die du sonst gar nicht bemerkst.'),
      changed('Alle Forschungen gehen jetzt bis Stufe 10.'),
      changed('Zwei Forschungen wirken je Stufe nur noch halb so stark. Deine bisherigen Stufen bleiben – du kannst dafür weiterforschen.', [
        value('Hyperraumantrieb: kürzere Flugzeit je Stufe', '2 Ticks', '1 Tick'),
        value('Kolonialverwaltung: günstigere Quadranten je Stufe', '5 %', '2,5 %'),
      ]),
    ],
  },
  '0.50.0': {
    title: 'Klügere Forschung der KI',
    items: [
      changed('Jedes KI-Imperium forscht jetzt nach einem eigenen Plan, der zu seiner Rasse passt: Drakoniden setzen auf Waffen und Schilde, Nyxari auf Tarnfelder, Umbriten auf ihr Abwehrnetz. Wirtschaftsforschung zieht die KI vor, sobald sie sich schnell bezahlt macht.'),
      changed('Die KI lässt ihre Forschung nicht mehr liegen, weil Ausbau und Schiffe das Geld vorher ausgeben. Dadurch wachsen KI-Imperien deutlich schneller und sind später besser erforscht. Angriffe und Spionage auf Spieler bleiben etwa so häufig wie bisher.'),
    ],
  },
  '0.49.0': {
    title: 'Kampfbericht erklärt, Spione mit Flugzeit',
    items: [
      added('Der Kampfbericht schlüsselt Angriffs- und Verteidigungskraft auf: Schiffe, Grundverteidigung der Quadranten, Boni und Zufall. Dazu kommen das Kräfteverhältnis und deine Verlustquote. Deine eigenen Boni siehst du einzeln, die des Gegners nur zusammen.'),
      added('Aufklärungsberichte nennen die geschätzte Verteidigungskraft und Spionageabwehr des Ziels. Spionageberichte zeigen, wie viele Spione wann zurückkehren, und ein Info-Knopf im Spionageformular erklärt Verluste und Rückkehr.'),
      added('Die Spielleitung sieht bei jedem Imperium alle Details aus dem Spiel und die letzten Nachrichten im allgemeinen Chat. Räume und Direktnachrichten bleiben privat.'),
      changed('Spione brauchen jetzt 2 Ticks bis zum Ziel und ebenso lange zurück. Den Bericht bekommst du bei Ankunft. Solange sie unterwegs sind, stehen sie bei den Flottenbewegungen und fehlen bei deiner Spionageabwehr.'),
    ],
  },
  '0.48.1': {
    title: 'Fertige Einrichtungen im Einzelnen',
    items: [changed('„Während du weg warst“ nennt die fertigen Einrichtungen je Art, z. B. „300× Weltraumhafen, 109× Titanium-Mine“.')],
  },
  '0.48.0': {
    title: 'Sofort mit dem System handeln',
    items: [
      added('Sofort mit dem System handeln: Unten auf dem Markt kauft dir das System Titanium jederzeit ab und verkauft es dir – zum schlechtesten erlaubten Preis, dafür ohne Warten und ohne Gebühr. Für Notfälle, wenn gerade kein passendes Angebot da ist.'),
      changed('Handel mit dem System zählt nicht zum Durchschnittspreis; Angebote anderer Imperien sind fast immer günstiger.'),
    ],
  },
  '0.47.1': {
    title: 'Mindestflotte, genauere Rückkehr-Übersicht, neue Bilder',
    items: [
      added('Kampfrechner: Der Knopf „Mindestflotte“ plant nur so viele Schiffe von daheim ein, wie für einen sicheren Sieg nötig sind – die kleineren zuerst.'),
      changed('Der Kampfrechner startet mit leerer Flotte und zeigt nur noch Schiffe, die angreifen können.'),
      changed('„Während du weg warst“ nennt die fertigen Schiffe je Typ und bei der Forschung die Stufe vorher und nachher.'),
      fixed('Die Bilder in „So wird gespielt“ zeigen wieder die aktuelle Oberfläche.'),
    ],
  },
  '0.47.0': {
    title: 'Niemand ist mehr außer Reichweite',
    items: [
      added('Ein Sieg erobert höchstens so viele Quadranten, wie du selbst hast.'),
      changed('Der Größenkorridor ist nach oben offen: Größere Imperien kannst du immer angreifen und ausspionieren, egal wie weit sie vorne liegen. Kleinere unter der Hälfte deiner Punkte bleiben geschützt.'),
      changed('Das Racherecht erlaubt dir jetzt vor allem den Gegenschlag gegen einen Angreifer, der für dich eigentlich zu klein ist.'),
    ],
  },
  '0.46.0': {
    title: 'Weniger Grundverteidigung, Schutz für Kleinere',
    items: [
      added('Größenschutz: Greift dich ein Imperium mit mehr Punkten an, verlierst du weniger Quadranten und Schiffe – gegen einen doppelt so großen Angreifer nur ein Viertel. Kampfbericht und Kampfrechner zeigen ihn an.'),
      changed('Die Grundverteidigung der Quadranten sinkt von 5 auf 1 je Quadrant. Große Reiche sind damit vor allem so stark wie ihre Flotte.'),
      changed('Der Anfängerschutz dauert 96 statt 48 Ticks.'),
    ],
  },
  '0.45.2': {
    title: 'Ankunftszeiten und Erklärungen',
    items: [
      added('Beim Annektieren siehst du, in wie vielen Ticks und bei welchem Tick die Quadranten ankommen; beim Angriff, wann die Flotte beim Ziel ist und wann die Überlebenden zurückkehren. Online steht die ungefähre Uhrzeit dabei.'),
      added('Info-Knöpfe (ⓘ) erklären den Größenkorridor in der Galaxie, für wen der Markt gilt und wozu Angriff und Verteidigung in der Werft dienen. Ein Tippen klappt die Erklärung auf.'),
      changed('In den Warteschlangen steht bei jedem Eintrag, wann er startet: der oberste mit dem nächsten Tick oder mit dem Grund, warum er wartet, alle anderen nach dem Eintrag darüber.'),
      fixed('Dauer der Annexion und Flugzeit berücksichtigen jetzt deine Rasse und den Hyperraumantrieb.'),
    ],
  },
  '0.45.1': {
    title: 'Quadranten in Galaxie und Rangliste',
    items: [
      added('Galaxie und Rangliste zeigen eine Spalte „Quadranten“: deine eigene Zahl genau, bei anderen Imperien die Zahl aus deinem letzten Aufklärungsbericht mit seinem Alter und „?“, wenn du sie noch nicht ausspioniert hast.'),
      changed('Die Spalte „Letzte Aufklärung“ in der Galaxie geht in der neuen Spalte auf.'),
    ],
  },
  '0.45.0': {
    title: 'Schiffe entlassen',
    items: [
      added('In der Werft kannst du Kampf- und Spionageschiffe im Heimatsektor entlassen. Nach einer Rückfrage sind sie weg und die Kapazität ist sofort frei; Kosten werden nicht erstattet.'),
    ],
  },
  '0.44.4': {
    title: 'Admin-Ansicht mit Untertabs',
    items: [
      changed('Für die Spielleitung: Die Admin-Ansicht ist in Untertabs aufgeteilt – Imperien, Angriffe & Spionage, Chat-Meldungen, Feedback und Änderungsprotokoll. Offene Meldungen und ungelesenes Feedback stehen als Zahl am jeweiligen Untertab.'),
    ],
  },
  '0.44.3': {
    title: 'Aufgeräumtes Menü und Hinweis bei Angriffen',
    items: [
      added('Wirst du angegriffen oder ausspioniert, erscheint oben ein deutlicher Hinweis mit Link zum Bericht und Tipps zur Verteidigung; „Militär“ und „Berichte“ zeigen die Zahl neuer feindlicher Aktionen.'),
      changed('Die Reiter sind in fünf Gruppen sortiert: Imperium, Militär, Handel, Gemeinschaft und Info. Darunter stehen die Reiter der offenen Gruppe; jede Gruppe merkt sich den zuletzt offenen Reiter.'),
      changed('Sprache, Theme, Konto, Admin und Partie verlassen bzw. Neues Spiel findest du jetzt im „Menü“ rechts; „Feedback“ bleibt direkt daneben.'),
    ],
  },
  '0.44.2': {
    title: 'Quadrantenkauf weiter oben',
    items: [
      changed('Auf der Quadranten-Seite steht „Quadranten annektieren“ jetzt über der Liste der Einrichtungen, direkt unter „Im Bau“ und den Warteschlangen.'),
    ],
  },
  '0.44.1': {
    title: 'Übersichtlichere Quadranten, Flotten in der Galaxie',
    items: [
      added('In der Galaxie siehst du jetzt deine Flottenbewegungen: wohin deine Schiffe unterwegs sind und wann sie ankommen bzw. zurückkehren – online auch mit Uhrzeit, ebenso in der Kommandozentrale.'),
      changed('Auf der Quadranten-Seite stehen laufende Bauten und Quadrantenkäufe in einer gemeinsamen Liste „Im Bau“ ganz oben, die Warteschlangen direkt darunter. Leere Warteschlangen werden ausgeblendet.'),
    ],
  },
  '0.44.0': {
    title: 'Abgewehrte Spionage im Detail',
    items: [
      added('Wehrst du eine Spionagemission ab, siehst du jetzt, wie viele feindliche Spione geschickt und getötet wurden – im Bericht auch je Schiffstyp. Erfolgreicher Raub und erfolgreiche Sabotage bleiben weiterhin anonym.'),
    ],
  },
  '0.43.0': {
    title: 'Spionage mit mehreren Schiffstypen',
    items: [
      added('Das Formular zeigt die Zahl der ausgewählten Spione und ihren gemeinsamen Spionageangriff; Spionageberichte nennen die entsandten und verlorenen Schiffe je Typ.'),
      changed('Im Spionageformular wählst du jetzt aus allen deinen Spionageschiffen mit Spionageangriff, wie viele je Typ mitfliegen – auch mehrere Typen gleichzeitig. Bisher ging nur das stärkste Spionageschiff auf Missionen.'),
    ],
  },
  '0.42.0': {
    title: 'Kampfrechner',
    items: [
      added('Neuer Reiter „Kampfrechner“: Er zeigt die Verteidigungskraft eines Gegners und probiert aus, wie viele und welche eigenen Schiffe du für einen Sieg brauchst – mit Siegchance in Prozent, erwarteten Verlusten und eroberten Quadranten. Deine eigenen Boni rechnet er automatisch ein.'),
      added('Mit „Ins Angriffsformular übernehmen“ landet die ausprobierte Flotte direkt im Angriff auf das gewählte Ziel.'),
      added('Den Gegner übernimmst du aus einem deiner Aufklärungsberichte, fügst einen kopierten Bericht ein (auch von Mitspielern aus dem Chat) oder gibst Rasse, Quadranten, Schiffe, Forschung und Einrichtungen selbst ein.'),
      added('Aufklärungsberichte zeigen jetzt auch die Forschung des Ziels und haben die Knöpfe „Bericht kopieren“ und „Im Kampfrechner öffnen“.'),
    ],
  },
  '0.41.3': {
    title: 'Schiffe nach Art getrennt',
    items: [
      changed('Unter „Flottenbewegungen“ und in Spionageberichten stehen Kampf- und Spionageschiffe jetzt getrennt.'),
    ],
  },
  '0.41.2': {
    title: 'Menü bleibt oben',
    items: [
      changed('Am Computer bleiben Statuszeile und Menü beim Scrollen oben am Bildschirm. Auf dem Smartphone scrollen sie wie bisher mit, damit mehr Platz für den Inhalt bleibt.'),
    ],
  },
  '0.41.1': {
    title: 'Breitere Zahlenfelder',
    items: [
      changed('Die Felder für die Anzahl der Schiffe beim Angriff, der Spione und die Titanium-Menge am Markt sind breiter, damit auch große Zahlen ganz zu sehen sind.'),
    ],
  },
  '0.41.0': {
    title: 'Lebendiger Titanium-Markt',
    items: [
      changed('Die KI hat keinen festen Mindestpreis für Titanium mehr: Je größer ihr Überschuss, desto billiger bietet sie an. Der Preis kann jetzt deutlich unter 3,60 fallen.'),
      changed('Die KI richtet sich nach dem Preis: Ist Titanium billig, baut sie mehr Raumhäfen und kauft mehr ein; ist es teuer, baut sie mehr Minen. Rasse und Forschung (Wirtschaftsentwicklung, Tiefenbohrung) bestimmen, ab wann sich das für sie lohnt.'),
    ],
  },
  '0.40.1': {
    title: 'Alle Spione auf einmal',
    items: [
      added('Beim Spionieren wählt der Knopf „Max“ alle Spione, die gerade daheim sind.'),
    ],
  },
  '0.40.0': {
    title: 'Drei neue Einrichtungen',
    items: [
      added('Nanitenfabrik: Einrichtungen werden billiger (bis −20 %) und schneller fertig (bis −4 Ticks), je mehr deiner Quadranten Nanitenfabriken tragen.'),
      added('Ressourcenbunker: Je Bunker sind 5.000 Credits und 1.500 Titanium vor fremden Sonden und Dieben sicher.'),
      added('Untergrundhangar: Je Hangar verlierst du bei einer Verteidigung 4 Kampfschiffe weniger. Der Kampfbericht zeigt, wie viele gerettet wurden.'),
      fixed('Die Bauzeit der Einrichtungen zeigt jetzt den echten Wert mit Rassenbonus und Nanitenfabriken.'),
    ],
  },
  '0.39.0': {
    title: 'Eigener Spielserver',
    items: [
      added('Online-Partien laufen jetzt auf einem eigenen Spielserver – rund um die Uhr, auch wenn niemand online ist. Neue Versionen kommen automatisch dorthin, vorher wird der Spielstand gesichert.'),
      changed('Online-Partien laufen jetzt auf einem eigenen Spielserver rund um die Uhr. Die Auswahl der Serveradresse beim Online-Start entfällt – das Spiel verbindet sich immer mit diesem Server.'),
      changed('Eine gespeicherte Anmeldung bei einem früheren Server wird entfernt. Melde dich einfach neu an bzw. registriere dich neu.'),
    ],
  },
  '0.38.2': {
    title: 'Emojis im Chat',
    items: [
      added('Textsmileys wie :) :( ;) :D :P <3 erscheinen im Chat als Emoji – auch in älteren Nachrichten. Links und Uhrzeiten wie 10:30 bleiben, wie sie sind.'),
      added('Der 🙂-Knopf neben dem Eingabefeld öffnet eine Auswahl mit Emojis und fügt sie an der Schreibmarke ein.'),
    ],
  },
  '0.38.1': {
    title: 'Chat-Hinweise und Sprung zum Formular',
    items: [
      changed('Ein Klick auf „Spionage“ oder „Angriff“ in der Galaxie springt direkt zum Formular darunter.'),
      fixed('Kann eine Chatnachricht nicht zugestellt werden (z. B. weil dich der Empfänger blockiert hat), steht der Grund jetzt direkt über dem Eingabefeld statt oben in der Statusleiste, und dein Text bleibt im Eingabefeld.'),
    ],
  },
  '0.38.0': {
    title: 'Schutz vor Überfällen und gezieltere KI',
    items: [
      added('Angriffs-Status: Wer in den letzten 48 Ticks eine Verteidigung verloren hat, ist gelb (einmal) oder rot (mehrmals) und verliert bei weiteren Niederlagen nur die Hälfte bzw. ein Viertel der Quadranten und Schiffe. So richten mehrere Angriffe kurz hintereinander nicht mehr so viel Schaden an.'),
      added('Die Galaxie zeigt den Angriffs-Status jedes Imperiums und deinen eigenen, der Kampfbericht den des Verteidigers.'),
      changed('Die KI spioniert gezielter und viel seltener: Aufklärung bei möglichen Angriffszielen, Raub bei reichen und Sabotage bei bedrohlichen Imperien. Jedes Imperium wird höchstens alle 24 Ticks von einer KI ausspioniert.'),
      changed('Laufende Spielstände bleiben erhalten. Server und Spiel müssen beide auf 0.38.0 sein.'),
      fixed('Die ersten Tutorial-Aufträge zählen den Startbestand nicht mehr mit: „Baue 5 weitere Weltraumhäfen“ statt „Baue 15 Weltraumhäfen“, ebenso bei Minen und Quadranten.'),
      fixed('Die KI baut Docks erst, wenn ihre Schiffskapazität knapp wird, und nutzt die Quadranten sonst für andere Einrichtungen.'),
      fixed('Die KI baut keine Späher-Stationen und Konstruktionshallen mehr, deren Bonus schon voll ist.'),
    ],
  },
  '0.37.0': {
    title: 'Markt mit Angeboten der Spieler',
    items: [
      added('Der Markt ist neu: Statt mit dem System handelst du jetzt mit den anderen Imperien. Stelle Kauf- oder Verkaufsangebote mit deinem eigenen Preis ein oder nimm wartende Angebote an – ganz oder teilweise.'),
      added('Im Formular gibst du Menge und Höchst- bzw. Mindestpreis an. Es wird sofort mit den günstigsten Verkäufern bzw. den meistbietenden Käufern gehandelt; der Rest wird auf Wunsch zu deinem Angebot. „Übernehmen“ in der Angebotsliste füllt das Formular.'),
      added('Die Angebotsliste fasst gleiche Preise zusammen und zeigt, wie viele Anbieter es gibt – ohne Namen. Unter „Meine Angebote“ ziehst du eigene Angebote zurück.'),
      changed('Preise sind bis ±50 % um den Durchschnittspreis der letzten Handel erlaubt. 2 % Gebühr zahlt nur, wer ein Angebot annimmt. Die Ware eines Angebots wird sofort reserviert; Angebote laufen nach 20.160 Ticks ab.'),
      changed('Die KI handelt über Angebote mit und baut mehr Titanium-Minen. Laufende Spielstände bleiben erhalten, der Markt startet leer.'),
    ],
  },
  '0.36.0': {
    title: 'Chaträume, Direktnachrichten und Melden',
    items: [
      added('Eigene Chaträume: /create legt einen Raum an, /join tritt bei. Räume sind versteckt – beitreten kann, wer den Namen kennt. Jeder Raum bekommt einen eigenen Reiter mit Zähler für ungelesene Nachrichten.'),
      added('Direktnachrichten an andere Spieler: per Klick auf einen Namen oder mit /msg. Jedes Gespräch hat einen eigenen Reiter.'),
      added('Lästige Spieler meldest du per Klick auf den Namen oder mit /report an die Spielleitung. /help zeigt alle Befehle.'),
      changed('Blockieren gilt jetzt auf allen Geräten: Nachrichten des Blockierten siehst du nirgends mehr, und er kann dir keine Direktnachrichten schicken. Die bisherige Blockierliste im Browser entfällt.'),
    ],
  },
  '0.35.0': {
    title: 'Chat mit längerem Gedächtnis',
    items: [
      changed('Der Chat einer Online-Partie wird jetzt 90 Tage aufbewahrt statt nur die letzten 100 Nachrichten. Beim Betreten siehst du wie bisher die neuesten Nachrichten. Löschst du dein Konto, verschwinden alle deine Nachrichten; der Datenexport enthält sie vollständig.'),
    ],
  },
  '0.34.0': {
    title: 'Spielstände sicher zurückholen',
    items: [
      added('Der Spielserver kann jetzt eine frühere Sicherung zuverlässig wiederherstellen, etwa nach einem kaputten Spielstand. Der Stand davor wird dabei automatisch gesichert, damit nichts verloren geht.'),
    ],
  },
  '0.33.0': {
    title: 'Angriffe und Spionage nachvollziehen',
    items: [
      added('Die Spielleitung sieht jetzt alle Angriffe und Spionagemissionen der Partie mit Täter und Ziel, auch bei gelungener Spionage. So lässt sich klären, wer dich bestohlen oder sabotiert hat, wenn du dich meldest. In deinen eigenen Berichten bleibt der Täter gelungener Spionage weiterhin unbekannt.'),
    ],
  },
  '0.32.0': {
    title: 'Zehn Rassen, neue Schiffe und Neustart',
    items: [
      added('Vier neue Rassen: Sylphen, Chitari, Pyrarchen und Umbriten. Aus den Eloniden werden die Nyxari.'),
      added('Neue Boni: kürzere Bau- und Flugzeiten, Recycling zerstörter Schiffe, mehr gegnerische Verluste, mehr Beute beim Diebstahl und höhere Verluste fremder Spione.'),
      added('Weitere Boni sind schon angekündigt: Bei der Rassenwahl und in der Hilfe stehen sie als „geplant“.'),
      changed('Alle Rassen haben neue Schiffe mit neuen Werten und Kosten: vier Kampfschiffe und ein oder zwei Spionageschiffe. Auf Missionen geht das Spionageschiff mit dem höchsten Spionageangriff.'),
      changed('Flotten fliegen jetzt 20 Ticks je Richtung.'),
      changed('Dafür beginnt ein neues Spiel: Alte Spielstände lassen sich nicht übernehmen.'),
    ],
  },
  '0.31.0': {
    title: 'Bauen braucht Zeit',
    items: [
      changed('Einrichtungen, Schiffe und neue Quadranten brauchen jetzt einheitlich 20 Ticks.'),
      changed('Gekaufte Quadranten kommen erst nach 20 Ticks dazu. Bezahlt wird sofort, und laufende Käufe zählen beim Preis schon mit. Unter „Quadranten“ und in der Kommandozentrale siehst du, wann sie ankommen.'),
    ],
  },
  '0.30.0': {
    title: 'Schutz vorzeitig beenden',
    items: [
      added('Wer nicht warten will, kann den Anfängerschutz in der Galaxie vorzeitig beenden und sofort angreifen und spionieren – dann aber auch selbst angegriffen werden. Das lässt sich nicht rückgängig machen.'),
    ],
  },
  '0.29.0': {
    title: 'Sicherer Spielserver',
    items: [
      added('Der Spielserver sichert Spielstand und Konten jetzt regelmäßig. Geht etwas schief, lässt sich ein früherer Stand wiederherstellen.'),
      added('Der Server meldet seinen Zustand für eine Überwachung – bleibt der Tick hängen, fällt das sofort auf.'),
    ],
  },
  '0.28.0': {
    title: 'Zurückkommen und Feedback',
    items: [
      added('„Während du weg warst“: Nach einigen Ticks Abwesenheit fasst eine Übersicht zusammen, was passiert ist – Angriffe, Spionage, fertige Aufträge, Platz und Punkte, mit Links zu den Berichten.'),
      added('Läuft das Spiel im Hintergrund, zeigt der Tab-Titel neue Angriffe und Spionagefälle an, z. B. „(2) Quadrant Reign“.'),
      added('Neuer Knopf „Feedback“: Fehler, Ideen und Balancing-Hinweise gehen direkt an die Entwickler – auch aus dem Einzelspiel.'),
      changed('Verlauf und Kursverlauf reichen jetzt bis zu 1.000 Ticks zurück. Die Wertetabelle unter den Diagrammen baut sich erst beim Aufklappen auf.'),
    ],
  },
  '0.27.0': {
    title: 'Zwei neue Rassen',
    items: [
      added('Korund-Clans: Bergleute und Festungsbauer mit +30 % Titanium, 20 % günstigeren Einrichtungen und +15 % Verteidigung, dafür −15 % Angriff.'),
      added('Lumen-Orden: Gelehrte mit 25 % günstigerer und 20 % schnellerer Forschung und +10 % Spionageabwehr, dafür −10 % Schiffskapazität.'),
      added('Beide Rassen haben je vier eigene Kampfschiffe und ein Spionageschiff. Auf dem Server spielen auch KI-Imperien dieser Rassen mit.'),
      changed('Nachteile einer Rasse sind bei der Rassenwahl und in der Hilfe als „Nachteil“ markiert.'),
    ],
  },
  '0.26.0': {
    title: 'Konto verwalten',
    items: [
      added('Neuer Reiter „Konto“: Dort änderst du dein Passwort. Alle anderen Geräte werden dabei abgemeldet.'),
      added('Unter „Meine Daten“ lädst du alles herunter, was der Server zu deinem Konto speichert.'),
      added('Du kannst dein Konto löschen. Dein Imperium spielt dann die KI unter einem KI-Namen weiter, deine Chatnachrichten werden entfernt.'),
      added('Passwort vergessen? Der Betreiber des Servers kann es zurücksetzen und dir ein Übergangspasswort geben.'),
    ],
  },
  '0.25.0': {
    title: 'Warteschlangen',
    items: [
      added('Für Einrichtungen, Schiffe, Quadranten und Forschung gibt es je eine Warteschlange mit bis zu 10 Einträgen. „Einreihen“ plant einen Auftrag voraus.'),
      added('Eingereihte Aufträge starten der Reihe nach, sobald Ressourcen und Platz reichen, und werden erst dann bezahlt. Die nächste Forschung beginnt, sobald die laufende fertig ist.'),
      added('Einträge lassen sich verschieben und entfernen; beim ersten steht, worauf er wartet.'),
    ],
  },
  '0.24.0': {
    title: 'Konten für Online-Partien',
    items: [
      added('Online spielst du jetzt mit einem Konto: Benutzername und Passwort genügen, eine E-Mail-Adresse wird nicht gespeichert.'),
      added('Mit deinem Konto spielst du dein Imperium auf jedem Gerät weiter. Der Browser merkt sich die Anmeldung; „Abmelden“ beendet sie.'),
      added('Ein Imperium ohne Konto kannst du nach dem Anmelden einmalig in dein Konto übernehmen.'),
    ],
  },
  '0.23.0': {
    title: 'Admin: Änderungsprotokoll und Zuschläge',
    items: [
      added('Die Admin-Ansicht zeigt ein Änderungsprotokoll: wer wann was an welchem Imperium geändert hat, mit altem und neuem Wert. Im Editor eines Imperiums stehen nur dessen Änderungen.'),
      added('Felder im Admin-Editor nehmen auch +1000 oder -50 an. Der Server rechnet mit dem Wert beim Speichern; eine Vorschau zeigt das Ergebnis.'),
    ],
  },
  '0.22.0': {
    title: 'Admin-Ansicht für Online-Partien',
    items: [
      added('Neuer Reiter „Admin“ für die Spielleitung einer Online-Partie: alle Imperien mit Punkten, Ressourcen, Quadranten und Schiffen auf einen Blick.'),
      added('Die Spielleitung kann Credits, Titanium, Quadranten, Einrichtungen und Schiffe eines Imperiums setzen. Wer Admin ist, legt der Server fest; für alle anderen gibt es den Reiter nicht.'),
      added('Ändert die Spielleitung dein Imperium, steht das unter deinen Ereignissen.'),
    ],
  },
  '0.21.0': {
    title: 'Links zu Berichten und Neuigkeiten',
    items: [
      added('Jeder Bericht hat eine eigene Adresse (#reports/…): Aufklappen setzt sie, die Zurück-Taste klappt wieder zu, nach dem Neuladen bleibt der Bericht offen.'),
      added('In der Kommandozentrale führen Kämpfe und Spionage unter „Letzte Ereignisse“ direkt zum Bericht.'),
      added('Jede Version in den Neuigkeiten hat einen Link (#news/…). „Jetzt neu laden“ zeigt nach einem Update gleich, was neu ist.'),
      fixed('Auf dem Smartphone beginnt das Spiel nach dem Start oben statt auf Höhe des Startknopfs.'),
      fixed('Auf schmalen Smartphones mit breiter Schrift ist das Server-Feld auf dem Startbildschirm nicht mehr breiter als der Bildschirm.'),
    ],
  },
  '0.20.0': {
    title: 'Adressen für alle Ansichten',
    items: [
      added('Jeder Reiter hat eine eigene Adresse (z. B. #market, #galaxy). Lesezeichen und Links öffnen ihn direkt, nach dem Neuladen bleibst du im selben Reiter.'),
      added('Die Zurück-Taste des Browsers wechselt zum vorigen Reiter.'),
      added('Hilfe-Themen haben eigene Adressen wie #help/combat. Ohne laufendes Spiel öffnet sich der verlinkte Reiter nach dem Start.'),
      changed('„Zurück zum Spiel“ in der Spielanleitung führt in den Reiter, in dem du vorher warst.'),
    ],
  },
  '0.19.0': {
    title: 'Chat und Baufortschritt',
    items: [
      added('Online-Partien haben einen Chat: Im Reiter „Chat“ schreibst du allen Spielern der Partie. Nach dem Beitritt siehst du die letzten Nachrichten.'),
      added('Ein Zähler am Reiter zeigt ungelesene Nachrichten. „Blockieren“ blendet ein Imperium in deinem Browser aus und lässt sich wieder aufheben.'),
      added('Quadranten, Werft & Flotte und Forschung zeigen, was gerade gebaut oder erforscht wird, mit Restdauer und Fortschrittsbalken. Online steht dazu die voraussichtliche Uhrzeit.'),
    ],
  },
  '0.18.0': {
    title: 'Rassen im Detail, Etiketten in den Neuigkeiten',
    items: [
      added('Hilfe und Spielanleitung zeigen die Boni jeder Rasse und alle ihre Schiffe mit Angriff, Verteidigung, Kosten und Bauzeit.'),
      added('Jeder Punkt in den Neuigkeiten zeigt, ob etwas neu ist, geändert oder behoben wurde – auch bei älteren Versionen.'),
    ],
  },
  '0.17.0': {
    title: 'Spielanleitung im Spiel',
    items: [
      added('Eine Spielanleitung mit Screenshots, die alle Ansichten vorstellt. Du erreichst sie über „Spielanleitung“ auf dem Startbildschirm und oben im Reiter „Hilfe“.'),
      added('Die Anleitung erscheint in der gewählten Sprache. Beim Lesen läuft dein Spiel weiter, „Zurück zum Spiel“ bringt dich in denselben Reiter.'),
    ],
  },
  '0.16.0': {
    title: 'Hinweis auf neue Versionen',
    items: [
      added('Erscheint eine neue Version, während das Spiel offen ist, zeigt ein Hinweis oben auf der Seite einen Link zum Neuladen. Dein Spielstand bleibt dabei erhalten.'),
      added('„Später“ blendet den Hinweis bis zur nächsten neuen Version aus.'),
    ],
  },
  '0.15.0': {
    title: 'Racherecht',
    items: [
      added('Wirst du angegriffen, darfst du den Angreifer 48 Ticks lang auch außerhalb des Punktekorridors angreifen und ausspionieren, selbst wenn er inzwischen viel größer ist.'),
      added('Dein erster Gegenangriff verbraucht das Recht. Die Galaxie markiert Ziele mit Racherecht, der Kampfbericht nennt, bis wann es gilt.'),
    ],
  },
  '0.14.0': {
    title: 'Verlauf deines Imperiums',
    items: [
      added('Die Kommandozentrale zeigt, wie sich dein Imperium über die letzten 100 Ticks entwickelt hat: Punkte, Platz in der Rangliste, Quadranten, Credits und Titanium.'),
      added('Wähle die Kennzahl über die Knöpfe. Zeig oder tippe auf das Diagramm für den Wert eines Ticks, oder öffne die Werte als Tabelle.'),
    ],
  },
  '0.13.0': {
    title: 'Imperien als Treemap',
    items: [
      added('Die Rangliste zeigt alle Imperien als Kacheln: Je mehr Punkte, desto größer die Kachel. Die Farbe steht für die Rasse.'),
      added('Dein Imperium ist umrandet. Zeig oder tippe auf eine Kachel, um Platz, Rasse und Punkteanteil zu sehen.'),
    ],
  },
  '0.12.0': {
    title: 'Kursgraph',
    items: [
      added('Der Markt zeigt den Kursverlauf der letzten 100 Ticks als Graphen, mit dem Grundkurs zum Vergleich.'),
      added('Zeig oder tippe auf den Graphen, um den Kurs eines Ticks zu sehen. Alle Werte gibt es auch als Tabelle.'),
    ],
  },
  '0.11.0': {
    title: 'Neuigkeiten',
    items: [
      added('Dieser Reiter: Hier steht, was sich im Spiel geändert hat. Ein „neu“ am Reiter zeigt ungelesene Einträge.'),
    ],
  },
  '0.10.0': {
    title: 'Markt',
    items: [
      added('Reiter „Markt“: Titanium gegen Credits kaufen und verkaufen.'),
      added('Der Kurs gilt für alle Imperien. Kaufen hebt ihn, Verkaufen senkt ihn, und jeden Tick kehrt er ein Stück zum Grundkurs zurück.'),
      changed('Auch die KI handelt, wenn ihr Titanium fehlt oder sie zu viel davon hat.'),
    ],
  },
  '0.9.0': {
    title: 'Aufträge, Tutorial und Hilfe',
    items: [
      added('Eine Kette aus Aufträgen mit Belohnungen. Die ersten acht führen als Tutorial durch das Spiel.'),
      added('Reiter „Hilfe“ mit allen Regeln und einer Suche.'),
      added('Wer einer laufenden Online-Partie beitritt, bekommt Startkapital und einen längeren Anfängerschutz.'),
    ],
  },
  '0.8.0': {
    title: 'Forschungsbaum',
    items: [
      added('Neue Forschungen: Tarnfelder, Abwehrnetz, Hyperraumantrieb und Kolonialverwaltung.'),
      changed('Forschung in drei Ebenen mit Voraussetzungen und Höchststufen.'),
      changed('Rassennamen in Galaxie und Rangliste in der Farbe ihrer Fraktion.'),
    ],
  },
  '0.7.0': {
    title: 'Stärkere KI, längere Bauzeiten',
    items: [
      changed('Die KI wächst schneller und forscht gezielter.'),
      changed('Bau-, Schiffs- und Forschungszeiten sind doppelt so lang.'),
      changed('Die Werft trennt Kampf- und Spionageschiffe.'),
    ],
  },
  '0.6.0': {
    title: 'Rangliste, „Max“ und Smartphone',
    items: [
      added('Reiter „Rangliste“ mit allen Imperien nach Punkten.'),
      added('„Max“ wählt beim Bauen und Annektieren die größte mögliche Anzahl.'),
      changed('Die Galaxie zeigt zuerst die Ziele, die du gerade angreifen kannst.'),
      changed('Das Spiel lässt sich bequem auf dem Smartphone spielen.'),
      changed('Online-Partien sind besser gegen Missbrauch geschützt.'),
    ],
  },
  '0.5.0': {
    title: 'Sprachen, Themes und neuer Name',
    items: [
      added('Das Spiel gibt es auf Deutsch und Englisch.'),
      added('Vier Farbthemes zur Auswahl.'),
      changed('Das Spiel heißt jetzt Quadrant Reign.'),
    ],
  },
  '0.4.0': {
    title: 'Online spielen',
    items: [
      added('Online-Partien mit anderen Spielern auf einem gemeinsamen Server.'),
      added('Nach dem Neuladen geht es automatisch in deiner Partie weiter.'),
    ],
  },
  '0.3.0': {
    title: 'Die Oberfläche',
    items: [
      added('Alle Ansichten zum Spielen: Kommandozentrale, Quadranten, Werft, Forschung, Galaxie und Berichte.'),
      added('Auto-Tick, und der Spielstand wird im Browser gespeichert.'),
    ],
  },
  '0.2.0': {
    title: 'Kampf, Spionage und KI',
    items: [
      added('Flotten angreifen lassen und Quadranten erobern.'),
      added('Aufklärung, Diebstahl und Sabotage durch Spionage.'),
      added('KI-Gegner mit eigener Strategie je Rasse und Schutzregeln für schwächere Imperien.'),
    ],
  },
  '0.1.0': {
    title: 'Der Anfang',
    items: [
      added('Vier Rassen, Einrichtungen, Schiffe und Forschung – das Fundament des Spiels.'),
    ],
  },
};

export type NewsEntries = typeof newsEntries;
