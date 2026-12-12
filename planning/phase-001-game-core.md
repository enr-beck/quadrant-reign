# Phase 1: Projekt-Setup & `game-core` Fundament

> Lebendes Dokument: Plan, aktueller Stand und Implementierungsnotizen für Phase 1.
> Nach jedem abgeschlossenen Arbeitspaket (AP) aktualisieren: Checkliste, Statuslog, Notizen.
> Übergeordneter Fahrplan: [plan.md](plan.md) · Regeln: [../CLAUDE.md](../CLAUDE.md)

**Status:** ✅ Abgeschlossen (2026-12-05) – 74 Tests grün, Typecheck grün, Web-Build grün
**Aktuelles AP:** – (nächster Schritt: Phase 2 mit eigener Datei `phase-02-<kurzname>.md`)

---

## 1. Ziel & Scope

Monorepo aufsetzen und den deterministischen, reinen Spielkern (`packages/game-core`) mit Wirtschaft, Bauschleifen und Forschung bauen. Dazu ein minimales Web-Scaffold, das beweist, dass `apps/web` den Kern importieren kann.

**In Phase 1:**
- npm-Workspace mit `packages/game-core` und `apps/web`, Vitest, Typecheck
- Seeded PRNG im `GameState`
- `types.ts` / `constants.ts` für Rassen, Gebäude, Schiffe, Forschung, GameState
- `validateAction()` / `applyAction()` für Quadrantenkauf, Gebäudebau/-abriss, Schiffsbau, Forschung
- `advanceTick()` für Produktion, Bau-/Schiffs-/Forschungsqueues, Event-Log
- Unit-Tests für Produktion, Kostenmodifikatoren, Bauschleifen, Validierung, Immutability, Determinismus

**Explizit NICHT in Phase 1** (→ Phase 2/3):
- Kampf, Flottenbewegungen, Spionage-Aktionen
- KI-Gegner
- Schutzregeln (Anfängerschutz, Größenkorridor, Cooldown)
- Echte UI-Ansichten, Auto-Tick, `localStorage`-Savegame

---

## 2. Entscheidungen

| # | Entscheidung | Begründung |
|---|---|---|
| E1 | **npm workspaces** (Node 24, npm 11) | Bereits vorhanden, kein zusätzliches Tooling; CLAUDE.md nennt `npm run typecheck` / `npm test` |
| E2 | `apps/web` als **Minimal-Scaffold** (Vite + React): Ressourcen + Button „Nächster Tick“ | User-Entscheidung; beweist Workspace-Integration, echte UI erst Phase 3 |
| E3 | **Pro Rasse eigene Schiffstypen** (je 4 Kampfschiffe + 1 Spionageschiff, eigene Namen) | User-Entscheidung; gleich die Zielstruktur aus plan.md 3.4 |
| E4 | game-core `tsconfig` mit `lib: ["ES2022"]`, **ohne DOM- und Node-Types** | Typecheck bricht, sobald DOM/Node-APIs im Kern genutzt werden |
| E5 | game-core exportiert direkt TS-Quellen (`"exports": "./src/index.ts"`) | Kein Build-Schritt nötig; Vite und Vitest verarbeiten TS direkt |
| E6 | Immutable Updates per Spread-Helper (`updateEmpire`), **kein `structuredClone`** | `structuredClone` ist ohne DOM-/Node-Lib nicht typisiert; explizite Updates sind nachvollziehbar |
| E7 | PRNG: **mulberry32**, State als uint32 in `GameState.rng`, rein funktional | Klein, schnell, serialisierbar |
| E8 | Kosten werden **beim Einreihen sofort abgezogen** | Einfach, kein „reservierter“ Zustand nötig |
| E9 | Pro Imperium **max. 1 aktive Forschung** | Klassisches Browsergame-Muster, einfache Validierung |
| E10 | Gebäude haben **Bauzeit in Ticks**; Quadranten im Bau gelten als belegt | plan.md spricht von „laufenden Bauaufträgen“ |
| E11 | `applyAction` validiert intern erneut und **wirft** bei ungültiger Aktion | Defensiv; Aufrufer (UI/Server) prüfen vorher mit `validateAction` |
| E12 | `DEMOLISH` bereits in Phase 1 | Phase-3-UI sieht „Bauen/Abreißen“ vor; Logik gehört in den Kern |
| E13 | **Kein `PRODUCTION`-Event** pro Tick (Abweichung vom Plan) | Würde das Log mit 1 Eintrag/Imperium/Tick fluten; Einnahmen sind jederzeit über `getCreditsPerTick`/`getTitaniumPerTick` ableitbar |
| E14 | Sofort wirkende Aktionen loggen eigene Events (`QUADRANTS_ANNEXED`, `BUILDINGS_DEMOLISHED`) | Nachvollziehbare Berichte; Bau-/Forschungsstarts loggen nicht, erst deren Abschluss |
| E15 | Rundung über `ceilSafe`/`floorSafe` mit `ROUNDING_EPSILON` | Gleitkomma-Fehler (z. B. 4000 × 0,75 × 0,65 = 1950.0000000000002) würden sonst 1 Credit zu viel kosten |
| E16 | Ablehnungsgründe als stabile Codes (`REASONS` in `actions.ts`) | UI/Server übersetzen sie; Tests prüfen auf exakte Codes |

---

## 3. Zielstruktur

```
package.json              # workspaces: packages/*, apps/*; scripts: typecheck, test, dev
tsconfig.base.json        # strict, ES2022, moduleResolution bundler
.gitignore                # node_modules, dist
packages/game-core/
  package.json            # @quadrant-reign/game-core, "exports": "./src/index.ts"
  tsconfig.json           # lib: ["ES2022"], keine DOM/Node-Types (nur src)
  tsconfig.test.json      # wie oben, inkl. test/
  vitest.config.ts
  src/
    index.ts              # öffentliche API (re-exportiert alle Module)
    types.ts              # alle Typen
    constants.ts          # ALLE Balancing-Werte
    rng.ts                # mulberry32
    modifiers.ts          # reine Berechnungsfunktionen (Produktion, Kosten, Kapazität, Boni)
    state.ts              # createInitialState, updateEmpire, getSortedEmpireIds
    events.ts             # appendEvents (fortlaufende IDs + Log-Cap)
    actions.ts            # validateAction, applyAction, REASONS
    tick.ts               # advanceTick
  test/
    helpers.ts            # makeEmpire, deepFreeze
    rng / constants / state / modifiers / actions / tick / immutability (*.test.ts)
apps/web/
  package.json  vite.config.ts  tsconfig.json  index.html
  src/ main.tsx  App.tsx  styles.css  # nur Anzeige + Aufruf der game-core-API
```

Root-Scripts:
- `typecheck` → `npm run typecheck --workspaces` (je Package `tsc --noEmit`)
- `test` → `npm run test --workspaces --if-present` (game-core: `vitest run`)
- `dev` → `npm run dev -w apps/web`

---

## 4. Arbeitspakete

- [x] **AP1 – Workspace-Setup**
  Root-`package.json`, `tsconfig.base.json`, `.gitignore`, game-core-Package mit Vitest, Smoke-Test.
  Check: `npm install`, `npm run typecheck`, `npm test`.

- [x] **AP2 – PRNG (`rng.ts`)**
  `createRng(seed) => RngState`, `nextFloat(rng) => [number, RngState]`, `nextInt(rng, min, max) => [number, RngState]`.
  Tests: gleicher Seed ⇒ gleiche Folge; Werte in [0,1); `nextInt` in Grenzen; Eingabe unverändert.

- [x] **AP3 – `types.ts` + `constants.ts`**
  - Typen: `RaceId` (`terran | drakonid | elonid | collective`), `BuildingId` (`spaceport | titaniumMine | dock | scoutStation | constructionHall`), `ResearchId` (7 Technologien), `ShipTypeId`, `ShipDef`, `Empire`, `GameState`, `PlayerAction`, `GameEvent`, `ValidationResult`.
  - Konstanten: `RACES` (alle Boni aus plan.md 3.1, auch die erst in Phase 2 genutzten), `BUILDINGS`, `SHIPS` (4 Rassen × 5 Typen), `RESEARCH`, Startwerte, Kapazität, Annex-Formel, `MAX_EVENT_LOG`.

- [x] **AP4 – `modifiers.ts`** (reine Funktionen, siehe Formeln in Abschnitt 6)
  `getCreditsPerTick`, `getTitaniumPerTick`, `getShipCapacity`, `getUsedCapacity`, `getScoutStationBonus`, `getConstructionHallDiscount`, `getShipCost`, `getShipBuildTicks`, `getAnnexCost`, `getResearchCost`, `getFreeQuadrants`.
  Tests je Formel inkl. Caps und Rassenunterschiede.

- [x] **AP5 – `state.ts`**
  `createInitialState({ seed, players: { name, race, isAI }[] })` → Startimperien mit Startwerten aus `constants.ts`.

- [x] **AP6 – `actions.ts`**
  `validateAction` / `applyAction` für `ANNEX_QUADRANTS`, `BUILD`, `DEMOLISH`, `BUILD_SHIPS`, `START_RESEARCH`.
  Tests: je Aktion Positivfall + alle Negativfälle (siehe Abschnitt 6.3).

- [x] **AP7 – `tick.ts`**
  `advanceTick(state)`: Tick +1, Produktion, Queues runterzählen, Fertigstellungen anwenden, Events erzeugen, Log kappen. Imperien in sortierter ID-Reihenfolge.
  Tests: Produktion pro Tick, Bauschleifen über mehrere Ticks, Forschungsabschluss wirkt auf Folgeformeln, Log-Cap.

- [x] **AP8 – Immutability, Determinismus, Web-Scaffold, Abschluss**
  Deep-freeze-Tests für `applyAction`/`advanceTick`; „gleicher Seed + gleiche Aktionen ⇒ identischer State nach N Ticks“; JSON-Roundtrip.
  `apps/web` minimal (Vite + React): State in `useState`, Ressourcen/Tick/letzte Events anzeigen, Button „Nächster Tick“.
  Grep-Check: kein `Math.random`, keine `react`/`window`/`document`-Nutzung in `packages/game-core`.
  `phase-001-game-core.md` + `plan.md` final aktualisieren.

**Pflicht nach jedem AP:** `npm run typecheck` + `npm test` → Ergebnis ins Statuslog.

---

## 5. Statuslog

| Datum | AP | Was | Typecheck | Tests |
|---|---|---|---|---|
| 2026-12-05 | – | Phase-1-Plan erstellt (`planning/phase-001-game-core.md`) | – | – |
| 2026-12-05 | AP1 | npm workspaces, `tsconfig.base.json`, game-core mit Vitest, Smoke-Test | ✅ | ✅ 1/1 |
| 2026-12-05 | AP2 | `rng.ts` (mulberry32, rein funktional) | ✅ | ✅ 8/8 |
| 2026-12-05 | AP3 | `types.ts`, `constants.ts` (4 Rassen, 5 Gebäude, 20 Schiffe, 7 Forschungen) | ✅ | ✅ 12/12 |
| 2026-12-05 | AP4+5 | `modifiers.ts` (alle Formeln), `state.ts` (`createInitialState`, `updateEmpire`) | ✅ | ✅ 36/36 |
| 2026-12-05 | AP6 | `actions.ts` (5 Aktionen, `REASONS`), `events.ts` | ✅ | ✅ 62/62 |
| 2026-12-05 | AP7 | `tick.ts` (`advanceTick`), `index.ts` als öffentliche API, Smoke-Test entfernt | ✅ | ✅ 69/69 |
| 2026-12-05 | AP8 | Immutability-, Determinismus- und JSON-Tests; `apps/web` (Vite 8 + React 19) baut; Grep-Check sauber | ✅ (beide Packages) | ✅ 74/74 |

---

## 6. Implementierungsnotizen

### 6.1 Datenmodell (Entwurf)

```ts
type RngState = number; // uint32

interface Empire {
  id: EmpireId; name: string; race: RaceId; isAI: boolean;
  resources: { credits: number; titanium: number };
  quadrants: number;                          // Gesamtzahl
  buildings: Record<BuildingId, number>;      // fertige Gebäude
  ships: Partial<Record<ShipTypeId, number>>;
  research: Record<ResearchId, number>;       // Level
  buildQueue: { building: BuildingId; count: number; ticksLeft: number }[];
  shipQueue:  { shipType: ShipTypeId; count: number; ticksLeft: number }[];
  activeResearch: { research: ResearchId; ticksLeft: number } | null;
}

interface GameState {
  version: 1; tick: number; rng: RngState;
  empires: Record<EmpireId, Empire>;
  events: GameEvent[]; nextEventId: number;
}

type PlayerAction =
  | { type: 'ANNEX_QUADRANTS'; empireId: EmpireId; count: number }
  | { type: 'BUILD';           empireId: EmpireId; building: BuildingId; count: number }
  | { type: 'DEMOLISH';        empireId: EmpireId; building: BuildingId; count: number }
  | { type: 'BUILD_SHIPS';     empireId: EmpireId; shipType: ShipTypeId; count: number }
  | { type: 'START_RESEARCH';  empireId: EmpireId; research: ResearchId };

type ValidationResult = { ok: true } | { ok: false; reason: string };
```

### 6.2 Formeln (alle Faktoren in `constants.ts`)

- **Anteil Gebäudetyp in %:** `pct(b) = buildings[b] / quadrants × 100`
- **Credits/Tick:** `spaceports × 200 × (1 + raceCreditsBonus + 0,05 × lvl(Wirtschaftsentwicklung))`
- **Titanium/Tick:** `mines × 50 × (1 + 0,05 × lvl(Tiefenbohrer))`
- **Späher-Bonus (Angriff/Verteidigung):** `min(pct(scoutStation) × 0,01, 0,40)` – in Phase 1 nur berechnet, genutzt ab Phase 2
- **Konstruktionshallen-Rabatt:** `min(pct(constructionHall) × 0,025, 0,50)`
- **Schiffskosten:** `ceil(base × (1 − hallRabatt) × (1 − raceShipDiscount[kind]))` – getrennt für Credits & Titanium
- **Schiffsbauzeit:** `max(1, baseTicks − lvl(Modulare Werften))`
- **Kapazität:** `floor(((10 + lvl(Erw. Planetenkapazität)) × quadrants + docks × 20) × (1 + raceCapacityBonus))`
- **Belegte Kapazität:** Summe aller Schiffe + Schiffe in der Queue (Kampf- und Spionageschiffe teilen sich die Kapazität)
- **Freie Quadranten:** `quadrants − Σ buildings − Σ buildQueue.count`
- **Annex-Kosten (count Quadranten):** Summe über jeden neuen Quadranten `(ANNEX_BASE + ANNEX_PER_QUADRANT × aktuelleAnzahl) × (1 − raceAnnexDiscount)`, aufgerundet
- **Forschungskosten:** `ceil(150.000 × (1 + RESEARCH_COST_GROWTH × Σ abgeschlossene Level))`

### 6.3 Validierungsregeln

| Aktion | Prüfungen |
|---|---|
| alle | Imperium existiert; `count` ist positive Ganzzahl |
| `ANNEX_QUADRANTS` | genug Credits für `getAnnexCost` |
| `BUILD` | gültiges Gebäude; `count ≤ freie Quadranten`; genug Credits/Titanium |
| `DEMOLISH` | gültiges Gebäude; `count ≤ fertige Gebäude dieses Typs`; keine Rückerstattung (vorläufig) |
| `BUILD_SHIPS` | Schiffstyp existiert und gehört zur Rasse; Kapazität reicht; genug Credits/Titanium |
| `START_RESEARCH` | gültige Forschung; keine aktive Forschung; genug Credits |

Reasons als kurze, stabile englische Codes-Strings (z. B. `"INSUFFICIENT_CREDITS"`), damit UI/Server sie übersetzen können. *(Vorläufig – bei Bedarf anpassen.)*

### 6.4 Tick-Reihenfolge (`advanceTick`)
1. `tick + 1`
2. Für jedes Imperium (sortierte IDs):
   1. Produktion gutschreiben (mit den Werten **vor** Fertigstellungen dieses Ticks); kein Event, siehe E13
   2. `buildQueue` −1; fertige Einträge zu `buildings` → `BUILDING_COMPLETED`
   3. `shipQueue` −1; fertige Einträge zu `ships` → `SHIPS_COMPLETED`
   4. `activeResearch` −1; bei 0 Level +1 → `RESEARCH_COMPLETED`
3. Events anhängen, auf `MAX_EVENT_LOG` kappen (älteste fallen raus)

### 6.5 Vorläufige Balancing-Startwerte (in `constants.ts`, später justieren)
- Start: 50 Quadranten, 50.000 Credits, 10.000 Titanium, 10 Weltraumhäfen, 5 Titanium-Minen
- Gebäude: ~2.000 Credits / ~200 Titanium, 3 Ticks Bauzeit (je Gebäude eigene Werte)
- Annex: Basis 1.000 Credits + 20 Credits × aktuelle Quadrantenzahl
- Forschung: Basis 150.000 Credits, +10 % je abgeschlossenem Level, 12 Ticks Dauer
- `MAX_EVENT_LOG`: 200

### 6.6 Schiffstypen (Namen/Werte in AP3 festlegen)
Je Rasse 4 Kampfschiffe (leicht → schwer) + 1 Spionageschiff, eigenständige Namen (keine Originalnamen). Werte: Angriff, Verteidigung, Spionageangriff/-abwehr, Credits, Titanium, Bauzeit.

---

### 6.7 Tooling & Konventionen (Ist-Stand)
- Versionen: TypeScript 7, Vitest 5, Vite 8, React 19. Root-devDependencies: `typescript`, `vitest`; `apps/web`: `vite`, `@vitejs/plugin-react`, React + Types.
- `tsconfig.base.json` zusätzlich mit `noUncheckedIndexedAccess` und `verbatimModuleSyntax` → Typ-Imports immer mit `import type`.
- Tests importieren explizit aus `vitest` (keine Globals); game-core typecheckt `src` und `src + test` getrennt.
- `vitest.config.ts` und `vite.config.ts` werden nicht typgeprüft (reine Konfiguration).
- Test-Helfer: `test/helpers.ts` → `makeEmpire(race, overrides)`, `deepFreeze(obj)`.
- Reinheits-Check: `grep -rnE "Math\.random|window\.|document\.|localStorage|structuredClone" packages/game-core/src` muss leer sein; zusätzlich ersetzt ein Test `Math.random` durch eine werfende Funktion.
- Der PRNG wird in Phase 1 noch nicht verbraucht (keine Zufallsmechanik); erste Nutzung in Phase 2 (Kampf/Spionage).
- `apps/web`: `npm run dev` startet den Prototyp. Typecheck und Build sind geprüft, ein Klicktest im Browser steht noch aus.

## 7. Offene Punkte / Für Phase 2 vorgemerkt
- Rassenboni für Kampf/Spionage (Angriff, Verteidigung, Verluste, Spionage, +1 Spionageaktion/Tick) sind in `RACES` hinterlegt, aber erst in Phase 2 wirksam.
- Späher-Stationen-Bonus wird berechnet, aber erst im Kampf (Phase 2) angewendet.
- Forschungen „Waffentechnologie“, „Verteidigungsgürtel“, „Verstärkte Schilde“ sind erforschbar, wirken aber erst ab Phase 2.
- Rückerstattung beim Abriss? (vorläufig: keine)
- Abbruch laufender Aufträge? (vorläufig: nicht vorgesehen)
- `getResearchCost` ist für alle Forschungen gleich (hängt nur an der Summe aller Level) – ggf. später pro Forschung differenzieren.
- `apps/web` nutzt `Date.now()` als Seed für neue Spiele (erlaubt, da außerhalb des Kerns).
- Die Balancing-Werte (Abschnitt 6.5) sind ungeprüfte Startwerte – mit KI-Simulationen in Phase 2 überprüfen.
