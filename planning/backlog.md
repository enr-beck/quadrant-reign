# Ideen-Backlog

> Übersicht: [plan.md](plan.md). Aus `plan.md` ausgelagert (2026-12-09), aufgeräumt am 2026-12-10 (Stand 0.63.2): erledigte und verworfene Einträge stehen jetzt in [phases-done.md](phases-done.md) unter „Erledigte und verworfene Backlog-Einträge“, doppelte Einträge sind zusammengeführt.

Nur offene Ideen, grob nach Thema gruppiert. Erst bei Beginn bekommen sie eine Phasennummer und eine eigene Plan-Datei; umgesetzte Punkte wandern dann mit „→ Phase NN“ bzw. Version nach `phases-done.md`. Herkunft steht in Klammern (lokal # = lokale Feedback-Datenbank, live # = Live-Server, doslow = Mitspieler, Chat = Diskussion in der Live-Partie am 2026-12-08).

**A. Spielregeln & große Phasen**
- [ ] **Seasons bzw. Spielende** (doslow, Chat, Betreiber): Ist ein Imperium uneinholbar vorn, lohnt das Weiterspielen nicht. So ist es vom Betreiber gedacht: Jede Season endet nach fester Laufzeit (oder bei einer Siegbedingung, z. B. Anteil an allen Punkten), die nächste startet frisch, mit Balancing-Änderungen dazwischen. Wer zu Beginn einsteigt, hat keinen Späteinsteiger-Nachteil, und die begrenzte Zeit deckelt das Wachstum. Braucht Ende, Abschlussrangliste und Neustart auf dem Server. Grundlage für Erfolge je Konto (siehe unten) und Turbo-Runden (siehe „Welten mit eigenem Tempo“). Die Erklärung des Größenkorridors ist schon umgesetzt (0.45.2), „Angriffsschutz nur nach unten“ in Phase 47. Spielregel-Entscheidung, eigene Phase.
- [ ] **Gemeinsame Bau-Warteschlange** (live #1, #2, #3, doslow): Alles, was man einreiht (Forschung, Quadranten, Gebäude, Schiffe), landet in einer globalen Liste, die der Spieler umsortieren kann. Zusätzlich ein Schalter: Reihenfolge streng einhalten oder immer den ersten Eintrag bauen, für den Ressourcen, Kapazität und freie Quadranten reichen. Großer Umbau von `queues.ts`, Aktionen und Protokoll; eigene Phase.
  - Schon vorweggenommen: Status je Eintrag und Hinweis auf die strenge Reihenfolge (0.45.2), kompaktere Bau-/Annexionsliste (0.44.1), „Warteschlange leeren“ als Client-Lösung (0.54.1). Beim Umbau einen Knopf für alles bzw. je Art vorsehen und die laufenden Gebäude und Annexionen in einer gemeinsamen Liste zeigen.
- [ ] **Welten mit eigenem Tempo / Turbo-Seasons** (Betreiber, Chat): Verschiedene Server bzw. Spielwelten mit eigener Tickzeit (z. B. Hardcore/Normal/Easy, wie beim alten Vorbild 15, 30 und 60 Minuten je Tick) oder kurze Partien für einen Abend (z. B. 4 Stunden mit schnellen Ticks).
  - Die Tickzeit ist schon Serverkonfiguration (`TICK_SECONDS`). Dazu kommen eine Serverauswahl im Web (Name, Tempo, Spielerzahl je Welt) und eventuell je Welt eigene Werte wie Anfängerschutz oder Bauzeiten in Ticks; dafür müsste ein Teil des Balancings je Welt konfigurierbar werden und nicht nur in `constants.ts` stehen.
  - Mit Konten kann ein Konto in mehreren Welten je ein Imperium haben.
  - Zu bedenken: Bei langen Ticks dauern Flüge sehr lange, offensive Rassen (Drakoniden) passen dann schlecht; die Rassenbalance hängt vom Tempo ab.
- [ ] **Allianzen** (Soziales): gründen, einladen, verlassen, Rollen. Allianzmitglieder sind gegenseitig nicht angreifbar. Dazu:
  - Racherecht für Allianzmitglieder des Opfers (der Teil für das Opfer selbst ist Phase 15): In dieser Zeit gilt für sie ein erweiterter Korridor gegen den Angreifer. Schutzregel in `protection.ts`, braucht Tests.
  - Allianz-Kanäle im Chat (Räume, Direktnachrichten, Blockieren und Melden gibt es seit Phase 36).
  - Moderation bzw. Sanktionen für gemeldete Nachrichten (Moderationsansicht).
- [ ] **Achievements (Erfolge)** (User): Dauerhafte Abzeichen für besondere Leistungen, unabhängig von der Auftragskette, z. B. erster gewonnener Angriff, 10 abgewehrte Angriffe, eine Forschung auf Stufe 10, alle Forschungen ausgeforscht, 1.000 Quadranten, Platz 1 der Rangliste, erfolgreicher Ressourcenraub. Anzeige in einer eigenen Ansicht und evtl. neben dem Namen in Rangliste und Galaxie. Offen: Belohnungen (eher nur Ehre, damit sie das Balancing nicht verschieben), je Partie oder je Konto (je Konto braucht Server und Datenbank, passend zu den Seasons), welche Zähler neu in `EmpireStats` müssen. Eigene Phase.
- [ ] **Quadranten per Expedition statt Kauf** (lokal #8, doslow): Spezialschiffe auf Expedition schicken, sie kehren nicht zurück; die gewonnenen Quadranten hängen von der Schiffszahl und einer zufälligen Varianz (Seeded-PRNG) ab. Ersetzt oder ergänzt den Kauf (der seit Phase 31 `ANNEX_TICKS` dauert). Spielregel-Entscheidung, Balancing per Simulation.
- [ ] **Virtuelle Abstände zwischen Imperien** (Chat): Flugzeit (und ggf. Spionagezeit) hängt von einer Entfernung ab, z. B. Position in der Galaxie aus dem Seed. Weitergedacht als Sternsysteme bzw. Knoten mit Abständen und eigenen Eigenschaften (Richtung 4X). Offene Frage des Betreibers: Wo lägen dann neu erworbene Quadranten? Platz wäre endlich; heute begrenzt nur der steigende Preis das Wachstum. Große Spielregel-Änderung, eigene Phase.
- [ ] **Forschung, die Neues freischaltet** (doslow, Rest von „Forschungsbaum ausbauen“; Ebene 3, Siedlungslogistik und Forschungsplätze sind mit den Phasen 54, 58 und 59 umgesetzt): Forschungen, die gebaute Dinge direkt weiterentwickeln, z. B. Schiffstyp-Verbesserungen, Gebäude-Upgrades, Abhängigkeiten Forschung → neue Schiffe/Gebäude.
- [ ] **Brainstorming Sonderboni der Rassen** (User, nach Phase 32): weitere besondere Rassenboni sammeln, z. B. getarnte Angriffe, Schiffe, die mit der Zeit von selbst entstehen, gespeicherte Spionageaktionen.
- [ ] **Aktien bzw. Anteile an Imperien** (Markt): Spieler handeln untereinander; braucht Schutz gegen Missbrauch (Ressourcen an Zweitkonten verschieben).

**B. Balancing (erst per `npm run simulate` prüfen)**
- [ ] **Terraner zu stark?** (Chat): Defensiv gespielt sehr stark, dazu Recycling. Rassen gegeneinander, defensive Spielweise simulieren.
- [ ] **Kapazität nach Schiffsgröße** (Chat, von zwei Spielern gewünscht): Große Schiffe belegen heute genauso viel Platz in den Docks wie kleine. Die Absicht (erst billig auffüllen, später auf große umsteigen) erklären oder Kapazitätsbedarf je Schiffstyp in `constants.ts` einführen.
- [ ] **Rassenboni für Angriff/Verteidigung in die Schiffswerte verlegen** (live #7): Da jede Rasse eigene Schiffe hat, sind Kampfboni doppelt; stattdessen die Schiffswerte anpassen. Ändert Anzeige (Werft-Tooltips aus 0.60.4), Doku (`npm run docs`) und Balancing.
- [ ] **KI und System-Händler** (aus Phase 48): Soll die KI den System-Händler als Notfall nutzen (überschüssiges Titanium verkaufen, fehlendes kaufen, wenn der Spielermarkt nichts hergibt)? Vorher messen, wie sich Wirtschaft, Marktumsatz und Kräfteverhältnis der KI verändern.
- [ ] **Kleinstflotten und Rundung der Verluste** (Chat, Rest aus Phase 61): Der Verlierer rundet seine Verluste auf (`'ceil'` in `combat.ts`), dadurch können sehr kleine Flotten ganz vernichtet werden, obwohl höchstens etwa 60 % verloren gehen sollen.

**C. Bedienung & Darstellung (nur Client → Patch-Versionen)**
- [ ] **Icons und Grafiken statt Textwüste** (doslow, User 2026-12-09; die Komponente `InfoButton` mit ersten Erklärungen gibt es seit 0.45.2):
  - Zuerst eine Bestandsaufnahme, wo Icons Text ersetzen oder verkürzen können. Kandidaten: Ressourcen (Credits, Titanium, Nanit …) in Statusleiste, Kosten und Berichten, Schiffs- und Gebäudetypen, Kennzahlen (Angriff, Verteidigung, Bauzeit, Kapazität), Reiter der Navigation (vor allem auf dem Smartphone), Status von Warteschlangen-Einträgen und Ereignisarten. Je Stelle festhalten: Icon statt Text, Icon neben Text oder lieber Text lassen (wo ein Icon mehrdeutig wäre).
  - Später Bilder bzw. Symbole je Rasse (Startbildschirm, Rangliste, Galaxie) und mehr grafische Elemente insgesamt.
  - Regeln: eigene oder frei lizenzierte Grafiken (z. B. SVG-Sprite), gut erkennbar auch bei 16 px und in allen Themes, Farben über Theme-Variablen, zugänglicher Name (`aria-label`/`title` aus `de.ts`/`en.ts`), in `table.data` bleibt `data-label`.
  - Gewinn messen: Platz auf 360 px vorher/nachher per Screenshot vergleichen; schrittweise je Bereich.
- [ ] **„Leveling / Bias“ klären** (live #4–#6, Rest von „Verständlichkeit für neue Spieler“): Der Begriff kommt im Spiel nicht vor; beim Mitspieler nachfragen, was gemeint ist, und dann ggf. eine kurze Hilfe ergänzen.
- [ ] **Teilen (Web Share API)** (PWA): Kampf- und Spionageberichte als Text teilen (Austauschformat `[QR-INTEL v1 …]` gibt es schon); ohne Unterstützung weiter Kopieren.
- [ ] **Einzelspiel-Stand in IndexedDB** (PWA): mehr Platz, asynchron, mehrere Spielstände möglich; Übernahme bestehender Stände aus `localStorage`.
- [ ] **Mehr Sprachen** (Spanisch, Französisch, Russisch – vom Betreiber am 2026-12-09 gewählt): je Sprache eine Sprachdatei neben `de.ts`/`en.ts` mit allen Schlüsseln (der Wörterbuch-Test prüft Gleichheit), Auswahl im Menü, Standard nach Browsersprache. Zu klären:
  - Übersetzung und Pflege: Jede neue Version braucht dann `news.entries` in allen Sprachen.
  - Anleitung `docs/gameplay*.md` mit Screenshots je Sprache (`npm run screenshots`), ebenso die Shortcuts im Manifest.
  - Zahlen- und Datumsformate, Pluralregeln (im Russischen mehrere Formen), kyrillische Schrift in der Monospace-Schrift, längere Texte im Smartphone-Layout.
  - Meldungen des Servers (Gründe) kommen schon als Codes und sind damit sprachunabhängig.

**D. Server & Daten**
- [ ] **Web-Push-Benachrichtigungen** (eigene Phase): Angriff, Spionage, fertiger Bau, Chat auch bei geschlossener App. VAPID-Schlüssel, Push-Zugang je Konto in der Datenbank, Versand beim Tick (z. B. Paket `web-push`), Auswahl der Ereignisse je Konto, Abmelden. Auf iOS nur bei installierter App. Offen: für alle oder Premium (siehe [premium.md](premium.md)). Hinweise bei offener App gibt es seit 0.57.1/0.60.3.
- [ ] **Admin-Änderungsprotokoll in eine eigene Datenbank** (Muster wie `hostility.db` aus Phase 33): unbegrenzt bzw. mit Aufbewahrungsdauer statt `ADMIN_LOG_SIZE` 200, Filter in der Admin-Ansicht. Beim Start an den geladenen Spielstand angleichen (`matchId`).
- **Beobachten: Imperiumsverlauf in SQLite** – größter und am stärksten wachsender Teil von `game.json` (Messung 2026-12-07 bei Tick 122 mit 22 Imperien: 496 KB, davon Ereignisse 246 KB und Verlauf 189 KB, hochgerechnet ≈ 1,5 MB; Speichern ≈ 5 ms). Erst auslagern, wenn Speichern spürbar langsam wird (Warnung über `SAVE_WARN_MS`): Tabelle `(Imperium, Tick, Werte)`, der Server nimmt den Verlauf nach jedem Tick aus dem State und setzt ihn für die Spielersicht wieder ein.
  - Bewusst in `game.json`: Kern des Spiels (Imperien, Flotten, Warteschlangen, Markt, PRNG, Tick – `advanceTick()` braucht den vollständigen deterministischen State, gespeichert atomar als Ganzes) und `players` (Konto → Imperium muss genau zum Spielstand passen, Grundlage von `restore --game-only`). Ereignisse bleiben im State; ein Berichtsarchiv in SQLite nur, falls Spieler ältere Berichte wollen.

**E. Wartung**
- [ ] **Sicherungszweig aufräumen:** Der lokale Zweig `backup-before-email-rewrite` (nicht gepusht) enthält die Historie vor dem Umschreiben der Commit-Adresse. Er kann gelöscht werden, sobald die neue Historie geprüft ist, ebenso `refs/original/`, das `git filter-branch` hinterlassen hat.

**Verworfen (Messungen in `phases-done.md`)**
- Späher-Stationen nach Bedrohung und KI-Forschung nach Lage (gemessen 2026-12-09, ohne messbaren Nutzen). Neu aufgreifen nur mit einer Idee, die die Verteidigung messbar verbessert.
