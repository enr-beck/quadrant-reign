---
name: feedback-triage
description: Collect Quadrant Reign player feedback (live server via SSH and/or local data/feedback.db), group it into bugs, balancing and ideas, propose actions, and add ideas unnumbered to the backlog in planning/backlog.md. Use when the user says "Feedback", "was sagen die Spieler", "Feedback auswerten", or wants to plan the next phase from player input.
argument-hint: "[live|local|both] [all]"
---

# Spieler-Feedback auswerten

Quelle: `$ARGUMENTS` – `live` (Standard), `local` oder `both`; `all` liest auch bereits gelesene Einträge (sonst nur ungelesene).

## 1. Einlesen
- **Lokal:** `npm run feedback` bzw. `npm run feedback -- all 100`.
- **Live:** über SSH wie in `/server-ops` beschrieben:
  ```sh
  /c/Windows/System32/OpenSSH/ssh.exe root@5.222.85.223 "sudo -u quadrant sh -c 'set -a; . /etc/quadrant-reign/env; set +a; cd /opt/quadrant-reign/current/apps/server && node --import tsx src/feedbackCli.ts'"
  ```
Jeder Eintrag hat `#ID`, Zeit, Art (`bug`/`idea`/…), Absender und Kontext (Version, Modus, Sprache, Tick, Rasse, Ansicht, Bildschirm).

## 2. Abgleichen
- Bereits bekannt? In `planning/backlog.md`, im Abschnitt „Erledigte und verworfene Backlog-Einträge“ von `planning/phases-done.md` und den Phasen-Dateien per `grep -n` nach dem Thema suchen (nicht ganze Dateien lesen). Bereits umgesetzt? `grep -n` in `CHANGELOG.md` und `git log --oneline -30` prüfen – v. a. wenn die Version im Kontext älter ist als die aktuelle.
- Bugs: kurz im Code nachsehen, ob sie reproduzierbar/plausibel sind (Ansicht und Bildschirmbreite aus dem Kontext beachten).

## 3. Ergebnis an den User
Tabelle je Eintrag: ID · Art · Kurzfassung · Status (neu / bekannt → Backlog X / schon behoben in 0.x.y) · Vorschlag (Patch-Fix, Phase, Balancing, verwerfen). Darunter eine Empfehlung, was als Nächstes sinnvoll ist (z. B. „Bug #12 als Patch 0.44.1, #13+#15 zusammen als nächste Phase“).

## 4. Backlog pflegen (nach Zustimmung des User)
- Neue Ideen **ohne Phasennummer** in `planning/backlog.md` in den passenden Themenabschnitt (A Spielregeln, B Balancing, C Bedienung, D Server & Daten, E Wartung) als `- [ ]`-Punkt mit Herkunft in Klammern (Stil wie vorhandene Punkte); Dubletten an den bestehenden Punkt anhängen statt neu anlegen. Sinngemäß, auf Deutsch, mit Feedback-Nummer (`Feedback #12`) aber **ohne Spielernamen**.
- Phasennummern erst vergeben, wenn eine Umsetzung beginnt (`/new-phase`).

## 5. Als gelesen markieren (nur nach Rückfrage)
Lokal `npm run feedback -- read <höchste ID>`, live `feedbackCli.ts read <ID>` per SSH.

## Datenschutz
Namen, Konten und wörtliche Texte nur in der Antwort zeigen; in Planungsdateien, Commits und Memory nur sinngemäß.
