# Phase 127: KI-Allianzen (Variante A: nur KI unter sich)

> Übersicht: [plan.md](plan.md) · Stand: ✅ umgesetzt 2026-12-14 (Version 0.96.0) (Backlog „Allianzen ausbauen“ → „Allianzen der KI“, User 2026-12-13)

## Ausgangslage
Seit Phase 91 können nur Menschen Allianzen bilden; `checkAllianceAction` lehnte die KI als Handelnde und als Eingeladene ab (`ALLIANCE_AI_EXCLUDED`). Schutz unter Verbündeten, Flottenumkehr und geteilte Aufklärung (Phase 124) funktionieren schon für jedes Imperium.

## Ziel & Scope
- **Regeln (Variante A):** KI-Imperien gründen und laden nur KI-Imperien ein, Menschen nur Menschen; gemischt bleibt `ALLIANCE_AI_EXCLUDED` (auch beim Annehmen geprüft). Die KI nutzt dieselben Aktionen über `validateAction`, ohne Sonderwege; „kein Beitritt bei laufendem Angriff“ (Phase 124) gilt auch für sie.
- **KI-Schritt `aiDiplomacy`** (`aiDiplomacy.ts`, in `runAiTurn` vor allen anderen Schritten), alle `AI_DIPLOMACY_INTERVAL_TICKS` (12) Ticks ab Tick `AI_ALLIANCE_MIN_TICK` (48): Einladungen beantworten (erste passende annehmen, übrige ablehnen), im Bündnis Zerfall prüfen und als Gründer einladen, sonst mit `allianceWillingness` (Profilwert je Rasse) gründen und den passendsten Partner einladen.
- **Partnerwahl:** freie KI ähnlicher Größe (Punkte, Faktor `AI_ALLIANCE_SIZE_RATIO` 1,5 zum Schnitt der Mitglieder), die ähnlichste zuerst.
- **Zerfall:** Mitglied über `AI_ALLIANCE_SPLIT_RATIO` (2) × Schnitt der übrigen → tritt aus; unter Schnitt ÷ 2 → Gründer entfernt es; zufälliger Austritt mit `AI_ALLIANCE_LEAVE_CHANCE` (1 %) je Prüfung; wer in die Spitzengruppe aufsteigt, tritt aus.
- **Balancing-Schutz:** `AI_ALLIANCE_MAX_MEMBERS` 3 (Menschen 5), höchstens `AI_ALLIANCE_MAX_SHARE` 50 % der KI verbündet oder eingeladen, die `AI_ALLIANCE_TOP_EXCLUDED` 3 punktstärksten Imperien (Menschen mitgezählt) gründen nicht und treten nicht bei.
- **Geteilte Aufklärung:** `aiFreshIntel` nimmt den jüngsten Bericht der KI oder eines Verbündeten (wie Phase 124 für Menschen); damit nutzen Angriffsentscheidung, Schätzung der Verteidigung und Wahl der Aufklärungsziele die Berichte der Allianz.
- **Namen:** aus `AI_ALLIANCE_NAME_PARTS` (Wortstamm + Endung + Bündniswort, Kunstwörter wie die KI-Imperiumsnamen aus Phase 76), Kürzel aus den Anfangsbuchstaben, über den Seeded-PRNG; belegt → mit Zählung.
- **Client:** KI-Allianzen in der Allianz-Rangliste mit „KI“ gekennzeichnet; Text von `ALLIANCE_AI_EXCLUDED` angepasst. Server: keine Systemnachricht „Verbündeter angegriffen“ in Kanälen von KI-Allianzen (liest niemand).
- **Nicht** im Scope (Backlog): gemischte Allianzen (Variante B), gemeinsames Ziel und Vergeltung (Stufen 2/3), Rassen-Affinität bei der Partnerwahl.

## Entscheidungen
- **(a) Variante A**, wie im Backlog empfohlen: messbar, kein Schutzschild für Menschen.
- **(b) Friedlich nebeneinander plus geteilte Aufklärung**, kein koordinierter Angriff gegen Menschen. Der Schutz untereinander und die geteilten Berichte machen Bündnisse spürbar; gemeinsames Ziel/Vergeltung erst nach Live-Beobachtung.
- **(c) Bündnisgröße 3:** kleine Gruppen verschieben das Balancing kaum; Menschen behalten mit 5 den Vorteil größerer Allianzen.
- **Alle Bots prüfen im selben Tick** (Tick % 12): einfach und deterministisch; eine Einladung wird spätestens beim nächsten Diplomatie-Tick beantwortet (keine Verfallszeit nötig).
- **Rassenprofile:** Grundwert 0,15; Terraner und Chitari 0,05 (live ohnehin stark, „Terraner-KI bleibt Ausreißer“), Nyxari, Kollektiv und Umbrite 0,3 (live schwach, Schutz und Aufklärung helfen ihnen).
- **Zufälliger Austritt 1 % statt 3 %:** Mit 3 % gab es je Seed 21 Austritte bei 5 Gründungen (Bündnisse hielten im Schnitt nur ~400 Ticks); mit 1 % 8,8 Austritte, davon ein Teil aus Größenunterschied.
- **Kein neues Feld im Spielstand:** Allianzen der KI sind normale `Alliance`-Einträge; Erkennung „KI-Allianz“ über die Mitglieder. Protokoll unverändert bis auf das neue Feld `ai` im Ranglisten-Eintrag (nur Client-Berechnung). Version: in die offene 0.96.0 eingearbeitet.

## Messung (`npm run simulate -- --alliances 1`)
Neue Option: jeder Seed zweimal, mit und ohne KI-Diplomatie (`runAiTurns(state, { diplomacy: false })`), Auswertung in `simulateAlliances.ts`. Durchschnitt je Seed.

| Lauf | Allianzen am Ende | verbündete KI | Punkte KI gesamt (mit / ohne) | KI verbündet / allein | aktive Spieler (mit / ohne) | Angriffe KI → Mensch | Angriffe KI → KI |
|---|---|---|---|---|---|---|---|
| 5 Seeds × 1000 Ticks, 20 KI, je 2 Spieler, Austritt 3 % | 4,0 (Ø 2,5 Mitgl.) | 9,8 von 20 | 54.953 / 55.485 | 48.207 / 61.741 | 73.520 / 73.682 | 8 / 4 | 1.138 / 910 |
| dasselbe, Austritt 1 % (übernommen) | 4,2 (Ø 2,4) | 10,0 von 20 | 53.960 / 55.485 | 41.804 / 66.115 | 74.551 / 73.682 | 5 / 4 | 1.226 / 910 |
| 3 Seeds × 1000 Ticks, 50 KI, je 2 Spieler, Austritt 1 % | 9,7 (Ø 2,6) | 25,0 von 50 | 53.302 / 54.548 | 39.322 / 67.282 | 72.737 / 71.512 | 2 / 4 | 2.699 / 2.205 |

Bewertung:
- **Menschen werden nicht benachteiligt:** Punkte der aktiven Spieler gleich oder leicht höher (+1 bis +2 %), bester Rang unverändert, Angriffe der KI auf Menschen bleiben Einzelfälle (2–5 je Seed in 1000 Ticks).
- **Die KI insgesamt wird nicht stärker** (−2 bis −3 % Punkte): Bündnisse schließen meist mittelgroße Bots; mit den geteilten Berichten greifen sie andere Bots häufiger an (+22 bis +35 % Angriffe KI → KI), was Verluste auf beiden Seiten bringt. Mehr Bewegung unter den Bots ist erwünscht (Ranglisten-Dynamik), der Schutz-Anteil von 50 % hält es begrenzt.
- „KI verbündet“ < „KI allein“ ist vor allem Auswahl: Die Spitzenreiter und Ausreißer nach oben bleiben außen vor bzw. treten aus.

## Arbeitspakete
- [x] game-core: Regeln in `checkAllianceAction`, `aiDiplomacy.ts`, `aiFreshIntel` mit Verbündeten, Profilwert `allianceWillingness`, Konstanten in `constants/ai.ts`, `runAiTurns(state, options)`, `AllianceRankingEntry.ai`
- [x] Unit-Tests `aiDiplomacy.test.ts` (Regeln, Takt, Gründen/Annehmen, Schutzgrenzen, Zerfall, Namen, geteilte Aufklärung, Determinismus), `alliances.test.ts` angepasst
- [x] Server: Option `--alliances` in `simulateCli.ts`/`simulateAlliances.ts` mit Test; keine Systemnachricht in KI-Kanälen
- [x] Web: Kennzeichnung „KI“ in der Allianz-Rangliste, Text `ALLIANCE_AI_EXCLUDED`; `render.test.tsx`
- [x] Messung mit `simulate` (oben), CHANGELOG und Neuigkeiten 0.96.0

## Statuslog
- 2026-12-14: umgesetzt. Typecheck grün, `npm test` 125 Dateien / 1613 Tests grün, Web-Build grün, Playwright `game/stats.spec.ts` (chromium) grün; Simulation siehe oben.

## Offene Punkte
- Live beobachten: Anzahl und Lebensdauer der KI-Allianzen, ob Spieler die KI-Allianzen als Bedrohung wahrnehmen, Rassen-Auswertung mit/ohne Bündnis (`season -- races`).
- Stufe 2/3 aus dem Backlog (gemeinsames Ziel, Vergeltung) und Variante B bleiben offen.
- In Einzelspielen mit wenigen Gegnern entstehen praktisch keine KI-Allianzen (die drei Spitzenreiter sind ausgeschlossen); gewollt.
