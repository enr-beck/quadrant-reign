# Phase 52: Spionage-Aktionspool

> Übersicht: [plan.md](plan.md) · Stand: ✅ umgesetzt 2026-12-09 (Version 0.52.0) (Wunsch des Betreibers, 2026-12-09; Backlog J „Forschungsabgleich“)

## Ausgangslage
Jedes Imperium hat je Tick eine feste Zahl an Spionageaktionen (1, Nyxari und Sylphen 2); `spyActionsUsed` zählt
die verbrauchten und wird jeden Tick auf 0 gesetzt. Nicht genutzte Aktionen verfallen. Die Vorlage kennt zwei
Forschungen, die darauf aufbauen: zusätzliche Aktionen je Tick in Bruchteilen („Verbesserte Spionage-Methoden“) und
gespeicherte Aktionen („Zeitdehnung“).

## Ziel & Scope
- **Aktionspool:** Das Imperium hat einen Vorrat an Spionageaktionen (`spyActions`, Bruchteile erlaubt). Jeder Tick
  füllt ihn um die Rate auf, höchstens bis zur Obergrenze; jede Mission verbraucht eine ganze Aktion.
- **Schnelle Einsatzplanung** (Vorlage „Verbesserte Spionage-Methoden“): +0,1 Aktionen je Tick und Stufe.
- **Einsatzreserve** (Vorlage „Zeitdehnung“): +5 Aktionen Obergrenze je Stufe; fehlgeschlagene feindliche Spione
  verlieren +2 % je Stufe mehr.
- Galaxie zeigt verfügbare Aktionen, Obergrenze und Rate; Hilfe erklärt den Vorrat.
- **Nicht** im Scope: KI nutzt gespeicherte Aktionen für zusätzliche Missionen (siehe Entscheidungen).

## Entscheidungen
- **Rate** = 1 + Rassenbonus + 0,1 × Schnelle Einsatzplanung. **Obergrenze** = Rate aufgerundet + 5 × Einsatzreserve.
  Ohne Forschung ist das genau das heutige Verhalten (Vorrat voll = Aktionen je Tick, Rest verfällt). Das Aufrunden
  sorgt dafür, dass Bruchteile sich zu einer ganzen Aktion sammeln können.
- **Auffüllen am Ende des Ticks** mit den Forschungsständen nach dem Tick; neue Imperien starten mit vollem Vorrat.
- **Ebenen:** Beide Forschungen auf Ebene 3 (Voraussetzungen müssen auf einer niedrigeren Ebene liegen):
  Schnelle Einsatzplanung braucht Tarnfelder 2, Einsatzreserve Tarnfelder 3 und Abwehrnetz 2.
- **Verluste:** Faktor für fehlgeschlagene feindliche Spione = (1 + Rassenbonus) × (1 + 2 % × Einsatzreserve).
- **KI:** schickt weiterhin höchstens eine Mission je Zug (Wahrscheinlichkeit je Profil); der Pool ändert daran nichts,
  damit der Druck auf Spieler gleich bleibt.
- **Version:** Minor 0.52.0. Spielstand-Format 16 (`spyActionsUsed` → `spyActions`), Protokollversion 23.

## Arbeitspakete
- [x] game-core: `spyActions` (neues Modul `spyActions.ts`), Rate/Obergrenze/Auffüllen, Validierung, zwei Forschungen, Verluste, Migration 15 → 16
- [x] Unit-Tests (`spyActions.test.ts`: Rate/Obergrenze ohne Forschung, Bruchteile 12 Missionen in 10 Ticks ohne Gleitkomma-Reste, Reserve, Verluste, mehrere Missionen im selben Tick, Auffüllen mit frisch erforschter Stufe, Migration)
- [x] Web: Galaxie (Vorrat), Admin-Details, Hilfe, Texte de/en; Forschungswirkung mit Dezimalzahl (0,1)
- [x] Browser-Test „Spionage-Aktionspool …“ (chromium), Smartphone alle Ansichten (mobile/iphone)
- [x] Simulation
- [x] Version 0.52.0, CHANGELOG, Neuigkeiten (`/release`)

## Statuslog
- 2026-12-09: Phase angelegt.
- 2026-12-09: Umgesetzt, Version 0.52.0. Typecheck grün, Tests grün (game-core 552, web 173, server 242), Build grün,
  E2E gezielt grün. Simulation 1500 Ticks identisch zu Phase 51 (die KI erreicht die Ebene-3-Forschungen dort nicht,
  ihr Spionageverhalten ist unverändert; bestätigt auch, dass die Zufallsfolge gleich bleibt).

## Offene Punkte
- Soll die KI gespeicherte Aktionen nutzen (z. B. Spionage-Rasse Nyxari)?
