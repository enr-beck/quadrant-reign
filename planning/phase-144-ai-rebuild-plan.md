# Phase 144: KI-Wiederaufbau-Plan und Aufklärung zum Angriff

> Übersicht: [plan.md](plan.md) · Stand: 🚧 geplant (User, 2026-12-16: Ideen im Muster der Schutzzeit-Strategie aus [Phase 143](phase-143-ai-buildup.md); setzt Idee (1) aus Backlog B „KI als Beute der Spitzenspieler“ um)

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
- [ ] game-core: Feld `aiRebuild` (Typ, Setzen im Kampf, Verfall), `aiRebuildPlan` (Ziel, Frist, Schiffe, Kosten), Bestellen/Ansparen/Titanium-Zukauf (aus Phase 143 verallgemeinert), Einstieg in `aiBuildShips`, `aiAnnex`, `aiResearch`, `aiAttack`; Werte `AI_REBUILD_*` in `constants/ai.ts`
- [ ] game-core: Bereitschaftszeitpunkt der Angriffsflotte, geplante Aufklärung in `aiSpy`/`chooseSpyTarget`; Werte `AI_RECON_*`
- [ ] Unit-Tests: Plan nach Niederlage (Ziel, Deckel, Frist), mehrere Angreifer, getarnter Angriff, Verfall, Sieg löscht nichts Falsches; Aufklärung trifft den Bereitschaftszeitpunkt, Rache-Ziel zuerst
- [ ] Spielstand: altes Spiel ohne Feld lädt; Spielersicht enthält das Feld nicht
- [ ] `simulate`: Kennzahl „Wiederholungsangriffe auf dasselbe Ziel“ ergänzen, falls nicht vorhanden; Vorher/Nachher dokumentieren
- [ ] Hilfe/Spielanleitung prüfen (Abschnitt zur KI, falls das Verhalten dort beschrieben ist)
- [ ] Version 0.104.0, CHANGELOG, Neuigkeiten (`/release`); dort auch die Version im Footer (siehe Statuslog) aufführen

## Statuslog
- 2026-12-16: Phase angelegt.
- 2026-12-16: Nebenbei (User): Version des Builds im Footer neben Datenschutz und Impressum (`LegalLinks` in `views/Legal.tsx`, Text `legal.versionLabel` in allen 8 Sprachen, kein Umbruch innerhalb der Version). Kommt mit in 0.104.0. Typecheck grün, Web-Unit-Tests 457/457, Build ok, E2E „Datenschutz und Impressum“ chromium/mobile/iphone grün, Screenshot 360 px geprüft.

## Offene Punkte
- Sicherheitsfaktor und Deckel: reicht der Deckel, damit eine kleine KI nach einem Angriff eines Spitzenspielers nicht verarmt? Alternativ den Plan verwerfen, wenn die Kosten über N Ticks Einkommen liegen.
- Sollen Späher-Stationen oder Bunker Teil des Plans sein (Backlog B „KI als Beute“: der breite Mix hilft wenig)? Vorerst nur Schiffe.
