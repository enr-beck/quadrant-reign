# Phase 140: Schattenkurier – Wirkung je Kurier und KI-Einsatz

> Übersicht: [plan.md](plan.md) · Stand: 🚧 in Arbeit (Backlog B „Schwache KI-Rassen“ und „Beobachten: Nexium und Spezialschiffe“, Live-Auswertung 2026-12-15)

## Ausgangslage
Der Schattenkurier (`nyxariShadowCourier`, Spezialschiff der Nyxari, Phase 92) ist ein Spionageschiff mit Spionageangriff 20 und Spionageabwehr 0, zu den Kosten aller Spezialschiffe (2.000 Cr, 500 Ti, 300 Nexium, 40 Ticks, Kapazität 5, 1 je 50 Quadranten). Fliegt beim Diebstahl **mindestens ein** Kurier mit, umgeht der Raub `SHADOW_COURIER_BUNKER_BYPASS` = 50 % der Ressourcenbunker des Ziels (`getBunkerBypass`, `specialShips.ts`). Jeder weitere Kurier bringt nichts und teilt nur anteilig die Spionageverluste (`distributeSpyLosses`: Misserfolg 30 %, Erfolg 5 % der Mission).

Die KI verschärft das: `aiSpy` (`ai.ts`) schickt bei **jeder** Spionagemission alle Kuriere mit, auch bei Aufklärung und Sabotage (der Kommentar sagt „bei jedem Raub“). Live (Tick 1941) haben vier von fünf Nyxari-KIs nur 1–3 Kuriere, eine 82. Die anderen Rassen haben 100–225 Spezialschiffe je KI.

## Ziel & Scope
- **Wirkung je Kurier (A):** Jeder Kurier im Raub umgeht einen Anteil der Bunker, z. B. 5 %, höchstens 50 % (heutige volle Wirkung ab 10 Kurieren). Fähigkeit `bunkerBypass` bekommt `sharePerShip` und `maxShare` statt `share`, wie Assimilator und Abfangnetz; Werte in `constants/ships.ts`.
- **Schatten entkommen (C):** Bei erfolgreichen Spionagemissionen gehen Kuriere nicht verloren. Die Verluste fallen dann nur auf die übrigen Spione der Mission; gescheiterte Missionen verteilen die Verluste wie bisher anteilig auch auf die Kuriere.
- **KI:** `aiSpy` schickt Kuriere nur bei Diebstahl mit und nur so viele, wie für die volle Wirkung nötig sind (`ceil(maxShare / sharePerShip)`, höchstens vorhandene).
- Startwerte per `npm run simulate -- --special 1` (Nyxari wirksam gegen neutral) und Vorher/Nachher-Vergleich festlegen.
- Texte: Fähigkeitsbeschreibung in Hilfe, Schiffsansicht und Anleitung (`npm run docs`), Kampf-/Spionagebericht falls er die Umgehung als festen Wert zeigt.
- **Nicht** im Scope: Sylphen-Angriffsschwelle sowie mehr Verteidigung für Nyxari und Umbriten (Rest von „Schwache KI-Rassen“, erst nach der Live-Prüfung von Phase 139 ab 2026-12-17 entscheiden); Laderaum je Kurier (Variante B, verworfen).

## Entscheidungen
- **A + C** (User, 2026-12-16): Wirkung je Kurier mit Obergrenze, damit sich mehrere lohnen; Kuriere entkommen den Verlusten, damit die KI (und Spieler) genug davon aufbauen können.
- **Verlustfrei nur bei Erfolg** (User, 2026-12-16): gescheiterte Missionen kosten weiter anteilig Kuriere, etwas Risiko bleibt.
- **Nur der Schattenkurier** (User, 2026-12-16), die übrigen Punkte aus „Schwache KI-Rassen“ später.
- **Version:** nächste Minor-Version 0.102.0 (0.101.0 ist getaggt), weil sich Spielregeln und KI auf dem Server ändern. Spielstand und Protokoll bleiben unverändert (nur Konstanten und Logik); Berichte mit `bunkerBypass` bleiben lesbar. Protokollversion bleibt.

## Arbeitspakete
- [ ] Messen vorher: `npm run simulate -- --ticks 1940 --seeds 6 --special 1` (Nyxari-Wirkung, Kurier bei Diebstählen, Ø Beute) sichern
- [ ] game-core: Fähigkeit `bunkerBypass` mit `sharePerShip`/`maxShare` (`types.ts`, `constants/ships.ts`), `getBunkerBypass(sent)` zählt Kuriere
- [ ] game-core: Spionageverluste bei Erfolg ohne Kuriere (`espionage.ts`, Verteilung der Verluste)
- [ ] game-core: `aiSpy` schickt Kuriere nur bei Diebstahl, so viele wie für `maxShare` nötig
- [ ] Unit-Tests: Umgehung je Kurier und Obergrenze; Verluste bei Erfolg ohne Kuriere, bei Misserfolg anteilig; KI schickt Kuriere nur bei Raub und in passender Zahl; bestehende Tests der Phase 92/93 anpassen
- [ ] Simulation: Startwerte festlegen (Ziel: Nyxari-Kurier in der Größenordnung der übrigen Spezialschiffe, Nyxari nicht über den Rassenschnitt)
- [ ] Web: Fähigkeitstext und ggf. Berichtsanzeige in `i18n/de|en`; Hilfe und `docs/gameplay*.md` (`npm run docs`)
- [ ] Browser-Test, falls sich eine Ansicht ändert (Spionagebericht, Werft)
- [ ] Version 0.102.0, CHANGELOG, Neuigkeiten (`/release`)

## Statuslog
- 2026-12-16: Phase angelegt (Ursache des Schwunds gefunden: `aiSpy` schickt alle Kuriere bei jeder Mission, Wirkung hängt nicht an der Zahl; Entscheidungen des Users: A + C, verlustfrei nur bei Erfolg, nur Schattenkurier).

## Offene Punkte
- Zählen Kuriere als Spione für Missionserfolg und Beutegrenze weiter mit (heute Spionageangriff 20)? Vorschlag: ja, unverändert.
- Nach dem Deployment live prüfen: Zahl der Kuriere je Nyxari-KI und Nyxari-Wachstum.
