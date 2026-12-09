# Abgeschlossene Phasen – Kurzfassungen

> Übersicht: [plan.md](plan.md). Aus `plan.md` ausgelagert (2026-12-09), damit plan.md klein bleibt. Nur bei Bedarf gezielt lesen (grep nach `### Phase <nr>`).


### Phase 1: Projekt-Setup & `game-core` Fundament ✅ (abgeschlossen 2026-12-05)
> Detailplan & Stand: [phase-01-game-core.md](phase-01-game-core.md)

- Monorepo/Workspace einrichten (`packages/game-core`, `apps/web`, Vitest).
- Deterministischen PRNG (Seed im `GameState`) anlegen, damit Simulationen reproduzierbar sind.
- `types.ts` und `constants.ts` für Rassen, Gebäude, Schiffe, Forschungen und GameState implementieren.
- `validateAction()` und `applyAction()` für Quadrantenkauf, Gebäudebau, Schiffsbau und Forschung umsetzen.
- `advanceTick()` für Ressourcenproduktion, laufende Bau-/Forschungsaufträge und Event-Logs umsetzen.
- Unit-Tests für Produktion, Kostenmodifikatoren, Bauschleifen und Validierung schreiben.

### Phase 2: Kampf, Spionage & KI-Gegner ✅ (abgeschlossen 2026-12-05)
> Detailplan & Stand: [phase-02-combat-ai.md](phase-02-combat-ai.md)

- Flottenbewegungen (Anflug-Ticks), Kampfauflösung (`combat.ts`) und Spionageaktionen (`espionage.ts`) in `game-core` implementieren.
- Schutzmechaniken (Größenkorridor, Anfängerschutz, Angriffs-Cooldown) ergänzen.
- Einfache KI-Strategien (`ai.ts`) für 3–5 Computer-Imperien (Ausbau, Forschung, gelegentliche Spionage und Angriffe) bauen.
- Unit-Tests für Kampfformeln, Spionage-Wahrscheinlichkeiten und Schutzregeln schreiben.

### Phase 3: Spielbares Web-Frontend (`apps/web`) ✅ (abgeschlossen 2026-12-05)
> Detailplan & Stand: [phase-03-web-ui.md](phase-03-web-ui.md)

- Klassisches, übersichtliches Strategie-UI im Retro-Sci-Fi-Stil (dunkles Theme, klare Tabellen, kompakte Statusleiste).
- Ansichten:
  1. **Kommandozentrale / Übersicht** (Ressourcen, Einnahmen/Tick, laufende Bau-/Forschungsaufträge, Flottenbewegungen)
  2. **Quadranten & Einrichtungen** (Bebauungsübersicht, Bauen/Abreißen, Quadranten annektieren)
  3. **Werft & Flotte** (Kampf- und Spionageschiffe bauen, Kapazitätsanzeige)
  4. **Forschung** (Forschungsbaum mit aktuellen Kosten und Boni)
  5. **Galaxie / Gegner** (erreichbare Ziele im eigenen Punktebereich mit Spionage- & Angriffsbefehlen, darunter nicht erreichbare Imperien mit Grund)
  6. **Berichte / Log** (Kampfberichte, Spionageberichte, Tick-Ereignisse)
  7. **Rangliste** (alle Imperien nach Punkten, eigener Platz hervorgehoben) – nachträglich ergänzt
  8. **Hilfe** (Themen mit Suche) – Phase 9
- Steuerung: Manueller Button „Nächster Tick“ + optionaler Auto-Tick-Timer (z. B. 5s / 15s / 60s) + `localStorage`-Savegame + Reset/Neues Spiel.

### Phase 4: Backend & WebSockets (Multiplayer) ✅ (abgeschlossen 2026-12-05)
> Detailplan & Stand: [phase-04-multiplayer-server.md](phase-04-multiplayer-server.md)

- `apps/server` mit Node.js/Bun + TypeScript + `ws` aufsetzen.
- Gemeinsames Nachrichtenprotokoll (`ClientMessage` / `ServerEvent`) definieren.
- Server hält autoritativen `GameState`, führt `advanceTick()` zeitgesteuert aus, validiert eingehende `PlayerAction`s und pusht `TICK_UPDATE`- und Report-Events per WebSocket an verbundene Clients.
- Umgesetzt mit gefilterter Spielersicht (`PlayerView`) und Online-Modus im Web-Frontend.

### Phase 5: Mehrsprachigkeit & Themes ✅ (abgeschlossen 2026-12-05)
> Detailplan & Stand: [phase-05-i18n-themes.md](phase-05-i18n-themes.md)

- Deutsch und Englisch (Standard nach Browsersprache), umschaltbar.
- Vier Farbthemes: Retro-Sci-Fi Blau (Standard), Terminal Grün, Imperial Rot/Gold, Hell.
- Auswahl auf dem Startbildschirm und im Spiel, gespeichert im Browser.

### Phase 6: Absicherung des Online-Modus ✅ (abgeschlossen 2026-12-05)
> Detailplan & Stand: [phase-06-server-security.md](phase-06-server-security.md)

- Origin-Prüfung, Verbindungs- und Nachrichtenlimits, Beitrittslimit pro IP, Heartbeat.
- Tokens nur gehasht gespeichert; TLS direkt im Server oder hinter einem Reverse-Proxy.

### Phase 7: Balancing & KI ✅ (abgeschlossen 2026-12-05)
> Detailplan & Stand: [phase-07-balancing-ai.md](phase-07-balancing-ai.md)

- KI expandiert schneller: annektiert, bevor alle Quadranten bebaut sind, und baut Gebäude in größeren Aufträgen.
- Längere Bauzeiten: Gebäude, Schiffe und Forschung brauchen doppelt so viele Ticks.
- Werft zeigt Kampf- und Spionageschiffe in getrennten Tabellen.

### Phase 8: Forschungsbaum ✅ (abgeschlossen 2026-12-05)
> Detailplan & Stand: [phase-08-research-tree.md](phase-08-research-tree.md)

- 11 Technologien auf 3 Ebenen mit Voraussetzungen und Höchststufen. Kosten und Dauer hängen von der Ebene ab, jede Stufe verteuert nur dieselbe Forschung.
- Neu: Tarnfelder, Abwehrnetz, Hyperraumantrieb, Kolonialverwaltung.
- Ältere Spielstände werden beim Laden angehoben (`migrateState`).
- Nebenbei: Rassennamen in Galaxie und Rangliste in einer Fraktionsfarbe.

### Phase 9: Einstieg – Aufträge, Tutorial, Hilfe, Späteinsteiger ✅ (abgeschlossen 2026-12-05)
> Detailplan & Stand: [phase-09-onboarding.md](phase-09-onboarding.md)

- Feste Auftragskette mit Belohnungen (13 Aufträge); die ersten 8 sind das Tutorial. Aufträge gelten nur für Spieler, nicht für die KI.
- Reiter „Hilfe“ mit Themen und Suche; alle Zahlen kommen aus den Konstanten.
- Späteinsteiger in laufenden Partien bekommen Quadranten bis zur Hälfte des Durchschnitts, Kapital zum Bebauen und einen längeren Anfängerschutz.

### Phase 10: Markt ✅ (abgeschlossen 2026-12-05)
> Detailplan & Stand: [phase-10-market.md](phase-10-market.md)

- Reiter „Markt“: Titanium gegen Credits kaufen und verkaufen, zu einem gemeinsamen Kurs für alle Imperien.
- Der Kurs reagiert auf Angebot und Nachfrage, hat Grenzen und kehrt jeden Tick ein Stück zum Grundkurs zurück. Auf jeden Handel kommt eine Gebühr.
- Die KI kauft bei Titanium-Mangel und verkauft großen Überschuss.

### Phase 11: Dokumentation & Neuigkeiten ✅ (abgeschlossen 2026-12-05)
> Detailplan & Stand: [phase-11-docs-news.md](phase-11-docs-news.md)

- `README.md` und `CHANGELOG.md` im Projektwurzelverzeichnis; der Changelog fasst die bisherigen Commits je Phase zusammen.
- Reiter „Neuigkeiten“ im Spiel mit denselben Versionen, mit Hinweis auf ungelesene Einträge.

### Phase 12: Kursgraph am Markt ✅ (abgeschlossen 2026-12-05)
> Detailplan & Stand: [phase-12-price-chart.md](phase-12-price-chart.md)

- Der Spielkern speichert den Schlusskurs der letzten Ticks; der Markt-Reiter zeigt ihn als Liniendiagramm.

### Phase 13: Imperien als Cushion-Treemap ✅ (abgeschlossen 2026-12-05)
> Detailplan & Stand: [phase-13-treemap.md](phase-13-treemap.md)

- Die Rangliste zeigt über der Tabelle alle Imperien als Cushion-Treemap: Die Fläche entspricht den Punkten, die Farbe der Rasse.

### Phase 14: Verlaufsdiagramme für das eigene Imperium ✅ (abgeschlossen 2026-12-05)
> Detailplan & Stand: [phase-14-empire-history.md](phase-14-empire-history.md)

- Der Spielkern speichert je Imperium einen Messpunkt pro Tick (Punkte, Platz, Quadranten, Credits, Titanium); die Kommandozentrale zeigt ihn als Liniendiagramm.

### Phase 15: Racherecht ✅ (abgeschlossen 2026-12-05)
> Detailplan & Stand: [phase-15-revenge.md](phase-15-revenge.md)

- Wer angegriffen wurde, darf den Angreifer für eine begrenzte Zeit auch außerhalb des Punktekorridors angreifen und ausspionieren; ein Gegenangriff verbraucht das Recht.

### Phase 16: Hinweis auf neue Versionen ✅ (abgeschlossen 2026-12-05)
> Detailplan & Stand: [phase-16-update-notice.md](phase-16-update-notice.md)

- Erscheint eine neue Version, während das Spiel offen ist, zeigt der Browser einen Hinweis mit Link zum Neuladen; der Spielstand bleibt erhalten.

### Phase 17: Spielanleitung im Spiel ✅ (abgeschlossen 2026-12-05)
> Detailplan & Stand: [phase-17-gameplay-page.md](phase-17-gameplay-page.md)

- Die Anleitung aus `docs/gameplay.md` als Seite im Spiel, auf Deutsch und Englisch mit Screenshots je Sprache, erreichbar vom Startbildschirm und aus der Hilfe.

### Phase 18: Art der Änderung in den Neuigkeiten ✅ (abgeschlossen 2026-12-05)
> Detailplan & Stand: [phase-18-news-labels.md](phase-18-news-labels.md)

- Jeder Punkt im Reiter „Neuigkeiten“ trägt ein Etikett Neu, Geändert oder Behoben, auch die älteren Versionen. Jede Version zeigt Datum und Uhrzeit ihres Commits.
- Dazu veröffentlicht: Rassen und Schiffe in Hilfe und Spielanleitung (Nachtrag zu Phase 17).

### Phase 19: Chat (kleine Fassung) ✅ (abgeschlossen 2026-12-05)
> Detailplan & Stand: [phase-19-chat.md](phase-19-chat.md)

- Globaler Chat je Online-Partie über die bestehende WebSocket-Verbindung, mit Verlauf der letzten Nachrichten, Ratenbegrenzung und Blockieren im eigenen Browser. Allianz-/Direktnachrichten, Melden und Moderation folgen mit den Konten.

### Phase 20: Ansichten über die Adresse erreichbar ✅ (abgeschlossen 2026-12-05)
> Detailplan & Stand: [phase-20-hash-routes.md](phase-20-hash-routes.md)

- Jeder Reiter hat einen eigenen Hash (`#market`, `#galaxy` …), Hilfe-Themen einen Unterpfad (`#help/combat`). Lesezeichen, Links von außen, Zurück-Taste und Neuladen führen in den richtigen Reiter.

### Phase 21: Direkte Links zu Berichten und Neuigkeiten ✅ (abgeschlossen 2026-12-06)
> Detailplan & Stand: [phase-21-report-links.md](phase-21-report-links.md)

- `#reports/<id>` öffnet einen Bericht, `#news/<version>` springt zu einer Version. Ereignisse in der Kommandozentrale führen zum Bericht, „Jetzt neu laden“ nach einem Update zu den Neuigkeiten der neuen Version. Auf dem Smartphone beginnt das Spiel nach dem Start oben.

### Phase 22: Admin-Oberfläche ✅ (abgeschlossen 2026-12-06)
> Detailplan & Stand: [phase-22-admin.md](phase-22-admin.md)

- Admin-Ansicht in Online-Partien: alle Imperien mit ihren Werten sehen und Credits, Titanium, Quadranten, Einrichtungen und Schiffe ändern. Admin sind die Imperien aus der Serverkonfiguration `ADMIN_EMPIRES` (zunächst nur „Cap“). Betroffene Spieler sehen ein Ereignis.

### Phase 23: Admin – Änderungsprotokoll und Hinzufügen ✅ (abgeschlossen 2026-12-06)
> Detailplan & Stand: [phase-23-admin-log.md](phase-23-admin-log.md)

- Die Admin-Ansicht zeigt ein Protokoll aller Änderungen (wer, wann, welches Imperium, alter und neuer Wert). Felder nehmen auch Zuschläge wie `+1000` an; gerechnet wird auf dem Server.

### Phase 24: Benutzerkonten ✅ (Stufe 1 abgeschlossen 2026-12-06; Voraussetzung für Premium)
> Detailplan & Stand: [phase-24-accounts.md](phase-24-accounts.md)

- **Stufe 1 (diese Phase):** Benutzername und Passwort (ohne E-Mail), Konten und Sitzungen in SQLite (`node:sqlite`), Imperien gehören Konten, bestehende Token-Imperien lassen sich übernehmen, Admin je Konto.
- **Stufe 2:** in Phase 26 (Passwort ändern und zurücksetzen, Konto löschen, Datenexport). E-Mail erst, wenn sie gebraucht wird.
- Ursprüngliche Planung:

- Registrierung und Anmeldung (E-Mail + Passwort, Passwort-Hash mit scrypt/argon2), E-Mail-Bestätigung, Passwort vergessen.
- Imperien gehören einem Konto statt einem Token; bestehende Token-Imperien lassen sich mit einem Konto verknüpfen. Anmeldung auf mehreren Geräten.
- Sitzungen: kurzlebige Sitzungs-Tokens statt dauerhaftem Geheimnis im `localStorage`.
- Datenschutz von Anfang an: Datensparsamkeit, Konto löschen, Datenexport (DSGVO).
- Persistenz voraussichtlich mit einer Datenbank statt JSON-Datei (Konten, Sitzungen, später Zahlungen).

### Phase 25: Warteschlangen ✅ (abgeschlossen 2026-12-06)
> Detailplan & Stand: [phase-25-queues.md](phase-25-queues.md)

- Je eine Warteschlange für Einrichtungen, Schiffe, Quadranten und Forschung mit höchstens 10 Einträgen. Einträge starten strikt der Reihe nach, sobald Ressourcen und Platz reichen; Kosten und Bauzeiten bleiben gleich. Entfernen und Verschieben möglich.
- Vorerst für alle Spieler. Später können sie zur Premium-Funktion werden (siehe Premium-Account unten; Prüfung auf dem Server, game-core bleibt gleich).

### Phase 26: Benutzerkonten – Stufe 2 ✅ (abgeschlossen 2026-12-06)
> Detailplan & Stand: [phase-26-accounts-2.md](phase-26-accounts-2.md)

- Passwort ändern (andere Sitzungen enden), Zurücksetzen durch den Betreiber per Kommandozeile (`npm run accounts -- reset-password <Name>`), Datenexport als JSON und Konto löschen (die KI übernimmt das Imperium unter einem KI-Namen, Chatnachrichten werden entfernt). Neuer Reiter „Konto“.

### Phase 27: Neue Rassen – Korund-Clans und Lumen-Orden ✅ (abgeschlossen 2026-12-06)
> Detailplan & Stand: [phase-27-races.md](phase-27-races.md)

- Zwei neue Rassen mit neuen Hebeln: Korund-Clans (Titanium, günstigere Einrichtungen, Verteidigung; Nachteil Angriff) und Lumen-Orden (billigere und schnellere Forschung, Spionageabwehr; Nachteil Schiffskapazität). Je vier Kampfschiffe und ein Spionageschiff, KI-Profile, Fraktionsfarben.

### Phase 28: Rückkehr-Zusammenfassung und Feedback ✅ (abgeschlossen 2026-12-06)
> Detailplan & Stand: [phase-28-return-feedback.md](phase-28-return-feedback.md)

- „Während du weg warst“: Zusammenfassung beim Zurückkehren (Angriffe, Spionage, fertige Aufträge, Rang) und Hinweis im Browser-Tab bei Angriffen.
- Feedback aus dem Spiel an den Server (auch aus dem Einzelspiel), Anzeige in der Admin-Ansicht und per `npm run feedback`.

### Phase 29: Betrieb absichern – Backups und Statusabfrage ✅ (abgeschlossen 2026-12-06)
> Detailplan & Stand: [phase-29-operations.md](phase-29-operations.md)

- Automatische Sicherungen von Spielstand, Konten- und Feedback-Datenbank mit Rotation; `npm run backup` für Sicherungen von Hand.
- Statusabfrage `GET /health` für eine Überwachung von außen (Tick hängt → 503).
- Speicherdauer und -größe messen; Warnung bei langsamem Speichern.

### Phase 30: Anfängerschutz vorzeitig beenden ✅ (abgeschlossen 2026-12-06)
> Detailplan & Stand: [phase-30-end-protection.md](phase-30-end-protection.md)

- Spieler können ihren eigenen Anfängerschutz in der Galaxie mit Rückfrage vorzeitig beenden; danach sofort angreifbar und angriffsfähig, nicht umkehrbar.

### Phase 31: Einheitliche Bauzeiten und Quadrantenkauf mit Dauer ✅ (abgeschlossen 2026-12-06)
> Detailplan & Stand: [phase-31-build-times.md](phase-31-build-times.md)

- Einrichtungen, Schiffe und Quadrantenkäufe dauern einheitlich 20 Ticks; gekaufte Quadranten kommen erst danach dazu.
- Überarbeitung der Rassen, Schiffe und Boni folgt als Phase 32.

### Phase 32: Rassen, Schiffe und Boni überarbeiten ✅ (abgeschlossen 2026-12-06)
> Detailplan & Stand: [phase-32-races.md](phase-32-races.md)

- 10 Rassen (6 bisherige, 4 neue); Schiffswerte, Schiffskosten und Rassenboni genau wie in der Vorlage, Namen und Texte eigene. Neue IDs, alte Spielstände werden verworfen (neues Spiel).
- Neue Bonusarten: kürzere Bau- und Flugzeiten, Recycling, mehr gegnerische Verluste, mehr Beute beim Diebstahl. Angriffe dauern 20 Ticks je Richtung.
- Vorlage: alte Spieldokumentation in `planning/reference/` (nicht im Repo). Boni ohne passende Mechanik (z. B. getarnte Angriffe) folgen nach einem Brainstorming.

### Phase 33: Admin – Angriffe und Spionage nachvollziehen ✅ (abgeschlossen 2026-12-06)
> Detailplan & Stand: [phase-33-admin-hostility.md](phase-33-admin-hostility.md)

- Dauerhaftes Protokoll aller Angriffe und Spionagemissionen auf dem Server (Täter, Ziel, Art, Ergebnis, Tick, Uhrzeit). Es wird aus den vorhandenen Ereignissen gespeist und ist nicht auf 100 Ereignisse je Imperium begrenzt.
- Admin-Bereich „Angriffe & Spionage“ mit Filtern nach Ziel, Täter und Art sowie den anfliegenden Flotten; im Editor eines Imperiums die Angriffe auf dieses Imperium und von ihm aus.
- Spieler sehen nichts Neues; Täter erfolgreicher Spionage bleiben für sie unbekannt.

### Phase 34: Sicherung wiederherstellen (Kommandozeile) ✅ (abgeschlossen 2026-12-07)
> Detailplan & Stand: [phase-34-backup-restore.md](phase-34-backup-restore.md). Wunsch des Users vom 2026-12-07.

- `npm run backup -- restore <name|latest>` spielt ein Sicherungsset aus Phase 29 zurück, nur bei gestopptem Server (Sperrdatei `<DATA_FILE>.lock`, die auch einen zweiten Server verhindert).
- Vorher automatisch eine Sicherung des aktuellen Stands (`…-before-restore`, ohne Rotation); das Set wird erst geprüft, die Dateien erst kopiert und dann ersetzt, alte WAL-Dateien entfernt.
- Standardmäßig das ganze Set, optional nur Spielstand und Angriffsprotokoll (`--game-only`), damit Konten aktuell bleiben. Imperien seither gelöschter Konten übernimmt beim Start die KI.

### Phase 35: Chat in SQLite ✅ (abgeschlossen 2026-12-07)
> Detailplan & Stand: [phase-35-chat-db.md](phase-35-chat-db.md). Wunsch des Users vom 2026-12-07 (Backlog L).

- Chat der Partie in einer eigenen Datenbank (`CHAT_FILE`, Standard `data/chat.db`) statt im Spielstand; Aufbewahrung `CHAT_KEEP_DAYS` (Standard 90 Tage), beim Beitritt weiter die letzten `CHAT_HISTORY` Nachrichten.
- `game.json` enthält keinen Chat mehr (altes Feld wird ignoriert, keine Übernahme); Sicherungen und `restore` kennen `chat.db` (`--game-only` lässt den Chat stehen).

### Phase 36: Chaträume, Direktnachrichten, Blockieren und Melden ✅ (abgeschlossen 2026-12-07)
> Detailplan & Stand: [phase-36-chat-rooms.md](phase-36-chat-rooms.md). Wunsch des Users vom 2026-12-07 (Backlog E, Teil Chat).

- Slash-Befehle im Chat; versteckte Räume (`/create`, `/join`, `/leave`), Reiter erst nach dem Beitritt.
- Direktnachrichten; Blockieren auf dem Server (Nachrichten ausgeblendet, keine Direktnachrichten vom Blockierten); Melden an die Spielleitung mit Admin-Ansicht.

### Phase 37: Markt mit Angeboten der Spieler (Orderbuch) ✅ (abgeschlossen 2026-12-07)
> Detailplan & Stand: [phase-37-order-book.md](phase-37-order-book.md). Wunsch des Users vom 2026-12-07 (Backlog D).

- Der Handel mit dem System zu einem gemeinsamen Kurs entfällt. Imperien stellen Kauf- und Verkaufsangebote (Titanium ↔ Credits) mit eigenem Preis ein.
- Sortierte Liste aller Angebote: günstigste Verkäufer und meistbietende Käufer zuerst. Gleiche Preise stehen in einer Zeile mit der Anzahl der Anbieter, ohne Namen.
- Handeln über ein Formular mit Menge und Preisgrenze: Es handelt sofort mit den besten Angeboten, der Rest wird auf Wunsch zum eigenen Angebot. Jede Preiszeile hat einen Knopf „Übernehmen“.
- Preise nur innerhalb von ±50 % um den Durchschnittspreis (anfangs 4 Credits). 2 % Gebühr zahlt, wer ein Angebot annimmt.
- Angebote werden beim Einstellen gedeckt (Ware wird reserviert). Höchstens 10 je Imperium, Laufzeit etwa 7 Tage.
- Die KI handelt über Angebote mit und baut mehr Titanium-Minen. Alte Marktdaten werden nicht übernommen.

### Phase 38: Spieler-Feedback – Tutorial-Aufträge und KI-Aggressivität ✅ (abgeschlossen 2026-12-07)
> Detailplan & Stand: [phase-38-player-feedback.md](phase-38-player-feedback.md). Wunsch des Users vom 2026-12-07 (Backlog K, Feedback #2, #3, #4).

- Tutorial-Aufträge für Häfen, Minen und Quadranten zählen den Startbestand nicht mehr mit.
- KI-Angriffe per Simulation messen (`npm run simulate`).
- Angriffs-Status weiß/gelb/rot aus den verlorenen Verteidigungen der letzten 48 Ticks: gelb und rot senken die Verluste des Verteidigers (×0,5 bzw. ×0,25); sichtbar in der Galaxie.
- Gezieltere KI-Spionage: Aufklärung, Raub und Sabotage nur mit Zweck, jedes Ziel höchstens alle 24 Ticks von einer KI.
- Die KI-Bau-Fixes nach 0.37.0 (Docks, Prozent-Einrichtungen) gehen mit dieser Version online.

### Phase 39: Spielserver auf Hetzner mit automatischem Deployment ✅ (abgeschlossen 2026-12-08)
> Detailplan & Stand: [phase-39-server-hosting.md](phase-39-server-hosting.md). Wunsch des Users vom 2026-12-07.

- Spielserver rund um die Uhr auf Hetzner Cloud (CPX02, Helsinki) hinter Caddy unter `wss://5-222-85-223.sslip.io`.
- Einrichtungsskript, systemd-Dienst, Releases mit Rollback, Backup vor jedem Deployment.
- GitHub Actions deployt den Server bei Minor-Tags per SSH; die Weboberfläche verbindet sich fest mit dem Server (keine Serverwahl mehr).

### Phase 40: Neue Einrichtungen – Nanitenfabrik, Ressourcenbunker, Untergrundhangar ✅ (abgeschlossen 2026-12-08)
> Detailplan & Stand: [phase-40-buildings.md](phase-40-buildings.md). Wunsch des Users vom 2026-12-08.

- Nanitenfabrik: günstigere und schnellere Einrichtungen (bis −20 % Kosten, −4 Ticks).
- Ressourcenbunker: je Bunker 5.000 Credits und 1.500 Titanium vor Sonden und Diebstahl geschützt.
- Untergrundhangar: je Hangar 4 Schiffe weniger Verluste bei der Verteidigung.

### Phase 41: KI-Marktdynamik – Titaniumpreis mit Angebot und Nachfrage ✅ (abgeschlossen 2026-12-08)
> Detailplan & Stand: [phase-41-ai-market.md](phase-41-ai-market.md). Wunsch des Users vom 2026-12-08.

- Kein fester KI-Mindestpreis mehr; Verkaufsrabatt wächst mit dem Lagerüberschuss.
- KI baut je nach Preis mehr Raumhäfen oder Minen und passt ihr Titanium-Lagerziel an – gemessen an ihrem eigenen Gleichgewichtspreis (Rasse und Forschung).

### Phase 42: Kampfrechner ✅ (abgeschlossen 2026-12-08)
> Detailplan & Stand: [phase-42-combat-calculator.md](phase-42-combat-calculator.md). Wunsch des Users vom 2026-12-08.

- Gegner (Rasse, Quadranten, Schiffe, Forschung, Gebäude) eingeben oder aus einem Aufklärungsbericht übernehmen (Auswahl oder Copy & Paste).
- Zeigt die Verteidigungskraft und probiert eigene Flotten mit allen eigenen Boni durch: Siegwahrscheinlichkeit, Verluste, Eroberung.

### Phase 43: Spionage mit mehreren Schiffstypen ✅ (abgeschlossen 2026-12-08)
> Detailplan & Stand: [phase-43-spy-ship-selection.md](phase-43-spy-ship-selection.md). Spieler-Feedback #5 und lokal #10.

- Spionagemissionen mit allen eigenen Spionageschiffen mit Spionageangriff, auch mehrere Typen gleichzeitig; Auswahl je Typ wie beim Angriff.

### Phase 44: Abgewehrte Spionage im Detail ✅ (abgeschlossen 2026-12-08)
> Detailplan & Stand: [phase-44-repelled-spy-details.md](phase-44-repelled-spy-details.md). Spieler-Feedback #6, Wunsch eines Mitspielers vom 2026-12-08.

- Bei abgewehrter Spionage sieht das Opfer geschickte und getötete Spione (Summe und je Schiffstyp); erfolgreiche Missionen bleiben anonym.

### Phase 45: Schiffe entlassen ✅ (abgeschlossen 2026-12-08, Version 0.45.0)
> Detailplan & Stand: [phase-45-dismiss-ships.md](phase-45-dismiss-ships.md). Spieler-Feedback live #8.

- Kampf- und Spionageschiffe im Heimatsektor in der Werft entlassen (mit Rückfrage, ohne Erstattung); neue Aktion `DISMISS_SHIPS`, Protokollversion 19.

### Phase 46: Weniger Grundverteidigung, Größenschutz, längerer Anfängerschutz ✅ (abgeschlossen 2026-12-08, Version 0.46.0)
> Detailplan & Stand: [phase-46-base-defense-size-protection.md](phase-46-base-defense-size-protection.md). Idee des Betreibers, per Simulation geprüft.

- Grundverteidigung 1 statt 5 je Quadrant; größerer Angreifer → Verteidiger verliert nur (1/r)² an Schiffen und Quadranten; Anfängerschutz 96 statt 48 Ticks.

### Phase 47: Größenkorridor nach oben öffnen ✅ (abgeschlossen 2026-12-08, Version 0.47.0)
> Detailplan & Stand: [phase-47-open-corridor-upward.md](phase-47-open-corridor-upward.md). Backlog N „Angriffsschutz nur nach unten“, Q „Korridor nach oben“, live im Chat bestätigt.

- Obergrenze des Korridors entfällt für Angriff und Spionage (`SIZE_CORRIDOR_MAX = Infinity`), Untergrenze 50 % bleibt; Eroberung je Sieg höchstens 100 % der eigenen Quadranten.

### Phase 48: System-Händler als Notausgang am Markt ✅ (abgeschlossen 2026-12-09, Version 0.48.0)
> Detailplan & Stand: [phase-48-system-trader.md](phase-48-system-trader.md). Spieler-Feedback live #17 (Backlog R).

- Das System kauft Titanium zum unteren und verkauft zum oberen Rand des Preisbands (±50 %), sofort und ohne Angebot; zählt nicht in den Durchschnittspreis, die KI nutzt es vorerst nicht.

### Phase 49: Admin-Details, Spionage mit Flugzeit und erklärter Kampfbericht ✅ (abgeschlossen 2026-12-09, Version 0.49.0)
> Detailplan & Stand: [phase-49-admin-empire-details.md](phase-49-admin-empire-details.md). Wunsch des Betreibers, Spieler-Feedback (Backlog R).

- Admin-Detailansicht mit allem aus dem Spielstand (Forschung, Flotten, Aufträge, Warteschlangen, Schutz, Produktion) und den letzten Nachrichten im allgemeinen Chat; neue Abfrage `ADMIN_EMPIRE_QUERY`.
- Spione fliegen 2 Ticks hin und zurück (`SPY_TRAVEL_TICKS`); die Mission wirkt bei Ankunft, unterwegs fehlen sie bei der Spionageabwehr.
- Kampfbericht schlüsselt Angriffs- und Verteidigungskraft auf (Schiffe, Grundverteidigung, Boni, Zufall), dazu Kräfteverhältnis und eigene Verlustquote.
- Aufklärungsbericht mit geschätzter Verteidigungskraft und Spionageabwehr; Spionagebericht mit Rückkehr der Spione, Info-Knopf im Spionageformular.

### Phase 50: KI-Forschungsstrategien je Rasse ✅ (abgeschlossen 2026-12-09, Version 0.50.0)
> Detailplan & Stand: [phase-50-ai-research-strategies.md](phase-50-ai-research-strategies.md). Wunsch des Betreibers.

- Forschungsplan je Rasse statt „niedrigste Stufe zuerst“, Wirtschaftsforschung nach Amortisation, Sparschwelle je Profil; Simulation zeigt Forschung und Wirtschaft je Rasse.

### Phase 51: Alle Forschungen bis Stufe 10 ✅ (abgeschlossen 2026-12-09, Version 0.51.0)
> Detailplan & Stand: [phase-51-research-max-level.md](phase-51-research-max-level.md). Wunsch des Betreibers.

- Höchststufe 10 für alle Forschungen; Hyperraumantrieb −1 Tick und Kolonialverwaltung −2,5 % je Stufe.
- Aus der Vorlage: Dockerweiterung (+1 Kapazität je Dock und Stufe) und Spurenanalyse (10 % je Stufe, den Auftraggeber erfolgreicher Spionage zu erkennen).

### Phase 52: Spionage-Aktionspool ✅ (abgeschlossen 2026-12-09, Version 0.52.0)
> Detailplan & Stand: [phase-52-spy-action-pool.md](phase-52-spy-action-pool.md). Wunsch des Betreibers, Backlog J.

- Spionageaktionen als Vorrat statt fester Zahl je Tick; Forschungen Schnelle Einsatzplanung (+0,1 Aktionen je Tick und Stufe) und Einsatzreserve (+5 gespeicherte Aktionen je Stufe, höhere Verluste feindlicher Spione).

### Phase 53: Pionierprogramm ✅ (abgeschlossen 2026-12-09, Version 0.53.0)
> Detailplan & Stand: [phase-53-pioneer-program.md](phase-53-pioneer-program.md). Wunsch des Betreibers, Backlog J.

- Forschung Pionierprogramm: kostenlose Quadranten je Tick, mit wachsender Imperiumsgröße weniger.

### Phase 54: Siedlungslogistik ✅ (abgeschlossen 2026-12-09, Version 0.54.0)
> Detailplan & Stand: [phase-54-settlement-logistics.md](phase-54-settlement-logistics.md). Wunsch des Betreibers (aus der Baumansicht 0.53.1), Backlog P „Forschungsbaum ausbauen“.

- Neue Forschung Ebene 2 nach Wirtschaftsentwicklung: Annexion schneller; Voraussetzung für Kolonialverwaltung und Pionierprogramm.

### Phase 55: Aufträge – neue Ziele und kostendeckende Belohnungen ✅ (abgeschlossen 2026-12-09, Version 0.55.0)
> Detailplan & Stand: [phase-55-missions.md](phase-55-missions.md). Wunsch des Betreibers, Backlog N „Tutorial-Auftrag Verteidigung“ (lokal #7).

- Belohnungen mindestens 110 % der Kosten (gerundet), neue Aufträge Warteschlange, Markt, Verteidigung, Siedlungslogistik.

### Phase 56: Weitere Aufträge, parallele Aufträge und Statistik ✅ (abgeschlossen 2026-12-09)
> Detailplan & Stand: [phase-56-more-missions.md](phase-56-more-missions.md). Wunsch des Betreibers, Backlog S „Weitere Aufträge“.

- Aufträge mit Voraussetzungen (erledigte Aufträge, Bedingungen im Spiel), nach dem Tutorial mehrere gleichzeitig.
- Nanitenfabriken, Spionageabwehr, Forschung auf Stufe 10, 500 Quadranten, Angriff abwehren.
- Statistik der Angriffe und Spionage (eigene und gegen dich) in den Berichten. Version 0.56.0.

### Phase 57: Werte, Formeln und Zeiten offenlegen ✅ (abgeschlossen 2026-12-09, Version 0.57.0)
> Detailplan & Stand: [phase-57-explain-values.md](phase-57-explain-values.md). Wunsch des Betreibers, Backlog P/Q (Verständlichkeit).

- Effektive Schiffswerte mit Aufschlüsselung per ⓘ in der Werft.
- Hilfe-Thema „Formeln & Zeiten“ mit eigenen Dauern und den Formeln für Punkte, Kampf, Verluste und Spionage.

### Phase 58: Neue Ebene-3-Forschungen ✅ (abgeschlossen 2026-12-09, Version 0.58.0)
> Detailplan & Stand: [phase-58-tier3-research.md](phase-58-tier3-research.md). Wunsch des Betreibers.

- Planetare Bollwerke, Bergungsteams, Orbitale Trägerdocks und Invasionsdoktrin setzen die Ebene-2-Sackgassen fort.

### Phase 59: Forschungsplätze auf Ebene 3 ✅ (abgeschlossen 2026-12-09, Version 0.59.0)
> Detailplan & Stand: [phase-59-research-slots.md](phase-59-research-slots.md). Wunsch des Betreibers (Prüfung in Phase 58).

- Höchstens 4 der 10 Ebene-3-Forschungen je Imperium; Forschungen lassen sich ohne Erstattung aufgeben.

### Phase 60: Test-Tick für Browser-Tests ✅ (abgeschlossen 2026-12-09, Version 0.60.0)
> Detailplan & Stand: [phase-60-test-tick.md](phase-60-test-tick.md). Wunsch des Betreibers (E2E-Tests beschleunigen).

- Serveroption `TEST_TICK_ENDPOINT`: `POST /test/tick` von localhost löst sofort einen Tick aus; nur für Browser-Tests.
