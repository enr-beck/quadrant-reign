import { describe, expect, it } from 'vitest';
import {
  emptyCombatProfile,
  formatIntel,
  formatIntelCode,
  getCalculatorShipTypes,
  getMinimumFleetForSureWin,
  getWinChance,
  intelToProfile,
  parseIntel,
  simulateCombat,
  type IntelSnapshot,
} from '../src/calculator';
import { getDefensePower, getFleetAttackPower, resolveBattle } from '../src/combat';
import {
  ASSIMILATOR_SHARE_PER_SHIP,
  BUILDING_IDS,
  EMBER_BOMBER_BUILDINGS_PER_SHIP,
  EMBER_BOMBER_MAX_PER_BATTLE,
  HOARD_RAIDER_CARGO_PER_SHIP,
  HOARD_RAIDER_SHARE,
  INTEL_CODE_ORDER,
  SHIP_TYPE_IDS,
  QUADRANT_BASE_DEFENSE,
  RESEARCH,
  RESEARCH_IDS,
  SALVAGE_CARRIER_MAX_SHARE,
  SALVAGE_CARRIER_SHIPS_PER_CARRIER,
} from '../src/constants';
import { countShips } from '../src/ships';
import { updateEmpire } from '../src/state';
import type { BuildingId, CombatProfile, ResearchId } from '../src/types';
import { testGame } from './helpers';

const zeros = <K extends string>(ids: readonly K[]) => Object.fromEntries(ids.map((id) => [id, 0])) as Record<K, number>;

function profile(p: Partial<CombatProfile> & Pick<CombatProfile, 'race'>): CombatProfile {
  return { quadrants: 100, ships: {}, buildings: zeros<BuildingId>(BUILDING_IDS), research: zeros<ResearchId>(RESEARCH_IDS), ...p };
}

describe('getWinChance', () => {
  it('Grenzfälle: keine Kraft, keine Verteidigung, sicher, chancenlos', () => {
    expect(getWinChance(0, 100)).toBe(0);
    expect(getWinChance(10, 0)).toBe(1);
    expect(getWinChance(123, 100)).toBe(1); // 123 × 0,9 > 100 × 1,1
    expect(getWinChance(81, 100)).toBe(0); // 81 × 1,1 ≤ 100 × 0,9
  });

  it('gleiche Kräfte: 50 %', () => {
    expect(getWinChance(100, 100)).toBeCloseTo(0.5, 10);
  });

  it('stimmt mit einer Monte-Carlo-Schätzung überein und steigt mit dem Angriff', () => {
    let previous = 0;
    for (const attack of [85, 92, 100, 105, 115, 121]) {
      const chance = getWinChance(attack, 100);
      expect(chance).toBeGreaterThanOrEqual(previous);
      previous = chance;
      // feines Gitter über beide Zufallsfaktoren
      const steps = 400;
      let wins = 0;
      for (let i = 0; i < steps; i++) {
        for (let j = 0; j < steps; j++) {
          const x = 0.9 + (0.2 * (i + 0.5)) / steps;
          const y = 0.9 + (0.2 * (j + 0.5)) / steps;
          if (attack * x > 100 * y) wins++;
        }
      }
      expect(chance).toBeCloseTo(wins / (steps * steps), 2);
    }
  });
});

describe('simulateCombat', () => {
  const attacker = profile({ race: 'drakonid', ships: { drakonidFlameCruiser: 20 } });
  // seit Phase 65 ohne Grundverteidigung: 60 statt 30 Fregatten + 100 Quadranten × 1
  const defender = profile({ race: 'terran', ships: { terranEscortFrigate: 60 } });

  it('Kräfte und Spannen nach denselben Formeln wie der Kampf', () => {
    const sim = simulateCombat(attacker, defender, attacker.ships);
    expect(sim.attackPower).toBeCloseTo(getFleetAttackPower(attacker, attacker.ships));
    expect(sim.defensePower).toBeCloseTo(getDefensePower(defender));
    expect(sim.attackMin).toBeCloseTo(sim.attackPower * 0.9);
    expect(sim.defenseMax).toBeCloseTo(sim.defensePower * 1.1);
    expect(sim.defenseFromQuadrants).toBeCloseTo(100 * QUADRANT_BASE_DEFENSE);
    expect((sim.defenseFromShips + sim.defenseFromQuadrants) * sim.defenseMultiplier).toBeCloseTo(sim.defensePower);
  });

  it('Forschung und Späher-Stationen des Gegners erhöhen seine Verteidigung', () => {
    const plain = simulateCombat(attacker, defender, attacker.ships);
    const stronger = simulateCombat(
      attacker,
      { ...defender, research: { ...defender.research, defenseBelt: 3 }, buildings: { ...defender.buildings, scoutStation: 20 } },
      attacker.ships,
    );
    expect(stronger.defenseMultiplier).toBeCloseTo(plain.defenseMultiplier * (1 + 3 * RESEARCH.defenseBelt.effectPerLevel) * 1.2, 5); // Späher 20 %
    expect(stronger.defenderScoutBonus).toBeCloseTo(0.2);
    expect(stronger.winChance).toBeLessThanOrEqual(plain.winChance);
  });

  it('nennt je Schiffstyp die zusätzliche Anzahl für einen sicheren Sieg – genau die kleinste', () => {
    const sim = simulateCombat(attacker, defender, attacker.ships);
    expect(sim.winChance).toBeLessThan(1);
    const extra = sim.extraForSureWin.drakonidFlameCruiser!;
    expect(extra).toBeGreaterThan(0);
    const fleet = (n: number) => ({ drakonidFlameCruiser: 20 + n });
    expect(simulateCombat(attacker, defender, fleet(extra)).winChance).toBe(1);
    expect(simulateCombat(attacker, defender, fleet(extra - 1)).winChance).toBeLessThan(1);
    // nur eigene Kampfschiffe mit Angriff
    for (const id of Object.keys(sim.extraForSureWin)) expect(id.startsWith('drakonid')).toBe(true);
  });

  it('Angriffs-Status des Ziels senkt nur Verluste und Eroberung, nicht die Siegchance', () => {
    const big = { drakonidWyrmDreadnought: 200 };
    const white = simulateCombat(attacker, defender, big, { siege: 'white' });
    const red = simulateCombat(attacker, defender, big, { siege: 'red' });
    expect(red.winChance).toBe(white.winChance);
    expect(red.expected.quadrantsConquered).toBeLessThan(white.expected.quadrantsConquered);
  });

  it('Untergrundhangars des Gegners retten Schiffe auch in der Vorhersage', () => {
    const big = { drakonidWyrmDreadnought: 200 };
    const sheltered = simulateCombat(attacker, { ...defender, buildings: { ...defender.buildings, undergroundHangar: 5 } }, big);
    expect(sheltered.expected.defenderResult.sheltered).toBeGreaterThan(0);
  });

  it('das echte Kampfergebnis liegt in der Spanne und folgt der Vorhersage bei sicherem Ausgang', () => {
    const A = 'empire-01';
    const B = 'empire-02';
    let state = testGame({ seed: 3, players: ['drakonid', 'terran:ai'] });
    state = updateEmpire(state, B, (e) => ({ ...e, ships: { terranEscortFrigate: 40 } }));
    const fleets = [{ drakonidFlameCruiser: 10 }, { drakonidFlameCruiser: 40 }, { drakonidWyrmDreadnought: 100 }];
    for (const fleet of fleets) {
      const sim = simulateCombat(state.empires[A]!, state.empires[B]!, fleet);
      for (let seed = 0; seed < 30; seed++) {
        const out = resolveBattle({ ...state, rng: seed }, A, B, fleet);
        expect(out.report.attackPower).toBeGreaterThanOrEqual(Math.floor(sim.attackMin));
        expect(out.report.attackPower).toBeLessThanOrEqual(Math.ceil(sim.attackMax));
        expect(out.report.defensePower).toBeGreaterThanOrEqual(Math.floor(sim.defenseMin));
        expect(out.report.defensePower).toBeLessThanOrEqual(Math.ceil(sim.defenseMax));
        if (sim.winChance === 1) expect(out.report.attackerWon).toBe(true);
        if (sim.winChance === 0) expect(out.report.attackerWon).toBe(false);
      }
    }
  });
});

describe('getMinimumFleetForSureWin', () => {
  const attacker = profile({ race: 'drakonid' });
  const defender = profile({ race: 'terran', ships: { terranEscortFrigate: 30 } });
  const home = { drakonidClawFighter: 5, drakonidScaleFrigate: 40, drakonidFlameCruiser: 100, drakonidWyrmDreadnought: 100 };

  it('füllt mit den schwächsten Angriffsschiffen zuerst auf und nimmt vom letzten Typ genau die kleinste Anzahl', () => {
    const { fleet, sufficient } = getMinimumFleetForSureWin(attacker, defender, home);
    expect(sufficient).toBe(true);
    // Jäger (Angriff 4) komplett, dann Kreuzer (6); ohne Angriff (Fregatte) und Dreadnought bleiben daheim
    expect(fleet.drakonidClawFighter).toBe(5);
    expect(fleet.drakonidScaleFrigate).toBeUndefined();
    expect(fleet.drakonidWyrmDreadnought).toBeUndefined();
    const cruisers = fleet.drakonidFlameCruiser!;
    expect(cruisers).toBeGreaterThan(0);
    expect(simulateCombat(attacker, defender, fleet).winChance).toBe(1);
    expect(simulateCombat(attacker, defender, { ...fleet, drakonidFlameCruiser: cruisers - 1 }).winChance).toBeLessThan(1);
  });

  it('reichen schon wenige kleine Schiffe, bleibt der Rest daheim', () => {
    const weak = profile({ race: 'terran', quadrants: 1 });
    const { fleet, sufficient } = getMinimumFleetForSureWin(attacker, weak, home);
    expect(sufficient).toBe(true);
    expect(Object.keys(fleet)).toEqual(['drakonidClawFighter']);
    expect(simulateCombat(attacker, weak, fleet).winChance).toBe(1);
    expect(simulateCombat(attacker, weak, { drakonidClawFighter: fleet.drakonidClawFighter! - 1 }).winChance).toBeLessThan(1);
  });

  it('reicht die Heimatflotte nicht, kommen alle Angriffsschiffe mit und sufficient ist false', () => {
    const { fleet, sufficient } = getMinimumFleetForSureWin(attacker, defender, { drakonidClawFighter: 3, drakonidScaleFrigate: 40 });
    expect(sufficient).toBe(false);
    expect(fleet).toEqual({ drakonidClawFighter: 3 });
    expect(getMinimumFleetForSureWin(attacker, defender, {})).toEqual({ fleet: {}, sufficient: false });
  });
});

describe('formatIntel / parseIntel', () => {
  const intel: IntelSnapshot = {
    race: 'nyxari',
    targetId: 'empire-07',
    tick: 588,
    quadrants: 240,
    resources: { credits: 12_345, titanium: 678, nexium: 90 },
    buildings: { ...zeros<BuildingId>(BUILDING_IDS), spaceport: 80, scoutStation: 12, undergroundHangar: 3 },
    ships: { nyxariLightGlider: 150, nyxariSpectralCruiser: 7 },
    research: { ...zeros<ResearchId>(RESEARCH_IDS), defenseBelt: 4, weaponTech: 2 },
  };

  it('Rundlauf: Format einlesen ergibt dieselben Daten', () => {
    const code = formatIntel(intel);
    expect(code.startsWith('[QR-INTEL v1 race=nyxari')).toBe(true);
    expect(code).not.toContain('\n');
    expect(parseIntel(code)).toEqual({ ok: true, intel, unknown: [] });
  });

  it('findet den Block in Text drumherum, auch mit zusätzlichen Leerzeichen und Umbrüchen', () => {
    const code = formatIntel(intel).replace(/ /g, '  \n ');
    const result = parseIntel(`[12:01] Cap: hier der Bericht ${code} viel Spaß`);
    expect(result.ok).toBe(true);
  });

  it('Ohne Ziel und Tick; fehlende Werte zählen als 0', () => {
    const result = parseIntel('[QR-INTEL v1 race=terran q=50 b= s=terranEscortFrigate:3 r=]');
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.intel.targetId).toBeUndefined();
    expect(result.intel.buildings.spaceport).toBe(0);
    expect(result.intel.resources).toEqual({ credits: 0, titanium: 0 });
  });

  it('unbekannte IDs werden gemeldet und ignoriert', () => {
    const result = parseIntel('[QR-INTEL v1 race=terran q=50 b=laserTower:3 s=terranEscortFrigate:3 r=]');
    expect(result).toMatchObject({ ok: true, unknown: ['laserTower'] });
  });

  it('lehnt fehlerhafte Blöcke ab', () => {
    expect(parseIntel('kein Bericht')).toEqual({ ok: false, reason: 'NOT_FOUND' });
    expect(parseIntel('[QR-INTEL v9 race=terran q=1]')).toEqual({ ok: false, reason: 'UNSUPPORTED_VERSION' });
    for (const bad of [
      '[QR-INTEL v1 race=elves q=1]',
      '[QR-INTEL v1 race=terran]',
      '[QR-INTEL v1 race=terran q=-5]',
      '[QR-INTEL v1 race=terran q=5 s=terranEscortFrigate:1.5]',
      '[QR-INTEL v1 race=terran q=5 s=terranEscortFrigate]',
      '[QR-INTEL v1 race=terran q=5 target=<script>]',
      '[QR-INTEL v1 race=terran q=99999999999999]',
      '[QR-INTEL v1 race=terran q=5 junk]',
    ]) {
      expect(parseIntel(bad)).toEqual({ ok: false, reason: 'INVALID' });
    }
  });

  describe('kurzer Code, Version 2 (0.99.0)', () => {
    it('Rundlauf, nur Wortzeichen (Doppelklick markiert alles) und deutlich kürzer als v1', () => {
      const code = formatIntelCode(intel);
      expect(code).toMatch(/^QRINTEL2_nyxari_[A-Za-z0-9_]+$/);
      expect(code.length).toBeLessThan(formatIntel(intel).length / 2);
      expect(parseIntel(code)).toEqual({ ok: true, intel, unknown: [] });
      // im Chat mit Text drumherum
      expect(parseIntel(`[12:01] Cap: hier ${code}, viel Spaß`)).toEqual({ ok: true, intel, unknown: [] });
    });

    it('vollständiger großer Bericht bleibt kurz (v1 ≈ 840 Zeichen)', () => {
      const big: IntelSnapshot = {
        ...intel,
        tick: 12_345,
        resources: { credits: 987_654_321, titanium: 45_678_901, nexium: 3_456_789 },
        buildings: Object.fromEntries(BUILDING_IDS.map((id, i) => [id, 100 + i * 37])) as Record<BuildingId, number>,
        ships: Object.fromEntries(SHIP_TYPE_IDS.filter((id) => id.startsWith('nyxari')).map((id, i) => [id, 5_000 + i * 999])),
        research: Object.fromEntries(RESEARCH_IDS.map((id, i) => [id, 1 + (i % 10)])) as Record<ResearchId, number>,
      };
      const code = formatIntelCode(big);
      expect(code.length).toBeLessThan(200);
      expect(parseIntel(code)).toEqual({ ok: true, intel: big, unknown: [] });
    });

    it('nicht aufgeklärt (x), leer (keine), ohne Tick, Ziel und Nexium', () => {
      const partial: IntelSnapshot = { race: 'terran', quadrants: 50, resources: { credits: 0, titanium: 7 }, buildings: zeros<BuildingId>(BUILDING_IDS), ships: {} };
      const code = formatIntelCode(partial);
      expect(code).toBe('QRINTEL2_terran___1e_0_7____x');
      expect(parseIntel(code)).toEqual({ ok: true, intel: partial, unknown: [] });
    });

    it('jede aktuelle ID hat eine feste Position (INTEL_CODE_ORDER nur hinten erweitern)', () => {
      for (const [list, ids] of [
        [INTEL_CODE_ORDER.buildings, BUILDING_IDS],
        [INTEL_CODE_ORDER.ships, SHIP_TYPE_IDS],
        [INTEL_CODE_ORDER.research, RESEARCH_IDS],
      ] as const) {
        for (const id of ids) expect(list, id).toContain(id);
        expect(new Set(list).size).toBe(list.length);
      }
      // Positionen der ersten Einträge sind eingefroren: alte Codes dürfen sich nicht verschieben
      expect(INTEL_CODE_ORDER.buildings.slice(0, 3)).toEqual(['spaceport', 'titaniumMine', 'dock']);
      expect(INTEL_CODE_ORDER.ships[0]).toBe('terranPatrolFighter');
      expect(INTEL_CODE_ORDER.research[0]).toBe('economicDevelopment');
    });

    it('Positionen über 25 mit zwei Buchstaben; unbekannte Positionen werden gemeldet', () => {
      const late = INTEL_CODE_ORDER.ships[30]!;
      const code = formatIntelCode({ ...intel, ships: { [late]: 4 } });
      expect(code).toContain('_BE4_');
      expect(parseIntel(code)).toMatchObject({ ok: true, intel: { ships: { [late]: 4 } } });
      expect(parseIntel('QRINTEL2_terran___1e_0_0__ZZ3__')).toMatchObject({ ok: true, unknown: ['b#675'] });
    });

    it('lehnt fehlerhafte Codes ab, erkennt künftige Versionen', () => {
      expect(parseIntel('QRINTEL3_terran_irgendwas')).toEqual({ ok: false, reason: 'UNSUPPORTED_VERSION' });
      expect(parseIntel('xQRINTEL2_terran___1e_0_0___')).toEqual({ ok: false, reason: 'NOT_FOUND' });
      for (const bad of [
        'QRINTEL2_elves___1e_0_0___',
        'QRINTEL2_terran___1e_0_0__',
        'QRINTEL2_terran______0_0___',
        'QRINTEL2_terran___1e_0_0__A__',
        'QRINTEL2_terran___1e_0_0__a1__',
        'QRINTEL2_terran___zzzzzzzzz_0_0___',
      ]) {
        expect(parseIntel(bad), bad).toEqual({ ok: false, reason: 'INVALID' });
      }
    });
  });

  it('intelToProfile und emptyCombatProfile liefern vollständige Profile', () => {
    const p = intelToProfile(intel);
    expect(p).toEqual({ race: 'nyxari', quadrants: 240, ships: intel.ships, buildings: intel.buildings, research: intel.research });
    const empty = emptyCombatProfile('terran');
    expect(Object.keys(empty.buildings)).toEqual(BUILDING_IDS);
    expect(Object.values(empty.research).every((v) => v === 0)).toBe(true);
  });
});

describe('simulateCombat: Spezialschiffe nach dem Kampf (Phase 103)', () => {
  const weak = (race: CombatProfile['race'], extra: Partial<CombatProfile> = {}) => profile({ race, quadrants: 50, ...extra });

  it('getCalculatorShipTypes: Angriffsschiffe und Spezialschiffe mit Wirkung nach dem Kampf', () => {
    const terran = getCalculatorShipTypes('terran');
    expect(terran).toContain('terranSalvageCarrier');
    expect(terran).toContain('terranLineCruiser');
    expect(terran).not.toContain('terranEscortFrigate');
    expect(getCalculatorShipTypes('korund')).not.toContain('korundDeepDriller');
    expect(getCalculatorShipTypes('chitari')).not.toContain('chitariNestShip');
    expect(getCalculatorShipTypes('drakonid')).toContain('drakonidHoardRaider');
  });

  it('Bergungsträger holen nach einem Sieg eigene Verluste zurück, auch als Verteidiger', () => {
    const attacker = profile({ race: 'terran', ships: { terranLineCruiser: 400, terranSalvageCarrier: 10 } });
    const sim = simulateCombat(attacker, weak('drakonid', { ships: { drakonidFlameCruiser: 400 } }), attacker.ships);
    expect(sim.expected.attackerWon).toBe(true);
    const lost = sim.expected.attackerResult.losses.terranLineCruiser ?? 0;
    expect(lost).toBeGreaterThan(0);
    expect(sim.aftermath.recovered.terranLineCruiser).toBe(Math.min(10 * SALVAGE_CARRIER_SHIPS_PER_CARRIER, Math.floor(lost * SALVAGE_CARRIER_MAX_SHARE)));

    const defender = profile({ race: 'terran', ships: { terranLineCruiser: 400, terranSalvageCarrier: 10 } });
    const lostAttack = simulateCombat(profile({ race: 'drakonid' }), defender, { drakonidFlameCruiser: 50 });
    expect(lostAttack.expected.attackerWon).toBe(false);
    expect(countShips(lostAttack.aftermath.recovered)).toBeLessThanOrEqual(countShips(lostAttack.expected.defenderResult.losses));
  });

  it('Hortplünderer: Beute aus den bekannten Vorräten, ohne Bericht offen', () => {
    const attacker = profile({ race: 'drakonid', ships: { drakonidFlameCruiser: 200, drakonidHoardRaider: 2 } });
    const defender = weak('terran');
    const withRes = simulateCombat(attacker, defender, attacker.ships, { defenderResources: { credits: 100_000, titanium: 0, nexium: 400 } });
    expect(withRes.aftermath.plundered).toEqual({ credits: 100_000 * HOARD_RAIDER_SHARE, titanium: 0, nexium: 400 * HOARD_RAIDER_SHARE });
    expect(withRes.aftermath.plunderUnknown).toBe(false);
    const unknown = simulateCombat(attacker, defender, attacker.ships);
    expect(unknown.aftermath.plundered).toBeUndefined();
    expect(unknown.aftermath.plunderUnknown).toBe(true);
    // Laderaum begrenzt Credits und Titanium
    const big = simulateCombat(attacker, defender, attacker.ships, { defenderResources: { credits: 1_000_000, titanium: 0 } });
    expect(big.aftermath.plundered?.credits).toBe(2 * HOARD_RAIDER_CARGO_PER_SHIP);
  });

  it('Assimilatoren übernehmen gegnerische Verluste bis zur freien Kapazität', () => {
    const attacker = profile({ race: 'collective', ships: { collectiveMonolith: 500, collectiveAssimilator: 2 } });
    const defender = weak('terran', { ships: { terranLineCruiser: 100 } });
    const sim = simulateCombat(attacker, defender, attacker.ships, { attackerFreeCapacity: 10_000 });
    const enemyLost = countShips(sim.expected.defenderResult.losses);
    expect(enemyLost).toBeGreaterThan(0);
    expect(sim.aftermath.assimilated.collectiveBlastDrone).toBe(Math.floor(enemyLost * 2 * ASSIMILATOR_SHARE_PER_SHIP) || undefined);
    const full = simulateCombat(attacker, defender, attacker.ships, { attackerFreeCapacity: -1_000 });
    expect(countShips(full.aftermath.assimilated)).toBe(0);
  });

  it('Glutbomber zerstören Einrichtungen mit dem größten Bestand, nicht gegen zu kleine Ziele', () => {
    const attacker = profile({ race: 'pyrarch', ships: { pyrarchFireColossus: 100, pyrarchEmberBomber: 2 } });
    const defender = weak('terran', { buildings: { ...zeros<BuildingId>(BUILDING_IDS), spaceport: 5, dock: 3 } });
    const sim = simulateCombat(attacker, defender, attacker.ships, { attackerScore: 1_000, defenderScore: 800 });
    expect(sim.aftermath.scorch).toBe(Math.min(2 * EMBER_BOMBER_BUILDINGS_PER_SHIP, EMBER_BOMBER_MAX_PER_BATTLE));
    expect(sim.aftermath.buildingsBurned).toEqual({ spaceport: 3, dock: 1 });
    const small = simulateCombat(attacker, defender, attacker.ships, { attackerScore: 1_000, defenderScore: 100 });
    expect(small.aftermath.scorch).toBe(0);
    expect(small.aftermath.scorchBlocked).toBe(true);
  });

  it('nach einer Niederlage wirkt beim Angreifer nichts', () => {
    const attacker = profile({ race: 'pyrarch', ships: { pyrarchEmberBomber: 1 } });
    const sim = simulateCombat(attacker, profile({ race: 'terran', ships: { terranLineCruiser: 500 } }), attacker.ships);
    expect(sim.expected.attackerWon).toBe(false);
    expect(sim.aftermath.scorch).toBe(0);
    expect(sim.aftermath.scorchBlocked).toBe(false);
    expect(sim.aftermath.plunderUnknown).toBe(false);
  });
});
