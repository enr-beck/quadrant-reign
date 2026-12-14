# Phase 132: simulate – Was-wäre-wenn mit `--set` und A/B auf denselben Seeds

> Übersicht: [plan.md](plan.md) · Stand: ✅ umgesetzt 2026-12-14 (Version 0.98.0) (Erweiterung 4 von 5 für `npm run simulate`)

## Ausgangslage
- Wer eine Balancing-Frage prüfen will („was, wenn das Kollektiv weniger annektiert?“), muss den Wert in `packages/game-core/src/constants/` ändern, simulieren und die Änderung wieder zurücknehmen.
- `simulateSpecial.ts` zeigt bereits, wie man `AI_PROFILES`/`SHIPS` für einen Lauf ersetzt und danach wiederherstellt. Einfache Zahlenkonstanten (`export const X = 3`) sind schreibgeschützte ES-Exporte und lassen sich so nicht ändern.

## Ziel & Scope
- `--set pfad=wert[,pfad=wert…]` (auch mehrfach): ändert Zahlen bzw. Wahrheitswerte in den Balancing-Objekten nur für den Lauf. Wurzeln: `ai` (AI_PROFILES), `aiSpy`, `ships`, `buildings`, `startBuildings`, `races`, `research`, `researchTiers`, `researchSlots`, `spyFactors`, `siegeLoss`, `combatTiers`, `marketStart` (Liste `SET_ROOTS` in `simulateSet.ts`).
- Schutz vor Tippfehlern: Der Pfad muss existieren und der Wert denselben Typ haben wie bisher; sonst Abbruch mit den Schlüsseln unter dem längsten gültigen Teilpfad und den drei ähnlichsten Pfaden.
- `--ab 1`: dieselben Seeds zusätzlich ohne `--set`; Ausgabe des geänderten Laufs plus Vergleich wie `simulate:compare` (Abweichungen ab 5 %). Die Basis steht in der Zusammenfassung unter `ab`.
- **Nicht** im Scope: einfache Zahlenkonstanten (Variante c: ziehen erst bei Bedarf in ein Objekt um, z. B. die Punktegewichtung für „Schiffspunkte dominieren die Rangliste“); Strategien je Rasse (Erweiterung 5, eigene Phase).

## Entscheidungen (mit dem User, 2026-12-14)
- **Umfang:** Variante (c): jetzt alle Werte in Objekten, Konstanten später nach Bedarf.
- **A/B:** nur mit `--ab 1` (ohne nur der geänderte Lauf); `--ab` ohne `--set` ist ein Fehler.
- **Archiv:** im Dateinamen letzter Pfadteil und Wert (`…-set-annexBudgetShare0.5-ab`), vollständig in `meta.options.set` und `summary.setup.set`; `compare` warnt bei abweichendem `set`.
- **Setzen per Kopie entlang des Pfads:** Der Eintrag unter der Wurzel (z. B. `AI_PROFILES.collective`) wird durch eine Kopie ersetzt und danach wiederhergestellt, auch bei Fehlern im Lauf. Geteilte Unterobjekte anderer Einträge bleiben so unberührt. `--set` liegt außen um `withSpecialSetup`, damit beide zusammen funktionieren. In Worker-Threads setzt jeder Worker selbst (Optionen werden mitgegeben).
- **Einschränkung:** Werte, die game-core beim Laden aus den Objekten vorberechnet, folgen einer Änderung nicht. Bisher ist keiner bekannt; fällt einer auf, hier notieren.
- **Version:** in die offene Version 0.98.0 eingearbeitet (mit Phase 129–131).

## Arbeitspakete
- [x] `simulateSet.ts`: `SET_ROOTS`, `parseSetList` (Prüfung, Vorschläge), `withSettings`, `setNamePart`
- [x] `simulateCli.ts`: Optionen `set`/`ab`, `runSimulation` mit `withSettings`, Läufe als `RunBundle` (nacheinander und parallel), A/B-Ausgabe
- [x] `simulateArchive.ts`: `compareSummaryLines` aus `compareRuns` herausgelöst; Dateiname
- [x] `simulateReport.ts`: `summary.ab`, `setup.set`, Hinweis im Kopf der Ausgabe
- [x] Tests in `simulate.test.ts` und `simulateArchive.test.ts`; Skill `balance-change` ergänzt
- [x] CHANGELOG-Eintrag in 0.98.0 (mit Phase 129–131)

## Statuslog
- 2026-12-14: Phase angelegt; Fragen zu Erweiterung 4 mit dem User geklärt.
- 2026-12-14: Umgesetzt. Typecheck grün, Unit-Tests 1676/1676 (128 Dateien). Lauf mit Referenzparametern gegen den Lauf aus Phase 130: alle Werte identisch. Probe `--ticks 300 --seeds 2 --ai 6 --set ai.collective.annexBudgetShare=0.9 --ab 1` gibt den Vergleich wie erwartet aus.
- 2026-12-14: Release vorbereitet: Version 0.98.0 (Phasen 129–133), CHANGELOG und Neuigkeiten, Screenshots unverändert; news.test.ts grün.

## Offene Punkte
- Erweiterung 5 (mehrere Strategien je Rasse) als eigene Phase planen.
- Bei Bedarf: Punktegewichtung (`SCORE_*` in `constants/rules.ts`) in ein Objekt umziehen, damit „Schiffspunkte dominieren die Rangliste“ per `--set` prüfbar wird.
