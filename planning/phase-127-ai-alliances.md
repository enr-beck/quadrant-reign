# Phase 127: KI-Allianzen (Variante A: nur KI unter sich)

> Übersicht: [plan.md](plan.md) · Stand: ✅ umgesetzt 2026-12-14, überarbeitet 2026-12-14 (einstellbare Größe; Version 0.96.0) (Backlog „Allianzen ausbauen“ → „Allianzen der KI“, User 2026-12-13)

## Ausgangslage
Seit Phase 91 können nur Menschen Allianzen bilden; `checkAllianceAction` lehnte die KI als Handelnde und als Eingeladene ab (`ALLIANCE_AI_EXCLUDED`). Schutz unter Verbündeten, Flottenumkehr und geteilte Aufklärung (Phase 124) funktionieren schon für jedes Imperium.

## Ziel & Scope
- **Regeln (Variante A):** KI-Imperien gründen und laden nur KI-Imperien ein, Menschen nur Menschen; gemischt bleibt `ALLIANCE_AI_EXCLUDED` (auch beim Annehmen geprüft). Die KI nutzt dieselben Aktionen über `validateAction`, ohne Sonderwege; „kein Beitritt bei laufendem Angriff“ (Phase 124) gilt auch für sie.
- **KI-Schritt `aiDiplomacy`** (`aiDiplomacy.ts`, in `runAiTurn` vor allen anderen Schritten), alle `AI_DIPLOMACY_INTERVAL_TICKS` (12) Ticks ab Tick `AI_ALLIANCE_MIN_TICK` (48): Einladungen beantworten (erste passende annehmen, übrige ablehnen), im Bündnis Zerfall prüfen und als Gründer einladen, sonst mit `allianceWillingness` (Profilwert je Rasse) gründen und den passendsten Partner einladen.
- **Partnerwahl:** freie KI ähnlicher Größe (Punkte, Faktor `AI_ALLIANCE_SIZE_RATIO` 1,5 zum Schnitt der Mitglieder), die ähnlichste zuerst.
- **Zerfall:** Mitglied über `AI_ALLIANCE_SPLIT_RATIO` (2) × Schnitt der übrigen → tritt aus; unter Schnitt ÷ 2 → Gründer entfernt es; zufälliger Austritt mit `AI_ALLIANCE_LEAVE_CHANCE` (1 %) je Prüfung; wer in die Spitzengruppe aufsteigt, tritt aus.
- **Balancing-Schutz:** `AI_ALLIANCE_MAX_MEMBERS` 3 (Menschen 5; seit der Überarbeitung einstellbar, siehe unten), höchstens `AI_ALLIANCE_MAX_SHARE_PERCENT` 50 % der KI verbündet oder eingeladen (ebenfalls einstellbar, siehe unten), die `AI_ALLIANCE_TOP_EXCLUDED` 3 punktstärksten Imperien (Menschen mitgezählt) gründen nicht und treten nicht bei.
- **Geteilte Aufklärung:** `aiFreshIntel` nimmt den jüngsten Bericht der KI oder eines Verbündeten (wie Phase 124 für Menschen); damit nutzen Angriffsentscheidung, Schätzung der Verteidigung und Wahl der Aufklärungsziele die Berichte der Allianz.
- **Namen:** aus `AI_ALLIANCE_NAME_PARTS` (Wortstamm + Endung + Bündniswort, Kunstwörter wie die KI-Imperiumsnamen aus Phase 76), Kürzel aus den Anfangsbuchstaben, über den Seeded-PRNG; belegt → mit Zählung.
- **Client:** KI-Allianzen in der Allianz-Rangliste mit „KI“ gekennzeichnet; Text von `ALLIANCE_AI_EXCLUDED` angepasst. Server: keine Systemnachricht „Verbündeter angegriffen“ in Kanälen von KI-Allianzen (liest niemand).
- **Überarbeitung (User, 2026-12-14): Höchstgröße einstellbar ohne Code-Änderung**, damit sie später z. B. auf 5 steigen kann:
  - game-core: optionales Feld `GameState.rules?: { aiAllianceMaxMembers?: number }` (Typ `GameRules`); `aiAllianceMaxMembers(state)` liefert den Wert, ohne Feld `AI_ALLIANCE_MAX_MEMBERS` (3), begrenzt auf `AI_ALLIANCE_MAX_MEMBERS_MIN` (2) bis `AI_ALLIANCE_MAX_MEMBERS_MAX` (= `ALLIANCE_MAX_MEMBERS`, 5); gesetzt über `withRules(state, rules)` (ohne Mutation). Genutzt in `aiDiplomacy` (Einladen, Annehmen) und in `checkAllianceAction` für handelnde KI (`AllianceRuleContext.aiMaxMembers`, aus `contextFromState`); Menschen bleiben bei `ALLIANCE_MAX_MEMBERS`.
  - Server: Einstellung `aiAllianceMaxMembers` (`SERVER_SETTING_KEYS`, `SETTING_RANGES` 2–5, Umgebungsvariable `AI_ALLIANCE_MAX_MEMBERS`, Standard die Konstante). `GameRoom.setAiAllianceMaxMembers` schreibt sie beim Start von `createServer`, bei einer neuen Season (`startNewSeason`, auch die automatische) und bei jeder Admin-Änderung (`settings.onChange` → `ctx.changed()`, also gespeichert) in den Spielstand; eine beendete Season bleibt unverändert.
  - Web: Admin → Server zeigt die Einstellung über die vorhandene generische Liste; nur Beschriftung und Erklärung neu (DE/EN).
  - Simulation: `--ai-alliance-size N` (Bindestrich-Optionen werden zu camelCase).
- **Zweite Überarbeitung (User, 2026-12-14): Höchstanteil verbündeter KI einstellbar** (bisher fest 50 %):
  - game-core: `AI_ALLIANCE_MAX_SHARE` (0,5) wird `AI_ALLIANCE_MAX_SHARE_PERCENT` (50) mit Grenzen `_MIN` 0 und `_MAX` 100; `GameState.rules.aiAllianceMaxShare` in Prozent (ganze Zahl wie alle Admin-Einstellungen); `aiAllianceMaxShare(state)` liefert den Bruchteil, `DiplomacyView.maxShare` nutzt ihn für Gründen und Einladen. 0 % = keine neuen KI-Allianzen.
  - Server: Einstellung `aiAllianceMaxShare` (Umgebungsvariable `AI_ALLIANCE_MAX_SHARE`, 0–100). `GameRoom.setAiAllianceMaxMembers` wird allgemein zu `GameRoom.setRules(rules)`; `rulesFromSettings()` in `server.ts` sammelt alle Regel-Einstellungen (Start, neue Season, Admin-Änderung). Weitere Regel-Einstellungen brauchen damit nur Schlüssel, Bereich, Feld in `GameRules` und einen Eintrag dort.
  - Web: Beschriftung und Erklärung DE/EN; Hilfetext der Größe sagt jetzt „Allianzen von Spielern“ statt „von Menschen“ (EN „player alliances“), damit es nicht nach den Terranern klingt.
  - Simulation: `--ai-alliance-share N` (0 ist gültig; ohne Angabe die Vorgabe).
- **Nicht** im Scope (Backlog): gemischte Allianzen (Variante B), gemeinsames Ziel und Vergeltung (Stufen 2/3), Rassen-Affinität bei der Partnerwahl.

## Entscheidungen
- **(a) Variante A**, wie im Backlog empfohlen: messbar, kein Schutzschild für Menschen.
- **(b) Friedlich nebeneinander plus geteilte Aufklärung**, kein koordinierter Angriff gegen Menschen. Der Schutz untereinander und die geteilten Berichte machen Bündnisse spürbar; gemeinsames Ziel/Vergeltung erst nach Live-Beobachtung.
- **(c) Bündnisgröße 3:** kleine Gruppen verschieben das Balancing kaum; Menschen behalten mit 5 den Vorteil größerer Allianzen.
- **Alle Bots prüfen im selben Tick** (Tick % 12): einfach und deterministisch; eine Einladung wird spätestens beim nächsten Diplomatie-Tick beantwortet (keine Verfallszeit nötig).
- **Rassenprofile:** Grundwert 0,15; Terraner und Chitari 0,05 (live ohnehin stark, „Terraner-KI bleibt Ausreißer“), Nyxari, Kollektiv und Umbrite 0,3 (live schwach, Schutz und Aufklärung helfen ihnen).
- **Zufälliger Austritt 1 % statt 3 %:** Mit 3 % gab es je Seed 21 Austritte bei 5 Gründungen (Bündnisse hielten im Schnitt nur ~400 Ticks); mit 1 % 8,8 Austritte, davon ein Teil aus Größenunterschied.
- **Regel-Einstellung im Spielstand statt Server-Laufzeitwert** (Überarbeitung): Die KI läuft in game-core und muss den Wert deterministisch aus dem Stand lesen; so ist er im Spielstand nachvollziehbar und Simulationen/Tests setzen ihn ohne Server. Anders als `seasonVictoryShare` (nur im Room) gehört er deshalb in `GameState`. Nur optionales Feld → keine neue Spielstand-Version (wie `alliances`, `allianceExits`); keine neue Protokollversion (nur ein weiterer Schlüssel der Admin-Einstellungen); nicht in der Spielersicht (Menschen können KI ohnehin nicht einladen, die Prüfung im Client braucht ihn nicht).
- **Verkleinern entfernt niemanden:** bestehende Mitglieder bleiben, es werden nur keine Einladungen über der neuen Grenze verschickt oder angenommen (offene Einladungen scheitern beim Annehmen mit `ALLIANCE_FULL`).
- **Beim Start nicht sofort speichern:** Der Wert wird bei jedem Start erneut gesetzt und mit dem nächsten Tick gespeichert (ein Speichern beim Start hätte die Speicherzähler bestehender Servertests verschoben, ohne Nutzen).
- **Kein neues Feld im Spielstand für Allianzen:** Allianzen der KI sind normale `Alliance`-Einträge; Erkennung „KI-Allianz“ über die Mitglieder. Protokoll unverändert bis auf das neue Feld `ai` im Ranglisten-Eintrag (nur Client-Berechnung). Version: in die offene 0.96.0 eingearbeitet.

## Messung (`npm run simulate -- --alliances 1`)
Neue Option: jeder Seed zweimal, mit und ohne KI-Diplomatie (`runAiTurns(state, { diplomacy: false })`), Auswertung in `simulateAlliances.ts`. Durchschnitt je Seed.

| Lauf | Allianzen am Ende | verbündete KI | Punkte KI gesamt (mit / ohne) | KI verbündet / allein | aktive Spieler (mit / ohne) | Angriffe KI → Mensch | Angriffe KI → KI |
|---|---|---|---|---|---|---|---|
| 5 Seeds × 1000 Ticks, 20 KI, je 2 Spieler, Austritt 3 % | 4,0 (Ø 2,5 Mitgl.) | 9,8 von 20 | 54.953 / 55.485 | 48.207 / 61.741 | 73.520 / 73.682 | 8 / 4 | 1.138 / 910 |
| dasselbe, Austritt 1 % (übernommen) | 4,2 (Ø 2,4) | 10,0 von 20 | 53.960 / 55.485 | 41.804 / 66.115 | 74.551 / 73.682 | 5 / 4 | 1.226 / 910 |
| 3 Seeds × 1000 Ticks, 50 KI, je 2 Spieler, Austritt 1 % | 9,7 (Ø 2,6) | 25,0 von 50 | 53.302 / 54.548 | 39.322 / 67.282 | 72.737 / 71.512 | 2 / 4 | 2.699 / 2.205 |

**Überarbeitung: Größe 3 gegen 5** (`npm run simulate -- --ticks 1000 --seeds 5 --ai 20 --players 2 --alliances 1 [--ai-alliance-size 5]`, Stand 2026-12-14 nach den Überarbeitungen von 124–126; deshalb weicht die Zeile mit 3 leicht von der früheren Messung ab):

| Größe | Allianzen am Ende | verbündete KI | gegründet / ausgetreten | Punkte KI gesamt (mit / ohne) | KI verbündet / allein | aktive Spieler (mit / ohne) | Angriffe KI → Mensch (mit / ohne) | Angriffe KI → KI (mit / ohne) |
|---|---|---|---|---|---|---|---|---|
| 3 (Vorgabe) | 4,2 (Ø 2,4 Mitgl.) | 10,0 von 20 | 5,2 / 9,8 | 55.340 / 55.485 | 42.600 / 68.079 | 73.017 / 73.682 | 7 / 4 | 1.140 / 910 |
| 5 | 3,4 (Ø 2,8 Mitgl.) | 9,6 von 20 | 3,8 / 11,6 | 54.378 / 55.485 | 44.679 / 63.665 | 74.123 / 73.682 | 13 / 4 | 1.182 / 910 |

Bewertung 3 gegen 5:
- **Der 50-%-Anteil begrenzt, nicht die Größe:** Mit 5 entstehen weniger, etwas größere Bündnisse (Ø 2,8 statt 2,4 Mitglieder); verbündet sind gleich viele Bots (~10 von 20). Volle Fünfer-Bündnisse sind selten, weil Partner ähnlich groß sein müssen und der Zerfall (11,6 Austritte je Seed) sie wieder auflöst.
- **KI insgesamt nicht stärker** (−2 % zu ohne Diplomatie, wie mit 3), Spieler unverändert (+0,6 % zu ohne, bester Rang gleich).
- **Angriffe der KI auf Menschen** steigen von 7 auf 13 je Seed in 1000 Ticks (ohne Diplomatie 4) – absolut weiterhin selten, aber der deutlichste Effekt; bei einer Erhöhung live beobachten. Eine Erhöhung auf 5 ist damit vertretbar, bringt aber wenig zusätzliche Wirkung, solange `AI_ALLIANCE_MAX_SHARE` bei 50 % bleibt.

**Zweite Überarbeitung: Höchstanteil 30 / 50 / 70 %** (`npm run simulate -- --ticks 1000 --seeds 5 --ai 20 --players 2 --alliances 1 --ai-alliance-share N`, Größe 3; ohne Diplomatie in allen Läufen gleich: KI gesamt 55.485, aktive Spieler 73.682, Angriffe KI → Mensch 4, KI → KI 910, bester Rang 3):

| Anteil | Allianzen am Ende | verbündete KI | gegründet / ausgetreten | Punkte KI gesamt | KI verbündet / allein | aktive Spieler | bester Rang aktiver Spieler | Angriffe KI → Mensch | Angriffe KI → KI |
|---|---|---|---|---|---|---|---|---|---|
| 30 % | 2,2 (Ø 2,5 Mitgl.) | 5,6 von 20 | 2,8 / 5,2 | 54.911 (−1,0 %) | 39.345 / 60.963 | 73.975 (+0,4 %) | 3 | 6 | 1.050 (+15 %) |
| 50 % (Vorgabe) | 4,2 (Ø 2,4) | 10,0 von 20 | 5,2 / 9,8 | 55.340 (−0,3 %) | 42.600 / 68.079 | 73.017 (−0,9 %) | 3 | 7 | 1.140 (+25 %) |
| 70 % | 5,4 (Ø 2,6) | 14,0 von 20 | 5,6 / 12,6 | 52.982 (−4,5 %) | 42.596 / 77.214 | 74.806 (+1,5 %) | 4 | 8 | 1.279 (+41 %) |

Bewertung 30 / 50 / 70 %:
- **Der Anteil wirkt wie erwartet als Obergrenze:** verbündet sind 5,6 / 10 / 14 von 20 Bots, die Grenze wird jeweils ausgeschöpft.
- **Mehr Bündnisse machen die KI insgesamt nicht stärker, sondern schwächer** (−1 / −0,3 / −4,5 % Punkte): Verbündete Bots greifen mit geteilter Aufklärung vor allem andere Bots an (+15 / +25 / +41 % Angriffe KI → KI). Die wenigen freien Bots profitieren davon (KI allein 61k / 68k / 77k Punkte).
- **Für Spieler kaum Unterschied:** Punkte −0,9 bis +1,5 %, Angriffe der KI auf Menschen 6 / 7 / 8 je Seed in 1000 Ticks (ohne Diplomatie 4). Bei 70 % rutscht der beste aktive Spieler im Schnitt von Rang 3 auf 4, weil die freien Bots stärker werden.
- **Empfehlung: 50 % beibehalten.** 30 % ist eine ruhigere Variante mit wenigen Bündnissen; 70 % bringt mehr Bewegung unter den Bots, stärkt aber die Einzelgänger an der Spitze. Die Spannweite ist klein (5 Seeds), Unterschiede von 1–2 % sind Rauschen.

Bewertung (erste Messung):
- **Menschen werden nicht benachteiligt:** Punkte der aktiven Spieler gleich oder leicht höher (+1 bis +2 %), bester Rang unverändert, Angriffe der KI auf Menschen bleiben Einzelfälle (2–5 je Seed in 1000 Ticks).
- **Die KI insgesamt wird nicht stärker** (−2 bis −3 % Punkte): Bündnisse schließen meist mittelgroße Bots; mit den geteilten Berichten greifen sie andere Bots häufiger an (+22 bis +35 % Angriffe KI → KI), was Verluste auf beiden Seiten bringt. Mehr Bewegung unter den Bots ist erwünscht (Ranglisten-Dynamik), der Schutz-Anteil von 50 % hält es begrenzt.
- „KI verbündet“ < „KI allein“ ist vor allem Auswahl: Die Spitzenreiter und Ausreißer nach oben bleiben außen vor bzw. treten aus.

## Arbeitspakete
- [x] game-core: Regeln in `checkAllianceAction`, `aiDiplomacy.ts`, `aiFreshIntel` mit Verbündeten, Profilwert `allianceWillingness`, Konstanten in `constants/ai.ts`, `runAiTurns(state, options)`, `AllianceRankingEntry.ai`
- [x] Unit-Tests `aiDiplomacy.test.ts` (Regeln, Takt, Gründen/Annehmen, Schutzgrenzen, Zerfall, Namen, geteilte Aufklärung, Determinismus), `alliances.test.ts` angepasst
- [x] Server: Option `--alliances` in `simulateCli.ts`/`simulateAlliances.ts` mit Test; keine Systemnachricht in KI-Kanälen
- [x] Web: Kennzeichnung „KI“ in der Allianz-Rangliste, Text `ALLIANCE_AI_EXCLUDED`; `render.test.tsx`
- [x] Messung mit `simulate` (oben), CHANGELOG und Neuigkeiten 0.96.0
- [x] Überarbeitung: `GameState.rules`, `aiAllianceMaxMembers`/`withRules`, Grenzen-Konstanten, Nutzung in `aiDiplomacy` und `checkAllianceAction`; Tests in `aiDiplomacy.test.ts` (Vorgabe, Größe 5, Verkleinern, Determinismus)
- [x] Überarbeitung: Servereinstellung `aiAllianceMaxMembers` (config, Room, Start/neue Season/Admin-Änderung), Test in `admin.test.ts`; README
- [x] Überarbeitung: Admin-Texte DE/EN, Prüfung im Browser-Test `admin.spec.ts` (keine neue Darstellung nötig)
- [x] Zweite Überarbeitung: Höchstanteil `aiAllianceMaxShare` in game-core (Tests: Vorgabe, 0/25/100 %, Verkleinern, Determinismus), Server (`setRules`, Test in `admin.test.ts`), Admin-Texte, `admin.spec.ts`, `--ai-alliance-share`, README, CHANGELOG 0.96.0
- [x] Messung der Anteile 30 / 50 / 70 % mit `--ai-alliance-share` (User, 2026-12-14; oben)
- [x] Überarbeitung: `--ai-alliance-size` in `simulateCli.ts` mit Test, Messung 3 gegen 5, CHANGELOG 0.96.0 (Neuigkeiten unverändert: für Spieler nicht sichtbar)

## Statuslog
- 2026-12-14: umgesetzt. Typecheck grün, `npm test` 125 Dateien / 1613 Tests grün, Web-Build grün, Playwright `game/stats.spec.ts` (chromium) grün; Simulation siehe oben.
- 2026-12-14: Überarbeitung „Höchstgröße einstellbar“ (GameState.rules, Servereinstellung aiAllianceMaxMembers, Admin-Texte, --ai-alliance-size, Messung 3 gegen 5). Typecheck grün, npm test 125 Dateien / 1641 Tests grün, Web-Build grün, Playwright admin.spec.ts „Server-Einstellungen“ (chromium) grün.
- 2026-12-14: Zweite Überarbeitung „Höchstanteil einstellbar“. Typecheck grün, npm test 125 Dateien / 1644 Tests grün, Web-Build grün, Playwright admin.spec.ts „Server-Einstellungen“ (chromium) grün.
- 2026-12-14: veröffentlicht als v0.96.0 (Commit 6c750cf; E2E 49362353819 vollständig grün mit chromium, mobile, iphone; Release, Pages und Deploy server grün; `/health` meldet 0.96.0, Protokoll 51).

## Offene Punkte
- Live beobachten: Anzahl und Lebensdauer der KI-Allianzen, ob Spieler die KI-Allianzen als Bedrohung wahrnehmen, Rassen-Auswertung mit/ohne Bündnis (`season -- races`).
- Stufe 2/3 aus dem Backlog (gemeinsames Ziel, Vergeltung) und Variante B bleiben offen.
- In Einzelspielen mit wenigen Gegnern entstehen praktisch keine KI-Allianzen (die drei Spitzenreiter sind ausgeschlossen); gewollt.
