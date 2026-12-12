# Phase 91: Allianzen

> Übersicht: [plan.md](plan.md) · Stand: ✅ umgesetzt 2026-12-12 (Version 0.85.0, zusammen mit den Phasen 89 und 90) (User, 2026-12-12, Backlog A „Allianzen“)

## Ausgangslage
Spieler können sich nur über Chat-Räume absprechen; nichts im Spiel bildet Bündnisse ab. Der Backlog-Eintrag „Allianzen“ sieht vor: gründen, einladen, verlassen, Rollen; Mitglieder sind gegenseitig nicht angreifbar; dazu Racherecht für Verbündete des Opfers, Allianz-Kanäle im Chat und Moderation. Seit Phase 87 (Handler-Dateien, Verteiltabelle, `SqliteStore`) ist der Server-Teil deutlich einfacher.

## Umfang (User, 2026-12-12: „Minimal plus Allianz-Chat“)
- **Spielstand (`game-core`):** `alliances` und `nextAllianceId` im `GameState` (ID, Name, Kürzel, Gründer, Mitglieder in Beitrittsreihenfolge, offene Einladungen). **Optional statt Migration**: alte Stände laden unverändert, `STATE_VERSION` bleibt 23 (vermeidet die Kollision mit Nexium).
- **Aktionen mit `validateAction`:** gründen, einladen, Einladung annehmen/ablehnen, verlassen, Mitglied entfernen (nur Gründer). Gründer verlässt → Gründerrolle geht an das älteste Mitglied, letzte Person → Allianz aufgelöst.
- **Rollen:** nur Gründer und Mitglied.
- **Größe:** `ALLIANCE_MAX_MEMBERS` = 5 in `constants.ts`; offene Einladungen zählen mit. Name 3–30 Zeichen, Kürzel 2–5 Buchstaben/Ziffern, beide eindeutig ohne Groß-/Kleinschreibung.
- **Schutzregel:** Angriff, Spionage und Sabotage gegen Allianzmitglieder ungültig (`TARGET_ALLIED` in `checkTarget`). Flotten, die vor dem Bündnis gestartet sind, kehren bei Ankunft ohne Kampf um. Nur Menschen können Mitglied sein, daher braucht die KI keine Änderung; übernimmt die KI ein Imperium (Konto gelöscht), verlässt es Allianz und Einladungen.
- **Anzeige:** Allianz-Kürzel in Rangliste und Galaxie, neue Ansicht „Allianz“ (Mitglieder, Einladungen, Verlassen).
- **Chat:** Kanal `alliance:<id>`, Mitgliedschaft folgt dem Spielstand (`ChatEmpire.allianceId`). Beim Annehmen schickt der Server den Verlauf; der Client blendet Nachrichten früherer Allianzen aus.
- **Später:** Racherecht für Verbündete, weitere Rollen/Rechte, Moderationsansicht, KI-Allianzen, Allianz-Rangliste.

## Abstimmung mit parallelen Phasen
- Phase 89 (Nexium, geplant 0.85.0, Protokoll 41) und Phase 90 (Seasons-Ende, Branch mit 0.85.0, Protokoll 41) laufen parallel. Phase 91 nimmt deshalb **vorläufig 0.86.0 und Protokoll 42**; je nach Merge-Reihenfolge beim Mergen anpassen (package.json-Dateien, package-lock, CHANGELOG, `news.ts`, `news.entries`, `PROTOCOL_VERSION`). Keine Spielstand-Migration nötig.

## Arbeitspakete
- [x] Umfang mit dem User klären
- [x] game-core: Typen, Aktionen, Validierung, Schutzregel, Unit-Tests (`alliances.test.ts`, 18)
- [x] KI: keine Änderung nötig
- [x] Server/Protokoll: Spielersicht mit Allianzen, Allianz-Kanal; Server-Tests (chat, server)
- [x] Web: Ansicht „Allianz“, Kürzel in Rangliste/Galaxie, Texte `i18n/de`/`en`, Playwright Desktop (`online.spec.ts`) und Smartphone (`mobile.spec.ts`)
- [x] Version 0.85.0 (beim Mergen mit Phase 89/90 zusammengelegt, Protokoll 41), CHANGELOG, Neuigkeiten

## Statuslog
- 2026-12-12: Phase angelegt, Branch `feature/claude-phase-91-alliances` von master (nach 0.84.1). Phase 90 ist für den Seasons-Thread reserviert.
- 2026-12-12: Umgesetzt. Typecheck grün, Unit-Tests 1.347 grün (game-core 18 neu, Server Chat/Server-Test, Web Chat/Text). Browser-Tests: `online.spec.ts` „Allianz …“ (chromium) und `mobile.spec.ts` „Allianz passt …“ sowie Menü-Tests (mobile 412/360) grün; Web-Build grün.

## Offene Punkte
- Versions- und Protokollnummer nach der Merge-Reihenfolge mit Phase 89/90 anpassen.
- `iphone` (WebKit) läuft nur auf GitHub; lokal geprüft: chromium und mobile (412/360), Screenshots angesehen.
- Später (Backlog „Allianzen ausbauen“): Racherecht für Verbündete, weitere Rollen, Moderationsansicht, Allianz-Rangliste.
