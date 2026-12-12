# Phase 23: Admin – Änderungsprotokoll und Hinzufügen

> Übersicht: [plan.md](plan.md) · Stand: ✅ abgeschlossen (0.23.0)

## Ziel & Scope
Zwei Ergänzungen der Admin-Ansicht aus Phase 22:
1. **Änderungsprotokoll:** Wer hat wann was an welchem Imperium geändert, mit altem und neuem Wert je Feld. Anlass: Nach dem ersten Eingriff war nicht nachvollziehbar, warum „Test“ andere Quadranten hatte als erwartet.
2. **Hinzufügen statt Setzen:** In jedem Feld des Editors `+1000` oder `-50` eingeben, statt den neuen Wert selbst auszurechnen.

**Nicht in dieser Phase:** Partie steuern, Chat moderieren, Spieler trennen, Änderungen rückgängig machen (lässt sich mit dem Protokoll von Hand erledigen).

## Entscheidungen
- **Hinzufügen rechnet der Server:**
  - `ADMIN_SET_EMPIRE` bekommt neben `changes` (absolute Werte) ein optionales `deltas` (Zu- oder Abschläge, ganze Zahlen, negativ erlaubt, Betrag höchstens `ADMIN_MAX_VALUE`).
  - Ein Feld darf nicht in beiden stehen.
  - game-core löst die Zuschläge mit den Werten zum Zeitpunkt der Anwendung zu absoluten Werten auf (`resolveAdminChanges`). Für das Ergebnis gelten dieselben Prüfungen wie bisher: 0 bis Maximum, Quadranten ≥ 1, genug Quadranten für die Einrichtungen.
  - So verfälscht ein Tick zwischen Senden und Anwenden das Ergebnis nicht (z. B. bei Credits).
  - Das Ereignis `ADMIN_ADJUSTED` enthält die aufgelösten absoluten Werte.
- **Protokoll 4:** Ein Server mit Protokoll 3 würde `deltas` stillschweigend verwerfen. Deshalb gilt eine neue Protokollversion: Server und Web müssen zusammen aktualisiert werden.
- **Protokoll der Änderungen liegt beim Server, nicht im `GameState`:**
  - Admin ist Serverbetrieb, keine Spielregel.
  - Eintrag: laufende Nummer, Zeit, Tick, Admin (ID und Name), Ziel (ID und Name), je geändertem Feld alter und neuer Wert.
  - Die Liste der Feldänderungen berechnet game-core (`adminFieldChanges`), damit sie testbar ist.
  - Gespeichert in der Speicherdatei (optionales Feld `adminLog`, Format bleibt 2), begrenzt durch die Serverkonfiguration `ADMIN_LOG_SIZE` (Standard 200).
  - Geschickt wird es mit `ADMIN_STATE` (`log`), nur an Admins.
- **Web:**
  - Übersicht: unter der Tabelle das Protokoll, neueste zuerst.
  - Editor: das Protokoll nur dieses Imperiums.
  - Felder nehmen `1597`, `+1000` oder `-50` an. Bei einem Zuschlag steht darunter eine Vorschau „→ 1.597“.
- **Version:** 0.23.0. Konten und Premium rücken auf Phase 24 und 25.

## Arbeitspakete
- [x] AP1 – game-core: `deltas`, `resolveAdminChanges`, `adminFieldChanges`, Typ `AdminLogEntry`, Protokoll 4 (`parseAdminAction` mit `deltas`, `ADMIN_STATE.log`); Tests
- [x] AP2 – Server: Protokoll im Raum, Speicherdatei, `ADMIN_LOG_SIZE`, Versand; Tests
- [x] AP3 – Web: Eingabe mit Zuschlag und Vorschau, Protokoll in Übersicht und Editor, Texte, Styles
- [x] AP4 – Tests: Reducer, Render, Browser, Smartphone
- [x] AP5 – Version 0.23.0, Changelog, Neuigkeiten, README, Plan

## Statuslog
| Datum | Schritt | Typecheck | Tests |
|---|---|---|---|
| 2026-12-06 | AP1 – game-core: `deltas`, `resolveAdminChanges`, `adminFieldChanges`, Protokoll 4 | ✅ | core 308 |
| 2026-12-06 | AP2 – Server: `AdminLog`, Speicherdatei, `ADMIN_LOG_SIZE` | ✅ | server 62 |
| 2026-12-06 | AP3/AP4 – Web: Zuschläge mit Vorschau, Protokoll in Übersicht und Editor; Tests | ✅ | web 154, E2E 83 bestanden |
| 2026-12-06 | AP5 – Version 0.23.0, Changelog, Neuigkeiten, README | ✅ | alle grün, Build ✅ |

## Implementierungsnotizen
- `validateAdminAction` prüft zuerst die Form der Zuschläge (ganzzahlig, Betrag ≤ `ADMIN_MAX_VALUE`, kein Feld doppelt), löst dann auf und prüft das Ergebnis wie gesetzte Werte. Fremde Schlüssel wie `toString` zählen beim Auflösen als 0 und scheitern danach an `UNKNOWN_BUILDING`.
- `adminFieldChanges` liefert nur Felder, deren Wert sich wirklich ändert; ein Eingriff ohne Wertänderung erscheint im Protokoll als „keine Wertänderung“.
- `ADMIN_RESULT` geht weiter nur als `{ ok }` bzw. Grund an den Client; der Protokolleintrag kommt mit dem nächsten `ADMIN_STATE`.
- Web: Die Vorschau steht außerhalb des `label` (verknüpft über `aria-describedby`), sonst gehört sie zum Namen des Felds. Das Feld ist ein Textfeld ohne `inputMode="numeric"`, weil die Zifferntastatur auf dem Smartphone kein Plus hat.
- Browser-Tests: Spät beitretende Imperien bekommen Aufholquadranten; die Smartphone-Prüfung erwartet deshalb keinen festen Startwert.
- Einmalig beobachtet: Im Smartphone-Test (WebKit, 375 px) wurde die Verbindung als „in einem anderen Fenster geöffnet“ abgelöst. In drei Wiederholungen nicht mehr aufgetreten; vermutlich ein Wiederverbinden im Entwicklungsmodus während paralleler Tests.

## Offene Punkte
- Nach dem Update: Server neu starten (Protokoll 4), weiterhin mit `ADMIN_EMPIRES=empire-04`.
