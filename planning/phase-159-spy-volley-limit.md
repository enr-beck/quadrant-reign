# Phase 159: Spionage-Salven auf ein Ziel begrenzen

> Übersicht: [plan.md](plan.md) · Stand: ✅ umgesetzt 2026-12-21 (Version 0.113.0; Backlog „Spionage-Salven auf ein Ziel begrenzen“, Auftrag des Users 2026-12-21)

## Ausgangslage
Die Einsatzreserve vergrößert den Vorrat an Spionageaktionen (seit 0.105.0 +3 je Stufe, Stufe 10: +30, Meisterstufen +1). Wer anspart, kann viele Missionen in einem Tick auf dasselbe Ziel schicken. Der Ertrag je erfolgreicher Mission ist ein fester Anteil (Diebstahl 5 % des ungeschützten Vorrats, Sabotage 5 % je Kampfschifftyp), Missionen auf dasselbe Ziel summieren sich: 30 Missionen räumen bis zu 79 % ab, ohne dass das Ziel reagieren kann. Ein Limit je Ziel und Tick gab es nicht.

## Ziel & Scope
- Höchstens 3 Raub- und Sabotage-Missionen (zusammen gezählt) eines Imperiums auf dasselbe Ziel je Tick.
- Aufklärung zählt nicht; andere Ziele bleiben frei; zurückgerufene Missionen geben ihren Platz frei.
- Neuer Ablehnungsgrund, der im Spionageformular am deaktivierten Knopf erscheint.
- **Nicht** im Scope: abnehmender Ertrag (Variante 2), Deckel der Meisterstufen der Einsatzreserve, Auswertung im Angriffsprotokoll.

## Entscheidungen
- **Variante 1 aus dem Backlog** (Empfehlung dort, vom User mit dem Auftrag 2026-12-21 bestätigt: „z. B. höchstens 3 Missionen je Ziel und Tick“). Wert `SPY_HOSTILE_MISSIONS_PER_TARGET_PER_TICK = 3` in `constants/combat-spy.ts`, betroffene Missionen in `SPY_HOSTILE_MISSIONS`.
- **Zählung ohne neuen Spielstand:** `countHostileSpyLaunches` (`spyActions.ts`) zählt die eigenen Spionageflotten auf dem Hinflug mit Raub/Sabotage, gleichem Ziel und `launch.tick` = aktueller Tick. Die Flugzeit ist für alle gleich (`SPY_TRAVEL_TICKS`), „je Start-Tick“ ist also auch „je Ankunfts-Tick“. Keine STATE-Migration; Flotten ohne `launch` (alte Spielstände) stammen aus früheren Ticks und zählen ohnehin nicht.
- **Prüfung auch im Client:** `validateActionInView` nutzt `ctx.tick` und `view.self` (volles eigenes Imperium mit Flotten), dieselbe Regel greift also im Formular.
- **KI:** schickt je Zug höchstens eine Raub-/Sabotage-Mission, bleibt unberührt.
- **Version:** 0.113.0. Ursprünglich in die offene 0.112.0 eingearbeitet; die wurde vor dem Merge getaggt. Danach wurde auch 0.112.1 (Phase 161) veröffentlicht; die Regel betrifft den Server und bekommt daher die nächste Minor-Version 0.113.0. Protokollversion bleibt 57.

## Arbeitspakete
- [x] game-core: Limit in `validateAction` (`SPY`), Grund `SPY_TARGET_LIMIT_REACHED`
- [x] Unit-Tests (`test/spyActions.test.ts`): Limit für Raub+Sabotage zusammen, Aufklärung und andere Ziele frei, nächster Tick wieder frei, Rückruf gibt Platz frei
- [x] Web: Ablehnungsgrund in allen 8 Sprachen (`i18n/<lang>/game.ts`), Hilfe Spionage (Fakt + Absatz, Wert `spyTargetLimit`), Anleitung `docs/gameplay*.md`
- [x] Browser-Test `e2e/game/espionage.spec.ts` („Spionage-Salven …“), Screenshot geprüft; keine neue Ansicht, daher kein Smartphone-Test
- [x] CHANGELOG und Neuigkeiten in 0.113.0

## Statuslog
- 2026-12-21: Phase angelegt und umgesetzt. Typecheck ✅, Unit-Tests 149 Dateien / 1.984 Tests ✅, Web-Build ✅, Playwright chromium (Spionage-Aktionspool, Spionage-Salven) ✅.
- 2026-12-23: master gemergt; 0.112.0 war inzwischen getaggt, daher Umzug nach 0.113.0. Danach wurde 0.112.1 getaggt; 0.113.0 ist jetzt eine eigene Version über 0.112.1. Doku-Prüfung 0.113.0 mit erledigt (`docs-review.md`).

## Offene Punkte
- Live im Angriffsprotokoll beobachten, ob Spieler die Salven jetzt auf mehrere Ziele verteilen.
- Deckel der Meisterstufen der Einsatzreserve (Backlog-Rest) bleibt offen; das Limit macht ihn weniger dringend.
