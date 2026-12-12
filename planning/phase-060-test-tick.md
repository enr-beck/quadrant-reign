# Phase 60: Test-Tick für Browser-Tests

> Übersicht: [plan.md](plan.md) · Stand: ✅ umgesetzt 2026-12-09 (Version 0.60.0) (Wunsch des Betreibers: E2E-Tests beschleunigen)

## Ausgangslage
Der Admin-Test „Angriffe & Spionage“ wartete zwei echte Server-Ticks auf ankommende Spione (13–22 s in CI). Ein kürzerer
Tick des Admin-Testservers macht die Editor-Tests anfälliger, weil sich Werte während der Eingabe ändern.

## Ziel & Scope
- Neue Serveroption `TEST_TICK_ENDPOINT` (Standard aus): `POST /test/tick` löst sofort einen Tick aus und plant den nächsten
  neu (wie `GameServer.tickNow`). Nur von localhost (sonst 403), andere Methoden und Pfade wie bisher 426.
- Der Admin-Testserver in `playwright.config.ts` schaltet sie ein; `admin.spec.ts` löst die Ticks für die Spione aus.
  Der Admin-Tick bleibt bei ruhigen 10 s.
- **Nicht** im Scope: Spielregeln, Protokoll, Spielstand.

## Entscheidungen
- **Sicherheit:** Nur per Umgebungsvariable, beim Start eine Warnung im Log, nur Loopback-Adressen, in `deploy/` nicht gesetzt.
- **Version:** Minor 0.60.0, weil `apps/server` betroffen ist; Protokoll und Spielstand bleiben.

## Arbeitspakete
- [x] Server: Option, Konfiguration, Warnung, README
- [x] Unit-Tests: Endpunkt an/aus, nur POST und genau dieser Pfad; Konfiguration
- [x] Browser-Test nutzt den Endpunkt
- [x] Version 0.60.0, CHANGELOG, Neuigkeiten

## Statuslog
- 2026-12-09: Phase angelegt und umgesetzt. Admin-Test „Angriffe & Spionage“ lokal 3,2 s statt 13 s. Der mobile Admin-Test
  wartet nicht auf Ticks; einzeln 6 s, länger nur unter Last paralleler WebKit-Tests.

## Offene Punkte
- Keine.
