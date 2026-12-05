# Phase 11: Dokumentation & Neuigkeiten

> Übersicht: [plan.md](plan.md) · Stand: ✅ abgeschlossen 2026-12-05

## Ziel & Scope
Gruppe G aus dem Ideen-Backlog: `README.md`, `CHANGELOG.md` und ein Changelog im Spiel.

Vorgabe des Users: Der Changelog fasst die bisherigen Commit-Nachrichten zusammen.

## Entscheidungen
- **Versionen:**
  - Jede abgeschlossene Phase ist eine Version `0.<Phase>.0`, also Phase 1 = 0.1.0 bis Phase 11 = 0.11.0.
  - Einzelne Commits zwischen zwei Phasen gehören zur vorherigen Version. Beispiele: Max-Knopf, Rangliste und Smartphone-Ansicht zählen zu 0.6.0.
- **`CHANGELOG.md`:**
  - Aufbau wie „Keep a Changelog“, auf Englisch (Vorgabe des Users; ebenso `README.md`).
  - Er richtet sich an Entwickler und nennt auch technische Änderungen wie Server, Tests und Migrationen.
- **Reiter „Neuigkeiten“:**
  - Er zeigt dieselben Versionen in kurzer Form für Spieler, ohne Technik.
  - Die Texte stehen in `de.ts`/`en.ts` (`news.entries`), Versionen und Daten in `src/news.ts`.
  - Ein Test stellt sicher, dass beide Sprachen jede Version enthalten und `CHANGELOG.md` für jede Version eine Überschrift hat.
- **Hinweis auf Neues:**
  - Die zuletzt gesehene Version steht in `localStorage` (`quadrant-reign.news-seen`).
  - Solange sie nicht der neuesten entspricht, trägt der Reiter das Zeichen „neu“. Das Öffnen des Reiters setzt die Version auf gelesen.
  - Neue Spieler sehen das Zeichen ebenfalls.

## Arbeitspakete
- [x] AP1 – `README.md`
- [x] AP2 – `CHANGELOG.md` aus der Commit-Historie
- [x] AP3 – Reiter „Neuigkeiten“ mit Hinweis auf Neues (DE/EN)
- [x] AP4 – Tests:
  - Unit-Tests für gelesen/ungelesen und die Vollständigkeit der Einträge
  - Render-Test
  - Browser-Test
  - Smartphone-Prüfung

## Statuslog
| Datum | Schritt | Typecheck | Tests |
|---|---|---|---|
| 2026-12-05 | AP1–AP4 | ✅ 0 Fehler | ✅ core 256, server 47, web 89; Build ✅; E2E 32 bestanden, 8 übersprungen (Breiten der jeweils anderen Engine) |

## Offene Punkte
- Neue Versionen werden von Hand gepflegt: Eintrag in `CHANGELOG.md`, in `src/news.ts`, in beiden Sprachdateien und in den `package.json`-Dateien. Fehlt einer davon, schlägt `news.test.ts` fehl.
- Die `package.json`-Dateien tragen dieselbe Version (jetzt 0.11.0, auf Nachfrage des Users). `news.test.ts` prüft das ebenfalls.
