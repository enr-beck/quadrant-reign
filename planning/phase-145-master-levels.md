# Phase 145: Meisterstufen für Ebene-3-Forschung

> Übersicht: [plan.md](plan.md) · Stand: ✅ veröffentlicht als v0.105.0 (2026-12-16) (Backlog „Nexium-Senken für das späte Spiel“, Variante 2)

## Ausgangslage
Nexium wird nur für Ebene-3-Forschung ab Stufe 6 und für Spezialschiffe gebraucht, beides gedeckelt. Eine Ebene-3-Forschung kostet von Stufe 6 bis 10 zusammen 7.500 Nexium (`RESEARCH_NEXIUM_PER_LEVEL` = 500 × (Stufe − 5)), alle vier Plätze (`RESEARCH_TIER_SLOTS`) zusammen 30.000. Live hortet ein Korund-Spieler 1,9 Mio. Nexium bei rund 4.000 Nexium je Tick; in der Simulation halten aktive Spieler am Ende im Median 849 Ticks Einkommen, KIs 6.000–34.000. Spät im Spiel fehlt eine Verwendung, die mit der Reichsgröße wächst und sich wiederholt lohnt.

## Ziel & Scope
- **Meisterstufen:** Ebene-3-Forschungen auf Stufe 10 können über die Höchststufe hinaus weitergeforscht werden, nur gegen Nexium, nach oben offen.
- Nur Forschungen, die auf Stufe 10 stehen und einen der 4 Ebene-3-Plätze belegen (kein neuer Baum, die Platzwahl bleibt eine Entscheidung).
- KI-Regel für Meisterstufen.
- **Nicht** im Scope: Überladung beim Angriff (Backlog-Variante 1), Ausbaustufen von Einrichtungen (3), Unterhalt der Spezialschiffe (4), planetarer Schild (5), KI kauft Nexium am Markt.

## Entscheidungen
- **Kosten (Vorschlag, per `simulate` prüfen):** Meisterstufe m kostet `10.000 × 1,4^(m−1)` Nexium × Rassenfaktor der Forschungskosten, keine Credits. M1 10.000, M5 38.400, M10 ≈ 207.000; Summe bis M10 ≈ 700.000 je Forschung, alle 4 Plätze ≈ 2,8 Mio. Exponentielle Kosten bei konstanter Wirkung = abnehmender Nutzen je Nexium; größere Reiche (mehr Raffinerien) kommen weiter, ohne Quadranten in der Formel. Verworfen: Kosten je Quadrant (schwerer zu erklären, Eroberung verteuert plötzlich).
- **Dauer:** 24 Ticks je Meisterstufe (statt 36 auf Ebene 3), damit der Vorrat in einer Season abbaubar ist.
- **Wirkung:** konstant, etwa ⅓ einer normalen Stufe, je Forschung eigener Wert und ggf. Gesamtdeckel (Werte in `constants/research.ts`):

  | Forschung | normale Stufe | Meisterstufe | Deckel |
  |---|---|---|---|
  | Trägerdocks | +3 % Kapazität | +1 % | – |
  | Planetare Bollwerke | +1 Vert./Quadrant | +0,35 | – |
  | Bergungstrupps | 1,5 % Titan zurück | +0,5 % | gesamt 30 % |
  | Invasionsdoktrin | +0,5 pp Eroberung | +0,15 pp | gesamt +3 pp über Stufe 10 |
  | Pionierprogramm | +0,1 | +0,03 | – |
  | Schnelleinsatz | +0,1 Spionage/Tick | +0,03 | – |
  | Einsatzreserve | +5 Aktionen | +1 | – |
  | Kolonialverwaltung | −2,5 % Annexion | −0,75 % | gesamt −35 % |

- **Ohne Meisterstufen:** Spurenanalyse (auf Stufe 10 schon 100 % Erkennung) und Hyperraumantrieb (User, 2026-12-16: nicht alle Rassen sollen so schnell angreifen können; kürzere Flugzeiten verkleinern das Reaktionsfenster des Ziels, Phase 51 hat die Wirkung bewusst gebremst). Sonderprojekte (Höchststufe 1) ebenfalls nicht.
- **Spielstand:** Stufe zählt über 10 hinaus weiter (11, 12, …) statt eines neuen Felds; Stellen, die `maxLevel` prüfen, bekommen eine eigene Meister-Regel (offen nach oben, nur Nexium). Prüfen, ob alte Spielstände ohne Migration laufen.
- **Punkte:** Meisterstufen zählen für die Forschungspunkte wie normale Stufen (offen, beim Umsetzen prüfen).
- **Version:** 0.105.0 (v0.104.0 ist veröffentlicht; Regeländerung in `game-core` betrifft den Server). Enthält auch die schon committete Voraussetzung Wirtschaftsentwicklung 2 für Nexium-Synthese (`bddedc8`). Protokollversion: prüfen, ob sie steigen muss.

## Arbeitspakete
- [x] game-core: Meisterstufen in `checkCanResearch`/`validateAction`, Kosten (`getResearchCost` 0 Credits, `getResearchNexiumCost` exponentiell), Dauer, Wirkung je Forschung in `modifiers.ts` inkl. Deckel; Werte in `constants/research.ts`
- [x] KI: Meisterstufe nur, wenn Nexium über `aiNexiumTarget` + Kosten liegt; Auswahl nach Profil (Angriff: Trägerdocks/Invasion, Verteidigung: Bollwerke)
- [x] Unit-Tests: Freischaltung nur auf Stufe 10 und mit belegtem Platz, Kosten M1/M2, keine Meisterstufe für Spurenanalyse/Hyperraumantrieb/Sonderprojekte, Wirkung und Deckel, KI-Regel
- [x] Server/Protokoll: Spielstand-Kompatibilität, Spielersicht prüfen
- [x] Web: Forschungsansicht zeigt Meisterstufe (M1, M2 …), Nexium-Kosten, Wirkung; Texte in allen 8 Sprachen (`/add-ui-text`)
- [x] Hilfe und `docs/gameplay*.md`
- [x] Browser-Test Desktop und Smartphone (`e2e/game/research.spec.ts`, `e2e/mobile/build.spec.ts`), Screenshots prüfen
- [x] Messung per `simulate`: Nexium-Bestand am Ende vorher/nachher, Abstände an der Spitze
- [x] Version 0.105.0, CHANGELOG, Neuigkeiten (`/release`)

## Statuslog
- 2026-12-16: Umgesetzt. Kern: `RESEARCH_MASTER` (Wirkung je Meisterstufe, Deckel) und `RESEARCH_MASTER_NEXIUM_BASE/GROWTH/DURATION_TICKS` in `constants/research.ts`; Helfer in `research.ts` (`getResearchEffect` u. a.), alle Wirkungsformeln lesen darüber. Punkte: Meisterstufe zählt wie die letzte normale Stufe. KI: `chooseMasterResearch` nach erfülltem Plan, nur mit Nexium über `aiNexiumTarget` + Kosten. Web: Stufe „10 / 10 + M2“, Meisterwirkung, Kosten-Tooltip, Hinweis in Ebene 3, „Meisterstufe n“ bei laufender/eingereihter Forschung, Rechner erlaubt Stufen über 10; `Cost` lässt „0 Cr“ weg. Auf Wunsch des Users dazu: Wirkung als Tooltip am Baumknoten, fehlende Voraussetzungen der gewählten Forschung samt Linien hervorgehoben (rekursiv). Typecheck grün, Unit-Tests 1.885 grün (neu `test/masterLevels.test.ts`), E2E `game/research.spec.ts` chromium 7/7, `mobile/build.spec.ts` Forschung mobile+iphone 20/20. Die Baum-Tests waren seit `bddedc8` (neue Voraussetzung Wirtschaftsentwicklung 2) rot (25 statt 24 Linien) – mitkorrigiert.
- 2026-12-16: Messung `simulate --ticks 1940 --seeds 3 --ai 20 --players 4`: Nexium-Vorrat am Ende aktiv Median 758 / P90 1.514 Ticks Einkommen (Referenz Phase 130: Median 849), KI 126 / 205. Wenig Wirkung in der Simulation, weil KI und simulierte Spieler ihren Ebene-3-Plan selten bis Stufe 10 bringen und die KI Raffinerien bei Erreichen des Ziels pausiert. Die Senke zielt auf echte Spieler mit großem Vorrat (live 1,9 Mio.).
- 2026-12-16: Meisterstufe der Einsatzreserve +2 → +1 (User; vergrößert sonst nur den Spionage-Stoß, siehe Backlog „Spionage-Salven auf ein Ziel begrenzen“).
- 2026-12-16: Einsatzreserve normale Stufe +5 → +3 (User); Meisterstufe +1 ist damit wieder ⅓ einer Stufe. E2E `game/espionage.spec.ts` (Aktionspool 3 von 5) angepasst.
- 2026-12-16: Veröffentlicht als v0.105.0 (Tag auf b94484f; E2E 49922545796 für 02f19b7 grün mit chromium, mobile, iphone). Release, Pages, Deploy web und Deploy server grün; `/health`: version 0.105.0, protocol 53.
- Protokollversion bleibt 53: PlayerView und Aktionen unverändert, nur Regeln.
- 2026-12-16: Phase angelegt; Kosten/Wirkung als Vorschlag, Hyperraumantrieb und Spurenanalyse ohne Meisterstufen (User).

## Offene Punkte
- Live beobachten: Nutzen Spieler Meisterstufen, sinkt der Nexium-Vorrat der Spitze? Danach Grundkosten/Faktor justieren.
- Simulation zählt Meisterstufen nicht eigens; bei Bedarf Kennzahl „Meisterstufen je Imperium“ in `simulate` ergänzen.
- Zahlen (Grundkosten 10.000, Faktor 1,4, ⅓-Wirkung, Deckel) nach der Messung festlegen.
- Zählen Meisterstufen für die Punkte?
- Danach Backlog-Variante 1 (Überladung beim Angriff) erneut prüfen, falls weiter Nexium liegen bleibt.
