/**
 * Spionagerechner (Phase 135): Vorhersage einer Spionagemission aus Profilen, ohne Spielstand und ohne Zufall.
 * Nutzt dieselben Formeln wie `resolveSpyMission` (espionage.ts).
 */
import { RECON_EXTENDED_RATIO, RECON_FULL_RATIO, SHIPS, SPY_MAX_SUCCESS_CHANCE } from './constants';
import {
  countSpies,
  getReconLevel,
  getSabotageDamage,
  getSpyAttackPower,
  getSpyDefensePower,
  getSpyLosses,
  getSpyLossFactor,
  getSpySuccessChance,
  getTheftFromExposed,
} from './espionage';
import { ceilSafe } from './math';
import { getInterceptChance, getTheftBonus, withoutShadowShips } from './specialShips';
import type { CombatProfile, Empire, IntelResources, ReconLevel, Resources, ShipCounts, ShipTypeId, SpyMission } from './types';

export interface SpySimulation {
  spies: number;
  attackPower: number;
  defensePower: number;
  /** Erfolgschance ohne Abfangnetz (A ÷ (A + D), begrenzt) */
  rawChance: number;
  /** Abfangchance der Netze des Ziels (Phase 93) */
  interceptChance: number;
  /** Erfolgschance insgesamt: nicht abgefangen und erfolgreich */
  successChance: number;
  /** Stufe des Berichts bei Erfolg (nur Aufklärung) */
  reconLevel: ReconLevel | null;
  lossesOnSuccess: number;
  lossesOnFailure: number;
  /** Erwartete Verluste (gewichtet mit der Erfolgschance) */
  expectedLosses: number;
  /** Beute bei Erfolg (Diebstahl, wenn die Vorräte bekannt sind); null sonst */
  theft: Resources | null;
  /** Phase 140: Zuschlag der Schattenkuriere auf die Beute (in `theft` schon enthalten); 0 ohne Kurier */
  theftBonus: number;
  /** Zerstörte Kampfschiffe bei Erfolg (Sabotage; nur bei bekannten Schiffen sinnvoll); null sonst */
  sabotage: ShipCounts | null;
}

type Attacker = Pick<Empire, 'race' | 'research' | 'buildings' | 'quadrants'>;

/**
 * Vorhersage einer Mission mit `sent` gegen `target`. `targetResources`: ungeschützte Vorräte aus einem Bericht (für den
 * Diebstahl); fehlen sie, bleibt die Beute offen.
 */
export function simulateSpyMission(
  attacker: Attacker,
  target: CombatProfile,
  sent: ShipCounts,
  mission: SpyMission,
  targetResources?: IntelResources,
): SpySimulation {
  const spies = countSpies(sent);
  const attackPower = getSpyAttackPower(attacker, sent, mission);
  const defensePower = getSpyDefensePower(target);
  const rawChance = spies > 0 ? getSpySuccessChance(attackPower, defensePower) : 0;
  const interceptChance = getInterceptChance(target);
  const successChance = rawChance * (1 - interceptChance);
  // Phase 140: Schattenkuriere entkommen bei Erfolg
  const lossFactor = getSpyLossFactor(attackPower, defensePower, mission);
  const lossesOnSuccess = Math.min(getSpyLosses(attacker, spies, true, target, lossFactor), countSpies(withoutShadowShips(sent)));
  const lossesOnFailure = getSpyLosses(attacker, spies, false, target, lossFactor);
  const exposed = targetResources ? { credits: targetResources.credits, titanium: targetResources.titanium, nexium: targetResources.nexium ?? 0 } : null;
  return {
    spies,
    attackPower,
    defensePower,
    rawChance,
    interceptChance,
    successChance,
    reconLevel: mission === 'recon' && spies > 0 ? getReconLevel(attackPower, defensePower) : null,
    lossesOnSuccess,
    lossesOnFailure,
    expectedLosses: successChance * lossesOnSuccess + (1 - successChance) * lossesOnFailure,
    theft: mission === 'theft' && exposed && spies > 0 ? getTheftFromExposed(attacker, exposed, spies, getTheftBonus(sent)) : null,
    theftBonus: mission === 'theft' ? getTheftBonus(sent) : 0,
    sabotage: mission === 'sabotage' && spies > 0 ? getSabotageDamage(target, spies) : null,
  };
}

/** Ziele, für die der Rechner die nötige Zahl Spione angibt. */
export interface SpiesNeeded {
  /** Aufklärung mindestens „erweitert“ bzw. „vollständig“ (bei Erfolg) */
  extended: number;
  full: number;
  /** höchste mögliche Erfolgschance (SPY_MAX_SUCCESS_CHANCE, ohne Abfangnetz) */
  maxChance: number;
}

/**
 * Nötige Zahl Spione des Typs `type` (allein geschickt) gegen `target`; ohne Abwehr des Ziels reicht 1, 0 nur für
 * Schiffe ohne Spionageangriff.
 * Aufklärung zählt für die Stufen, die höchste Chance gilt für die gewählte Mission.
 */
export function getSpiesNeeded(attacker: Attacker, target: CombatProfile, type: ShipTypeId, mission: SpyMission): SpiesNeeded {
  const defense = getSpyDefensePower(target);
  const reconUnit = getSpyAttackPower(attacker, { [type]: 1 }, 'recon');
  const missionUnit = getSpyAttackPower(attacker, { [type]: 1 }, mission);
  const count = (power: number, unit: number, ok: (n: number) => boolean) => {
    if (SHIPS[type].spyAttack <= 0 || unit <= 0) return 0;
    if (defense <= 0) return 1;
    // Rundungsfehler ausgleichen: kleinste Anzahl, die das Ziel erreicht
    let n = Math.max(1, ceilSafe(power / unit));
    while (n > 1 && ok(n - 1)) n--;
    while (!ok(n)) n++;
    return n;
  };
  const reconAt = (n: number) => getReconLevel(n * reconUnit, defense);
  // A ÷ (A + D) ≥ max  ⇔  A ≥ D · max ÷ (1 − max)
  const maxPower = (defense * SPY_MAX_SUCCESS_CHANCE) / (1 - SPY_MAX_SUCCESS_CHANCE);
  return {
    extended: count(defense * RECON_EXTENDED_RATIO, reconUnit, (n) => reconAt(n) !== 'basic'),
    full: count(defense * RECON_FULL_RATIO, reconUnit, (n) => reconAt(n) === 'full'),
    maxChance: count(maxPower, missionUnit, (n) => getSpySuccessChance(n * missionUnit, defense) >= SPY_MAX_SUCCESS_CHANCE),
  };
}
