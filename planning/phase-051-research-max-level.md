# Phase 51: Alle Forschungen bis Stufe 10

> Übersicht: [plan.md](plan.md) · Stand: ✅ umgesetzt 2026-12-09 (Version 0.51.0) (Wunsch des Betreibers, 2026-12-09)

## Ausgangslage
Nur die vier Forschungen der Ebene 1 gehen bis Stufe 10; die übrigen enden bei 2, 5 oder 8. Die Vorlage
(`planning/reference/star-attack-research.html`) nennt keine Höchststufen, nur bei der Kolonisierungsversorgung
„bis zu einem Maximum von 10“.

## Ziel & Scope
- Alle Forschungen bekommen Höchststufe 10.
- Wirkungen, die bei Stufe 10 kippen würden, werden angepasst (siehe Entscheidungen).
- Zwei Forschungen aus der Vorlage: **Dockerweiterung** und **Spurenanalyse** (eigene Namen).
- **Nicht** im Scope: Spionage-Aktionspool (Verbesserte Spionage-Methoden, Zeitdehnung) → Phase 52; Kolonisierungsversorgung (Pioniere) → Phase 53.

## Entscheidungen
- **Verstärkte Schilde, Erweiterte Kapazität, Tarnfelder, Abwehrnetz:** nur Höchststufe 8 → 10, Wirkung bleibt.
  Schilde und Kapazität entsprechen damit der Vorlage.
- **Modulare Werften:** 5 → 10, −1 Tick je Stufe wie in der Vorlage, Mindestbauzeit bleibt 1 Tick (Betreiber).
  Sylphen (−9) bauen ab Stufe 9 Schiffe in 1 Tick, Korund (−5) ab Stufe 10 in 5 Ticks.
- **Hyperraumantrieb:** 2 → 10, Wirkung −2 → −1 Tick je Stufe (Betreiber). Stufe 10 = −10 Ticks wie bisher
  nur bei −2 × 5; Drakoniden (−10) erreichen bei Stufe 9 die Mindestflugzeit von 1 Tick, Umbriten (−8) bei
  Stufe 10 2 Ticks.
- **Kolonialverwaltung:** 5 → 10, Wirkung −5 % → −2,5 % je Stufe (Betreiber). Stufe 10 = −25 % wie bisher Stufe 5.
- **Bestehende Spielstände:** bleiben gültig; wer Kolonialverwaltung 5 hat, hat danach −12,5 % statt −25 %
  (Hyperraumantrieb 2: −2 statt −4 Ticks), kann aber weiterforschen.
- **Dockerweiterung** (Vorlage „Vergrößerte Docks“): Ebene 2, Voraussetzung Tiefenbohrer 2, +1 Schiffskapazität je Dock
  und Stufe (`getDockShipCapacity`); die Quadranten-Ansicht zeigt den Wert je Dock mit Forschung.
- **Spurenanalyse** (Vorlage „Vollautomatisiertes Spionage-Netzwerk“, nur der erste Teil; getarnte Angriffe gibt es
  bei uns nicht): Ebene 3, Voraussetzung Abwehrnetz 2. Ursprünglich Ebene 2 geplant, aber der Baum verlangt
  Voraussetzungen auf einer niedrigeren Ebene. 10 % je Stufe, dass erfolgreiche Spionage gegen das eigene Imperium den
  Auftraggeber verrät; `SPY_INCIDENT` bekommt dann `attackerId` und `traced: true`, auch bei erfolgreicher
  Aufklärung (sonst unbemerkt). Kein Racherecht (das gibt es nur nach Kämpfen). Gewürfelt wird nur, wenn das Ziel die
  Forschung hat, damit sich die Zufallsfolge bestehender Partien nicht ändert.
- **KI:** Kollektiv zieht die Dockerweiterung, Umbriten die Spurenanalyse im Auffüllteil ihres Plans vor; sonst landen
  beide am Ende aller Pläne.
- **Version:** Minor 0.51.0. Spielstand-Format 15 (neue Forschungen mit Stufe 0), Protokollversion 22 (neue
  `ResearchId`-Werte).

## Arbeitspakete
- [x] constants.ts: Höchststufen und Wirkungen
- [x] Unit-Tests: alle Höchststufen 10, Stufe 10 bei Kolonialverwaltung und Hyperraumantrieb, Drakoniden am Minimum
- [x] Simulation gegen Phase 50
- [x] Entscheidung zu den Forschungen der Vorlage: Dockerweiterung und Spurenanalyse jetzt, Rest in Phase 52/53
- [x] game-core: Dockerweiterung, Spurenanalyse, Migration 14 → 15, Protokoll 22, `intelToProfile` mit Standardwerten
- [x] Unit-Tests: Dockkapazität, Spurenanalyse (Stufe 0/5/10, auch Aufklärung), Migration, Ereignistext
- [x] Web: Texte de/en, Bericht mit Auftraggeber, Dockwert in Quadranten, Hilfe zur Spionage
- [x] Browser-Test „Spurenanalyse …“ (chromium), Forschungsbaum angepasst (Stufe x / 10), Smartphone-Ansichten
- [x] Version 0.51.0, CHANGELOG, Neuigkeiten (`/release`)

## Statuslog
- 2026-12-09: Phase angelegt; Höchststufen und Wirkungen umgesetzt. game-core-Tests grün (540).
  Simulation (20 KI, 3 Seeds × 1500 Ticks) gegen Phase 50: KI-Durchschnitt 3524 → 3443 Quadranten, je Rasse
  im Rauschen; Angriffe/Spionage auf Spieler unverändert. Die neuen hohen Stufen greifen erst in langen Partien.
- 2026-12-09: Dockerweiterung und Spurenanalyse umgesetzt, Version 0.51.0. Typecheck grün, Tests grün (game-core 545,
  web 173, server 242), Build grün; E2E gezielt grün (chromium: Spurenanalyse, Forschungsbaum, Spionage, Kampfrechner,
  Einrichtungen; mobile/iphone: alle Ansichten). Simulation 1500 Ticks: 3443 → 3434 Quadranten (neutral).

## Offene Punkte
- Phase 52: Spionage-Aktionspool mit „Schnelle Einsatzplanung“ (+0,1 Aktionen je Tick und Stufe) und „Einsatzreserve“
  (bis +5 gespeicherte Aktionen je Stufe, +2 % Verluste fehlgeschlagener feindlicher Spione je Stufe).
- Phase 53: „Pionierprogramm“ (Quadranten je Tick, mit wachsender Größe weniger), Balancing per Simulation.
