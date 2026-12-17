# Phase 146: Ausbaustufen von Einrichtungen: Verdichtung und Docks

> Übersicht: [plan.md](plan.md) · Stand: ✅ umgesetzt 2026-12-17 (Version 0.106.0, noch nicht getaggt) (Backlog „Nexium-Senken für das späte Spiel“, Punkt 3)

## Ausgangslage
[Phase 145](phase-145-master-levels.md) (Meisterstufen) wirkt in der Simulation kaum, weil KI und simulierte Spieler Ebene 3 selten bis Stufe 10 bringen. Live hortet die Spitze bis 1,9 Mio. Nexium bei rund 4.000 Nexium je Tick. Gesucht ist eine Nexium-Senke, die mit der Reichsgröße wächst: Sie kostet je vorhandener Einrichtung und bei jedem späteren Neubau erneut.

## Ziel & Scope
- **Ausbaustufe je Einrichtungstyp** (Stufe 1 = heute, Stufen 2 und 3, nicht nach oben offen), nur für die vier Prozent-Einrichtungen und Docks.
- **Verdichtung** (Späher-Station, Geheimdienstzentrale, Konstruktionshalle, Nanitenfabrik): jede Einrichtung zählt beim Anteil ×1,5 (Stufe 2) bzw. ×2 (Stufe 3). Deckel (`max` in `PERCENT_BUILDINGS`) unverändert: gleiche Wirkung mit weniger Quadranten, kein Kampf-Balancing.
- **Docks:** 20 → 24 → 28 Plätze je Dock.
- Ausbau als Auftrag mit Bauzeit, in der gemeinsamen Warteschlange; Nexium-Aufschlag bei jedem späteren Neubau.
- KI: weniger Prozent-Einrichtungen nach Verdichtung, Ausbau nur mit Nexium über `aiNexiumTarget`, Docks mit neuer Kapazität.
- **Nicht** im Scope: Ertrag von Raumhafen/Mine/Raffinerie, Untergrundhangar, Ressourcenbunker, Überlastbetrieb, Rückbau einer Stufe, Abbruch eines laufenden Ausbaus.

## Entscheidungen
- **Modell (User, 2026-12-16):** `Empire.buildingLevels?: Partial<Record<BuildingId, number>>` (fehlt = Stufe 1, alte Spielstände laufen ohne Migration) und laufende Ausbauten in `Empire.upgradeQueue?: UpgradeOrder[]` (`{ building, level, ticksLeft }`).
- **Kosten:** Ausbau auf Stufe n = Nexium je Einrichtung (`BUILDING_UPGRADE_NEXIUM[building][n]`) × Anzahl dieses Typs (fertige plus im Bau). Keine Credits, kein Rassen- oder Nanitenrabatt (reine Nexium-Senke, leicht erklärbar).
- **Aufschlag beim Neubau:** jede neue Einrichtung eines ausgebauten Typs kostet zusätzlich die Summe der Stufenkosten bis zur Stufe des Typs (Stufe 3 = Kosten Stufe 2 + Stufe 3). Maßgeblich ist die Stufe einschließlich eines laufenden Ausbaus, damit Neubauten während des Ausbaus nicht billiger durchrutschen.
- **Eroberung:** Eroberte Quadranten kommen beim Angreifer leer an (`combat.ts` entfernt die Einrichtungen beim Verteidiger) – keine Sonderregel.
- **Vorschlag Werte (per `simulate` prüfen):** Verdichtung Stufe 2 = 100, Stufe 3 = 200 Nexium je Einrichtung (ein frei werdender Quadrant bringt als Raumhafen 200 Cr ≈ 2 Nexium je Tick; Stufe 2 spart ⅓ der Einrichtungen, Amortisation ≈ 150 Ticks). Docks Stufe 2 = 30, Stufe 3 = 60 Nexium je Dock. Alle Werte in `constants/buildings.ts`.
- **Freischaltung:** Nexium-Synthese erforscht (Stufe ≥ 1).
- **Dauer:** 24 Ticks (`BUILDING_UPGRADE_TICKS`), bezahlt beim Start; nur ein Ausbau je Typ gleichzeitig, Ausbauten verschiedener Typen laufen parallel. Neue Art `upgrade` in der gemeinsamen Warteschlange (`queues.ts`).
- **Warteschlange und Nexium:** `INSUFFICIENT_NEXIUM` wird ein Wartegrund wie fehlende Credits (bisher wurde ein Forschungseintrag ohne genug Nexium verworfen); laufender Ausbau desselben Typs ist ebenfalls ein Wartegrund.
- **Docks und Trägerdocks:** Die Ausbaustufe erhöht nur den Grundwert je Dock (+20 %/+40 %), die Trägerdocks (+3 % je Stufe, Meisterstufe +1 %) multiplizieren die Gesamtkapazität wie bisher. Bei 25 % Docks steigt die Gesamtkapazität durch Stufe 3 um rund ein Viertel – in der Messung prüfen.
- **Aufklärung:** Spionageberichte zeigen die Ausbaustufen (für Kampfrechner und Späher-Bonus des Ziels), auch im Code `QRINTEL2` (optionales elftes Feld) und in der Langform (`lv=`).
- **KI-Abbau nur über der Wirkungsgrenze:** `aiDemolishSurplus` reißt nur Prozent-Einrichtungen über `getBuildingEffectCap` (+5 % Toleranz) ab, nicht alles über dem Mix-Ziel; sonst hätte die KI auch ohne Ausbau umgebaut. Die im Backlog genannten 42 % Späher-Stationen zeigten sich in der Simulation nicht (Ø 12 %), vermutlich ein Live-Befund.
- **KI-Nexium-Ziel:** Die Raffinerien pausieren beim Ziel (Phase 114), ein reiner Überschuss entsteht also kaum. Deshalb zählen die Kosten des nächsten Ausbaus zum `aiNexiumTarget`; bezahlt wird nur aus dem Vorrat über der Rücklage (Forschung, Spezialschiffe). Meisterstufen warten damit bis nach den Ausbauten.
- **Abbruch:** laufender Ausbau per `CANCEL_RUNNING` abbrechbar, ohne Erstattung (wie Einrichtungen und Forschung).
- **Version:** 0.106.0 (v0.105.0 ist veröffentlicht; neue Aktion und Spielstandfelder betreffen den Server). Protokollversion steigt (neue Aktion, neue Felder in der Spielersicht).

## Arbeitspakete
- [x] game-core: Konstanten in `constants/buildings.ts`; `UPGRADE_BUILDING { building }` mit `validateAction` (ausbaubar, Nexium-Synthese, Stufe < 3, kein laufender Ausbau, Nexium reicht); Ausbau-Auftrag in `advanceTick`; Aufschlag in `getBuildingCost`; Verdichtung in `getBuildingPercent`/`getBuildingEffectCap(Info)`; Docks in `getDockShipCapacity`
- [x] Warteschlange: Art `upgrade`, Wartegründe
- [x] Spielstand, Spielersicht, Spionage-Intel, Protokollversion
- [x] KI: Prozent-Einrichtungen durch Verdichtungsfaktor teilen, Überzählige langsam ersetzen, Ausbau mit Nexium über `aiNexiumTarget`, Docks mit neuer Kapazität
- [x] Unit-Tests: Kosten, Aufschlag, Wirkung und Deckel, Docks, Validierung, Tick, Warteschlange, KI-Regel, alte Spielstände
- [x] Web: Ausbau in der Einrichtungsansicht (Stufe, Wirkung, Kosten, Bauzeit, Aufschlag), Texte in allen 8 Sprachen (`/add-ui-text`)
- [x] Hilfe und `docs/gameplay*.md`
- [x] Browser-Test Desktop (`e2e/game/buildings.spec.ts`) und Smartphone (`e2e/mobile/build.spec.ts`), Screenshots prüfen
- [x] Messung `simulate --ticks 1940 --seeds 3 --ai 20 --players 4` vorher/nachher (Nexium-Vorrat, Anteil Späher-Stationen, Punkte)
- [x] Version 0.106.0, CHANGELOG, Neuigkeiten (`/release`, kein Tag ohne Auftrag)

## Statuslog
- 2026-12-17: Umgesetzt. Kern: `upgrades.ts` (`checkCanUpgrade`, `startUpgrade`, `advanceUpgrades`), Helfer in `modifiers.ts` (`getBuildingLevel`, `getBuildingDensity`, `getBuildingUpgradeCost`, `getBuildingUpgradeSurcharge`, `hasBuildingLevels` …), Werte in `constants/buildings.ts`, KI-Werte als `AI_UPGRADE` in `constants/ai.ts` (per `--set aiUpgrade.…` schaltbar). Protokoll 54. Web: Panel „Ausbaustufen“ in Quadranten, Stufe am Namen, laufende Ausbauten unter „Im Bau“ und in der Kommandozentrale, Warteschlange „Ausbau“, Ausbaustufen im Spionagebericht; Texte in 8 Sprachen, Hilfe „Einrichtungen“, Anleitung de/en, `docs/cli.md` (`--set`-Wurzeln). `simulate` zeigt Anteil und Ø Stufe der ausbaubaren Einrichtungen. Typecheck grün, Unit-Tests 1.899 grün (neu `test/buildingUpgrades.test.ts`, 14 Tests), E2E `game/buildings.spec.ts` „Ausbaustufen“ chromium grün, `mobile/build.spec.ts` „Ausbaustufen“ und „Quadranten: Umschalter“ mobile+iphone 8/8; Screenshots geprüft (laufender Ausbau zeigte zuerst Stufe 3 als nächste – behoben).
- 2026-12-17: Messung `simulate --ticks 1940 --seeds 3 --ai 20 --players 4 --set aiUpgrade.enabled=false --ab 1` (a = mit Ausbau, b = ohne; b entspricht dem Referenzlauf vor der Phase): Nexium-Vorrat am Ende aktiv Median 758 → 341, P90 1.514 → 469 Ticks Einkommen; KI 126 → 96 bzw. 205 → 183. Ø Stufe am Ende: KI 2,4–2,7 (Docks 1,3), aktiv 2,75–2,9 (Docks 1,5). Anteil Späher-Stationen 12 % → 8 %, Konstruktionshallen 12 % → 9 %, Nanitenfabriken 9 % → 6 %. Quadranten +7 %, Punkte KI +8,6 %, aktiv +5,9 % (frei gewordene Quadranten werden Raumhäfen/Minen). Werte (100/200, 30/60, 24 Ticks) bleiben wie vorgeschlagen.
- 2026-12-16: Phase angelegt (Entscheidungen des Users zu Modell, Stufen, Freischaltung und Dauer).
- 2026-12-17: Nachtrag (User-Frage): Spionageberichte zeigen Meisterstufen als „Stufe 10 + M2“ (`researchValueText` in `game/text.ts`, neuer Text `reports.researchValueMaster` in allen 8 Sprachen), Parser `reportText.ts` liest beide Formen. Web-Typecheck 0 Fehler, Web-Vitest 457/457 grün.
- 2026-12-17: Veröffentlicht als v0.106.0 (Tag auf 14b6c79; E2E 49932781746 voll grün, vorher Hilfe-Link-Test in app.spec.ts an den zweiten Link „Hilfe: Einrichtungen“ angepasst). Release, Deploy web und Deploy server grün; Pages nach Timeout in simulate.test.ts (langsamer Runner) per Rerun grün, Timeout des Tests auf 20 s erhöht (03791d6). /health: version 0.106.0, protocol 54.
- 2026-12-17: Nachtrag 0.106.1: Wirkungstext der Nexium-Synthese nennt die Ausbaustufen (alle 8 Sprachen). Tag v0.106.1 auf 69af97b (E2E 49938280496 voll grün), Release, Pages und Deploy web grün.

## Offene Punkte
- Live beobachten: Bauen Spieler aus, sinkt der Nexium-Vorrat der Spitze (1,9 Mio.)? Danach Stufenkosten justieren (`--set upgradeNexium.…`).
- Punkte steigen in der Simulation um 6–9 % (mehr Wirtschaftsquadranten); beobachten, ob das die Abstände an der Spitze vergrößert.
- Ausbaustufen zählen nicht für die Punkte (vorerst bewusst).
- Der Text-Parser für eingefügte Berichte (`reportText.ts`) liest die Ausbaustufen nicht; der Code `QRINTEL2` trägt sie.
