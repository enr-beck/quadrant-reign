# Phase 22: Admin-Oberfläche (Imperien ansehen und ändern)

> Übersicht: [plan.md](plan.md) · Stand: ✅ abgeschlossen (0.22.0)

## Ziel & Scope
Eine Admin-Ansicht für Online-Partien: alle Imperien mit ihren Werten sehen und Werte ändern (Credits, Titanium, Quadranten, Einrichtungen, Schiffe im Heimatsektor). Anlass: einem Spieler gezielt Quadranten geben, ohne den Server anzuhalten und die Speicherdatei von Hand zu ändern.

Admin ist zunächst nur das Imperium „Cap“ (`empire-04`) der laufenden Partie.

**Nicht in dieser Phase:** Partie steuern (Pause, Tick-Abstand), Chat moderieren, Spieler trennen oder entfernen, Forschung und Flotten bearbeiten, Admin im Einzelspiel. Admin-Rechte an Konten statt an Imperien kommen mit den Benutzerkonten (Phase 24).

## Entscheidungen
- **Wer Admin ist, legt der Server fest:** Umgebungsvariable `ADMIN_EMPIRES` (kommagetrennte Imperiums-IDs, z. B. `empire-04`). Standard: leer, also kein Admin. Admin ist, wer mit dem Token eines dieser Imperien verbunden ist; im Spiel kann man sich das Recht nicht geben. Der Server prüft jede Admin-Nachricht selbst.
- **Regeln in game-core, getrennt von Spieleraktionen:**
  - `AdminAction` ist ein eigener Typ, keine `PlayerAction`. Ein normales `ACTION` kann also nie eine Admin-Änderung sein.
  - Die erste Aktion ist `ADMIN_SET_EMPIRE { targetId, changes }`: Sie setzt absolute Werte, nur die angegebenen Felder (`credits`, `titanium`, `quadrants`, `buildings`, `ships`).
  - `validateAdminAction` prüft:
    - das Ziel existiert;
    - mindestens eine Änderung;
    - jede Zahl ist eine ganze Zahl von 0 bis `ADMIN_MAX_VALUE`;
    - Quadranten ≥ 1;
    - Einrichtungen und Schiffstypen sind bekannt;
    - Schiffe gehören zur Rasse;
    - die Quadranten reichen für die bebauten und die im Bau befindlichen Einrichtungen.
  - Die Schiffskapazität wird nicht geprüft: Admin darf überfüllen, weitere Schiffe lassen sich dann erst nach Platz bauen.
  - `applyAdminAction` ändert den State unveränderlich und erzeugt beim betroffenen Imperium ein Ereignis `ADMIN_ADJUSTED` („Die Spielleitung hat dein Imperium angepasst“), damit Änderungen nicht unbemerkt bleiben.
  - `getAdminView(state)` liefert die Übersicht aller Imperien: Werte, freie Quadranten, Punkte, Kapazität.
- **Protokoll 3:**
  - `WELCOME.admin` (boolean).
  - Client → Server: `ADMIN_ACTION { requestId, action }`.
  - Server → Client: `ADMIN_RESULT { requestId, result }` und `ADMIN_STATE { admin }`, nur an Admin-Verbindungen: nach dem Beitritt, nach jedem Tick und nach jeder Änderung.
  - Neuer Fehlercode `NOT_ADMIN`.
- **Server:** Jede Admin-Änderung wird mit Admin, Ziel und Änderungen protokolliert (Konsole). Danach wird gespeichert und an alle die neue Sicht geschickt.
- **Web:**
  - Reiter „Admin“ nur für Admins in Online-Partien (`#admin`), Bearbeiten eines Imperiums unter `#admin/<imperiums-id>`.
  - Tabelle aller Imperien (Name, Rasse, Art, Punkte, Credits, Titanium, Quadranten mit freien, Schiffe). Der Editor ist ein Formular mit den aktuellen Werten als Vorbelegung; gesendet werden nur geänderte Felder. Das Ergebnis erscheint als Hinweis.
  - Texte DE/EN, Farben über Theme-Variablen, Smartphone-tauglich (`data-label`).
- **Version:** 0.22.0. Konten und Premium rücken auf Phase 23 und 24.

## Arbeitspakete
- [x] AP1 – game-core: `admin.ts` (`AdminAction`, `validateAdminAction`, `applyAdminAction`, `getAdminView`), Ereignis `ADMIN_ADJUSTED`, Konstante `ADMIN_MAX_VALUE`; Tests
- [x] AP2 – Protokoll 3: Nachrichten, `parseAdminAction`; Tests
- [x] AP3 – Server: `ADMIN_EMPIRES`, Prüfung, Protokoll, Verteilung der Admin-Sicht; Tests (Raum, WebSocket)
- [x] AP4 – Web: Reducer, Hook, Reiter und Ansicht „Admin“, Texte, Styles
- [x] AP5 – Tests: Reducer, Render, Browser (eigener Testserver mit Admin), Smartphone
- [x] AP6 – Version 0.22.0, Changelog, Neuigkeiten, README (Konfiguration), Plan

## Statuslog
| Datum | Schritt | Typecheck | Tests |
|---|---|---|---|
| 2026-12-06 | AP1/AP2 – game-core `admin.ts`, Protokoll 3 | ✅ | core 303 |
| 2026-12-06 | AP3 – Server: `ADMIN_EMPIRES`, `handleAdmin`, Admin-Sicht | ✅ | server 60 |
| 2026-12-06 | AP4/AP5 – Web: Reiter und Ansicht „Admin“, Reducer-, Render-, Browser- und Smartphone-Tests | ✅ | web 154, E2E 83 bestanden |
| 2026-12-06 | AP6 – Version 0.22.0, Changelog, Neuigkeiten, README | ✅ | alle grün, Build ✅ |

## Implementierungsnotizen
- Server: `isAdmin` prüft das Imperium der Verbindung gegen die Menge aus `ADMIN_EMPIRES`; Nicht-Admins bekommen `NOT_ADMIN` und einen Log-Eintrag. `ADMIN_STATE` geht nach Beitritt (auch neuer Imperien), Tick, Spieleraktion und Admin-Änderung nur an Admin-Verbindungen.
- `main.ts` meldet beim Start die Admin-Imperien und welche davon noch nicht in der Partie sind.
- Web: `OnlineInfo.admin` (`AdminApi`: Übersicht, letztes Ergebnis, `send` mit Anfrage-Nummer). Der Reducer übernimmt `ADMIN_STATE` nur bei `admin = true`. Reiter über `ADMIN_ONLY_TABS`; ein direkter Aufruf von `#admin` ohne Recht fällt auf die Kommandozentrale zurück.
- Editor: Entwurf enthält nur bearbeitete Felder (Text); die übrigen zeigen immer den aktuellen Serverwert. Nach erfolgreichem Speichern wird der Entwurf geleert. `adminChanges` liefert nur abweichende Werte, `null` bei ungültiger Eingabe.
- Browser-Tests: zweiter Spielserver auf Port 8789 mit `ADMIN_EMPIRES=empire-04…empire-19` (jedes beitretende Imperium ist dort Admin).

## Offene Punkte
- ~~Nach dem Update: Server mit `ADMIN_EMPIRES=empire-04` neu starten (Protokoll 3), danach „Test“ über die Admin-Ansicht +1.000 Quadranten geben.~~ Erledigt am 2026-12-06.
