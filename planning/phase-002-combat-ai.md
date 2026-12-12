# Phase 2: Kampf, Spionage & KI-Gegner

> Lebendes Dokument: Plan, aktueller Stand und Implementierungsnotizen für Phase 2.
> Nach jedem abgeschlossenen Arbeitspaket (AP) aktualisieren: Checkliste, Statuslog, Notizen.
> Übergeordneter Fahrplan: [plan.md](plan.md) · Vorphase: [phase-001-game-core.md](phase-001-game-core.md) · Regeln: [../CLAUDE.md](../CLAUDE.md)

**Status:** ✅ Abgeschlossen (2026-12-05) – 131 Tests grün, Typecheck grün, Web-Build grün
**Aktuelles AP:** – (nächster Schritt: Phase 3 mit eigener Datei `phase-03-<kurzname>.md`)

---

## 1. Ziel & Scope

Den Spielkern um Interaktion zwischen Imperien erweitern: Flotten fliegen Angriffe über mehrere Ticks, Kämpfe werden aufgelöst, Spionageschiffe klären auf, rauben und sabotieren. Schutzregeln verhindern unfaire Angriffe. 3–5 KI-Imperien spielen eigenständig.

**In Phase 2:**
- Flottenbewegungen (Hin- und Rückflug in Ticks) und Kampfauflösung (`combat.ts`)
- Spionage-Missionen Aufklärung, Ressourcenraub, Sabotage (`espionage.ts`)
- Schutzregeln: Anfängerschutz, Größenkorridor, Angriffs-Cooldown (`protection.ts`)
- KI-Strategien (`ai.ts`) für Ausbau, Forschung, Schiffsbau, Spionage und Angriffe
- Alle Rassen-, Forschungs- und Gebäudeboni, die in Phase 1 nur hinterlegt waren, werden wirksam
- Unit-Tests für Kampfformeln, Spionage-Wahrscheinlichkeiten, Schutzregeln, KI-Simulation

**Explizit NICHT in Phase 2:**
- Urlaubsmodus (optional laut plan.md → später)
- UI über das Phase-1-Scaffold hinaus (→ Phase 3)
- Server/Multiplayer (→ Phase 4)

---

## 2. Entscheidungen

| # | Entscheidung | Begründung |
|---|---|---|
| E1 | Flotten gehören zum Angreifer (`Empire.fleets`) und belegen weiter seine Kapazität | Kapazitätsberechnung bleibt eine reine Funktion des Imperiums |
| E2 | Angriff = Aktion `LAUNCH_ATTACK` mit Schiffsauswahl; Kampf bei Ankunft im Tick | plan.md 3.6: Flottenbewegung über mehrere Ticks |
| E3 | Kampfwerte: Boni aus Rasse, Forschung und Späher-Stationen wirken **multiplikativ** | Jede Bonusquelle bleibt für sich nachvollziehbar |
| E4 | Verteidigung = Heimatschiffe + **Grundverteidigung pro Quadrant** | Ohne Grundverteidigung erobert ein einzelner Jäger ein leeres Imperium |
| E5 | Zufallsschwankung ±10 % pro Seite über den PRNG im State | Kämpfe nicht vollständig vorhersagbar, aber reproduzierbar |
| E6 | Verluste als Prozentsatz je Schiffstyp, skaliert mit Kräfteverhältnis, gerundet | Einfach, deterministisch, Rassen-/Forschungsmodifikatoren direkt anwendbar |
| E7 | Eroberte Quadranten: zuerst freie, dann laufende Bauaufträge, dann Gebäude (größter Bestand zuerst); Angreifer erhält leere Quadranten | Deterministisch; Verteidiger behält Gebäude so lange wie möglich |
| E8 | Spionage wirkt **sofort** in `applyAction` (kein Flug), begrenzt durch Aktionen pro Tick | Klassisches Browsergame-Muster; Eloniden +1 Aktion/Tick |
| E9 | Erfolgschance Spionage = Angriff / (Angriff + Abwehr), begrenzt auf 5–95 %, Missionsschwierigkeit als Faktor | Gut testbar, intuitiv |
| E10 | Schutzregeln gelten für Angriff **und** Spionage (Cooldown nur für Angriffe) | Anfänger sollen auch vor Raub geschützt sein |
| E11 | Geschützte Imperien (Anfängerschutz) dürfen selbst auch nicht angreifen oder spionieren | Verhindert Ausnutzen des Schutzes |
| E12 | KI ist ein eigener Schritt `runAiTurns(state)` vor `advanceTick` – nicht Teil von `advanceTick` | Server/Frontend entscheiden, wann KI zieht; `advanceTick` bleibt reine Mechanik |
| E13 | KI nutzt für Angriffsentscheidungen die echten Verteidigungswerte (leichtes „Schummeln“) | MVP-Vereinfachung; später über eigene Spionageberichte |
| E14 | Kein Rassenbonus auf Flugzeit | plan.md erwähnt ihn, keine Rasse in 3.1 hat ihn; Feld wird bei Bedarf ergänzt |
| E15 | Schiffe zählen nur mit **0,25 Punkten je Kampfwert** in den Korridor | Bei Gewicht 1 galt jedes aufgerüstete Imperium sofort als „zu groß“ für Angriffe auf friedliche Nachbarn |
| E16 | Verlierer im Kampf und gescheiterte Spionage runden Verluste **auf** | Sonst greifen Kleinstflotten (1 Jäger) bzw. 2 Spione risikolos an |
| E17 | Kampfbericht enthält gerundete Kampfkraft inkl. Zufallsschwankung | Für Berichte reicht Ganzzahlgenauigkeit |
| E18 | KI rüstet über eine **Zielstärke** auf (`fleetPowerPerQuadrant`, `spiesPerQuadrant`) statt über einen festen Ausgabeanteil | Bei festem Anteil pendeln sich die Credits weit unter den Forschungskosten (150.000) ein – die KI würde nie forschen |
| E19 | Gebäude-Mix der KI summiert sich auf 1 (per Test abgesichert) | Sonst bleiben Quadranten dauerhaft frei und die KI annektiert nie |
| E20 | Web-Prototyp zeigt nur Ereignisse des eigenen Imperiums | Mit KI-Gegnern wäre das Log sonst unlesbar |

---

## 3. Arbeitspakete

- [x] **AP1 – Datenmodell & Konstanten**
  `Empire` um `fleets`, `protectedUntilTick`, `lastAttackTickByTarget`, `spyActionsUsed` erweitern; `GameState.nextFleetId`; neue Aktionen `LAUNCH_ATTACK`, `SPY`; neue Events. Alle Kampf-/Spionage-/Schutz-/KI-Konstanten in `constants.ts`. `STATE_VERSION` → 2. Kapazität zählt Flotten mit.

- [x] **AP2 – Schutzregeln (`protection.ts`)**
  `getEmpireScore`, `isNewbieProtected`, `isInSizeCorridor`, `checkCanAttack`, `checkCanSpy`. Tests für jede Regel.

- [x] **AP3 – Kampf (`combat.ts`)**
  `getFleetAttackPower`, `getDefensePower`, `getLossRate`, `resolveBattle` (rein, mit RNG), `removeQuadrants`. Tests: Bonusmultiplikation, Sieg/Niederlage, Verluste mit Modifikatoren, Eroberung inkl. Mindestgröße.

- [x] **AP4 – Flotten in Aktionen & Tick**
  `LAUNCH_ATTACK` validieren/anwenden; in `advanceTick`: Flotten bewegen, Kampf bei Ankunft, Rückflug, Rückkehr; Spionage-Zähler zurücksetzen. Tests über mehrere Ticks.

- [x] **AP5 – Spionage (`espionage.ts`)**
  `getSpyAttackPower`, `getSpyDefensePower`, `getSpySuccessChance`, Missionen Aufklärung/Raub/Sabotage, Verluste; Aktion `SPY`. Tests inkl. Chancen-Grenzen und Rassenboni.

- [x] **AP6 – KI (`ai.ts`)**
  `runAiTurns(state)`: für jedes KI-Imperium Ausbau nach Ziel-Gebäudemix, Annexion, Forschung nach Prioritätsliste, Schiffsbau, gelegentliche Spionage und Angriffe. Nur gültige Aktionen (über `validateAction`).
  Tests: Simulation mit 4 KI-Imperien über 300 Ticks ohne Fehler, Wachstum, Determinismus, mindestens eine Spionage und ein Kampf.

- [x] **AP7 – Abschluss**
  Web-Scaffold an neue Events anpassen und KI-Gegner hinzufügen; Immutability-/Determinismus-Tests auf neue Mechaniken erweitern; Grep-Check; `phase-002-combat-ai.md` + `plan.md` aktualisieren.

**Pflicht nach jedem AP:** `npm run typecheck` + `npm test` → Ergebnis ins Statuslog.

---

## 4. Statuslog

| Datum | AP | Was | Typecheck | Tests |
|---|---|---|---|---|
| 2026-12-05 | – | Phase-2-Plan erstellt | – | – |
| 2026-12-05 | AP1 | Datenmodell (Flotten, Schutzfelder, Spionagezähler, `nextFleetId`), Konstanten, `STATE_VERSION` 2, `reasons.ts` + `math.ts` ausgelagert, `.gitattributes` (LF) | ✅ | ✅ 74/74 |
| 2026-12-05 | AP2 | `protection.ts` (Punkte, Anfängerschutz, Korridor, Cooldown) | ✅ | ✅ 8 neu |
| 2026-12-05 | AP3 | `combat.ts` (Kampfkraft, Verluste, Eroberung, `resolveBattle`) | ✅ | ✅ 17 neu |
| 2026-12-05 | AP4+5 | `LAUNCH_ATTACK` + Flotten im Tick; `espionage.ts` + Aktion `SPY` | ✅ | ✅ 120/120 |
| 2026-12-05 | AP6 | `ai.ts` (`runAiTurns`, Profile je Rasse, Schiffsbau über Zielstärke) | ✅ | ✅ 10 neu |
| 2026-12-05 | AP7 | Immutability-Test über 200 KI-Ticks inkl. Kampf/Spionage; Web-Prototyp mit 3 KI-Gegnern, Imperienliste und neuen Ereignistexten; Grep-Check sauber | ✅ (beide Packages) | ✅ 131/131 |

---

## 5. Implementierungsnotizen

### 5.1 Kampf
- **Angriffskraft:** `Σ (anzahl × attack) × (1 + race.attack) × (1 + 0,04 × weaponTech) × (1 + Späher-Bonus)`
- **Verteidigungskraft:** `(Σ Heimatschiffe × defense + quadrants × QUADRANT_BASE_DEFENSE) × (1 + race.defense) × (1 + 0,04 × defenseBelt) × (1 + Späher-Bonus)`
- **Zufall:** beide Werte × `(1 + u)`, `u ∈ [−0,1; 0,1]` aus dem PRNG
- **Sieg:** Angriff > Verteidigung
- **Verlustraten:** Basis je Ausgang (Sieger klein, Verlierer groß) × Kräfteverhältnis, × `(1 + race.combatLosses) × (1 − 0,04 × reinforcedShields)`, begrenzt auf [0, 1]
- **Eroberung:** `quadrants × CONQUEST_RATE × (1 + race.conqueredQuadrants)`, mind. 1, Verteidiger behält mind. `MIN_EMPIRE_QUADRANTS`

### 5.2 Spionage
- **Spionageangriff:** `spies × spyAttack × (1 + race.spyAttack) × Missionsfaktor`
- **Spionageabwehr:** `(Spionageschiffe × spyDefense + quadrants × SPY_BASE_DEFENSE_PER_QUADRANT) × (1 + race.spyDefense)`
- **Erfolgschance:** `clamp(A / (A + D), 5 %, 95 %)`
- **Verluste:** bei Misserfolg/Erfolg Basisrate × `(1 + race.spyLosses)`
- **Missionen:** Aufklärung (Bericht über Ressourcen, Gebäude, Schiffe), Raub (Anteil an Credits/Titanium, gedeckelt pro Spion), Sabotage (Anteil der Kampfschiffe, gedeckelt pro Spion)

### 5.2a Module (Ist-Stand)
- `reasons.ts`: `REASONS`, `OK`, `fail`, `isPositiveInteger`, `hasOwn` (aus `actions.ts` ausgelagert, um Import-Zyklen mit `protection.ts` zu vermeiden)
- `math.ts`: `ceilSafe`, `floorSafe`, `roundSafe`, `clamp`
- `events.ts`: `EventEntry`, `appendEvents`
- `protection.ts`, `combat.ts`, `espionage.ts`: Formeln als einzeln exportierte, getestete Funktionen; `resolveBattle` / `resolveSpyMission` wenden sie an
- `tick.ts`: erst Wirtschaft aller Imperien, dann Flotten aller Imperien (sortierte IDs); `spyActionsUsed` wird pro Tick zurückgesetzt
- Zeilenenden: `.gitattributes` mit `* text=auto eol=lf` (vorher hatte `core.autocrlf=true` beim Checkout CRLF erzeugt)

### 5.3 Schutzregeln
- **Anfängerschutz:** bis Tick `NEWBIE_PROTECTION_TICKS`
- **Punkte:** Quadranten, Gebäude und Schiffswerte gewichtet (`getEmpireScore`)
- **Größenkorridor:** Ziel muss zwischen `SIZE_CORRIDOR_MIN` und `SIZE_CORRIDOR_MAX` × eigene Punkte liegen
- **Cooldown:** gleiches Ziel frühestens nach `ATTACK_COOLDOWN_TICKS` erneut angreifbar

---

### 5.4 KI (Ist-Stand)
- Zugreihenfolge je KI-Imperium: Ausbau (größtes Gebäude-Defizit zuerst) → Annexion (nur bei voller Bebauung) → Forschung (niedrigstes Level, Priorität als Tiebreak) → Spione/Kampfschiffe (stärkster bezahlbarer Typ) → Spionage (Chance pro Tick, zufälliges gültiges Ziel) → Angriff (Chance pro Tick, bestes Kräfteverhältnis ≥ `attackMargin`)
- Jede KI-Aktion läuft über `validateAction`; ungültige werden übersprungen (`tryApply`)
- Zufallsentscheidungen ziehen aus `state.rng` → komplette Simulationen sind reproduzierbar

### 5.5 Balancing-Beobachtungen (Simulation: 4 KI-Imperien, Seed 11, 400 Ticks)
- ~280 Spionagemissionen, 22 Angriffe, 281 Annexionen, 22 Forschungsabschlüsse
- Drakoniden wachsen durch Eroberung am stärksten (735 Quadranten), Eloniden fallen zurück (221)
- Titanium sammelt sich ungenutzt an (> 400.000) → Titanium-Senken oder geringere Minenproduktion prüfen
- Forschung kommt langsam voran (Konkurrenz mit Annexion um Credits)

## 6. Offene Punkte / Für spätere Phasen vorgemerkt
- Urlaubsmodus
- Rassenbonus auf Flugzeit (E14)
- KI-Angriffe auf Basis eigener Spionageberichte statt echter Werte (E13)
- Ereignis-Sichtbarkeit pro Imperium filtern (für Multiplayer, Phase 4)
- Balancing nach 5.5 (Titanium-Überschuss, Forschungstempo, Eloniden-Stärke)
- Klicktest des Web-Prototyps im Browser steht noch aus (Typecheck und Build geprüft)
