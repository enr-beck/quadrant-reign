---
name: balance-change
description: Change Quadrant Reign balancing (costs, build times, production, race bonuses, ship stats, combat/espionage factors, AI aggression) only in the topic files under packages/game-core/src/constants/, regenerate docs/gameplay*.md with npm run docs, adjust tests, and optionally compare AI behavior before/after with npm run simulate. Use when the user wants something cheaper, stronger, faster, rebalanced, or reports something as over/underpowered.
argument-hint: "<was ändern>"
---

# Balancing ändern

## Regeln
- Alle Werte stehen in den Teildateien unter `packages/game-core/src/constants/` (`general`, `races`, `buildings` inkl. Quadranten/Kapazität, `ships` inkl. Spezialschiffe, `research`, `combat-spy` inkl. Schutzregeln, `missions`, `market`, `rules` mit Späteinsteiger/Größenkorridor/Punkten, `ai`, `ai-profiles`, `limits` mit Admin/Namen/Allianzen/Wappen, `ids`); `constants.ts` sammelt sie nur per `export *`. Nur die betroffene Teildatei lesen (`grep -rn "<NAME>" packages/game-core/src/constants`). Neue Konstanten in die thematisch passende Teildatei; Abhängigkeiten zwischen Teildateien nur in eine Richtung (z. B. `general` → `buildings`/`ships`, ID-Listen in `ids.ts`), keine Zyklen. Keine Magic Numbers in Reducern, Tick-, Kampf-, Spionage-, KI- oder UI-Dateien – fehlt eine Konstante, dort anlegen und benennen.
- Das Web zeigt Werte nur an (aus game-core), es rechnet nicht selbst.

## Vorgehen
1. **Ist-Stand zeigen:** betroffene Konstanten und wo sie wirken (`grep -rn "<KONSTANTE>" packages/game-core/src`). Bei Wechselwirkungen (Rassenbonus × Forschung × Schiffswert) die effektiven Zahlen vorher/nachher kurz als Tabelle nennen.
2. **Optional vorher messen** (bei KI-, Kampf-, Spionage- oder Wirtschaftswerten sinnvoll), mit dem Simulationsarchiv (Phase 129):
   - **Vorher-Lauf zuerst im Archiv suchen** statt neu zu rechnen: `ls simulations/v<version>/`. Der Referenzlauf jeder Version heißt `…_t1500-s3-ai20-p2-special.json`. Die Simulation ist deterministisch: Gleicher Commit und gleiche Parameter ergeben dasselbe Ergebnis.
   - Fehlt ein passender Lauf, **vor der Änderung** auf dem sauberen Stand rechnen und speichern: `npm run simulate -- <parameter> --save` (bzw. `npm run simulate:reference`). Saubere Läufe landen in `simulations/v<version>/` und werden mit committet.
   - Seeds laufen parallel in Worker-Threads (`--jobs`, Standard automatisch); 10 Seeds × 1200 Ticks dauern etwa 30 s, also im Vordergrund ausführen.
3. **Ändern** in der Teildatei unter `constants/`; Kommentar an der Konstante, falls die Begründung nicht offensichtlich ist.
4. **Tests:** `npm test -w packages/game-core`. Schlagen Tests fehl, weil sie konkrete Zahlen erwarten: prüfen, ob die Erwartung die Regel oder nur den alten Wert testet; Werte aus den Konstanten ableiten statt neue Magic Numbers einzutragen. Für neue Regeln neue Tests.
5. **Doku:** Bei Änderungen an Rassen oder Schiffen `npm run docs` (aktualisiert die Tabellen in `docs/gameplay.md` und `docs/gameplay.de.md`; ein Unit-Test prüft das). Hilfe-Texte in `de.ts`/`en.ts` prüfen, falls sie Zahlen nennen (`grep` nach dem alten Wert).
6. **Browser-Tests mit betroffenen Werten finden** (die gezielte Auswahl nach Ansichten in `/verify` findet sie nicht): In `apps/web/e2e/` (rekursiv: `grep -rn … apps/web/e2e`, auch `e2e/game/` und `e2e/mobile/`) und den Test-Szenen in `apps/web/e2e/fixtures.ts` per `grep` nach den alten Werten suchen, so wie sie angezeigt werden (z. B. `150.000`), und nach Begriffen der geänderten Regel. Außerdem Tests mit Kampf-, Spionage- oder Siegchancen-Erwartungen (`Sicherer Sieg`, `Kein Sieg möglich`, `winChance`, Szenen wie `reconSession`), wenn sich Kampf- oder Spionagekraft ändert. Diese Tests lokal gezielt mitlaufen lassen (chromium, bei mobile.spec auch mobile/iphone). Die komplette Suite bleibt GitHub überlassen; ohne diese Suche fallen solche Brüche (z. B. Auftragsbelohnungen, Kampfrechner-Szenen) erst in CI auf.
7. **Optional nachher messen** mit denselben Parametern und `--save`. Mit uncommitteten Änderungen landet der Lauf in `simulations/wip/` (gitignored).
   - Vergleichen mit `npm run simulate:compare -- <vorher> wip`. `<vorher>` ist eine Datei oder `v<version>` (dann der Referenzlauf). Gezeigt werden Abweichungen ab 5 %; `--min N` ändert die Schwelle, `--all` zeigt alle Werte. Bei unterschiedlichen Parametern steht oben eine Warnung. Werte, die nur einer der Läufe hat (z. B. `progress` gegenüber Läufen vor 0.98.0), erscheinen ohne `--all` als eine Zeile je Abschnitt.
   - Punkte-Anteile (Quadranten/Einrichtungen/Schiffe/Forschung) und Vorräte in Ticks Einkommen stehen im Abschnitt „Verlauf Punkte & Vorräte“ (je Gruppe und Zeitabschnitt; KI-Rassen und Top 10 am Ende, mit `--detail 1` je Abschnitt; im JSON unter `progress`).
   - Zusammensetzung festlegen: `--ai-races collective:5,nyxari` (mit Anzahl genau so viele, Rest von `--ai` reihum), `--passive-races`/`--active-races`; Späteinsteiger mit `--late T --late-players N` (Gruppen `spät-passiv`/`spät-aktiv`, Abschnitt „Späteinsteiger ab dem Beitritt“).
   - **Erst ausprobieren, dann ändern:** Werte in Balancing-Objekten lassen sich ohne Code-Änderung testen: `npm run simulate -- <parameter> --set ai.collective.annexBudgetShare=0.5 --ab 1` (mehrere per Komma, Wurzeln siehe `SET_ROOTS` in `apps/server/src/simulateSet.ts`; `--ab 1` vergleicht auf denselben Seeds mit dem Lauf ohne Änderung). Einfache Zahlenkonstanten gehen so nicht; bei Bedarf in ein Objekt umziehen.
   - KI-Strategien vergleichen: `--strategies 1` (KI je Rasse reihum mit allen Strategien aus `AI_STRATEGIES`, Abschnitt „Strategien je KI-Rasse“ mit Ø Rang), `--strategy collective:attack` legt eine fest, `--active-strategy economy` für aktive Spieler. Für einen fairen Vergleich so viele KI wählen, dass jede Rasse jede Strategie bekommt (`--ai 60` bei 10 Rassen und 6 Strategien).
   - Nach dem Commit den Nachher-Lauf erneut mit `--save` rechnen, damit er sauber im Versionsordner liegt, und im Statuslog der Phase auf die Datei verweisen.
8. `/verify`, dann Version: Balancing betrifft den Spielstand auf dem Server → in der Regel Minor bzw. Teil einer Phase; mit dem User klären. Spieler-Text in den Neuigkeiten mit konkreten neuen Werten (`/release`).

## Hinweis
Laufende Online-Spielstände übernehmen geänderte Konstanten beim nächsten Deployment sofort. Bei starken Änderungen (z. B. Kosten halbiert) auf Folgen für bestehende Imperien hinweisen.
