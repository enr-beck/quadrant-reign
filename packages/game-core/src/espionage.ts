/**
 * Spionage: Aufklärung, Ressourcenraub und Sabotage. Spione fliegen SPY_TRAVEL_TICKS zum Ziel (Phase 49),
 * die Mission wirkt bei Ankunft, die Überlebenden fliegen ebenso lange zurück.
 * Zufall ausschließlich über den PRNG im GameState.
 */
import { addResources } from './resources';
import {
  RESEARCH,
  OPERATIONS_RESERVE_ENEMY_SPY_LOSSES,
  RACES,
  RECON_EXTENDED_RATIO,
  RECON_FULL_RATIO,
  SABOTAGE_MAX_SHIPS_PER_SPY,
  SABOTAGE_RATE,
  SHIP_TYPE_IDS,
  SHIPS,
  SPY_BASE_DEFENSE_PER_QUADRANT,
  SPY_LOSS_MIN_FACTOR,
  SPY_LOSS_RATE_ON_FAILURE,
  SPY_LOSS_RATE_ON_SUCCESS,
  SPY_MAX_SUCCESS_CHANCE,
  SPY_MIN_SUCCESS_CHANCE,
  SPY_MISSION_FACTORS,
  SPY_TRAVEL_TICKS,
  THEFT_CREDITS_CAP_PER_SPY,
  THEFT_RATE,
  THEFT_TITANIUM_CAP_PER_SPY,
  THEFT_NEXIUM_CAP_PER_SPY,
} from './constants';
import type { EventEntry } from './events';
import { areAllied, findAllianceOf, getAlliances, sharesReport } from './alliances';
import { ceilSafe, clamp, floorSafe, roundSafe } from './math';
import { getExposedResources, getIntelligenceCenterBonus, hasBuildingLevels } from './modifiers';
import { nextFloat } from './rng';
import { countShips, subtractShips, sumShips } from './ships';
import { getInterceptChance, getTheftBonus, isSpecialShip, withoutShadowShips } from './specialShips';
import { updateEmpire } from './state';
import { getEffectiveResearchLevel } from './research';
import type {
  Empire,
  EmpireId,
  GameState,
  IntelFleet,
  RaceId,
  ReconLevel,
  Resources,
  ShipCounts,
  ShipTypeId,
  SpyIntel,
  SpyMission,
  SpyReport,
} from './types';

/**
 * Schiffstypen einer Rasse, die auf Spionagemissionen gehen können: ihre Spionageschiffe mit Spionageangriff.
 * Spionageschiffe ohne Spionageangriff bleiben immer daheim und zählen nur zur Abwehr.
 */
export function getSpyAgentTypes(race: RaceId): ShipTypeId[] {
  return SHIP_TYPE_IDS.filter((id) => SHIPS[id].race === race && SHIPS[id].kind === 'spy' && SHIPS[id].spyAttack > 0);
}

/**
 * Das stärkste Spionageschiff einer Rasse (höchster Spionageangriff, bei Gleichstand das erste).
 * Die KI baut und schickt nur dieses; Spieler wählen frei unter getSpyAgentTypes.
 */
export function getSpyShipType(race: RaceId): ShipTypeId {
  let agent: ShipTypeId | undefined;
  for (const id of SHIP_TYPE_IDS) {
    const def = SHIPS[id];
    if (def.race !== race || def.kind !== 'spy' || isSpecialShip(id)) continue;
    if (agent === undefined || def.spyAttack > SHIPS[agent].spyAttack) agent = id;
  }
  if (!agent) throw new Error(`getSpyShipType: kein Spionageschiff für ${race}`);
  return agent;
}

/** Verfügbare Spione im Heimatsektor: alle Schiffe, die auf Missionen gehen können. */
export function getAvailableSpies(empire: Empire): number {
  return getSpyAgentTypes(empire.race).reduce((sum, id) => sum + (empire.ships[id] ?? 0), 0);
}

/** Gesamtzahl der Schiffe einer Schiffsliste. */
export function countSpies(spies: ShipCounts): number {
  return countShips(spies);
}


/** Einzelne Boni auf Spionageangriff bzw. -abwehr als Anteil (0,1 = +10 %); sie werden multipliziert. */
export interface SpyBonusParts {
  research: number;
  /** Geheimdienstzentralen (Phase 63) */
  building: number;
}

type SpyBonusSource = Pick<Empire, 'race' | 'research' | 'buildings' | 'quadrants'>;

/** Boni auf den Spionageangriff: Tarnfelder, Geheimdienstzentralen (Phase 57 einzeln abrufbar). */
export function getSpyAttackBonusParts(empire: SpyBonusSource): SpyBonusParts {
  return {
    research: RESEARCH.cloakingFields.effectPerLevel * empire.research.cloakingFields,
    building: getIntelligenceCenterBonus(empire),
  };
}

/** Boni auf die Spionageabwehr: Abwehrnetz, Geheimdienstzentralen. */
export function getSpyDefenseBonusParts(empire: SpyBonusSource): SpyBonusParts {
  return {
    research: RESEARCH.defenseGrid.effectPerLevel * empire.research.defenseGrid,
    building: getIntelligenceCenterBonus(empire),
  };
}

/** Gesamtfaktor der Boni. */
export function getSpyBonusFactor(parts: SpyBonusParts): number {
  return (1 + parts.research) * (1 + parts.building);
}

/** Spionageangriff einer Mission: Spionageangriff aller geschickten Schiffe mit Rassen-, Forschungs- und Missionsfaktor. */
export function getSpyAttackPower(empire: SpyBonusSource, spies: ShipCounts, mission: SpyMission): number {
  const raw = sumShips(spies, (id) => SHIPS[id].spyAttack);
  return raw * getSpyBonusFactor(getSpyAttackBonusParts(empire)) * SPY_MISSION_FACTORS[mission];
}

export function getSpyDefensePower(empire: SpyBonusSource & Pick<Empire, 'ships'>): number {
  const raw = sumShips(empire.ships, (id) => SHIPS[id].spyDefense, empire.quadrants * SPY_BASE_DEFENSE_PER_QUADRANT);
  return raw * getSpyBonusFactor(getSpyDefenseBonusParts(empire));
}

/**
 * Stufe eines erfolgreichen Aufklärungsberichts nach Verhältnis Spionageangriff ÷ Spionageabwehr (Phase 63).
 * Ohne Abwehr ist der Bericht vollständig.
 */
export function getReconLevel(attackPower: number, defensePower: number): ReconLevel {
  if (defensePower <= 0) return 'full';
  const ratio = attackPower / defensePower;
  return ratio >= RECON_FULL_RATIO ? 'full' : ratio >= RECON_EXTENDED_RATIO ? 'extended' : 'basic';
}

/** Stufe eines vorhandenen Berichts: was fehlt, war nicht aufgeklärt. */
export function getIntelLevel(intel: SpyIntel): ReconLevel {
  return intel.ships === undefined ? 'basic' : intel.research === undefined ? 'extended' : 'full';
}

/** Erfolgschance = A / (A + D), begrenzt auf [SPY_MIN_SUCCESS_CHANCE, SPY_MAX_SUCCESS_CHANCE]. */
export function getSpySuccessChance(attackPower: number, defensePower: number): number {
  const total = attackPower + defensePower;
  const raw = total > 0 ? attackPower / total : 0;
  return clamp(raw, SPY_MIN_SUCCESS_CHANCE, SPY_MAX_SUCCESS_CHANCE);
}

/**
 * Faktor auf die Verlustraten nach dem Kräfteverhältnis (Phase 150): Spionageabwehr ÷ Spionageangriff, höchstens 1,
 * mindestens der Sockel der Mission. So kostet eine große Übermacht kaum Spione, ab Gleichstand gelten die vollen Raten.
 */
export function getSpyLossFactor(attackPower: number, defensePower: number, mission: SpyMission): number {
  const ratio = attackPower > 0 ? defensePower / attackPower : 1;
  return clamp(ratio, SPY_LOSS_MIN_FACTOR[mission], 1);
}

/** Verlustrate gegen ein wehrloses Ziel ohne Boni (Sockel, für Hilfe und Hinweise). */
export function getMinSpyLossRate(mission: SpyMission, success: boolean): number {
  return (success ? SPY_LOSS_RATE_ON_SUCCESS : SPY_LOSS_RATE_ON_FAILURE) * SPY_LOSS_MIN_FACTOR[mission];
}

/**
 * Verlorene Spione einer Mission. Bei Misserfolg erhöht der Bonus des Ziels (enemySpyLosses) die Verluste.
 * `lossFactor`: Kräfteverhältnis aus getSpyLossFactor.
 */
export function getSpyLosses(
  empire: Pick<Empire, 'race'>,
  spies: number,
  success: boolean,
  target?: Pick<Empire, 'race' | 'research'>,
  lossFactor = 1,
): number {
  const base = (success ? SPY_LOSS_RATE_ON_SUCCESS : SPY_LOSS_RATE_ON_FAILURE) * lossFactor;
  // Ziel: Rassenbonus × Einsatzreserve (Phase 52)
  const targetFactor =
    !success && target
      ? (1 + RACES[target.race].modifiers.enemySpyLosses) *
        (1 + OPERATIONS_RESERVE_ENEMY_SPY_LOSSES * getEffectiveResearchLevel(target, 'operationsReserve'))
      : 1;
  const rate = clamp(base * (1 + RACES[empire.race].modifiers.spyLosses) * targetFactor, 0, 1);
  // Misserfolg rundet auf: auch kleine gescheiterte Missionen kosten mindestens einen Spion.
  return Math.min(spies, success ? roundSafe(spies * rate) : Math.max(1, ceilSafe(spies * rate)));
}

/**
 * Beute eines erfolgreichen Diebstahls; der Rassenbonus des Diebs (theftAmount) erhöht Anteil und Obergrenzen.
 * Gestohlen wird nur aus dem Vorrat außerhalb der Ressourcenbunker.
 */
export function getTheftAmount(thief: Empire, target: Empire, spies: number, theftBonus = 0): Resources {
  return getTheftFromExposed(thief, getExposedResources(target), spies, theftBonus);
}

/** Beute aus dem ungeschützten Vorrat (wie ihn ein Aufklärungsbericht zeigt; für den Spionagerechner, Phase 135). */
export function getTheftFromExposed(thief: Pick<Empire, 'race'>, exposed: Resources, spies: number, theftBonus = 0): Resources {
  // Phase 140: Schattenkuriere vervielfachen Anteil und Obergrenzen wie der Rassenbonus
  const factor = (1 + RACES[thief.race].modifiers.theftAmount) * (1 + theftBonus);
  return {
    credits: Math.min(floorSafe(exposed.credits * THEFT_RATE * factor), floorSafe(spies * THEFT_CREDITS_CAP_PER_SPY * factor), exposed.credits),
    titanium: Math.min(floorSafe(exposed.titanium * THEFT_RATE * factor), floorSafe(spies * THEFT_TITANIUM_CAP_PER_SPY * factor), exposed.titanium),
    nexium: Math.min(floorSafe(exposed.nexium * THEFT_RATE * factor), floorSafe(spies * THEFT_NEXIUM_CAP_PER_SPY * factor), exposed.nexium),
  };
}

/**
 * Verteilt die Verluste einer Mission anteilig auf die geschickten Schiffstypen (größter Rest zuerst,
 * bei Gleichstand in der Reihenfolge der Schiffstypen).
 */
export function distributeSpyLosses(sent: ShipCounts, losses: number): ShipCounts {
  const total = countSpies(sent);
  const result: ShipCounts = {};
  if (losses <= 0 || total === 0) return result;
  const shares: { id: ShipTypeId; rest: number }[] = [];
  let assigned = 0;
  for (const id of SHIP_TYPE_IDS) {
    const count = sent[id] ?? 0;
    if (count === 0) continue;
    const exact = (count * losses) / total;
    const whole = floorSafe(exact);
    if (whole > 0) result[id] = whole;
    assigned += whole;
    shares.push({ id, rest: exact - whole });
  }
  shares.sort((a, b) => b.rest - a.rest);
  for (const { id } of shares) {
    if (assigned >= losses) break;
    result[id] = (result[id] ?? 0) + 1;
    assigned++;
  }
  return result;
}

/** Zerstörte Kampfschiffe je Typ, insgesamt gedeckelt durch die Zahl der Spione. */
export function getSabotageDamage(target: Pick<Empire, 'ships'>, spies: number): ShipCounts {
  let budget = floorSafe(spies * SABOTAGE_MAX_SHIPS_PER_SPY);
  const destroyed: ShipCounts = {};
  for (const id of SHIP_TYPE_IDS) {
    if (budget <= 0) break;
    const count = target.ships[id] ?? 0;
    if (count === 0 || SHIPS[id].kind !== 'combat') continue;
    const d = Math.min(count, budget, roundSafe(count * SABOTAGE_RATE));
    if (d > 0) {
      destroyed[id] = d;
      budget -= d;
    }
  }
  return destroyed;
}

/**
 * Phase 128: Flotten des Ziels für einen vollständigen Bericht, mit Ankunfts-Tick. `moved`: Die Flotten des Ziels
 * sind in diesem Tick schon bewegt worden (`ticksLeft` zählt dann ab `tick`, sonst kommt der Schritt dieses Ticks noch).
 */
export function getReconFleets(target: Empire, tick: number, moved = true): IntelFleet[] {
  return target.fleets.map((f) => ({
    targetId: f.targetId,
    ships: { ...f.ships },
    phase: f.phase,
    arrivalTick: tick + f.ticksLeft - (moved ? 0 : 1),
    ...(f.mission ? { mission: f.mission } : {}),
  }));
}

/** Inhalt eines Aufklärungsberichts der Stufe level (Flotten nur bei „vollständig“, Phase 128). */
export function getReconSnapshot(target: Empire, level: ReconLevel, fleets: IntelFleet[] = []): SpyIntel {
  // Vorrat in Ressourcenbunkern sieht die Sonde nicht; Nexium erst ab Stufe „erweitert“ (Phase 89)
  const { nexium, ...basic } = getExposedResources(target);
  return {
    resources: level !== 'basic' ? { ...basic, nexium } : basic,
    quadrants: target.quadrants,
    buildings: { ...target.buildings },
    // Ausbaustufen (Phase 146) wie die Einrichtungen schon im einfachen Bericht, nur wenn ausgebaut
    ...(hasBuildingLevels(target.buildingLevels) ? { buildingLevels: { ...target.buildingLevels } } : {}),
    ...(level !== 'basic' ? { ships: { ...target.ships } } : {}),
    ...(level === 'full' ? { research: { ...target.research }, fleets } : {}),
  };
}

/**
 * Führt eine Spionagemission bei Ankunft der Spione aus: würfelt den Erfolg,
 * wendet Wirkung und Beute an und erzeugt Berichte für beide Seiten.
 * Die Spione selbst sind schon unterwegs (nicht im Heimatbestand); die Überlebenden (`survivors`) und die Ereignisse
 * (`events`, noch nicht angehängt) verwaltet der Aufrufer.
 */
export function resolveSpyMission(
  state: GameState,
  attackerId: EmpireId,
  targetId: EmpireId,
  mission: SpyMission,
  sent: ShipCounts,
  /** Phase 124: Bericht mit der Allianz teilen (KI-Imperien in Allianzen teilen immer) */
  share = false,
  /** Phase 128: Die Flotten des Ziels sind in diesem Tick schon bewegt worden (für den Ankunfts-Tick im Bericht) */
  targetFleetsMoved = true,
): { state: GameState; survivors: ShipCounts; events: EventEntry[] } {
  const attacker = state.empires[attackerId];
  const target = state.empires[targetId];
  if (!attacker || !target) throw new Error('resolveSpyMission: unbekanntes Imperium');

  const spies = countSpies(sent);
  const attackPower = getSpyAttackPower(attacker, sent, mission);
  const defensePower = getSpyDefensePower(target);
  const chance = getSpySuccessChance(attackPower, defensePower);
  const [roll, rngRoll] = nextFloat(state.rng);
  // Abfangnetz des Ziels (Phase 93): gewürfelt wird nur mit Netzen, damit sich die Zufallsfolge ohne sie nicht ändert.
  // Eine abgefangene Mission zählt als gescheitert (Verluste, Berichte und Statistik wie dort).
  const interceptChance = getInterceptChance(target);
  let rng = rngRoll;
  let intercepted = false;
  if (interceptChance > 0) {
    const [interceptRoll, rngIntercept] = nextFloat(rngRoll);
    rng = rngIntercept;
    intercepted = interceptRoll < interceptChance;
  }
  const success = !intercepted && roll < chance;
  // Phase 140: Schattenkuriere entkommen bei Erfolg; die Verluste tragen dann nur die übrigen Spione der Mission
  const exposedToLosses = success ? withoutShadowShips(sent) : sent;
  const lossFactor = getSpyLossFactor(attackPower, defensePower, mission);
  const spiesLost = Math.min(getSpyLosses(attacker, spies, success, target, lossFactor), countSpies(exposedToLosses));
  const lost = distributeSpyLosses(exposedToLosses, spiesLost);

  const report: SpyReport = { attackerId, targetId, mission, success, spiesSent: spies, spiesLost, sent: { ...sent }, lost, ...(intercepted ? { intercepted: true } : {}) };
  if (spiesLost < spies) report.returnTick = state.tick + SPY_TRAVEL_TICKS;
  let stolen: Resources | undefined;
  let destroyed: ShipCounts | undefined;
  if (success) {
    if (mission === 'recon') {
      report.intel = getReconSnapshot(target, getReconLevel(attackPower, defensePower), getReconFleets(target, state.tick, targetFleetsMoved));
    }
    if (mission === 'theft') {
      const bonus = getTheftBonus(sent);
      report.stolen = stolen = getTheftAmount(attacker, target, spies, bonus);
      if (bonus > 0) report.theftBonus = bonus;
    }
    if (mission === 'sabotage') report.destroyed = destroyed = getSabotageDamage(target, spies);
  }

  // Spurenanalyse des Ziels (Phase 51): erkennt bei Erfolg den Auftraggeber. Gewürfelt wird nur mit Forschung,
  // damit sich die Zufallsfolge ohne sie nicht ändert.
  let rngAfter = rng;
  let traced = false;
  const traceChance = RESEARCH.traceAnalysis.effectPerLevel * target.research.traceAnalysis;
  if (success && traceChance > 0) {
    const [traceRoll, traceRng] = nextFloat(rng);
    rngAfter = traceRng;
    traced = traceRoll < traceChance;
  }

  let next: GameState = { ...state, rng: rngAfter };
  const intel = report.intel;
  if (intel) {
    // Wissensstand des Auftraggebers (Phase 63): danach richtet sich auch die KI
    next = updateEmpire(next, attackerId, (e) => ({ ...e, knownIntel: { ...e.knownIntel, [targetId]: { tick: state.tick, intel } } }));
  }
  if (stolen) {
    next = updateEmpire(next, attackerId, (e) => ({
      ...e,
      resources: addResources(e.resources, stolen),
    }));
  }
  if (stolen || destroyed) {
    next = updateEmpire(next, targetId, (e) => ({
      ...e,
      resources: stolen
        ? addResources(e.resources, stolen, -1)
        : e.resources,
      ships: destroyed ? subtractShips(e.ships, destroyed) : e.ships,
    }));
  }

  // Statistik (Phase 56): eigene Missionen immer, gegen das Ziel nur, was es bemerkt (gleiche Bedingung wie SPY_INCIDENT)
  const noticed = !(success && mission === 'recon') || traced;
  next = updateEmpire(next, attackerId, (e) => ({
    ...e,
    stats: success ? { ...e.stats, spySucceeded: e.stats.spySucceeded + 1 } : { ...e.stats, spyFailed: e.stats.spyFailed + 1 },
  }));
  if (noticed) {
    next = updateEmpire(next, targetId, (e) => ({
      ...e,
      stats: success ? { ...e.stats, spySuffered: e.stats.spySuffered + 1 } : { ...e.stats, spyRepelled: e.stats.spyRepelled + 1 },
    }));
  }

  const events: EventEntry[] = [
    ...(intel?.fleets ? threatSpottedEvents(state, attackerId, targetId, targetFleetsMoved) : []),
    { empireId: attackerId, payload: { type: 'SPY_REPORT', report, ...(sharesReport(state, attackerId, share, report) ? { shared: true as const } : {}) } },
  ];
  // Erfolgreiche Aufklärung bleibt unbemerkt; Raub/Sabotage werden bemerkt (anonym, ohne Zahlen).
  // Misserfolge enttarnen den Absender und zeigen dem Opfer geschickte und getötete Spione je Typ.
  // Erkennt die Spurenanalyse den Auftraggeber, erfährt das Ziel ihn – auch bei erfolgreicher Aufklärung.
  if (noticed) {
    events.push({
      empireId: targetId,
      payload: {
        type: 'SPY_INCIDENT',
        mission,
        success,
        attackerId: success && !traced ? null : attackerId,
        ...(traced ? { traced: true } : {}),
        ...(intercepted ? { intercepted: true } : {}),
        ...(stolen ? { stolen } : {}),
        ...(destroyed ? { destroyed } : {}),
        ...(success ? {} : { spiesSent: spies, spiesLost, sent: { ...sent }, lost }),
      },
    });
  }
  return { state: next, survivors: subtractShips(sent, lost), events };
}

/**
 * Phase 128: Hinweise auf entdeckte Flotten. Fliegt eine Flotte des ausspionierten Imperiums auf den Spion selbst oder
 * auf einen seiner Verbündeten zu (Angriff oder Spione) und kommt sie erst nach diesem Tick an, bekommt das Ziel das
 * Ereignis THREAT_SPOTTED; ist das Ziel in einer Allianz (auch der Spion selbst), mit Allianz-Angaben für die
 * Systemnachricht im Allianz-Kanal. Jede Flotte wird je Ziel
 * nur einmal gemeldet. Aufgerufen nur bei vollständiger Aufklärung (der Bericht zeigt die Flotten).
 */
export function threatSpottedEvents(
  state: GameState,
  spotterId: EmpireId,
  attackerId: EmpireId,
  moved = true,
): EventEntry[] {
  const source = state.empires[attackerId];
  if (!source) return [];
  const events: EventEntry[] = [];
  for (const fleet of source.fleets) {
    if (fleet.phase !== 'outbound') continue;
    const arrivalTick = state.tick + fleet.ticksLeft - (moved ? 0 : 1);
    if (arrivalTick <= state.tick) continue;
    const victimId = fleet.targetId;
    if (victimId !== spotterId && !areAllied(state, spotterId, victimId)) continue;
    const known = state.events.some(
      (e) => e.type === 'THREAT_SPOTTED' && e.empireId === victimId && e.attackerId === attackerId && e.fleetId === fleet.id,
    );
    if (known) continue;
    const alliance = findAllianceOf(getAlliances(state), victimId);
    events.push({
      empireId: victimId,
      payload: {
        type: 'THREAT_SPOTTED',
        attackerId,
        targetId: victimId,
        fleetId: fleet.id,
        ships: { ...fleet.ships },
        arrivalTick,
        ...(fleet.mission ? { mission: fleet.mission } : {}),
        spotterId,
        ...(alliance ? { allianceId: alliance.id, tag: alliance.tag } : {}),
      },
    });
  }
  return events;
}
