# Phase 91: Allianzen

> Übersicht: [plan.md](plan.md) · Stand: 🚧 Umfang wird geklärt (User, 2026-12-12, Backlog A „Allianzen“)

## Ausgangslage
Spieler können sich nur über Chat-Räume absprechen; nichts im Spiel bildet Bündnisse ab. Der Backlog-Eintrag „Allianzen“ sieht vor: gründen, einladen, verlassen, Rollen; Mitglieder sind gegenseitig nicht angreifbar; dazu Racherecht für Verbündete des Opfers, Allianz-Kanäle im Chat und Moderation. Seit Phase 87 (Handler-Dateien, Verteiltabelle, `SqliteStore`) ist der Server-Teil deutlich einfacher.

## Vorschlag Minimalumfang (wartet auf Entscheidung des Users)
- **Spielstand (`game-core`):** `alliances` im `GameState` (ID, Name, Kürzel, Gründer, Mitglieder, offene Einladungen); Migration `STATE_VERSION` +1.
- **Aktionen mit `validateAction`:** gründen, einladen, Einladung annehmen/ablehnen, verlassen, Mitglied entfernen (nur Gründer). Gründer verlässt → Gründerrolle geht an das älteste Mitglied, letzte Person → Allianz aufgelöst.
- **Rollen:** nur Gründer und Mitglied.
- **Größe:** Obergrenze `ALLIANCE_MAX_MEMBERS` in `constants.ts` (Vorschlag 5).
- **Schutzregel:** Angriff, Spionage und Sabotage gegen Allianzmitglieder ungültig (`protection.ts`/Validierung), KI wählt sie nicht als Ziel. Nur Menschen können Mitglied sein.
- **Anzeige:** Allianz-Kürzel in Rangliste und Galaxie, neue Ansicht „Allianz“ (Mitglieder, Einladungen, Verlassen).
- **Chat (optional):** automatischer Allianz-Kanal auf dem Server, Mitgliedschaft folgt dem Spielstand.
- **Später:** Racherecht für Verbündete, weitere Rollen/Rechte, Moderationsansicht, KI-Allianzen, Allianz-Rangliste.

## Abstimmung mit parallelen Phasen
- Phase 89 (Nexium) hebt `STATE_VERSION` auf 24 und `PROTOCOL_VERSION` auf 41; Phase 90 (Seasons) läuft parallel. Migration, Protokollversion und Versionsnummer erst kurz vor dem PR nach `git fetch origin master --tags` festlegen.

## Arbeitspakete
- [ ] Umfang mit dem User klären
- [ ] game-core: Typen, Aktionen, Validierung, Schutzregel, Migration, Unit-Tests
- [ ] KI: Verbündete nicht als Ziel
- [ ] Server/Protokoll: Spielersicht mit Allianzen, ggf. Allianz-Kanal; Server-Tests
- [ ] Web: Ansicht „Allianz“, Kürzel in Rangliste/Galaxie, Texte `i18n/de`/`en`, Playwright Desktop und Smartphone
- [ ] Version, CHANGELOG, Neuigkeiten (`/release`)

## Statuslog
- 2026-12-12: Phase angelegt, Branch `feature/claude-phase-91-alliances` von master (nach 0.84.1). Phase 90 ist für den Seasons-Thread reserviert.

## Offene Punkte
- Entscheidung zum Umfang (siehe oben).
