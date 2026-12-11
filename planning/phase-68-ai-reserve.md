# Phase 68: KI-Rücklage

> Übersicht: [plan.md](plan.md) · Stand: ✅ abgeschlossen, 0.68.0 (Spieler-Feedback live #23, Messung vom 2026-12-11)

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
- **Wert:** `reserveTicks: 10` nach der Messung unten (2026-12-11).
- **Version:** Minor 0.68.0, weil sich das KI-Verhalten auf dem Server ändert; Spielregeln, Protokoll und Spielstand bleiben unverändert (Protokollversion bleibt).

## Arbeitspakete
- [x] Messgrundlage: Raub-Auswertung (Vorrat in Ticks Einkommen, Raubgewinn je Paar) als Option in `npm run simulate` aufnehmen (z. B. `--theft`), damit sie reproduzierbar im Repo liegt; Werte vor der Änderung festhalten.
- [x] game-core: `reserveTicks` in `AiProfile`/`BASE_AI_PROFILE` (`constants.ts`); `spendable` in `ai.ts` für Credits und neu für Titanium (alle Stellen, die `e.resources.titanium` direkt als Budget nutzen: Gebäude, Schiffe, Forschung, Markt).
- [x] Messung 3/5/10 Ticks: Raubgewinn bei KI-Zielen, Quadranten/Punkte/Flotte je KI, Angriffe und Erfolgsquote, KI-eigene Raubzüge (`AI_SPY_THEFT_MIN_VALUE_PER_QUADRANT` prüfen, weil KI-Ziele dann mehr Vorrat haben). Wert wählen, Ergebnis hier und im CHANGELOG festhalten.
- [x] Unit-Tests: Rücklage skaliert mit dem Einkommen, Untergrenze 5.000 Credits, Titanium-Rücklage wird bei Gebäuden/Schiffen/Forschung eingehalten, KI gibt nie unter die Rücklage aus.
- [x] Hilfe und `docs/gameplay*.md` prüfen (nichts beschrieben, keine Änderung), ob das KI-Verhalten dort beschrieben ist (`grep -n` nach Rücklage/reserve).
- [x] Version 0.68.0, CHANGELOG, Neuigkeiten

## Messung (2026-12-11)
`npm run simulate -- --ticks 2000 --seeds 3 --theft 50 --bucket 500` (20 KI, je 2 passive/aktive Spieler; aktive Spieler nutzen das KI-Profil und halten deshalb dieselbe Rücklage). Vorrat = ungeschützter Vorrat in Ticks eigenen Einkommens, Beute = Raub eines KI-Diebs mit allen Spionageschiffen in Ticks seines Einkommens (ohne Aufklärungskosten), je Median / 90. Perzentil.

| Rücklage | KI-Vorrat | Beute bei KI | im Bunker | Quadr. KI | Punkte KI | Raub KI→KI | Angriffe KI→KI | Raub KI→aktiv |
|---|---|---|---|---|---|---|---|---|
| vorher (5.000 Cr) | 1,3 / 5,3 | 0,05 / 0,43 | 58 % | 6.296 | 218.043 | 350 | 10.781 (70 %) | 70 |
| 3 Ticks | 3,2 / 5,9 | 0,17 / 0,44 | 31 % | 10.543 | 366.786 | 1.202 | 10.959 (79 %) | 23 |
| 5 Ticks | 5,2 / 7,1 | 0,27 / 0,63 | 19 % | 11.924 | 280.508 | 1.096 | 10.704 (82 %) | 28 |
| **10 Ticks** | 10,2 / 23,7 | **0,50 / 1,20** | 10 % | 11.595 | 266.838 | 6.721 | 9.813 (84 %) | 58 |

Zum Vergleich passive Spieler: Vorrat ~1.030 Ticks, Beute 0,28 / 2,05 (vorher 0,84 / 2,64; die Beute in Ticks des Diebs sinkt, weil die KI mit Rücklage mehr Einkommen hat und die Obergrenze je Spion greift).

Bewertung:
- Mit 10 Ticks bringt ein Raub bei der KI im Median 0,5 Ticks Einkommen (10× vorher), mehr als bei passiven Spielern. 3 und 5 Ticks bleiben unter bzw. auf dem Niveau passiver Spieler.
- Die KI-Entwicklung verschlechtert sich nicht: Quadranten +84 %, Punkte +22 % gegenüber vorher. Vermutete Ursache: Mit Titanium-Rücklage kauft die KI seltener teures Titanium nach (nicht einzeln gemessen). Punkte bei 10 Ticks ~5 % unter 5 Ticks, bei 3 Seeds im Rauschen.
- Die KI-Ziele sind jetzt raubwürdig: Raub KI→KI ×19 (350 → 6.721), dafür weniger Aufklärung (17.765 → 13.129) und Sabotage (2.840 → 1.947). `AI_SPY_THEFT_MIN_VALUE_PER_QUADRANT` bleibt unverändert; Raub bei aktiven Spielern liegt wieder auf dem alten Niveau (70 → 58).
- Ressourcenbunker: Der geschützte Anteil sinkt von 58 % auf 10 %; die Rücklage liegt also größtenteils ungeschützt, wie beabsichtigt. Bunker-Anteil im KI-Mix unverändert.

## Statuslog
- 2026-12-11: Phase angelegt.
- 2026-12-11: `--theft N` in `npm run simulate`; `aiReserve()` (Credits und Titanium, `reserveTicks` im Profil) gilt für Gebäude, Schiffe, Forschung, Quadranten und Markt (Kaufbudget, Verkaufsmenge). Messung 3/5/10 → 10 Ticks. Typecheck grün, game-core 686/686, Simulations-Tests 4/4.

## Offene Punkte
- ~~Ressourcenbunker~~: geprüft, nur noch 10 % des KI-Vorrats im Bunker (siehe Messung); keine Anpassung nötig.
- **Wechselwirkung mit der KI-Expansion:** Die Rücklage bremst das Wachstum nicht, sie verstärkt es (6.296 → 11.595 Quadranten nach 2.000 Ticks). Für Backlog B („KI greift seit Phase 63 kaum noch an …“) bleibt das Wachstum ein eigenes Thema; Ursache (Titanium-Nachkauf?) dort prüfen.
- **Bestehende Runde:** Nach dem Deploy behält die KI ihre Ressourcen und spart dann erst an. Prüfen, ob das in der Live-Runde einen spürbaren Einbruch beim Ausbau verursacht.
