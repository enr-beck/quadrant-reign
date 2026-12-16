# Phase 144: KI-Wiederaufbau-Plan und Aufklärung zum Angriff

> Übersicht: [plan.md](plan.md) · Stand: ✅ umgesetzt 2026-12-16 (Version 0.104.0) (User, 2026-12-16: Ideen im Muster der Schutzzeit-Strategie aus [Phase 143](phase-143-ai-buildup.md); setzt Idee (1) aus Backlog B „KI als Beute der Spitzenspieler“ um)

## Ausgangslage
- **Spitzenspieler nehmen dieselben KIs aus:** In Season 2 haben Spieler 111 Angriffe auf KIs geführt und 105 gewonnen. Sie trafen fast nur 6–8 KIs, eine Terraner-KI wurde 14-mal erobert (Backlog B „KI als Beute der Spitzenspieler“, Live-Auswertung 2026-12-15). Nach einer verlorenen Verteidigung rüstet die KI weiter nach ihrem festen Ziel `fleetPowerPerQuadrant` × Quadranten, egal wie stark der Angreifer war. Ist der Angreifer stärker als dieses Ziel, kann er beliebig oft wiederkommen.
- **Die KI weiß genug für einen Plan:** Im Bericht des Verteidigers stehen der Angreifer (`attackerId`, außer bei getarnten Angriffen) und seine genaue Angriffskraft (`attackPower`). Frühestens wieder da sein kann der Angreifer nach Rückflug und erneutem Anflug (`FLEET_TRAVEL_TICKS` = 20 je Strecke, Rassenboni wie die Sprungkorvette verkürzen das) bzw. nach `ATTACK_COOLDOWN_TICKS`. Damit steht eine Frist fest, wie beim Schutzende in Phase 143.
- **Aufklärung ist zufällig getaktet:** `aiSpy` würfelt jeden Tick mit `spyChancePerTick` und klärt dann das Ziel auf, das am längsten nicht aufgeklärt wurde. `aiAttack` greift nur Ziele mit Bericht an, der jünger als `AI_INTEL_MAX_AGE_TICKS` (60) ist. Ob ein frischer Bericht vorliegt, wenn die Angriffsflotte bereit ist, hängt vom Zufall ab.

## Ziel & Scope
1. **Wiederaufbau-Plan nach verlorener Verteidigung** (Muster `aiProtectionPlan`):
   - **Ziel:** Verteidigung daheim ≥ letzte Angriffskraft des Angreifers × Sicherheitsfaktor (`AI_REBUILD_DEFENSE_MARGIN`), gedeckelt auf ein Vielfaches des normalen Flottenziels (`AI_REBUILD_MAX_TARGET_FACTOR`), damit eine KI nach einem übermächtigen Angriff nicht ihre ganze Wirtschaft in Verteidigung steckt.
   - **Frist:** frühestmögliche Rückkehr des Angreifers (Kampftick + Rückflug + Anflug bzw. Sperrfrist; der kleinere Wert zählt).
   - **Rückwärts gerechnet:** fehlende Verteidigung → günstigste Verteidigungsschiffe (`cheapestShip(…, 'defense', …)`), Kosten, Docks; Bestellen spätestens bei Frist − Bauzeit; bis dahin ansparen statt annektieren oder forschen; fehlendes Titanium zukaufen wie in Phase 143.
   - **Mehrere Angreifer:** Es zählt die höchste noch gültige Angriffskraft; ein Plan verfällt nach `AI_REBUILD_MEMORY_TICKS` ohne neuen Angriff.
   - **Getarnte Angriffe** (ohne `attackerId`): Angriffskraft trotzdem merken, Frist wie bei normaler Flugzeit.
2. **Aufklärung passend zum Angriff:**
   - Die KI rechnet aus, wann ihre Angriffsflotte bereit ist (Flotten zurück, `maxAttackFleets` frei, Flottenziel erreicht) und schickt die Aufklärung so los, dass der Bericht dann frisch ist (Ankunft der Spione `SPY_TRAVEL_TICKS` vorher).
   - Ziele mit Racherecht zuerst aufklären (passt zu `aiAttack`, das Rache-Ziele bevorzugt).
   - Der Würfel `spyChancePerTick` bleibt für Raub und Sabotage; die geplante Aufklärung kommt dazu bzw. ersetzt die gewürfelte Aufklärung (entscheiden per `simulate`).
- **Nicht** im Scope: zeitlich geplanter Gegenschlag, solange die Flotte des Angreifers unterwegs ist (Backlog B, „KI: Gegenschlag im Angriffsfenster“); Änderungen an Kampfregeln oder Eroberungsrate (Idee (2) aus „KI als Beute der Spitzenspieler“); KI-Allianzen gegen den Spitzenreiter (Idee (3)).

## Entscheidungen
- **Merken statt neu suchen:** Plan wie `aiDefenseFloors` (Phase 65) als optionales Feld am KI-Imperium (Arbeitsname `aiRebuild: { attackerId, attackPower, tick, deadline }`), gesetzt beim Kampf im Tick, nur für KI-Imperien. Nicht in der Spielersicht.
- **Verhältnis zu Phase 143:** Im Anfängerschutz kann die KI nicht angegriffen werden, beide Pläne überschneiden sich also nicht. Bestellen, Ansparen und Titanium-Zukauf nach Möglichkeit aus Phase 143 verallgemeinern statt kopieren.
- **Verhältnis zu Phase 139:** Solange ein Wiederaufbau-Plan läuft, startet die KI keinen neuen Angriff mit Schiffen, die für die Verteidigung gebraucht werden (zu prüfen: Angriffe ganz aussetzen oder nur `attackFleetShare` senken).
- **Startwerte** (`AI_REBUILD_*`, `AI_RECON_*` in `constants/ai.ts`) per `simulate` festlegen (Skill `balance-change`).
- **Version:** nächste Minor-Version 0.104.0 (0.103.0 ist veröffentlicht), weil Spielstand (neues KI-Feld) und Server-KI betroffen sind; Protokollversion bleibt, wenn das Feld nicht in der Spielersicht landet (prüfen).

## Messung
- Vorher/nachher mit `npm run simulate` (mehrere Seeds, ≥ 1.200 Ticks): Angriffe auf KIs und ihre Erfolgsquote, wie oft dieselbe KI vom selben Angreifer erobert wird, Quadranten und Punkte der KIs (Wachstum darf nicht einbrechen), Kosten der geplanten Verteidigung.
- Aufklärung: Anteil der Angriffschancen, die an fehlendem frischem Bericht scheitern; Zahl der Aufklärungsmissionen je Angriff.
- Grenze: Das Spielermodell der Simulation bildet die Live-Spitzenspieler nicht ab (Backlog B, Gegenprobe 2026-12-15). Die Wirkung gegen sie zeigt sich erst live; dafür nach dem Deploy die Zahl der Wiederholungsangriffe je KI im Angriffsprotokoll (`hostility`) vergleichen.

## Arbeitspakete
- [x] game-core: Feld `aiRebuild` (Typ, Setzen im Kampf, Verfall), `aiRebuildPlan` (Ziel, Schiffe), Bestellen/Titanium-Zukauf/Docks (aus Phase 143 verallgemeinert), Einstieg in `aiBuild`, `aiBuildShips`, `aiAnnex`, `aiResearch`, `aiAttack`, `aiTrade`; Werte `AI_REBUILD` in `constants/ai.ts` (ohne Frist, siehe Statuslog)
- [x] game-core: Bereitschaftszeitpunkt der Angriffsflotte (`aiAttackReadyIn`), geplante Aufklärung in `aiSpy` (`aiPlannedReconTarget`); Werte `AI_RECON`; Schätzung von Zielen im Wiederaufbau (`aiFreshIntel`, `aiSeenTarget`)
- [x] Unit-Tests: `test/aiRebuild.test.ts` (22 Fälle: Merken inkl. Ablauf, abgewehrte Angriffe, Kampf im Tick; Plan mit Ziel, Deckel, Bau/Heimkehr; KI-Zug mit Bestellen, Titanium-Zukauf, Pausen; Bereitschaft, geplante Aufklärung, Rache zuerst, veraltete Berichte; Schätzung im Wiederaufbau)
- [x] Spielstand: Feld optional (ältere Stände laden ohne Migration); die Spielersicht schickt nur `self` vollständig, KI-Imperien sind nie `self` → Protokoll unverändert
- [x] `simulate`: Kennzahl `repeat` (Siege über KIs, davon Wiederholungen ≤ 100 Ticks, Spitze je Paar); `--set`-Wurzeln `aiRebuild`, `aiRecon` (auch in `docs/cli.md`)
- [x] Hilfe/Spielanleitung geprüft: beschreibt die KI-Taktik nicht, keine Änderung
- [x] Version 0.104.0, CHANGELOG, Neuigkeiten (`/release`), inkl. Version im Footer; Prüfung von Hilfe und Anleitung (fällig mit 0.104.0) erledigt

## Statuslog
- 2026-12-16: Phase angelegt.
- 2026-12-16: Nebenbei (User): Version des Builds im Footer neben Datenschutz und Impressum (`LegalLinks` in `views/Legal.tsx`, Text `legal.versionLabel` in allen 8 Sprachen, kein Umbruch innerhalb der Version). Kommt mit in 0.104.0. Typecheck grün, Web-Unit-Tests 457/457, Build ok, E2E „Datenschutz und Impressum“ chromium/mobile/iphone grün, Screenshot 360 px geprüft.
- 2026-12-16: Umsetzung game-core: `AiRebuild` am Imperium (`recordAiRebuild` in `aiRebuild.ts`, aus `advanceFleets` im Tick), `aiRebuildPlan`/`aiRebuildDefense`/`aiRebuildShips` in `ai.ts`; Docks und Titanium-Zukauf aus Phase 143 verallgemeinert (`aiDocksFor`, `aiBuyTitaniumNow`); `aiPlannedReconTarget`/`aiAttackReadyIn` in `aiSpy`; Werte `AI_REBUILD`, `AI_RECON` (Objekte für `simulate --set aiRebuild.…`/`aiRecon.…`). `simulate`: Kennzahl „Siege über KIs, davon Wiederholung“ (`repeat`).
  - **Abweichung vom Plan: keine Frist-Rückwärtsrechnung.** Ein zweiter Angriff kann frühestens `ATTACK_COOLDOWN_TICKS` (12) nach dem Kampf ankommen, Schiffe brauchen 20 Ticks: Die KI bestellt sofort. Rückwärts bleibt nur die Budgetfrage (alle Credits, Titanium-Zukauf, Docks, Pausen).
  - **A/B 1** (6 Seeds, 1.200 Ticks, a = neu, b = alt): Siege über KIs 3.065 → 1.155, Wiederholungssiege 1.030 → 250 (34 % → 22 %), Spitze je Paar 19 → 11, KI-Quadranten +7,5 %, KI-Punkte −6,5 %. Nebenwirkungen: Siegquote der KI-Angriffe 93 % → 55 %, Verfall 1.791 Schiffe, 935 entlassen (billigstes Verteidigungsschiff füllte die Kapazität).
  - Korrekturen: Schiff je Kosten inkl. Dockplatz (`aiRebuildShip`); Bericht veraltet, wenn das Ziel seitdem eine Verteidigung verloren hat (öffentlicher Angriffs-Status; in `aiFreshIntel`, an `AI_RECON.enabled`).
  - **A/B 2**: Wiederholungssiege 1.030 → 115 (10 %), Spitze 8; Verfall 223 Schiffe, 711 entlassen; KI-Quadranten +9,3 %, Punkte −4,9 % (Schiffspunkte Top 10 −22 %). Siegquote der KI-Angriffe weiter ≈ 60 % → Verdacht: Aufrüsten nach *abgewehrten* Angriffen ist für Dritte unsichtbar; Schalter `AI_REBUILD.onRepelled`.
  - **A/B 3** (onRepelled an gegen aus): Siegquote unverändert, ohne abgewehrte Angriffe Verfall 223 → 5 Schiffe, entlassen 711 → 276, Wiederholungsquote 10 % → 12 % → `onRepelled: false`.
  - Ursachensuche Siegquote (je 3 Seeds): Schiffe im Bau des Ziels sichtbar machen (Probe, wieder entfernt) – keine Wirkung; Aufklärung aus – Siegquote gleich, also Ursache im Wiederaufbau. Ziele im Wiederaufbau greifen nicht an, ihre Flotten bleiben daheim, die Schätzung zählte aber nur Schiffe daheim zum Berichtszeitpunkt bzw. 40 % geschätzt (`AI_GUESS_HOME_COMBAT_SHARE`). Korrektur in `aiSeenTarget`: bei verlorener Verteidigung in den letzten `memoryTicks` Angriffsflotten aus dem Bericht daheim, ohne Schiffe im Bericht die ganze Flotte daheim → Siegquote 61 % → 69 %.
  - **A/B 4 (Endstand**, 6 Seeds, 1.200 Ticks, a = neu, b = alt): Siege über KIs 3.065 → 1.261; Wiederholungssiege 1.030 → 134 (34 % → 11 %), Spitze je Paar 19 → 8; KI-Quadranten +9,5 % (Punkte ±5 %), Top 10 Quadranten +9,7 %, Schiffspunkte −18 %; Verfall 0, entlassen 116; Siegquote der KI-Angriffe 93 % → 68 %; Angriffe der KI auf aktive Spieler 15 → 88 (95 % Siege), aktive Spieler −8,5 % Quadranten. Kollektiv-KI +9,6 % Punkte (Backlog „Kollektiv-KI zieht davon“), Nyxari +16 %, Chitari −21 %, Sylphen −18 %.
  - Typecheck grün, Unit-Tests 1873/1873.
- 2026-12-16: Release vorbereitet: Version 0.104.0, CHANGELOG, Neuigkeiten (de/en), Prüfung von Hilfe und Anleitung (`docs-review.md`, nächste fällig mit 0.107.0). Nicht getaggt.
- 2026-12-16: Veröffentlicht als v0.104.0 (Tag auf 35b4fb0; E2E 49899182465 voll grün). Pages, Deploy web und Deploy server grün, /health meldet 0.104.0 (Protokoll 53). Der Release-Workflow startete nicht (`startup_failure`): `e2e-gate.yml` verlangt seit 647f71b `contents: read`, `release.yml` gewährte dem Gate nur `actions: read` → in 9fac909 behoben; das GitHub-Release für v0.104.0 von Hand mit denselben Befehlen angelegt (`npm run changelog`, `gh release create`).

## Offene Punkte
- **Siegquote der KI-Angriffe** 68 % statt 93 %: Ziele im Wiederaufbau bleiben stärker als geschätzt (Bauschleife unsichtbar, Rückkehr der Flotten). Mögliche Hebel: höhere `attackMargin` gegen Ziele mit gelbem/rotem Angriffs-Status, Ziele im Wiederaufbau meiden. Vorher messen, ob verlorene Angriffe die KI insgesamt schwächen (Quadranten steigen trotzdem).
- **Live beobachten** nach dem Deploy: Wiederholungsangriffe der Spitzenspieler je KI (`hostility`), KI-Angriffe auf Spieler (in der Simulation 15 → 88).
- Sicherheitsfaktor und Deckel: reicht der Deckel, damit eine kleine KI nach einem Angriff eines Spitzenspielers nicht verarmt? Alternativ den Plan verwerfen, wenn die Kosten über N Ticks Einkommen liegen.
- Sollen Späher-Stationen oder Bunker Teil des Plans sein (Backlog B „KI als Beute“: der breite Mix hilft wenig)? Vorerst nur Schiffe.
