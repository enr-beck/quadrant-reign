# Phase 21: Direkte Links zu Berichten und Neuigkeiten

> Übersicht: [plan.md](plan.md) · Stand: ✅ abgeschlossen (0.21.0)

## Ziel & Scope
Aufbauend auf Phase 20 bekommen einzelne Berichte und einzelne Versionen der Neuigkeiten eine eigene Adresse. Dazu eine kleine Korrektur aus Phase 20: Nach dem Spielstart beginnt die Seite oben.

**Nicht in dieser Phase:** anklickbare Links im Chat. Berichte sieht nur das eigene Imperium (`getPlayerView`), ein Link auf einen Bericht hilft anderen Spielern also nicht. Teilbare Berichte wären eine eigene Entscheidung (was andere sehen dürfen).

## Entscheidungen
- **Berichte:** `#reports/<id>` mit der Ereignis-ID aus dem Spielstand.
  - Aufklappen eines Berichts setzt die Adresse (neuer Verlaufseintrag, die Zurück-Taste klappt wieder zu), Zuklappen führt zu `#reports`.
  - Beim Aufruf wird der Bericht aufgeklappt und angesprungen. Passt er nicht zum gewählten Filter, wechselt der Filter auf „Alle“.
  - Unbekannte oder nicht mehr vorhandene ID (Ereignisliste ist begrenzt): Hinweis „Dieser Bericht ist nicht mehr vorhanden.“, die Liste bleibt sichtbar.
  - Nur Ereignisse mit Details (Kampf, Spionagebericht, erfolgreicher Spionagevorfall) haben einen Link; andere IDs zeigen den Hinweis nicht, sondern nur die Liste mit dem markierten Ereignis.
- **Kommandozentrale:** In „Letzte Ereignisse“ sind Ereignisse mit Details Links auf `#reports/<id>`.
- **Neuigkeiten:** `#news/<version>` springt zur Version. Die Versionsangabe jedes Eintrags ist ein Link auf die eigene Adresse.
- **Update-Hinweis:** „Jetzt neu laden“ lädt mit `?v=<build>#news/<version>` und zeigt so gleich, was neu ist.
- **Spielstart:** Nach „Spiel starten“, Beitreten oder Fortsetzen beginnt die Seite oben – außer die Adresse nennt ein Unterziel (`#help/…`, `#reports/…`, `#news/…`), dann gilt der Sprung dorthin.
- **`Navigate`:** bekommt ein optionales Unterziel: `navigate(tab, sub?)`.
- **Version:** 0.21.0. Konten und Premium rücken auf Phase 22 und 23.

## Arbeitspakete
- [x] AP1 – `Navigate` mit Unterziel; Berichte: Aufklappen über die Adresse, Sprung, Filter, Hinweis
- [x] AP2 – Kommandozentrale: Links zu Berichten; Neuigkeiten: Sprung und Link je Version; Update-Hinweis
- [x] AP3 – Spielstart oben beginnen
- [x] AP4 – Tests: Unit, Render, Browser, Smartphone
- [x] AP5 – Version 0.21.0, Changelog, Neuigkeiten, Hilfe, Plan

## Statuslog
| Datum | Schritt | Typecheck | Tests |
|---|---|---|---|
| 2026-12-05 | AP1 – `navigate(tab, sub?)`, Berichte über die Adresse | ✅ | web 146 |
| 2026-12-05 | AP2/AP3 – Kommandozentrale, Neuigkeiten, Update-Hinweis, Start oben | ✅ | web 149 |
| 2026-12-05 | AP4 – Render-, Browser- und Smartphone-Tests | ✅ | E2E 77 bestanden |
| 2026-12-06 | AP5 – Version 0.21.0, Changelog, Neuigkeiten, Hilfe | ✅ | alle grün, Build ✅ |

## Implementierungsnotizen
- `Reports.tsx`: Der offene Bericht steht nur in der Adresse (`sub`), kein eigener State. Filterwechsel auf „Alle“ nur beim Wechsel des Ziels (Effekt auf die Ereignis-ID), sonst ließe sich kein anderer Filter wählen.
- Markierung des verlinkten Ereignisses über `aria-current` und die Theme-Variable `--highlight-row`.
- `reloadHref` hängt `#news/<version>` an; ohne laufendes Spiel wartet der Hash auf dem Startbildschirm (Phase 20).
- Spielstart oben: Effekt in `App.tsx` beim Übergang „kein Spiel → Spiel“, nicht beim Laden mit gespeichertem Spiel; mit Unterziel gilt dessen Sprung.
- Die Korrektur des Server-Felds (CI-Fund aus dem neuen E2E-Workflow) war schon auf master, wird aber erst mit 0.21.0 veröffentlicht und steht deshalb dort im Changelog.

## Offene Punkte
- Teilbare Berichte (für andere Spieler sichtbar, z. B. im Chat) bräuchten eine Entscheidung, was andere sehen dürfen – erst mit Konten/Allianzen sinnvoll.
