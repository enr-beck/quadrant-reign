# Projektplan: Quadrant Reign – tick-basiertes Weltraum-Strategie-Browsergame

## 1. Vision & Spielprinzip
Ein klassisches, tick-basiertes Weltraum-Strategiespiel im Browser, inspiriert vom Spielgefühl der Browsergames um 2000–2005 (wie *Star Attack*).
- **Kernloop:** Raumquadranten verwalten → Einrichtungen bauen → Credits & Titanium erwirtschaften → Technologien erforschen → Kampf- und Spionageflotten aufbauen → Gegner ausspionieren und Raumquadranten erobern.
- **Charakter:** Übersichtlich, schnell bedienbar, strategische Entscheidungen pro Tick, klare Reports statt überladener 3D-Grafik.
- **Name:** *Quadrant Reign* (Arbeitstitel bis 2026-12-05: „Star Attack 2“ – ersetzt, weil das der Name des Vorbilds ist; „Void Dominion“ kurzzeitig verwendet und verworfen, weil bereits vergeben).
- **Wichtig:** Eigenständige Namen, Texte und Assets verwenden (keine geschützten Marken, Logos oder Originaltexte kopieren).

---

## 2. Architektur & Tech-Stack
Ziel ist eine strikte Trennung zwischen **reiner Spiellogik** und **Darstellung/Transport**, damit der Kern ohne Umbau lokal im Browser (Singleplayer/KI) und später auf einem Multiplayer-Server mit WebSockets läuft.

- **Sprache:** TypeScript (strict mode) durchgängig
- **Monorepo / Struktur:**
  - `packages/game-core`: Reine TypeScript-Spiellogik (`GameState`, `PlayerAction`, `validateAction`, `applyAction`, `advanceTick`, Kampf, Spionage, KI). **Verboten:** Imports aus React, DOM, `window`, `localStorage` oder Netzwerkbibliotheken.
  - `apps/web`: Vite + React + TypeScript Frontend (HUD, Übersichten, Bau-/Forschungs-/Flottenmenüs, Kampf- & Spionageberichte, optional 2D-Sektorkarte).
  - `apps/server` *(Phase 4)*: Node.js + TypeScript + WebSockets (`ws`) + Persistenz für Multiplayer und serverseitige Ticks.
- **Tests:** Vitest für `packages/game-core` (Tick-Berechnung, Rassenboni, Kampf, Spionage, Aktions-Validierung); Playwright für `apps/web` auf Desktop und Smartphone (Projekt `mobile`: Chromium, 412 und 360 px; Projekt `iphone`: WebKit, 390 und 375 px).

---

## 3. Spielmechanik (MVP-Umfang)

### 3.1 Rassen (zum Start 4 asymmetrische Fraktionen)
1. **Terraner (Ausgewogen / Wirtschaft):** +25 % Verteidigung, +20 % Credits-Produktion, −25 % Quadranten-Kosten, +10 % Schiffskapazität.
2. **Drakoniden (Offensiv):** +40 % Angriff, +20 % Verteidigung, −30 % Kampfverluste, +20 % eroberte Quadranten.
3. **Eloniden (Spionage):** +25 % Spionageangriff, +15 % Spionageabwehr, −50 % Spionageverluste, −20 % Spionageeinheiten-Kosten, +1 Spionageaktion/Tick.
4. **Tech-Kollektiv / Imps (Masse & Bau):** −35 % Kampfschiff-Kosten, −40 % Spionageeinheiten-Kosten, −40 % Quadranten-Kosten.

### 3.2 Ressourcen & Raumquadranten
- Jeder Spieler startet mit einer festen Anzahl an **Raumquadranten** (z. B. 50), Start-Credits und Start-Titanium.
- Pro Raumquadrant kann maximal **1 Einrichtung** gebaut werden.
- **Grundkapazität:** 10 Schiffe/Spionageeinheiten pro Quadrant (erweiterbar durch Docks und Forschung).
- **Expansion:** Neue Raumquadranten können gegen Credits annektiert oder durch erfolgreiche Angriffe erobert werden.

### 3.3 Einrichtungen (5 Kerngebäude)
1. **Weltraumhafen:** +200 Credits pro Tick.
2. **Titanium-Mine:** +50 Titanium pro Tick.
3. **Dock:** +20 zusätzliche Flotten-/Spionagekapazität.
4. **Späher-Station:** +1 % Angriff & Verteidigung pro % der mit Späher-Stationen bebauten Quadranten (max. +40 %).
5. **Konstruktionshalle:** −2,5 % Schiffsbaukosten pro % der mit Konstruktionshallen bebauten Quadranten (max. −50 %).

### 3.4 Flotte & Spionage
- **Kampfschiffe:** Rassenabhängige Einheiten (z. B. Jäger/Abfangjäger/Kreuzer/Schlachtschiff) mit getrennten Werten für **Angriff**, **Verteidigung**, **Credits-Kosten**, **Titanium-Kosten** und **Bauzeit in Ticks**.
- **Spionageschiffe:** Einheiten mit **Spionageangriff** und **Spionageverteidigung** für:
  - *Aufklärung* (Ressourcen, Gebäude, Flottenstärke einsehen),
  - *Ressourcenraub* (Anteil an Credits/Titanium stehlen),
  - *Sabotage* (gegnerische Schiffe beschädigen/zerstören).

### 3.5 Forschung (Forschungsbaum, seit Phase 8)
- Drei Ebenen mit eigenen Grundkosten und eigener Dauer je Stufe: Ebene 1 60.000 Credits / 16 Ticks, Ebene 2 150.000 / 24, Ebene 3 300.000 / 36.
- Jede erreichte Stufe verteuert nur die nächste Stufe derselben Forschung (+25 % der Grundkosten). Jede Forschung hat eine Höchststufe.
- **Ebene 1** (ohne Voraussetzung): Wirtschaftsentwicklung (+5 % Hafen-Einnahmen), Tiefenbohrer (+5 % Minen-Einnahmen), Waffentechnologie (+4 % Angriff), Verteidigungsgürtel (+4 % Verteidigung), je bis Stufe 10
- **Ebene 2:**
  - Verstärkte Schilde (−4 % Kampfverluste, braucht Verteidigungsgürtel 2)
  - Modulare Werften (−1 Tick Schiffsbauzeit, bis Stufe 5, braucht Tiefenbohrer 2)
  - Erweiterte Planetenkapazität (+1 Schiffskapazität pro Quadrant, braucht Tiefenbohrer 2)
  - Tarnfelder (+5 % Spionageangriff, braucht Waffentechnologie 2)
  - Abwehrnetz (+5 % Spionageabwehr, braucht Verteidigungsgürtel 2)
- **Ebene 3:**
  - Hyperraumantrieb (−1 Tick Flugzeit je Richtung, bis Stufe 2, braucht Modulare Werften 3)
  - Kolonialverwaltung (−5 % Quadrantenkosten, bis Stufe 5, braucht Wirtschaftsentwicklung 3)
- Werte pro Stufe; die genauen Zahlen stehen in `constants.ts`.

### 3.6 Kampf-, Spionage- & Schutzregeln
- **Angriff:** Flottenbewegung über mehrere Ticks (verkürzt durch Rassenboni). Sieg, wenn Gesamtrangriff > Gesamtverteidigung (inkl. Gebäude-, Rassen- und Forschungsboni). Bei Sieg werden ein Anteil der gegnerischen Raumquadranten erobert und Verluste auf beiden Seiten berechnet.
- **Schutzregeln:** Anfängerschutz, Größen-/Punktekorridor (kein Angreifen deutlich kleinerer/größerer Imperien), optionaler Urlaubsmodus und Cooldown gegen Mehrfachangriffe. Späteinsteiger in laufenden Partien bekommen einen längeren Anfängerschutz (seit Phase 9).

---

## 4. Umsetzungsphasen (Schritt für Schritt)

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

### Premium-Account (Monetarisierung) – noch ohne Phasennummer
> Wird erst sehr spät umgesetzt, wenn alles andere passt und regelmäßig Spieler da sind. Die Phasennummer und die Plan-Datei `phase-<nr>-premium.md` kommen erst bei Beginn dazu (Entscheidung des Users vom 2026-12-07).

**Ziel:** Ein kostenpflichtiger Premium-Status pro Konto, der zusätzliche Funktionen freischaltet. Bezahlt wird wahlweise als **Monatsabo** oder **tageweise** (z. B. Pässe für 1, 7 oder 30 Tage).

**Bezahlmodell**
- Ein Konto hat ein Ablaufdatum `premiumUntil`. Jeder Kauf verlängert es: ein Tagespass um seine Laufzeit, das Abo bei jeder erfolgreichen Monatszahlung um einen Monat.
- Läuft Premium ab, fallen nur die Zusatzfunktionen weg. Spielstand, Imperium und bereits Erspieltes bleiben vollständig erhalten.
- Abwicklung über einen Zahlungsanbieter. Geprüft werden sollte ein „Merchant of Record“ (z. B. Paddle, Lemon Squeezy), der Umsatzsteuer und Rechnungen übernimmt, gegenüber Stripe/PayPal mit eigener Steuerabwicklung.
- Der Server erfährt Zahlungen nur über signierte Webhooks des Anbieters. Diese werden geprüft und idempotent verarbeitet, damit eine doppelt zugestellte Zahlung nicht doppelt verlängert. Zahlungsdaten selbst (Karten, Konten) speichert das Spiel nie.

**Einladungscodes (Idee, Stand 2026-12-05)**
Codes, die Premium ohne Zahlung freischalten oder verlängern. Alle Formen sind vorerst nur gesammelt; welche davon kommen, wird bei Beginn der Phase entschieden (siehe offene Entscheidungen). Sie lassen sich kombinieren:
- **Gutscheincodes:** Der Betreiber erzeugt Codes für eine feste Laufzeit (z. B. 7 oder 30 Tage), etwa für Tester, Gewinnspiele oder Streamer. Einlösen verlängert `premiumUntil` wie ein Tagespass.
- **Spieler werben Spieler:** Premium-Konten bekommen eine begrenzte Zahl eigener Einladungscodes. Wer sich damit registriert, erhält einige Probetage; der Einladende eventuell Bonustage, aber erst, wenn der Eingeladene selbst etwas zahlt oder eine Weile aktiv war (sonst lohnen sich Zweitkonten).
- **Geschlossener Zugang:** Registrierung zunächst nur mit Code, z. B. für eine Beta.

Regeln und Technik:
- Ein Code hat eine Laufzeit, ein Ablaufdatum und eine Höchstzahl an Einlösungen (meist 1). Jedes Konto kann denselben Code nur einmal einlösen; eingelöst wird idempotent.
- Codes sind zufällig und lang genug, dass Raten aussichtslos ist (z. B. 128 Bit, gut lesbar gruppiert). Der Server speichert sie nur als Hash, wie die Zugangs-Tokens. Fehlversuche je Konto und IP sind begrenzt (Serverkonfiguration in `security.ts`).
- Premium bleibt Kontostatus auf dem Server; `game-core` kennt keine Codes.
- Verwaltung: Codes erzeugen, sperren und Einlösungen einsehen, zunächst per Kommandozeile auf dem Server, später in einer Admin-Ansicht.
- Ansicht „Premium“: Feld „Code einlösen“ mit Ergebnis (verlängert bis …, abgelaufen, schon eingelöst).
- Tests: Einlösen, Ablauf, Höchstzahl, doppeltes Einlösen, gesperrte Codes, Ratenbegrenzung, Verlängerung zusammen mit Abo und Tagespass.
- Rechtliches: Verschenkte Codes sind unproblematisch. Werden Codes verkauft (Geschenkgutscheine), gelten Gutscheinregeln (Einlösefrist mindestens drei Jahre, Umsatzsteuer beim Verkauf) – vorher prüfen.

**Mögliche Premium-Funktionen (Komfort, kein Spielvorteil)**
- Längeres Berichtsarchiv, Such- und Filterfunktionen, Statistiken und Verlaufsdiagramme des eigenen Imperiums
- Warteschlangen (umgesetzt in Phase 25, vorerst für alle): Hier wäre zu entscheiden, ob sie Premium werden. Ursprüngliche Idee:
- Bau- und Annexions-Warteschlange: mehrere Bau-, Schiffs- und Quadrantenaufträge vorausplanen, die nacheinander starten, sobald Ressourcen und Platz reichen. Die Warteschlange spart nur Klicks, nicht Zeit oder Kosten. Kostenlose Spieler können dasselbe von Hand erreichen.
  - Begrenzt auf eine Höchstzahl an Einträgen (z. B. `PREMIUM_BUILD_QUEUE_MAX`), damit niemand die Partie über Tage vorausplant und Server und Speicher geschont werden. Die Zahl ist Serverkonfiguration bzw. Konstante; ein weiterer Eintrag über der Grenze wird mit Begründung abgelehnt (Test dafür).
- Forschungs-Warteschlange: mehrere Forschungen (auch weitere Stufen derselben) vormerken. Die nächste startet automatisch, sobald die laufende fertig ist und die Credits reichen. Es läuft weiterhin nur eine Forschung gleichzeitig; Kosten, Dauer und Voraussetzungen bleiben gleich, die Warteschlange spart nur das Warten auf den richtigen Moment.
  - Ebenfalls mit eigener Höchstzahl an Einträgen (z. B. `PREMIUM_RESEARCH_QUEUE_MAX`), getrennt von der Bau-Warteschlange; über der Grenze abgelehnt (Test dafür).
- Benachrichtigungen (E-Mail/Push) bei Angriffen, Spionage oder fertigen Aufträgen
- Notizen zu gegnerischen Imperien, Vergleich mehrerer Spionageberichte
- Zusätzliche Themes und kosmetische Elemente (Imperiumswappen, Namensfarbe)
- Teilnahme an mehreren Partien gleichzeitig
- Werbefreiheit, falls es für kostenlose Spieler Werbung gibt

**Offene Entscheidungen (vor Beginn klären)**
- **Fairness:** Empfehlung: nur Komfort und Kosmetik, **kein Pay-to-win**. Keine Ressourcen, keine kürzeren Bauzeiten, keine stärkeren Schiffe oder Schutzvorteile gegen Geld. Bei einem Spiel, in dem Spieler sich gegenseitig angreifen, vertreibt ein kaufbarer Vorteil die kostenlosen Spieler, die das Spiel erst belebt halten.
- Preise und Laufzeiten der Tagespässe, Probezeitraum, Rabatt beim Monatsabo
- Ob es zusätzlich Werbung für kostenlose Spieler geben soll
- Zahlungsanbieter (siehe oben)
- Welche Form der Einladungscodes (Gutscheine, Spieler werben Spieler, geschlossener Zugang) und wie viele Codes bzw. Tage je Form

**Architektur**
- Premium ist Kontostatus auf dem Server, **keine Spielregel**. `game-core` kennt weder Zahlungen noch Premium; die Spielmechanik ist für alle gleich.
- Der Server prüft vor jeder Premium-Funktion selbst, ob `premiumUntil` in der Zukunft liegt. Dem Client wird der Status nur zur Anzeige mitgeschickt (z. B. im `WELCOME`), nie als Grundlage für Freischaltungen.
- Der lokale Einzelspielermodus bleibt kostenlos und ohne Konto; Premium gilt nur online, weil es sich im Browser nicht durchsetzen lässt.
- Ansicht „Premium“ im Web: Status, Ablaufdatum, Kaufen/Verlängern, Abo kündigen, Rechnungen (Link zum Anbieter). Alle Texte über die Sprachdateien.

**Rechtliches (Deutschland/EU, vor dem Start fachlich prüfen lassen – keine Rechtsberatung)**
- Impressum, AGB, Datenschutzerklärung (inkl. Zahlungsanbieter als Empfänger)
- Bestellbutton „zahlungspflichtig bestellen“; Widerrufsbelehrung, bei sofort freigeschalteten digitalen Inhalten mit ausdrücklicher Zustimmung zum vorzeitigen Erlöschen des Widerrufsrechts
- Bei Abos ein gut sichtbarer **Kündigungsbutton** (§ 312k BGB) und Hinweis auf Laufzeit und Verlängerung
- Umsatzsteuer nach dem Land des Käufers (OSS-Verfahren), entfällt weitgehend mit einem Merchant of Record
- Jugendschutz: Käufe Minderjähriger berücksichtigen

**Tests (wie in jeder Phase)**
- Unit-Tests für Ablauflogik (Verlängern, Ablauf, Abo plus Tagespass zusammen) mit eingespeister Zeit
- Webhook-Tests: gültige und gefälschte Signatur, doppelte Zustellung, Rückbuchung
- Browser-Tests mit der Testumgebung (Sandbox) des Zahlungsanbieters

---

### Ideen-Backlog (Stand 2026-12-05, noch keine Phasen)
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
- **Große Zahlen abkürzen** (Idee des Users vom 2026-12-06, noch ohne Phasennummer):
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
- **Späher-Stationen nach Bedrohung (niedrige Priorität):** mehr Stationen, wenn die KI angegriffen wird oder Angriffe plant. Wahrscheinlich wenig Nutzen: Der Bonus wirkt ohnehin im Angriff und in der Verteidigung, der Bau dauert Ticks und der Bonus hängt vom Anteil ab.
- **KI-Forschung nach Lage** (aus Phase 50): Wer in letzter Zeit oft angegriffen wurde, zieht Verteidigungsgürtel und Verstärkte Schilde vor; wer oft ausspioniert wurde, das Abwehrnetz. Baut auf den Forschungsplänen aus Phase 50 auf (z. B. einen Schritt vor den Plan schieben); per Simulation prüfen.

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
- [ ] **Forschungen oder Gebäude für Spionageangriff/-abwehr:** Heute gibt es die Forschungen Tarnfelder (+5 % Spionageangriff je Stufe) und Abwehrnetz (+5 % Spionageabwehr je Stufe), aber kein Gebäude. Denkbar: ein Gebäude analog zur Späher-Station (Bonus nach Anteil an den Quadranten, mit Obergrenze) oder weitere Forschungsstufen bzw. eine Forschung in Stufe 3. Balancing per Simulation (KI-Spionage, Erfolgschancen).
- [ ] **Abgestufte Aufklärungsberichte nach Überlegenheit:** Je stärker der Spionageangriff im Verhältnis zur Spionageabwehr des Ziels, desto mehr enthält der Bericht. Vorschlag: gleich stark → Minimalbericht (Quadranten, Gebäude); ab 25 % mehr → erweitert (zusätzlich Ressourcen, Forschung); ab 50 % mehr → vollständig (zusätzlich Schiffe daheim, evtl. Flottenbewegungen).
  - Offen: ob der Erfolg weiter gewürfelt wird und die Stufe nur den Inhalt bestimmt, oder ob die Stufe die Erfolgschance ersetzt; ob Sonden (Anzahl) oder Angriffskraft zählt (Angriffskraft passt besser zu gemischten Missionen seit Phase 43); Schwellen in `constants.ts`.
  - Auswirkungen: `SpyIntel` mit optionalen Teilen, Kampfrechner und Austauschformat `[QR-INTEL v1 …]` müssen unvollständige Berichte verkraften, KI-Zielwahl nutzt Aufklärung. Flottenbewegungen wären neue Information in der Spielersicht.

**P. Ideen des Users und Feedback eines Mitspielers (doslow), Stand 2026-12-08**
Abgeglichen mit dem bestehenden Backlog; Punkte, die schon woanders stehen, sind dort ergänzt bzw. hier nur verwiesen.
- [ ] **Mehr KI-Gegner im Einzelspiel, Rassen wählbar:** Heute 3–5 Gegner (`MIN_OPPONENTS`/`MAX_OPPONENTS` in `apps/web/src/game/setup.ts`), Rassen reihum nach der Spielerrasse. Wunsch: höhere Obergrenze, Rassen zufällig (Seed) oder je Gegner vom Spieler gewählt. Nur Client (Startbildschirm); Leistung von `advanceTick()` bei vielen KIs messen. Die Grenzen gehören dann eher nach `constants.ts`.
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
- [ ] **Verluste nach Unterlegenheit abstufen** (Vorschlag eines Spielers): Wer knapp unterliegt, soll nicht alles verlieren; z. B. kehrt ein Teil der Flotte zurück, je nachdem, wie knapp der Kampf war. Heute: `getBaseLossRates` (`WINNER_BASE_LOSS_RATE`, `LOSER_LOSS_RATIO_CAP`). Spielregel und Balancing, per Simulation prüfen.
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

---

## 5. Arbeitsregeln für Claude Code
1. **Keine UI-Abhängigkeiten in `packages/game-core`:** Jeder Regelcode muss rein über `GameState` und Tests prüfbar sein.
2. **Kleine, verifizierbare Schritte:** Nach jeder Teilfunktion Tests (`vitest`) und Typecheck (`tsc --noEmit`) ausführen.
3. **Konstanten & Balancing zentral halten:** Keine magischen Zahlen quer im Code verteilen, sondern in `constants.ts` pflegen.
4. **Erst MVP fertigstellen:** Keine vorzeitige Komplexität (kein Auth-System, keine Datenbank-Migrationen, kein WebSocket-Server) bevor Phase 1–3 lokal stabil spielbar sind.
5. **Eigene Plan-Datei pro Phase:** Vor Beginn jeder Phase wird in `planning/` eine eigene Datei nach dem Schema `phase-<nr>-<kurzname>.md` angelegt mit zweistelliger Phasennummer (z. B. `phase-01-game-core.md`, `phase-24-accounts.md`). Sie enthält den detaillierten Plan der Phase (Scope, Entscheidungen, Arbeitspakete) und wird während der Umsetzung fortlaufend gepflegt: aktueller Stand, Statuslog (inkl. Typecheck-/Testergebnis), Implementierungsnotizen und offene Punkte. Diese `plan.md` verweist bei der jeweiligen Phase auf die Datei.