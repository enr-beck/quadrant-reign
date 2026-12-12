# Phase 63: Abgestufte Aufklärungsberichte und Geheimdienstzentrale

> Übersicht: [plan.md](plan.md) · Stand: ✅ umgesetzt 2026-12-09 (Version 0.63.0; Backlog: „Abgestufte Aufklärungsberichte nach Überlegenheit“ und „Forschungen oder Gebäude für Spionageangriff/-abwehr“)

## Ausgangslage
- Jede erfolgreiche Aufklärung liefert heute alles: Ressourcen außerhalb der Bunker, Quadranten, Gebäude, Schiffe daheim, Forschung (`snapshot()` in `espionage.ts`). Ob der Angreifer knapp oder weit überlegen ist, spielt nur für die Erfolgschance A/(A+D) eine Rolle.
- Spionageangriff und -abwehr steigen nur über Schiffe, Rassenboni und die Forschungen Tarnfelder und Abwehrnetz. Ein Gebäude dafür gibt es nicht.

## Ziel & Scope
- **Abgestufter Bericht:** Bei erfolgreicher Aufklärung entscheidet das Verhältnis Spionageangriff ÷ Spionageabwehr des Ziels über den Inhalt.
- **Neue Einrichtung „Geheimdienstzentrale“** (`intelligenceCenter`; EN „Intelligence Center“): erhöht Spionageangriff **und** -abwehr nach Anteil an den Quadranten, mit Obergrenze (Muster wie die Späher-Station).
- Anzeige: Stufe im Bericht (Berichte, Galaxie, Rechner), fehlende Teile als „nicht aufgeklärt“; in der Galaxie die zu erwartende Stufe neben der Erfolgschance.
- Hilfe und Formeln (Phase 57) um Stufen und Gebäude ergänzen.
- **Die KI kennt fremde Imperien nur aus eigener Aufklärung** (User, 2026-12-09; löst E13 aus Phase 2 ab: „KI nutzt die echten Verteidigungswerte“). Angriff, Diebstahl und Sabotage wählt sie nach ihren Berichten, öffentlich ist nur die Punktzahl.
- **Nicht** im Scope: Flottenbewegungen im Bericht; Stufen für Diebstahl/Sabotage; weitere Spionage-Forschungen.

## Entscheidungen
- **Ein Gebäude für beides** (User, 2026-12-09): Geheimdienstzentrale mit Bonus auf Spionageangriff und -abwehr. Startwerte +2 % je Prozent Anteil, höchstens +40 % (erreicht bei 20 %); Kosten in der Größenordnung der Späher-Station. Endgültige Werte per Simulation.
- **Stufen „Schiffe früher“** (User, 2026-12-09), Verhältnis r = A ÷ D mit denselben A und D wie bei der Erfolgschance:
  - r < 1,25 → **Basis:** Quadranten, Gebäude, Ressourcen
  - 1,25 ≤ r < 1,5 → **Erweitert:** zusätzlich Schiffe daheim
  - r ≥ 1,5 → **Vollständig:** zusätzlich Forschung
  - Schwellen als Konstanten in `constants.ts`. Ist die Abwehr 0, ist der Bericht vollständig.
- **Datenformat:** `SpyIntel.ships` und `SpyIntel.research` werden optional; die Stufe ergibt sich daraus, was fehlt (`getIntelLevel`), ein eigenes Feld ist nicht nötig. Alte Berichte und Austauschcodes enthalten beides und gelten damit als vollständig. Im Austauschcode fehlt das Feld `s=`/`r=` ganz, wenn nicht aufgeklärt; ein leeres Feld heißt „keine“.
- **Folgen für Schätzungen:** Fehlen Schiffe, schätzt die Galaxie die Verteidigung ohne Flotte und kennzeichnet das; der Rechner übernimmt nur die bekannten Teile.
- **Wissen je Imperium:** neues Feld `Empire.knownIntel` (letzter erfolgreicher Aufklärungsbericht je Ziel mit Tick), für alle Imperien. Ereignisse reichen nicht, weil sie auf 100 je Imperium gekappt werden. Fremde sehen das Feld nicht (`PublicEmpire`).
- **KI-Entscheidungen nach Bericht** (Konstante `AI_INTEL_MAX_AGE_TICKS` für das höchste Alter eines Berichts):
  - Angriff nur auf Ziele mit aktuellem Bericht; geschätzte Verteidigung aus dem Bericht. Fehlt die Forschung, nimmt die KI ihre eigenen Forschungsstufen an. Fehlen die Schiffe (Basisbericht), schätzt sie sie aus der **öffentlichen Punktzahl** (`guessShipsFromScore`: Punkte minus Quadranten und Gebäude laut Bericht = Schiffspunkte, gleichmäßig auf die Kampfschiffe der Rasse verteilt, davon `AI_GUESS_HOME_COMBAT_SHARE` als Kampfschiffe daheim). Ohne diese Schätzung wäre die KI bei gleich starker Spionage blind, weil die KI die Hälfte ihrer Spione schickt und das Ziel mit allen abwehrt (Verhältnis ≈ 0,5 → fast nur Basisberichte). Der echte Kampf kann von der Schätzung abweichen.
  - Aufklärung: Ziele ohne aktuellen Bericht, die kleinste öffentliche Punktzahl zuerst.
  - Diebstahl nach den Ressourcen im Bericht, Sabotage nach den Schiffen im Bericht.
  - Findet die gewürfelte Mission kein Ziel, klärt die KI stattdessen auf.
  - Spionageabwehr und Geheimdienstzentralen schützen damit auch vor KI-Angriffen.
  - **Sperre `AI_SPY_TARGET_COOLDOWN_TICKS`:** Menschliche Spieler sperrt weiterhin die Mission irgendeiner KI für alle KI (keine Berichtsflut); KI-Ziele sperrt nur die eigene Mission. Mit der gemeinsamen Sperre bekam kaum eine KI einen Bericht.
  - Drakoniden-KI: `spiesPerQuadrant` 0,05 → 0,15, sonst klärt sie fast nie erfolgreich auf (5 Spione nach 300 Ticks).
- **KI-Ausbau:** Geheimdienstzentralen über `buildingMix` (3 %, anteilig verteilt; per Simulation prüfen).
- **Version:** Minor 0.63.0, weil Spielregel, Spielstand (neue Einrichtung) und Protokoll betroffen sind; Protokollversion steigt.

## Arbeitspakete
- [x] game-core: `intelligenceCenter` in `BUILDINGS`/`BuildingId`, Migration alter Stände (0 Gebäude), Konstanten für Bonus und Obergrenze
- [x] game-core: Bonus in `getSpyAttackBonusParts`/`getSpyDefenseBonusParts` (eigener Teil `building`), Formel-Erklärung (`explain.ts`)
- [x] game-core: Berichtsstufe (`getReconLevel`, `getIntelLevel`), gefilterter `snapshot()`, Schwellen in `constants.ts`
- [x] game-core: Rechner-Austauschcode mit optionalen Schiffen/Forschung
- [x] KI: `buildingMix.intelligenceCenter` je Rasse
- [x] game-core: `Empire.knownIntel` (+ Migration), wird bei erfolgreicher Aufklärung geschrieben
- [x] game-core: Schätzung aus Bericht in `intel.ts` (`empireFromIntel`, `estimateDefenseFromIntel`, `estimateSpyDefenseFromIntel`, `guessShipsFromScore`)
- [x] Web: `apps/web/src/game/intel.ts` auf die Kernfunktionen umstellen (ggf. `self.knownIntel` statt Ereignissuche)
- [x] KI: Angriff, Aufklärung, Diebstahl, Sabotage nach `knownIntel` statt echtem Spielstand
- [x] Unit-Tests KI: Aufklärungsziele, veralteter Bericht, Raub/Sabotage nur nach Bericht, Schätzung aus Punktzahl, Sperre je KI/Spieler (`ai.test.ts`), Racherecht mit Berichten (`revenge.test.ts`)
- [x] Unit-Tests: Bonus je Anteil und Obergrenze, Stufen an den Schwellen, Abwehr 0, alte Berichte, Austauschcode, Migration, Sichtbarkeit (`reconLevels.test.ts`)
- [x] Protokollversion erhöhen
- [x] Web: Gebäude in Quadranten-Ansicht, Berichte (Stufe, „nicht aufgeklärt“), Galaxie (erwartete Stufe, Schätzung ohne Flotte), Rechner, Hilfe; Texte in `de.ts`/`en.ts`
- [x] Simulation (`npm run simulate`): KI-Spionage, Erfolgschancen, Anteil Zentralen; ggf. Werte anpassen
- [x] `npm run docs`
- [x] Browser-Test Desktop und Smartphone (`mobile.spec.ts`), Screenshots prüfen
- [x] Version 0.63.0, CHANGELOG, Neuigkeiten (`/release`)

## Statuslog
- 2026-12-09: Phase angelegt; Gebäudewirkung (beides) und Stufen („Schiffe früher“) mit dem User entschieden. Zusätzlich gewünscht: Die KI kennt andere nur aus Spionage.
- 2026-12-09: Geheimdienstzentrale in `types.ts`/`constants.ts` (`STATE_VERSION` 22, Migration 21 → 22), Bonusfunktion `getIntelligenceCenterBonus` und Wirkungsgrenze in `modifiers.ts`.
- 2026-12-09: game-core fertig: Stufen, `knownIntel`, `intel.ts`, KI nach Berichten, Austauschcode. `buildingMix`: Geheimdienstzentrale 0,03, dafür Konstruktionshalle −0,03 (wird seit Phase 62 ohnehin nicht über den Mix gebaut). Typecheck game-core/server fehlerfrei, Unit-Tests 653 + 175 grün; `apps/web` typecheckt noch nicht (Texte, optionale Berichtsteile – nächstes Arbeitspaket).
- 2026-12-09: Simulation `npm run simulate` (5 Seeds, 600 Ticks, 20 KI, je 2 passive/aktive Spieler), vorher → nachher:
  - `AI_GUESS_HOME_COMBAT_SHARE` 0,6: Angriffe KI→KI 4.228 (59 % Erfolg) → 800 (86 %); Aufklärung KI→KI 1.145 → 8.659 (33 % Erfolg); Angriffe auf passive Spieler 7 → 0, auf aktive 2 → 5; KI-Quadranten am Ende 705 → 1.175.
  - 0,4: Angriffe KI→KI 1.180 (80 %), auf aktive Spieler 4; KI-Quadranten 1.031. **Eingestellt; User 2026-12-09: KI vorerst so lassen.**
  - 0,25: Angriffe KI→KI 1.598 (73 %), auf aktive Spieler 9; KI-Quadranten 957.
  - Ohne Schätzung aus der Punktzahl und mit gemeinsamer Sperre griff die KI im 4-KI-Test gar nicht mehr an.
- 2026-12-09: Web: Texte (Zentrale, Stufen, Hilfe, Formeln), Einrichtungswirkung, Werft-Aufschlüsselung, Berichte (Stufe, „nicht aufgeklärt“, Schätzung als Untergrenze), Galaxie (erwartete Berichtsstufe, „mindestens“ bei der Verteidigung), Rechner-Hinweis; `game/intel.ts` nutzt die Kernfunktionen und `self.knownIntel`. Protokollversion 29 → 30. Neue Browser-Tests „Abgestufte Aufklärung …“ (chromium) und „Basis-Aufklärungsbericht passt auf den Bildschirm“ (mobile, iphone), betroffene Spionage-/Rechner-Tests grün; Screenshots geprüft. Version 0.63.0, CHANGELOG, Neuigkeiten, Anleitungs-Screenshots neu.

## Offene Punkte
- Eingefügter Berichtstext (nicht der Code) eines Basisberichts: `parseReportText` erkennt „nicht aufgeklärt“ nicht eigens, Schiffe zählen dann als keine.
- Endgültige Werte der Geheimdienstzentrale (Bonus, Obergrenze, Kosten) nach Simulation.
- Aufklärung KI→KI hat sich versiebenfacht (jede KI klärt selbst auf). Für KI-Ziele unproblematisch; beobachten, ob Spionagekosten die KI-Wirtschaft bremsen.
