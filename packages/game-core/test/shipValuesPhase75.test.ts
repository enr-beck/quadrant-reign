import { describe, expect, it } from 'vitest';
import { RACE_IDS, RACES, SCORE_PER_SHIP_POINT, SHIP_TYPE_IDS, SHIPS } from '../src/constants';
import type { RaceId, ShipTypeId } from '../src/types';

/**
 * Phase 75: Schiffswerte ×10, die früheren Rassenboni auf Angriff/Verteidigung/Spionage sind eingerechnet.
 * Fixture: Werte bis 0.74 (Angriff, Verteidigung, Spionageangriff, Spionageabwehr) und die damaligen Boni.
 */
/** Spezialschiffe (Phase 92) haben keine Werte von vor Phase 75 */
type SpecialShipId = 'nyxariShadowCourier' | 'korundDeepDriller' | 'lumenGuidingStar' | 'sylphJumpCorvette' | 'chitariNestShip' | 'terranSalvageCarrier' | 'drakonidHoardRaider' | 'collectiveAssimilator' | 'pyrarchEmberBomber' | 'umbriteInterceptorNet';
const OLD_STATS: Record<Exclude<ShipTypeId, SpecialShipId>, [number, number, number, number]> = {
  terranPatrolFighter: [2, 2, 0, 0],
  terranEscortFrigate: [0, 3, 0, 0],
  terranLineCruiser: [5, 6, 0, 0],
  terranBattlecruiser: [10, 10, 0, 0],
  terranNightjar: [0, 0, 2, 1],
  terranSignalWarden: [0, 0, 1, 2],
  drakonidClawFighter: [4, 0, 0, 0],
  drakonidScaleFrigate: [0, 3, 0, 0],
  drakonidFlameCruiser: [6, 4, 0, 0],
  drakonidWyrmDreadnought: [10, 8, 0, 0],
  drakonidMistStalker: [0, 0, 2, 0],
  drakonidHoardWard: [0, 0, 1, 2],
  nyxariLightGlider: [2, 2, 0, 0],
  nyxariPrismFrigate: [0, 3, 0, 0],
  nyxariSpectralCruiser: [4, 6, 0, 0],
  nyxariStarArk: [7, 7, 0, 0],
  nyxariWhisperScout: [0, 0, 4, 0],
  nyxariVeilKeeper: [0, 0, 2, 2],
  collectiveBlastDrone: [3, 0, 0, 0],
  collectiveGuardDrone: [0, 1, 0, 0],
  collectiveMonolith: [4, 3, 0, 0],
  collectiveConstructColossus: [6, 5, 0, 0],
  collectiveProbeNode: [0, 0, 2, 1],
  collectiveCloakNode: [0, 0, 1, 2],
  korundDrillCutter: [2, 2, 0, 0],
  korundBastionFrigate: [0, 4, 0, 0],
  korundCrystalCruiser: [4, 6, 0, 0],
  korundMountainFortress: [8, 10, 0, 0],
  korundTremorProbe: [0, 0, 1, 3],
  lumenLightSeeker: [4, 0, 0, 0],
  lumenArchivistFrigate: [0, 3, 0, 0],
  lumenRefractorCruiser: [6, 5, 0, 0],
  lumenLightCathedral: [8, 10, 0, 0],
  lumenGlimmerProbe: [0, 0, 2, 2],
  sylphGustFighter: [3, 0, 0, 0],
  sylphWindShield: [0, 3, 0, 0],
  sylphCycloneFrigate: [5, 5, 0, 0],
  sylphHurricaneDreadnought: [9, 9, 0, 0],
  sylphWhisperwing: [0, 0, 3, 1],
  sylphCalmWarden: [0, 0, 0, 3],
  chitariCarapaceDrone: [1, 3, 0, 0],
  chitariBladewing: [4, 0, 0, 0],
  chitariBroodCruiser: [6, 5, 0, 0],
  chitariHiveQueen: [10, 9, 0, 0],
  chitariFeeler: [0, 0, 2, 0],
  chitariNestGuard: [0, 0, 0, 2],
  pyrarchHeatShield: [0, 2, 0, 0],
  pyrarchSparkFighter: [4, 0, 0, 0],
  pyrarchEmberBreaker: [3, 7, 0, 0],
  pyrarchFireColossus: [12, 6, 0, 0],
  pyrarchSmoketongue: [0, 0, 2, 0],
  pyrarchAshWatch: [0, 0, 0, 3],
  umbriteDuskBlade: [3, 1, 0, 0],
  umbriteTwilightScreen: [0, 3, 0, 0],
  umbriteNightReaver: [7, 3, 0, 0],
  umbriteDarkThrone: [10, 8, 0, 0],
  umbriteListener: [0, 0, 2, 0],
  umbriteMirage: [0, 0, 0, 3],
};

/** Frühere Rassenboni in Prozent: Angriff, Verteidigung, Spionageangriff, Spionageabwehr. */
const OLD_BONUS_PERCENT: Partial<Record<RaceId, [number, number, number, number]>> = {
  terran: [0, 15, 0, 0],
  drakonid: [35, 10, 0, 0],
  korund: [50, 0, 0, 0],
  pyrarch: [20, 0, 0, 0],
  umbrite: [0, 0, 0, 50],
};

const OLD_SCORE_PER_SHIP_POINT = 0.25;
/** Spezialschiffe (Phase 92) gab es vor Phase 75 nicht */
const PLAIN_SHIPS = SHIP_TYPE_IDS.filter((id): id is Exclude<ShipTypeId, SpecialShipId> => !SHIPS[id].ability);
const KEYS = ['attack', 'defense', 'spyAttack', 'spyDefense'] as const;

describe('Schiffswerte ×10 mit eingerechneten Rassenboni (Phase 75)', () => {
  it('Fixture deckt alle Schiffe ab', () => {
    expect(Object.keys(OLD_STATS).sort()).toEqual(PLAIN_SHIPS.sort());
  });

  it('neuer Wert = alter Wert × 10 × (1 + Bonus), bei x,5 aufgerundet', () => {
    for (const id of PLAIN_SHIPS) {
      const bonus = OLD_BONUS_PERCENT[SHIPS[id].race] ?? [0, 0, 0, 0];
      KEYS.forEach((key, i) => {
        // ganzzahlig gerechnet, damit 34,5 nicht als 34,4999… abgerundet wird
        const expected = Math.round((OLD_STATS[id][i]! * 10 * (100 + bonus[i]!)) / 100);
        expect(SHIPS[id][key], `${id}.${key}`).toBe(expected);
      });
    }
    expect(SHIPS.terranEscortFrigate.defense).toBe(35);
    expect(SHIPS.drakonidWyrmDreadnought).toMatchObject({ attack: 135, defense: 88 });
    expect(SHIPS.umbriteMirage.spyDefense).toBe(45);
  });

  it('keine Rassenmodifikatoren mehr für Angriff, Verteidigung und Spionage', () => {
    for (const race of RACE_IDS) {
      for (const key of KEYS) expect(RACES[race].modifiers, `${race}.${key}`).not.toHaveProperty(key);
    }
  });

  it('Schiffspunkte bei Rassen ohne früheren Bonus unverändert', () => {
    for (const id of PLAIN_SHIPS.filter((s) => OLD_BONUS_PERCENT[SHIPS[s].race] === undefined)) {
      const def = SHIPS[id];
      const now = (def.attack + def.defense + def.spyAttack + def.spyDefense) * SCORE_PER_SHIP_POINT;
      const before = OLD_STATS[id].reduce((a, b) => a + b, 0) * OLD_SCORE_PER_SHIP_POINT;
      expect(now, id).toBeCloseTo(before, 9);
    }
  });
});
