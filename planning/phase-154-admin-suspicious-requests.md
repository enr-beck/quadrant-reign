# Phase 154: Auffällige Anfragen im Admin-Bereich

> Übersicht: [plan.md](plan.md) · Stand: 📋 geplant, Beginn nach dem Merge von Phase 153 (Wunsch des Users vom 2026-12-20)

## Ausgangslage
Seit [Phase 152](phase-152-suspicious-requests.md) fasst der Server auffällige Anfragen zusammen, aber nur im Server-Log (SSH nötig). Noch spielen fast nur Bekannte. Die Anzeige soll **vorsorglich** fertig sein, bevor fremde Personen mitspielen; leere Listen bis dahin sind erwartet und kein Grund zu warten.

## Ziel & Scope
- Abschnitt „Auffällige Anfragen“ im Admin-Bereich: neueste zuerst, mit Zeitpunkt, Konto, Imperium, Anzahl sowie Art und Grund in verständlichem Text.
- Einträge überstehen einen Neustart und werden nach 14 Tagen gelöscht.
- **Nicht** im Scope: Sperren von Konten, Benachrichtigungen, Erkennung von Bots und Mehrfachkonten.

## Entscheidungen
- **Reihenfolge:** erst Phase 153 (PR 36) mergen. Sie ändert dieselben Serverdateien und die Protokollversion (56).
- **Quelle:** dieselben Zusammenfassungen wie im Log (`RequestLog`), ein Eintrag je Absender und Zeitfenster; die Log-Zeile bleibt.
- **Zwei Arten:** „verdächtig“ und „gehäuft abgelehnt“ sind getrennt gekennzeichnet, mit Hinweis, dass auch ein veralteter Client oder ein Fehler die Ursache sein kann.
- **Datenschutz:** nur für Admins. Keine Inhalte, keine IP-Adressen in Speicher und Anzeige; ohne Anmeldung steht „nicht angemeldet“ (IP nur im Log). Beim Löschen eines Kontos wird der Benutzername aus den Einträgen entfernt.
- **Begrenzung:** Höchstzahl gespeicherter Einträge zusätzlich zur Frist, damit niemand die Datenbank füllt.
- **Version:** nächste Minor-Version nach 0.109.0; ist die Version von Phase 153 dann noch nicht veröffentlicht, in diese einarbeiten. Das Protokoll bekommt neue Nachrichten, Versionsnummer beim Umsetzen festlegen.

## Arbeitspakete
- [ ] Server: `RequestLog` liefert strukturierte Einträge (Art, Typ, Grund, Anzahl) statt nur Text; Speicherung in SQLite, Aufräumen nach Frist und Höchstzahl, Kontolöschung
- [ ] Protokoll: Abfrage nur für Admins (`needs: 'admin'`), begrenzte Zahl Einträge
- [ ] Datensicherung: neue Datei bzw. Tabelle in Backup und Wiederherstellung aufnehmen
- [ ] Unit- und Server-Tests: Speichern über Neustart, Frist, Höchstzahl, Kontolöschung, keine IP, Nicht-Admin abgelehnt
- [ ] Web: Abschnitt im Admin-Bereich, Texte in allen acht Sprachen (vorhandene Texte der Ablehnungsgründe wiederverwenden), Anzeige ohne Einträge
- [ ] Datenschutzerklärung in allen acht Sprachen: Speicherung außerhalb des Logs, Frist
- [ ] Browser-Test Desktop und Smartphone (`e2e/mobile/admin.spec.ts`), Screenshots prüfen
- [ ] Version, CHANGELOG, Neuigkeiten (`/release`)

## Statuslog
- 2026-12-20: Phase angelegt.

## Offene Punkte
- Mehrere Welten (Phase 153): klären, ob die Liste je Welt oder gemeinsam geführt wird; Konten gelten voraussichtlich weltübergreifend.
- Zeile in der Phasen-Tabelle von `plan.md` nach dem Merge von Phase 153 ergänzen (sonst Merge-Konflikt mit PR 36).
