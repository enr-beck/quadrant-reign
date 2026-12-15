# Phase 136: Rückruf macht die Folgen des Starts rückgängig

> Übersicht: [plan.md](plan.md) · Stand: ✅ umgesetzt 2026-12-15 (Version 0.98.0, Spieler-Feedback #31)

## Ausgangslage
Seit Phase 119 lassen sich Flotten auf dem Hinflug zurückrufen. Die Folgen des Starts blieben dabei bewusst bestehen (Entscheidung 2026-12-14): Angriffssperre auf das Ziel (`lastAttackTickByTarget`, 12 Ticks), verbrauchtes Racherecht, `stats.attacks`. Begründung war, kostenloses Starten/Zurückrufen zum Zurücksetzen von Sperre oder Racherecht zu verhindern.

Feedback #31: Ein Spieler empfindet die nach dem Rückruf weiterlaufende Sperre als unlogisch („Was der Start auslöst, sollte der Rückruf zurücksetzen“). Nachprüfung: Ein Missbrauch ist nicht erkennbar. Eine zurückgerufene Flotte kämpft nicht, es bleibt also bei höchstens einem Angriff auf das Ziel je 12 Ticks; das Ziel sieht anfliegende Flotten nicht (keine Täuschung); ein zurückgegebenes Racherecht gilt nur bis zu seinem ursprünglichen Ablauf und lässt sich so nicht verlängern.

## Ziel & Scope
- Rückruf einer **Angriffsflotte**: Angriffssperre auf das Ziel aufheben (falls sie noch von diesem Start stammt), verbrauchtes Racherecht mit ursprünglichem Ablauf zurückgeben (falls noch nicht abgelaufen), `stats.attacks` − 1.
- Rückruf von **Spionen**: Spionageaktion zurückgeben (höchstens bis zur Kapazität), `stats.spyMissions` − 1, `lastSpyTickByTarget` (KI-Sperre gegen Berichtsflut) wie bei der Angriffssperre zurücksetzen.
- Hilfe und Neuigkeiten anpassen.
- **Nicht** im Scope: Rückflugdauer (bleibt wie in Phase 119), Anzeige in der Flottenliste.

## Entscheidungen
- **Speichern, was der Start ausgelöst hat:** Neues optionales Feld `Fleet.launch = { tick, previousTick?, revengeUntil? }`. `previousTick` ist der vorherige Wert von `lastAttackTickByTarget` bzw. `lastSpyTickByTarget` für das Ziel, `revengeUntil` der Ablauf des verbrauchten Racherechts.
- **Sperre nur zurücksetzen, wenn sie noch von diesem Start stammt** (`lastAttackTickByTarget[ziel] === launch.tick`): Ein Hinflug kann länger als die Sperre dauern, dann kann inzwischen ein weiterer Angriff auf dasselbe Ziel gestartet worden sein; dessen Sperre bleibt.
- **Racherecht:** zurück nur, wenn `revengeUntil` noch in der Zukunft liegt; besteht inzwischen ein neues Racherecht gegen dasselbe Ziel (erneut angegriffen), gilt der spätere Ablauf.
- **Ältere Spielstände:** Flotten ohne `launch` (vor dieser Version gestartet) verhalten sich beim Rückruf wie bisher.
- **Version:** in die offene Version 0.98.0 eingearbeitet (noch nicht getaggt); Spielstand bekommt nur ein optionales Feld, Protokollversion bleibt.

## Arbeitspakete
- [x] game-core: `Fleet.launch` in `types.ts`, beim Start in `LAUNCH_ATTACK`/`SPY` setzen, beim `RECALL_FLEET` rückgängig machen
- [x] Unit-Tests (`fleetRecall.test.ts`): Sperre aufgehoben und sofortiger Neustart möglich, Racherecht zurück, abgelaufenes Racherecht bleibt weg, späterer Angriff behält seine Sperre, Statistik, Spionageaktion zurück (Kapazität), alte Flotte ohne `launch`
- [x] Hilfe (`i18n/de|en/help.ts`) und Rückfrage beim Rückruf (`views.ts`); die KI ruft nicht zurück
- [x] CHANGELOG und Neuigkeiten 0.98.0 ergänzen

## Statuslog
- 2026-12-15: Phase angelegt (Feedback #31, Zustimmung des Users).
- 2026-12-15: Umgesetzt in `fleetLaunch.ts` (`describeLaunch` beim Start, `undoLaunch` beim Rückruf), `refundSpyAction` in `spyActions.ts`. 7 neue Fälle in `fleetRecall.test.ts`, zwei exakte Flottenvergleiche (`fleets`, `espionage`) um `launch` ergänzt. Typecheck ✅, Unit-Tests 1720/1720 ✅, Web-Build ✅, E2E `combat.spec.ts` „zurückrufen“ (chromium) ✅.
- 2026-12-15: Veröffentlicht als `v0.98.0` (Commit 3ec0042, zusammen mit den Phasen 129–135). Vor dem Tag CI ✅ und vollständiger E2E-Lauf ✅ (chromium, mobile, iphone); Release, Pages und Deploy server ✅; `/health` meldet 0.98.0, Protokoll 53, Tick 1907.

## Offene Punkte
- Nach dem Deployment dem Spieler aus Feedback #31 Bescheid geben (User).
