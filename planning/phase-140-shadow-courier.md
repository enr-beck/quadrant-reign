# Phase 140: Schattenkurier – Beute je Kurier und KI-Einsatz

> Übersicht: [plan.md](plan.md) · Stand: ✅ umgesetzt 2026-12-16 (Version 0.102.0; Backlog B „Schwache KI-Rassen“ und „Beobachten: Nexium und Spezialschiffe“, Live-Auswertung 2026-12-15)

## Ausgangslage
Der Schattenkurier (`nyxariShadowCourier`, Spezialschiff der Nyxari, Phase 92) ist ein Spionageschiff mit Spionageangriff 20 und Spionageabwehr 0, zu den Kosten aller Spezialschiffe (2.000 Cr, 500 Ti, 300 Nexium, 40 Ticks, Kapazität 5, 1 je 50 Quadranten). Fliegt beim Diebstahl **mindestens ein** Kurier mit, umgeht der Raub `SHADOW_COURIER_BUNKER_BYPASS` = 50 % der Ressourcenbunker des Ziels (`getBunkerBypass`, `specialShips.ts`). Jeder weitere Kurier bringt nichts und teilt nur anteilig die Spionageverluste (`distributeSpyLosses`: Misserfolg 30 %, Erfolg 5 % der Mission).

Die KI verschärft das: `aiSpy` (`ai.ts`) schickt bei **jeder** Spionagemission alle Kuriere mit, auch bei Aufklärung und Sabotage (der Kommentar sagt „bei jedem Raub“). Live (Tick 1941) haben vier von fünf Nyxari-KIs nur 1–3 Kuriere, eine 82. Die anderen Rassen haben 100–225 Spezialschiffe je KI.

## Ziel & Scope
- **Beute je Kurier** (ersetzt die Bunker-Umgehung, siehe Entscheidungen): neue Fähigkeit `theftBoost` mit `bonusPerShip` und `maxBonus`; die Beute eines Diebstahls (Anteil und Obergrenzen je Spion) wächst um 20 % je Kurier, höchstens +200 % (`SHADOW_COURIER_THEFT_BONUS_PER_SHIP`/`_MAX` in `constants/ships.ts`). Berichte zeigen den Zuschlag (`SpyReport.theftBonus`); alte Berichte mit `bunkerBypass` bleiben lesbar.
- **Schatten entkommen (C):** Bei erfolgreichen Spionagemissionen gehen Kuriere nicht verloren. Die Verluste fallen dann nur auf die übrigen Spione der Mission; gescheiterte Missionen verteilen die Verluste wie bisher anteilig auch auf die Kuriere.
- **KI:** `aiSpy` schickt Kuriere nur bei Diebstahl mit und nur so viele, wie für den vollen Zuschlag nötig sind (`getTheftBonusShipsNeeded`, höchstens vorhandene).
- Startwerte per `npm run simulate -- --special 1` (Nyxari wirksam gegen neutral) und Vorher/Nachher-Vergleich festlegen.
- Texte: Fähigkeit (Schiffsansicht, Anleitung per `npm run docs`), Spionagebericht und Spionagerechner zeigen den Beutezuschlag.
- **Nicht** im Scope: Sylphen-Angriffsschwelle sowie mehr Verteidigung für Nyxari und Umbriten (Rest von „Schwache KI-Rassen“, erst nach der Live-Prüfung von Phase 139 ab 2026-12-17 entscheiden); Laderaum je Kurier (Variante B, verworfen); Bunker-Umgehung (entfällt).

## Entscheidungen
- **A + C** (User, 2026-12-16): Wirkung je Kurier mit Obergrenze, damit sich mehrere lohnen; Kuriere entkommen den Verlusten, damit die KI (und Spieler) genug davon aufbauen können.
- **Beute statt Bunker-Umgehung** (User, 2026-12-16, nach der Messung): Die Bunker-Umgehung je Kurier wirkte kaum (selbst 100 % Umgehung ≈ +6 % Punkte), doppelte Beute dagegen +22 %. Der Kurier erhöht deshalb die Beute je Kurier; Verlustfreiheit bei Erfolg und KI-Einsatz bleiben.
- **Stärke +20 % je Kurier, höchstens +200 %** (User, 2026-12-16): Beute bis zum Dreifachen ab 10 Kurieren; gilt auch für Nyxari-Spieler.
- **Verlustfrei nur bei Erfolg** (User, 2026-12-16): gescheiterte Missionen kosten weiter anteilig Kuriere, etwas Risiko bleibt.
- **Nur der Schattenkurier** (User, 2026-12-16), die übrigen Punkte aus „Schwache KI-Rassen“ später.
- **Version:** nächste Minor-Version 0.102.0 (0.101.0 ist getaggt), weil sich Spielregeln und KI auf dem Server ändern. Spielstand und Protokoll bleiben unverändert (nur Konstanten und Logik); Berichte mit `bunkerBypass` bleiben lesbar. Protokollversion bleibt.

## Arbeitspakete
- [x] Messen vorher: `npm run simulate -- --ticks 1940 --seeds 6 --special 1` (Nyxari-Wirkung, Kurier bei Diebstählen, Ø Beute) sichern
- [x] game-core: Fähigkeit `theftBoost` mit `bonusPerShip`/`maxBonus` (`types.ts`, `constants/ships.ts`), `getTheftBonus(sent)` zählt Kuriere, `getTheftFromExposed` mit Zuschlag; `getExposedResources` ohne Umgehung
- [x] game-core: Spionageverluste bei Erfolg ohne Kuriere (`espionage.ts`, Verteilung der Verluste)
- [x] game-core: `aiSpy` schickt Kuriere nur bei Diebstahl, so viele wie für `maxBonus` nötig; Spionagerechner mit Zuschlag und verlustfreien Kurieren
- [x] Unit-Tests (`test/shadowCourier.test.ts`, `specialShips.test.ts`, `spyCalculator.test.ts`): Umgehung je Kurier und Obergrenze; Verluste bei Erfolg ohne Kuriere, bei Misserfolg anteilig; KI schickt Kuriere nur bei Raub und in passender Zahl; bestehende Tests der Phase 92/93 anpassen
- [x] Simulation: Startwerte festlegen (Ziel: Nyxari-Kurier in der Größenordnung der übrigen Spezialschiffe, Nyxari nicht über den Rassenschnitt)
- [x] Web: Fähigkeitstext und ggf. Berichtsanzeige in `i18n/de|en`; Hilfe und `docs/gameplay*.md` (`npm run docs`)
- [x] Browser-Test, falls sich eine Ansicht ändert (Spionagebericht, Werft): bestehende Tests zu Spionagerechner, Werft und Sonderprojekten grün; die neue Zeile im Bericht bzw. Rechner erscheint nur bei Kurieren, eigener Browser-Test entfällt
- [x] Version 0.102.0, CHANGELOG, Neuigkeiten (`/release`)

## Statuslog
- 2026-12-16: Phase angelegt (Ursache des Schwunds gefunden: `aiSpy` schickt alle Kuriere bei jeder Mission, Wirkung hängt nicht an der Zahl; Entscheidungen des Users: A + C, verlustfrei nur bei Erfolg, nur Schattenkurier).
- 2026-12-16: Referenzlauf vorher `simulations/v0.101.0/2026-12-16_9e4582c_t1940-s6-ai20-p2-special.*`: Kurier bei 42 % der Diebstähle, Ø Beute dann 1,03 Mio. Cr-Wert, 24 Kuriere je Nyxari-KI am Ende, wirksam gegen neutral −4 % Quadranten / −5 % Punkte (kein Nutzen).
- 2026-12-16: Umsetzung A + C (5 % je Kurier, höchstens 50 %; Kuriere bei Erfolg verlustfrei; KI schickt nur bei Raub so viele wie nötig; Spionagerechner zeigt den umgangenen Anteil). Typecheck sauber, game-core 1.076 + 5 neue Tests grün (`test/shadowCourier.test.ts`).
- 2026-12-16: Messung nachher: 114 Kuriere je Nyxari-KI (vorher 24), Kurier bei 51 % der Diebstähle, Ø Umgehung 49 %, Beute je Raub unverändert ≈ 1,02 Mio., wirksam gegen neutral −2 % / −1 %: weiter **kein messbarer Nutzen**. Gegenproben (`--ab 1`): 100 % Umgehung → Nyxari +6 % Punkte (im Rauschen); doppelte Beute (`races.nyxari.modifiers.theftAmount=2`, Faktor 1,5 → 3) → Nyxari +22 % Punkte, +18 % Quadranten. Grund: Ein Raub nimmt 5 % des ungeschützten Vorrats, die Bunker schützen nur einen kleinen Teil (große KIs ≈ 1,5 von 14 Mio. Cr); die Umgehung ist deshalb ein schwacher Hebel, der Beuteanteil ein starker.
- 2026-12-16: Umbau auf Beute je Kurier (`theftBoost`). Messung mit +10 %/höchstens +100 %: Kurier wirksam gegen neutral +3 % Quadranten / +5 % Punkte, Ø Zuschlag +99 %, Beute je Raub mit Kurier 1,03 → 1,78 Mio. Cr-Wert, 124 Kuriere je Nyxari-KI, Nyxari 145k (weiter schwächste Rasse). A/B +20 %/höchstens +200 %: Nyxari +13 % Punkte (161k, unter Pyrarchen 167k und Sylphen 197k), Umbriten −5 %. Gewählt: +20 %/+200 %.
- 2026-12-16: `npm run docs` (Rassentabellen), Typecheck sauber, alle 137 Dateien / 1.757 Unit-Tests grün, Web-Build ok, Browser-Tests Spionagerechner/Werft/Sonderprojekte (chromium) grün.
- 2026-12-16: Version 0.102.0 mit CHANGELOG und Neuigkeiten vorbereitet, noch nicht getaggt.
- 2026-12-16: Veröffentlicht als v0.102.0 (E2E 49690283755 voll mit chromium/mobile/iphone grün). Deploy server, Deploy web, Pages und Release grün; `/health` meldet 0.102.0, Tick 1968, Spielstand ohne Fehler geladen.

## Offene Punkte
- Entschieden: Kuriere zählen weiter als Spione für Missionserfolg und Beutegrenze (Spionageangriff 20), wie bisher.
- Nach dem Deployment live prüfen (ab 2026-12-17, zusammen mit Phase 139): Zahl der Kuriere je Nyxari-KI (vorher 1–3 bei vier von fünf) und Nyxari-Wachstum.
- **Live-Prüfung 2026-12-19** (Season ab 2026-12-16, Tick 500, 0.107.0, 50 KI + 2 Spieler): noch nicht prüfbar. Keine Nyxari-KI hat die Spezialprojekte erforscht, es gibt keine Kuriere. Nyxari liegen mit Ø 17k Punkten im Mittelfeld (Plätze 23–34), verlieren aber Ø 18 Verteidigungen je KI, 78 von 94 vor Tick 300. Später wiederholen.
