// Phase 140: Schattenkurier – Beutezuschlag je Kurier, verlustfrei bei Erfolg, KI schickt Kuriere nur bei Raub.
import { describe, expect, it } from 'vitest';
import { aiSpy } from '../src/ai';
import { AI_PROFILES, SHADOW_COURIER_THEFT_BONUS_MAX, SHADOW_COURIER_THEFT_BONUS_PER_SHIP } from '../src/constants';
import { resolveSpyMission } from '../src/espionage';
import { getTheftBonusShipsNeeded } from '../src/specialShips';
import { updateEmpire } from '../src/state';
import type { GameState } from '../src/types';
import { testGame, withKnownIntel } from './helpers';

const A = 'empire-01';
const B = 'empire-02';
const C = 'empire-03';
const SENT = { nyxariWhisperScout: 100, nyxariShadowCourier: 10 };

/** A (Nyxari) gegen B (Terraner mit Spionageabwehr und Vorräten), nach dem Anfängerschutz. */
function game(): GameState {
  let s = testGame({
    seed: 5,
    players: ['nyxari', 'terran', 'drakonid'],
    protectionOver: true,
    empires: {
      [A]: { ships: { nyxariWhisperScout: 200, nyxariShadowCourier: 25 } },
      [B]: { ships: { terranNightjar: 600 } },
    },
  });
  for (const id of [B, C]) {
    s = updateEmpire(s, id, (e) => ({ ...e, resources: { credits: 5_000_000, titanium: 500_000, nexium: 5_000 } }));
  }
  return s;
}

/** Erste Mission (über Zufallsstartwerte), deren Ergebnis `success` ist. */
function missionWith(success: boolean) {
  for (let rng = 1; rng < 500; rng++) {
    const result = resolveSpyMission({ ...game(), rng }, A, B, 'theft', SENT);
    const report = result.events.find((e) => e.empireId === A)?.payload;
    if (report && report.type === 'SPY_REPORT' && report.report.success === success) return { result, report: report.report };
  }
  throw new Error(`keine Mission mit success=${success}`);
}

describe('Schattenkurier je Kurier (Phase 140)', () => {
  it('voller Zuschlag braucht MAX / PER_SHIP Kuriere', () => {
    expect(getTheftBonusShipsNeeded('nyxariShadowCourier')).toBe(Math.ceil(SHADOW_COURIER_THEFT_BONUS_MAX / SHADOW_COURIER_THEFT_BONUS_PER_SHIP));
    expect(getTheftBonusShipsNeeded('nyxariWhisperScout')).toBe(0);
  });

  it('erfolgreicher Raub: Kuriere entkommen, die Verluste tragen die übrigen Spione', () => {
    const { result, report } = missionWith(true);
    expect(report.theftBonus).toBeCloseTo(SHADOW_COURIER_THEFT_BONUS_MAX);
    expect(report.lost?.nyxariShadowCourier ?? 0).toBe(0);
    expect(result.survivors.nyxariShadowCourier).toBe(10);
    expect(report.spiesLost).toBe(report.lost?.nyxariWhisperScout ?? 0);
  });

  it('gescheiterter Raub: Verluste anteilig auch bei den Kurieren', () => {
    const { result, report } = missionWith(false);
    expect(report.spiesLost).toBeGreaterThan(0);
    expect(report.lost?.nyxariShadowCourier ?? 0).toBeGreaterThan(0);
    expect(result.survivors.nyxariShadowCourier).toBeLessThan(10);
  });
});

describe('KI schickt Kuriere nur bei Raub (Phase 140)', () => {
  it('Raub mit so vielen Kurieren wie nötig, andere Missionen ohne', () => {
    const s = withKnownIntel(updateEmpire(game(), A, (e) => ({ ...e, isAI: true })), A);
    const always = { ...AI_PROFILES.nyxari, spyChancePerTick: 1 };
    const seen = new Set<string>();
    for (let rng = 1; rng < 60; rng++) {
      const fleet = aiSpy({ ...s, rng }, A, always).empires[A]!.fleets[0];
      if (!fleet?.mission) continue;
      seen.add(fleet.mission);
      const couriers = fleet.ships.nyxariShadowCourier ?? 0;
      expect(couriers).toBe(fleet.mission === 'theft' ? getTheftBonusShipsNeeded('nyxariShadowCourier') : 0);
    }
    expect(seen.has('theft')).toBe(true);
  });

  it('ohne Berichte klärt die KI auf, ohne Kuriere', () => {
    // Aufklärung lohnt für die KI nur mit Angriffsflotte
    const s = updateEmpire(game(), A, (e) => ({ ...e, isAI: true, ships: { ...e.ships, nyxariLightGlider: 50 } }));
    const always = { ...AI_PROFILES.nyxari, spyChancePerTick: 1 };
    let recon = 0;
    for (let rng = 1; rng < 30; rng++) {
      const fleet = aiSpy({ ...s, rng }, A, always).empires[A]!.fleets[0];
      if (fleet?.mission !== 'recon') continue;
      recon++;
      expect(fleet.ships.nyxariShadowCourier ?? 0).toBe(0);
    }
    expect(recon).toBeGreaterThan(0);
  });
});
