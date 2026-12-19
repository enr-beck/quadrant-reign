# Phase 147: Konto in der Admin-Ansicht, Rasse in der Mitgliederliste

> Übersicht: [plan.md](plan.md) · Stand: ✅ umgesetzt 2026-12-19 (Version 0.107.0) (Feedback #35, #36)

## Ausgangslage
- Die Admin-Ansicht zeigt Imperien nur mit Name und ID; zu welchem Konto eines gehört (z. B. für das Zurücksetzen des Passworts), steht nirgends.
- Die Mitgliederliste der Allianz zeigt Rolle, Punkte, Quadranten, Aktivität und Schutz, aber nicht die Rasse.

## Ziel & Scope
- Benutzername je Imperium in der Admin-Tabelle und auf der Admin-Seite des Imperiums (Feedback #35).
- Spalte „Rasse“ in der Mitgliederliste der Allianz (Feedback #36).
- Fällige Prüfung von Hilfe und Spielanleitung ([docs-review.md](docs-review.md)).
- Nachtrag: Punkte-Aufschlüsselung, Suche und Passwort-Reset in der Admin-Ansicht, kleine Ausrichtungsfehler (siehe Statuslog).

## Entscheidungen
- **Kontonamen neben der Übersicht:** `ADMIN_STATE.accounts` (Imperium → Benutzername) statt Feld in `AdminEmpire`, weil `game-core` keine Konten kennt. Nur Admins bekommen die Nachricht.
- **Ohne Konto:** KI-Imperien und alte Token-Imperien fehlen in der Zuordnung, die Tabelle zeigt „–“.
- **Version:** 0.107.0 (Server betroffen). Protokollversion bleibt 54: Das Feld ist additiv, der Client behandelt ein fehlendes Feld als leer.

## Arbeitspakete
- [x] Protokoll und Server: `accounts` in `ADMIN_STATE`, eine gemeinsame `adminStateMessage`
- [x] Web: Spalte „Konto“, Zeile auf der Seite des Imperiums, Spalte „Rasse“; Texte in allen acht Sprachen
- [x] Unit-Tests: Server (Beitritt, Löschen, nur Admins), Reducer, Darstellung
- [x] Hilfe und Anleitung geprüft (strenge Warteschlange und Nexium, Mitgliederliste)
- [x] Browser-Tests Desktop und Smartphone, Screenshots prüfen
- [x] Version 0.107.0, CHANGELOG, Neuigkeiten

## Statuslog
- 2026-12-19: Phase angelegt und umgesetzt. Typecheck ✅, Unit-Tests ✅ (1900), Web-Build ✅, betroffene Browser-Tests ✅ (chromium, mobile, iphone; drei Fehlschläge im gebündelten Lauf durch den vollen bzw. geteilten Testserver, einzeln grün, siehe learnings.md).
- 2026-12-19: Nachtrag in die offene Version (User): Punkte-Aufschlüsselung in der Rangliste (live #34, `getEmpireScoreDetails`), Suche und „Nur Spieler“ in der Admin-Tabelle, Passwort-Reset vom Imperium aus (`#admin/server/<Konto>`), Grundlinie des Rassen-Etiketts und Knöpfe der Allianz-Formulare. Die Aufschlüsselung steht eingeklappt über der Tabelle statt unter der eigenen Zeile: Bei über 50 Imperien wäre sie dort schwer zu finden.

## Offene Punkte
- Keine. Feedback #35 und #36 sind auf dem Live-Server als gelesen markiert (2026-12-19).
