# Phase 68: KI-Rücklage

> Übersicht: [plan.md](plan.md) · Stand: 🚧 in Arbeit (Spieler-Feedback live #23, Messung vom 2026-12-11)

## Ausgangslage
Die KI gibt jeden Tick fast alle Ressourcen aus. Die einzige Rücklage ist der feste Wert `reserveCredits` (5.000 Credits) im KI-Profil (`spendable` in `ai.ts`); er wächst nicht mit dem Einkommen, Titanium hat gar keine Rücklage.

Messung vom 2026-12-11 (Analyseskript außerhalb des Repos, 3 Seeds × 2.000 Ticks, 20 KI + 2 passive Spieler, Details im früheren Backlog-Eintrag, jetzt in `phases-done.md`):
- Die KI hält im Median nur 0,4–2,8 Ticks ihres Einkommens auf Vorrat. Weil der Raub höchstens `THEFT_RATE` (5 %) des ungeschützten Vorrats holt, bringt ein Raub bei der KI inkl. Aufklärung im Median 0,00 Ticks Einkommen des Diebs, bei den besten 10 % 0,05–0,26.
- Bei passiven Spielern (Vorrat 180–2.000 Ticks Einkommen) bringt jeder Raub 0,35–2,4 Ticks Einkommen. `THEFT_RATE` anzuheben würde die KI kaum treffen, sparende Spieler aber viel härter.
- Zusätzlich wächst die KI seit Phase 63 sehr stark (Backlog B „KI greift seit Phase 63 kaum noch an …“: ~1.056 Quadranten je KI nach 600 Ticks). Eine Rücklage bindet Geld, das sonst in Quadranten fließt.

## Ziel & Scope
- Die KI hält eine Rücklage von **N Ticks ihres eigenen Einkommens**, sowohl bei **Credits als auch bei Titanium**; mindestens die bisherigen 5.000 Credits.
- Die Rücklage gilt für **alle Ausgaben** der KI: Gebäude, Schiffe, Forschung, Quadranten (und Käufe am Markt, soweit sie Credits binden).
- N per Simulation bestimmen (Kandidaten 3, 5 und 10 Ticks): Ziel ist, dass Raub bei der KI im Erwartungswert spürbar lohnt, ohne die KI-Entwicklung (Punkte, Flotte, Kräfteverhältnis zu aktiven Spielern) zu verschlechtern.
- **Nicht** im Scope: Änderungen an den Raubregeln (`THEFT_RATE`, Obergrenzen je Spion), Raub nach Einkommen (Backlog-Variante 2), Hinweis in der Spionage-Ansicht (Variante 3), Notfallregel für die Rücklage.

## Entscheidungen
- **Größe:** `reserveTicks` im KI-Profil (Ticks Einkommen), Wert per Messung aus 3/5/10 (User, 2026-12-11). `reserveCredits` bleibt als Untergrenze.
- **Ressourcen:** Credits und Titanium (User, 2026-12-11). Einkommen über `getCreditsPerTick`/`getTitaniumPerTick`.
- **Kein Notfallzugriff:** Die Rücklage gilt ausnahmslos, auch nach verlorenen Kämpfen (User, 2026-12-11). Eine Notfallregel kann später folgen.
- **Version:** Minor 0.68.0, weil sich das KI-Verhalten auf dem Server ändert; Spielregeln, Protokoll und Spielstand bleiben unverändert (Protokollversion bleibt).

## Arbeitspakete
- [ ] Messgrundlage: Raub-Auswertung (Vorrat in Ticks Einkommen, Raubgewinn je Paar) als Option in `npm run simulate` aufnehmen (z. B. `--theft`), damit sie reproduzierbar im Repo liegt; Werte vor der Änderung festhalten.
- [ ] game-core: `reserveTicks` in `AiProfile`/`BASE_AI_PROFILE` (`constants.ts`); `spendable` in `ai.ts` für Credits und neu für Titanium (alle Stellen, die `e.resources.titanium` direkt als Budget nutzen: Gebäude, Schiffe, Forschung, Markt).
- [ ] Messung 3/5/10 Ticks: Raubgewinn bei KI-Zielen, Quadranten/Punkte/Flotte je KI, Angriffe und Erfolgsquote, KI-eigene Raubzüge (`AI_SPY_THEFT_MIN_VALUE_PER_QUADRANT` prüfen, weil KI-Ziele dann mehr Vorrat haben). Wert wählen, Ergebnis hier und im CHANGELOG festhalten.
- [ ] Unit-Tests: Rücklage skaliert mit dem Einkommen, Untergrenze 5.000 Credits, Titanium-Rücklage wird bei Gebäuden/Schiffen/Forschung eingehalten, KI gibt nie unter die Rücklage aus.
- [ ] Hilfe und `docs/gameplay*.md` prüfen, ob das KI-Verhalten dort beschrieben ist (`grep -n` nach Rücklage/reserve).
- [ ] Version 0.68.0, CHANGELOG, Neuigkeiten (`/release`)

## Statuslog
- 2026-12-11: Phase angelegt.

## Offene Punkte
- **Ressourcenbunker:** Die KI baut Bunker (3 % im Mix). Liegt die Rücklage im Bunker, ist sie vor Raub geschützt. Prüfen, wie viel der Rücklage ungeschützt bleibt; evtl. den Bunker-Anteil der KI anpassen.
- **Wechselwirkung mit der KI-Expansion:** Bremst die Rücklage das Quadrantenwachstum aus Backlog B messbar? Ergebnis dort eintragen.
- **Bestehende Runde:** Nach dem Deploy behält die KI ihre Ressourcen und spart dann erst an. Prüfen, ob das in der Live-Runde einen spürbaren Einbruch beim Ausbau verursacht.
