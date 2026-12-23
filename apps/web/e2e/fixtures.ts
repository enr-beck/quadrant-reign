import type { Page } from '@playwright/test';
import {
  addEmpire,
  advanceTick,
  appendEvents,
  applyAction,
  createRng,
  getFleetTravelTicks,
  getShipCapacity,
  NEWBIE_PROTECTION_TICKS,
  REVENGE_WARNING_TICKS,
  SHIP_TYPE_IDS,
  SHIPS,
  SPY_TRAVEL_TICKS,
  MISSIONS,
  updateEmpire,
  withUnlockedMissions,
  type GameEvent,
  type MissionId,
  type RaceId,
} from '@quadrant-reign/game-core';
import { AWAY_KEY } from '../src/game/away';
import { HOSTILE_SEEN_KEY } from '../src/game/hostileNotice';
import { SAVE_KEY } from '../src/game/persistence';
import { createSession } from '../src/game/setup';

/**
 * Spielstand, in dem ein KI-Imperium den Spieler angegriffen hat und der Spieler danach so stark gewachsen ist, dass
 * der Angreifer unter seinem Punktekorridor liegt (nach oben ist er seit Phase 47 offen). Ohne Racherecht wäre er nicht erreichbar.
 */
export function attackedSession() {
  const s = createSession({ playerName: 'E2E-Imperium', race: 'terran', opponents: 3, seed: 7 });
  const me = s.playerId;
  const enemy = Object.keys(s.state.empires).find((id) => id !== me)!;
  let state = { ...s.state, tick: NEWBIE_PROTECTION_TICKS };
  state = updateEmpire(state, me, (e) => ({ ...e, ships: { terranEscortFrigate: 20 } }));
  // Erster Kampfschifftyp der gegnerischen Rasse
  const race = state.empires[enemy]!.race;
  const shipType = SHIP_TYPE_IDS.find((id) => SHIPS[id].race === race && SHIPS[id].kind === 'combat')!;
  const ships = { [shipType]: 10 };
  state = updateEmpire(state, enemy, (e) => ({ ...e, ships }));
  state = applyAction(state, { type: 'LAUNCH_ATTACK', empireId: enemy, targetId: me, ships });
  const travel = getFleetTravelTicks(state.empires[enemy]!);
  for (let i = 0; i < travel; i++) state = advanceTick(state);
  state = updateEmpire(state, me, (e) => ({ ...e, quadrants: e.quadrants * 100 }));
  return { session: { ...s, state }, enemyName: state.empires[enemy]!.name, combatTick: state.tick };
}

/** Späteinsteiger (0.107.0): Der Spieler ist gerade einer laufenden Partie beigetreten, sein Startkapital liegt ungenutzt. */
export function lateJoinSession() {
  const s = createSession({ playerName: 'E2E-Imperium', race: 'terran', opponents: 3, seed: 7 });
  let state = { ...s.state, tick: 1_000 };
  for (const id of Object.keys(state.empires)) state = updateEmpire(state, id, (e) => ({ ...e, quadrants: 400 }));
  const joined = addEmpire(state, { name: 'Spätstart', race: 'terran', isAI: false });
  return { ...s, state: joined.state, playerId: joined.empireId };
}

/**
 * Phase 160: wie lateJoinSession, der Späteinsteiger-Auftrag ist schon freigeschaltet, und der Mitspieler vom Spielstart
 * („E2E-Imperium“) hat seit Tick 0 nichts getan: Sein Imperium ruht.
 */
export function dormantLateJoinSession() {
  const s = lateJoinSession();
  let state = updateEmpire(s.state, 'empire-01', (e) => ({ ...e, lastActionTick: 0 }));
  state = updateEmpire(state, s.playerId, (e) => withUnlockedMissions(e));
  return { session: { ...s, state }, dormantName: state.empires['empire-01']!.name };
}

/** Wie attackedSession, aber das Racherecht gegen den Angreifer läuft in wenigen Ticks ab (Phase 105). */
export function revengeExpiringSession() {
  const a = attackedSession();
  const { state, playerId } = a.session;
  const enemy = Object.keys(state.empires).find((id) => state.empires[id]!.name === a.enemyName)!;
  const next = updateEmpire(state, playerId, (e) => ({ ...e, revengeUntilByTarget: { [enemy]: state.tick + REVENGE_WARNING_TICKS - 2 } }));
  return { ...a, session: { ...a.session, state: next } };
}

/** Wie attackedSession, zusätzlich mit fertigen Einrichtungen, Schiffen und Forschung seit dem Angriff (für „Während du weg warst“). */
export function attackedSessionWithProgress() {
  const base = attackedSession();
  const { state, playerId: me } = base.session;
  const id = state.nextEventId;
  const events: GameEvent[] = [
    { id, tick: state.tick, empireId: me, type: 'SHIPS_COMPLETED', shipType: 'terranEscortFrigate', count: 5 },
    { id: id + 1, tick: state.tick, empireId: me, type: 'SHIPS_COMPLETED', shipType: 'terranLineCruiser', count: 2 },
    { id: id + 2, tick: state.tick, empireId: me, type: 'RESEARCH_COMPLETED', research: 'weaponTech', level: 1 },
    { id: id + 3, tick: state.tick, empireId: me, type: 'RESEARCH_COMPLETED', research: 'weaponTech', level: 2 },
    { id: id + 4, tick: state.tick, empireId: me, type: 'BUILDING_COMPLETED', building: 'spaceport', count: 3 },
    { id: id + 5, tick: state.tick, empireId: me, type: 'BUILDING_COMPLETED', building: 'titaniumMine', count: 2 },
  ];
  return { ...base, session: { ...base.session, state: { ...state, events: [...state.events, ...events], nextEventId: id + events.length } } };
}

/**
 * Spielstand mit den Einrichtungen aus Phase 40 (10 Nanitenfabriken = 20 %, 2 Ressourcenbunker, 3 Untergrundhangars)
 * und einem verlorenen Kampf als Verteidiger: Die Hangars haben Schiffe gerettet.
 */
export function hangarSession(fleetShips = 60) {
  const s = createSession({ playerName: 'E2E-Imperium', race: 'terran', opponents: 3, seed: 7 });
  const me = s.playerId;
  const enemy = Object.keys(s.state.empires).find((id) => id !== me)!;
  let state = { ...s.state, tick: NEWBIE_PROTECTION_TICKS };
  state = updateEmpire(state, me, (e) => ({
    ...e,
    ships: { terranEscortFrigate: 100 },
    buildings: { ...e.buildings, spaceport: 5, titaniumMine: 5, naniteFactory: 10, resourceBunker: 2, undergroundHangar: 3 },
  }));
  const race = state.empires[enemy]!.race;
  const shipType = SHIP_TYPE_IDS.filter((id) => SHIPS[id].race === race && SHIPS[id].kind === 'combat' && !SHIPS[id].ability).at(-1)!;
  state = updateEmpire(state, enemy, (e) => ({ ...e, ships: { [shipType]: 10 } }));
  state = applyAction(state, { type: 'LAUNCH_ATTACK', empireId: enemy, targetId: me, ships: { [shipType]: 10 } });
  // Die Flotte erst unterwegs verstärken, sonst wäre der Spieler zu klein (früher Punktekorridor, seit Phase 81 zählen nur Quadranten) – so sicher ein Sieg. Nicht zu groß: bis Phase 116 (Größenschutz nach Punkten) senkte der Größenschutz sonst die Verluste unter das, was die Hangars retten (Phase 75: 200 → 60); seit Phase 116 zählen Quadranten, beide Seiten haben gleich viele
  state = updateEmpire(state, enemy, (e) => ({ ...e, fleets: e.fleets.map((f) => ({ ...f, ships: { [shipType]: fleetShips } })) }));
  const travel = getFleetTravelTicks(state.empires[enemy]!);
  for (let i = 0; i < travel; i++) state = advanceTick(state);
  return { session: { ...s, state }, enemyName: state.empires[enemy]!.name };
}

/**
 * Zwei Allianzen für die Allianz-Rangliste (Phase 117): der Spieler mit einem Gegner („Sternenbund“) und die beiden
 * übrigen Gegner („Nebelpakt“), deren Punkte und Quadranten deutlich höher sind.
 */
export function allianceSession() {
  const s = createSession({ playerName: 'E2E-Imperium', race: 'terran', opponents: 3, seed: 7 });
  const me = s.playerId;
  const [ally, ...others] = Object.keys(s.state.empires).filter((id) => id !== me).sort();
  let state = s.state;
  for (const id of others) state = updateEmpire(state, id, (e) => ({ ...e, quadrants: e.quadrants * 3 }));
  const alliances = [
    { id: 1, name: 'Sternenbund', tag: 'SB', founderId: me, members: [me, ally!], invites: [], foundedTick: 0 },
    { id: 2, name: 'Nebelpakt', tag: 'NP', founderId: others[0]!, members: others, invites: [], foundedTick: 0 },
  ];
  return { session: { ...s, state: { ...state, alliances } }, me, ally: ally!, others };
}

/**
 * Spielstand nach einem getarnten Angriff der Umbriten auf den Spieler (Phase 83): Der Bericht des Verteidigers nennt den
 * Angreifer nicht und gibt kein Racherecht. Der Zufall wird je Versuch neu gesetzt, bis der Angriff getarnt ist.
 */
export function cloakedAttackSession() {
  const s = createSession({ playerName: 'E2E-Imperium', race: 'terran', opponents: 3, seed: 7 });
  const me = s.playerId;
  const enemy = Object.keys(s.state.empires).find((id) => id !== me)!;
  for (let seed = 1; seed <= 50; seed++) {
    let state = { ...s.state, tick: NEWBIE_PROTECTION_TICKS };
    state = updateEmpire(state, me, (e) => ({ ...e, ships: { terranEscortFrigate: 20 } }));
    state = updateEmpire(state, enemy, (e) => ({ ...e, race: 'umbrite', ships: { umbriteDuskBlade: 10 } }));
    state = applyAction(state, { type: 'LAUNCH_ATTACK', empireId: enemy, targetId: me, ships: { umbriteDuskBlade: 10 } });
    state = { ...state, rng: createRng(seed) };
    const travel = getFleetTravelTicks(state.empires[enemy]!);
    for (let i = 0; i < travel; i++) state = advanceTick(state);
    const report = state.events.find((e) => e.type === 'COMBAT' && e.empireId === me);
    if (report?.type === 'COMBAT' && report.report.cloaked) return { session: { ...s, state } };
  }
  throw new Error('cloakedAttackSession: kein getarnter Angriff');
}

/**
 * Spielstand nach einem verlorenen Angriff des Spielers (Phase 61): Die Überlebenden sind auf dem Heimweg,
 * der Kampfbericht des Angreifers nennt sie samt Rückkehr-Tick.
 */
export function lostAttackSession() {
  const s = createSession({ playerName: 'E2E-Imperium', race: 'terran', opponents: 3, seed: 7 });
  const me = s.playerId;
  const enemy = Object.keys(s.state.empires).find((id) => id !== me)!;
  let state = { ...s.state, tick: NEWBIE_PROTECTION_TICKS };
  state = updateEmpire(state, me, (e) => ({ ...e, ships: { terranEscortFrigate: 50 } }));
  const race = state.empires[enemy]!.race;
  const shipType = SHIP_TYPE_IDS.filter((id) => SHIPS[id].race === race && SHIPS[id].kind === 'combat' && !SHIPS[id].ability).at(-1)!;
  state = updateEmpire(state, enemy, (e) => ({ ...e, ships: { [shipType]: 30 } }));
  state = applyAction(state, { type: 'LAUNCH_ATTACK', empireId: me, targetId: enemy, ships: { terranEscortFrigate: 50 } });
  const travel = getFleetTravelTicks(state.empires[me]!);
  for (let i = 0; i < travel; i++) state = advanceTick(state);
  return { session: { ...s, state }, enemyName: state.empires[enemy]!.name, returnTick: state.tick + travel };
}

/** Eigene Angriffsflotte seit zwei Ticks auf dem Hinflug (Phase 119: Rückruf). */
export function outboundFleetSession() {
  const s = createSession({ playerName: 'E2E-Imperium', race: 'terran', opponents: 3, seed: 7 });
  const me = s.playerId;
  const enemy = Object.keys(s.state.empires).find((id) => id !== me)!;
  let state = { ...s.state, tick: NEWBIE_PROTECTION_TICKS };
  state = updateEmpire(state, me, (e) => ({ ...e, ships: { terranEscortFrigate: 50 } }));
  state = applyAction(state, { type: 'LAUNCH_ATTACK', empireId: me, targetId: enemy, ships: { terranEscortFrigate: 50 } });
  for (let i = 0; i < 2; i++) state = advanceTick(state);
  return { session: { ...s, state }, enemyName: state.empires[enemy]!.name, returnTick: state.tick + 2 };
}

/**
 * Spielstand nach dem Anfängerschutz mit Angriffs-Status (Phase 38): Das erste KI-Imperium greift den Spieler an,
 * während dieser gelb ist (eine verlorene Verteidigung kurz vorher). Danach ist das zweite KI-Imperium rot,
 * das dritte gelb, das erste weiß.
 */
export function siegeSession() {
  const s = createSession({ playerName: 'E2E-Imperium', race: 'terran', opponents: 3, seed: 7 });
  const me = s.playerId;
  const [attacker, red, yellow] = Object.keys(s.state.empires).filter((id) => id !== me) as [string, string, string];
  let state = { ...s.state, tick: NEWBIE_PROTECTION_TICKS + 2 };
  state = updateEmpire(state, me, (e) => ({ ...e, ships: { terranEscortFrigate: 5 }, lostDefenseTicks: [state.tick - 1] }));
  const race = state.empires[attacker]!.race;
  const shipType = SHIP_TYPE_IDS.find((id) => SHIPS[id].race === race && SHIPS[id].kind === 'combat')!;
  const ships = { [shipType]: 10 };
  state = updateEmpire(state, attacker, (e) => ({ ...e, ships }));
  state = applyAction(state, { type: 'LAUNCH_ATTACK', empireId: attacker, targetId: me, ships });
  const travel = getFleetTravelTicks(state.empires[attacker]!);
  for (let i = 0; i < travel; i++) state = advanceTick(state);
  const now = state.tick;
  state = updateEmpire(state, red, (e) => ({ ...e, lostDefenseTicks: [now - 10, now - 5] }));
  state = updateEmpire(state, yellow, (e) => ({ ...e, lostDefenseTicks: [now - 5] }));
  return {
    session: { ...s, state },
    names: { white: state.empires[attacker]!.name, red: state.empires[red]!.name, yellow: state.empires[yellow]!.name },
  };
}

/**
 * Spielstand zu Beginn mit Angeboten anderer Imperien am Markt und einem eigenen Verkaufsangebot:
 * Verkauf 4,20 (1.500 + 1.000, zwei Anbieter) und 4,50 (800), Kauf 3,80 (1.200) und 3,60 (500), eigenes 1.000 zu 5,00.
 */
export function marketSession() {
  const s = createSession({ playerName: 'E2E-Imperium', race: 'terran', opponents: 3, seed: 7 });
  const me = s.playerId;
  const [a, b] = Object.keys(s.state.empires).filter((id) => id !== me);
  let state = s.state;
  for (const id of [a!, b!]) state = updateEmpire(state, id, (e) => ({ ...e, resources: { credits: 100_000, titanium: 100_000, nexium: 0 } }));
  const order = (empireId: string, side: 'buy' | 'sell', count: number, priceCents: number) =>
    applyAction(state, { type: 'PLACE_ORDER', empireId, good: 'titanium', side, count, priceCents, keepRest: true });
  state = order(a!, 'sell', 1_500, 420);
  state = order(b!, 'sell', 1_000, 420);
  state = order(a!, 'sell', 800, 450);
  state = order(b!, 'buy', 1_200, 380);
  state = order(a!, 'buy', 500, 360);
  state = order(me, 'sell', 1_000, 500);
  return { ...s, state };
}

/** Phase 89: Der Spieler hat Nexium-Synthese, zwei Raffinerien und etwas Nexium auf Vorrat. */
export function refinerySession() {
  const s = createSession({ playerName: 'E2E-Imperium', race: 'terran', opponents: 3, seed: 7 });
  const state = updateEmpire(s.state, s.playerId, (e) => ({
    ...e,
    quadrants: e.quadrants + 2,
    resources: { ...e.resources, nexium: 50 },
    buildings: { ...e.buildings, refinery: 2 },
    research: { ...e.research, deepDrilling: 3, nexiumSynthesis: 1 },
  }));
  return { ...s, state };
}

/**
 * Spielstand mit gelungener Aufklärung: Der Spieler hat mit 50 Spionen ein KI-Imperium ausgespäht,
 * das Kampf- und Spionageschiffe hat. Der Bericht enthält also beide Arten.
 */
export function reconSession() {
  const s = createSession({ playerName: 'E2E-Imperium', race: 'terran', opponents: 3, seed: 7 });
  const me = s.playerId;
  const enemy = Object.keys(s.state.empires).find((id) => id !== me)!;
  let state = { ...s.state, tick: NEWBIE_PROTECTION_TICKS };
  // 30 Linienkreuzer für den Kampfrechner (Übernahme ins Angriffsformular)
  state = updateEmpire(state, me, (e) => ({ ...e, ships: { terranNightjar: 50, terranSignalWarden: 8, terranLineCruiser: 30 } }));
  const race = state.empires[enemy]!.race;
  const combat = SHIP_TYPE_IDS.find((id) => SHIPS[id].race === race && SHIPS[id].kind === 'combat')!;
  const spy = SHIP_TYPE_IDS.find((id) => SHIPS[id].race === race && SHIPS[id].kind === 'spy')!;
  // Seit Phase 65 ohne Grundverteidigung: dazu einige starke Verteidiger, damit ein einzelner Jäger nicht sicher siegt
  const guard = SHIP_TYPE_IDS.filter((id) => SHIPS[id].race === race && SHIPS[id].kind === 'combat').sort((a, b) => SHIPS[b].defense - SHIPS[a].defense)[0]!;
  state = updateEmpire(state, enemy, (e) => ({ ...e, ships: { [combat]: 12, [guard]: 5, [spy]: 2 } }));
  state = applyAction(state, { type: 'SPY', empireId: me, targetId: enemy, mission: 'recon', spies: { terranNightjar: 50 } });
  // Hin- und Rückflug der Spione: Bericht liegt vor, die Überlebenden sind wieder daheim
  for (let i = 0; i < 2 * SPY_TRAVEL_TICKS; i++) state = advanceTick(state);
  return { session: { ...s, state }, enemyName: state.empires[enemy]!.name, combat, spy };
}

/**
 * Phase 128: Ein Gegner ohne Spionageabwehr hat eine Angriffsflotte zum Spieler geschickt (Ankunft in 20 Ticks); die
 * Aufklärung des Spielers ist vollständig, zeigt die Flotte und löst den Hinweis „Feindliche Flotte im Anflug“ aus.
 */
export function threatSession() {
  const s = createSession({ playerName: 'E2E-Imperium', race: 'terran', opponents: 3, seed: 7 });
  const me = s.playerId;
  const enemy = Object.keys(s.state.empires).find((id) => id !== me)!;
  let state = { ...s.state, tick: NEWBIE_PROTECTION_TICKS };
  state = updateEmpire(state, me, (e) => ({ ...e, ships: { terranNightjar: 50, terranLineCruiser: 30 } }));
  const race = state.empires[enemy]!.race;
  const combat = SHIP_TYPE_IDS.find((id) => SHIPS[id].race === race && SHIPS[id].kind === 'combat')!;
  state = updateEmpire(state, enemy, (e) => ({
    ...e,
    ships: { [combat]: 4 },
    fleets: [{ id: 900, targetId: me, ships: { [combat]: 8 }, phase: 'outbound' as const, ticksLeft: 20, travelTicks: 20 }],
  }));
  state = applyAction(state, { type: 'SPY', empireId: me, targetId: enemy, mission: 'recon', spies: { terranNightjar: 50 } });
  for (let i = 0; i < SPY_TRAVEL_TICKS; i++) state = advanceTick(state);
  const threat = state.events.find((e) => e.type === 'THREAT_SPOTTED' && e.empireId === me);
  if (!threat || threat.type !== 'THREAT_SPOTTED') throw new Error('threatSession: Aufklärung ohne Hinweis');
  return { session: { ...s, state }, enemyName: state.empires[enemy]!.name, arrivalTick: threat.arrivalTick };
}

/**
 * Phase 135: Ein Gegner ohne Spionageabwehr hat 40 starke Verteidiger auf dem Heimweg (in 5 Ticks daheim); die
 * vollständige Aufklärung zeigt die Flotte, der Kampfrechner zählt sie bis zur eigenen Ankunft zur Verteidigung.
 */
export function returningFleetSession() {
  const s = createSession({ playerName: 'E2E-Imperium', race: 'terran', opponents: 3, seed: 7 });
  const me = s.playerId;
  const [enemy, other] = Object.keys(s.state.empires).filter((id) => id !== me);
  let state = { ...s.state, tick: NEWBIE_PROTECTION_TICKS };
  state = updateEmpire(state, me, (e) => ({ ...e, ships: { terranNightjar: 50, terranLineCruiser: 30 } }));
  const race = state.empires[enemy!]!.race;
  const combat = SHIP_TYPE_IDS.find((id) => SHIPS[id].race === race && SHIPS[id].kind === 'combat')!;
  const guard = SHIP_TYPE_IDS.filter((id) => SHIPS[id].race === race && SHIPS[id].kind === 'combat').sort((a, b) => SHIPS[b].defense - SHIPS[a].defense)[0]!;
  state = updateEmpire(state, enemy!, (e) => ({
    ...e,
    ships: { [combat]: 4 },
    fleets: [{ id: 901, targetId: other!, ships: { [guard]: 40 }, phase: 'returning' as const, ticksLeft: 5, travelTicks: 20 }],
  }));
  state = applyAction(state, { type: 'SPY', empireId: me, targetId: enemy!, mission: 'recon', spies: { terranNightjar: 50 } });
  for (let i = 0; i < SPY_TRAVEL_TICKS; i++) state = advanceTick(state);
  return { session: { ...s, state }, enemyName: state.empires[enemy!]!.name };
}

/**
 * Wie reconSession, dazu 10 Ticks später eine zweite Aufklärung desselben Ziels mit 6 Quadranten und 1.500 Credits mehr
 * (Verlauf je Ziel, Phase 66). Bericht und Wissensstand werden direkt gesetzt, damit der Test nicht vom Würfel abhängt.
 */
export function intelHistorySession() {
  const r = reconSession();
  const me = r.session.playerId;
  let state = r.session.state;
  const first = state.events.find((e): e is Extract<GameEvent, { type: 'SPY_REPORT' }> => e.type === 'SPY_REPORT' && e.empireId === me)!;
  const intel = first.report.intel!;
  const newer = { ...intel, quadrants: intel.quadrants + 6, resources: { ...intel.resources, credits: intel.resources.credits + 1500 } };
  state = { ...state, tick: state.tick + 10 };
  state = appendEvents(state, [{ empireId: me, payload: { type: 'SPY_REPORT', report: { ...first.report, intel: newer } } }]);
  state = updateEmpire(state, me, (e) => ({ ...e, knownIntel: { ...e.knownIntel, [first.report.targetId]: { tick: state.tick, intel: newer } } }));
  return { ...r, session: { ...r.session, state }, quadrants: { before: intel.quadrants, after: newer.quadrants } };
}

/**
 * Wie reconSession, aber der Bericht ist auf Basisstufe (Phase 63): ohne Schiffe und Forschung. Der Bericht wird
 * nachträglich gekürzt, damit der Test nicht vom Würfel abhängt (die Regel prüfen die Unit-Tests). Dazu 10
 * Geheimdienstzentralen beim Spieler.
 */
export function basicReconSession() {
  const r = reconSession();
  const { state } = r.session;
  const me = r.session.playerId;
  const strip = <T extends { ships?: unknown; research?: unknown }>(intel: T): T => {
    const { ships: _ships, research: _research, ...rest } = intel;
    return rest as T;
  };
  let next = {
    ...state,
    events: state.events.map((e) => (e.type === 'SPY_REPORT' && e.report.intel ? { ...e, report: { ...e.report, intel: strip(e.report.intel) } } : e)),
  };
  next = updateEmpire(next, me, (e) => ({
    ...e,
    buildings: { ...e.buildings, intelligenceCenter: 10 },
    knownIntel: Object.fromEntries(Object.entries(e.knownIntel).map(([id, k]) => [id, { ...k!, intel: strip(k!.intel) }])),
  }));
  return { ...r, session: { ...r.session, state: next } };
}

/** Wie reconSession, zusätzlich ist eine Flotte mit 30 Linienkreuzern zum Gegner unterwegs. */
export function fleetSession() {
  const recon = reconSession();
  const { session } = recon;
  const enemy = Object.keys(session.state.empires).find((id) => id !== session.playerId)!;
  const state = applyAction(session.state, { type: 'LAUNCH_ATTACK', empireId: session.playerId, targetId: enemy, ships: { terranLineCruiser: 30 } });
  return { ...recon, session: { ...session, state } };
}

/** Wie fleetSession, zusätzlich sind 5 Spione auf Aufklärung beim selben Ziel unterwegs (0.78.1). */
export function fleetAndSpiesSession() {
  const fleet = fleetSession();
  const { session } = fleet;
  const enemy = Object.keys(session.state.empires).find((id) => id !== session.playerId)!;
  const state = applyAction(session.state, { type: 'SPY', empireId: session.playerId, targetId: enemy, mission: 'recon', spies: { terranNightjar: 5 } });
  return { ...fleet, session: { ...session, state } };
}

/**
 * Wie fleetSession, die Flotte kommt aber schon im nächsten Tick an: Die Ticks davor rechnet Node,
 * statt dass der Test bis zu 20-mal auf „Nächster Tick“ tippt.
 */
export function fleetArrivingSession() {
  const fleet = fleetSession();
  const { session } = fleet;
  let state = session.state;
  const ticksLeft = () => state.empires[session.playerId]!.fleets[0]?.ticksLeft ?? 0;
  while (ticksLeft() > 1) state = advanceTick(state);
  return { ...fleet, session: { ...session, state } };
}

/**
 * Spielstand direkt nach dem Anfängerschutz: Die Galaxie zeigt erreichbare Ziele mit Angriffsformular.
 * Spart den Tests, den Schutz im Browser Tick für Tick abzuklicken (96 Klicks, unter WebKit in CI fast eine Minute).
 */
export function unprotectedSession() {
  const s = createSession({ playerName: 'E2E-Imperium', race: 'terran', opponents: 3, seed: 7 });
  let state = s.state;
  for (let i = 0; i <= NEWBIE_PROTECTION_TICKS; i++) state = advanceTick(state);
  return { ...s, state };
}

/**
 * Lädt eine Sitzung als Spielstand und öffnet das Spiel damit. `extra` legt weitere localStorage-Einträge
 * vor dem Start der App ab (z. B. eine Lesemarke), damit die App sie nicht vorher überschreibt.
 */
export async function loadSession(page: Page, session: unknown, extra: Record<string, string> = {}) {
  await page.goto('/');
  // Erst schreiben, wenn die Seite fertig geladen hat (Startbildschirm oder Spiel): sonst liest ihr noch laufender Ladevorgang den
  // neuen Spielstand, startet ihn und überschreibt dabei die Einträge aus `extra` (z. B. die Lesemarke)
  await page.getByRole('button', { name: 'Spiel starten' }).or(page.getByRole('navigation', { name: 'Ansichten' })).waitFor();
  await page.evaluate(
    (entries) => {
      localStorage.clear();
      for (const [key, value] of entries) localStorage.setItem(key!, value!);
    },
    [[SAVE_KEY, JSON.stringify({ format: 1, savedAt: 0, session })], ...Object.entries(extra)],
  );
  await page.reload();
}

/** Lesemarke am Anfang der Partie: beim Öffnen gilt alles als verpasst („Während du weg warst“). */
export const REWOUND_SEEN_MARKER = { [AWAY_KEY]: JSON.stringify({ local: { tick: 0, eventId: -1 } }) };

/**
 * Spielstand mit abgewehrter Spionage gegen den Spieler: Ein KI-Imperium hat mit zwei Spionageschiffstypen
 * aufgeklärt und ist an der Abwehr gescheitert. Der Spieler sieht geschickte und getötete Spione je Typ.
 */
export function repelledSpySession() {
  const s = createSession({ playerName: 'E2E-Imperium', race: 'terran', opponents: 3, seed: 7 });
  const me = s.playerId;
  const base = { ...s.state, tick: NEWBIE_PROTECTION_TICKS };
  // Gegner mit zwei Spionageschiffen, die Spionageangriff haben (Terraner: Nachtfalke und Signalwacht)
  const enemy = Object.keys(base.empires).find((id) => id !== me && base.empires[id]!.race === 'terran')
    ?? Object.keys(base.empires).find((id) => id !== me)!;
  let state = updateEmpire(base, me, (e) => ({ ...e, ships: { terranSignalWarden: 60 } }));
  state = updateEmpire(state, enemy, (e) => ({ ...e, race: 'terran', ships: { terranNightjar: 14, terranSignalWarden: 6 } }));
  // Seed suchen, bei dem die Mission scheitert (bei starker Abwehr fast immer)
  for (let rng = 1; rng < 100; rng++) {
    let next = applyAction({ ...state, rng }, { type: 'SPY', empireId: enemy, targetId: me, mission: 'recon', spies: { terranNightjar: 14, terranSignalWarden: 6 } });
    for (let i = 0; i < SPY_TRAVEL_TICKS; i++) next = advanceTick(next);
    const incident = next.events.find((e) => e.type === 'SPY_INCIDENT' && e.empireId === me);
    if (incident) {
      state = next;
      break;
    }
  }
  return { session: { ...s, state }, enemyName: state.empires[enemy]!.name };
}

/** Lesemarke des Angriffshinweises vom Anfang der Partie: alle feindlichen Aktionen gelten als neu. */
export const UNSEEN_HOSTILE_MARKER = { [HOSTILE_SEEN_KEY]: JSON.stringify({ local: 0 }) };

/** Spurenanalyse (Phase 51): Ein Gegner raubt erfolgreich, das eigene Imperium erkennt ihn (Stufe 10 = immer). */
export function tracedSpySession() {
  const s = createSession({ playerName: 'E2E-Imperium', race: 'terran', opponents: 3, seed: 7 });
  const me = s.playerId;
  const base = { ...s.state, tick: NEWBIE_PROTECTION_TICKS };
  const enemy = Object.keys(base.empires).find((id) => id !== me)!;
  let state = updateEmpire(base, me, (e) => ({ ...e, ships: {}, research: { ...e.research, defenseGrid: 2, traceAnalysis: 10 } }));
  state = updateEmpire(state, enemy, (e) => ({ ...e, race: 'terran', ships: { terranNightjar: 200 } }));
  for (let rng = 1; rng < 100; rng++) {
    let next = applyAction({ ...state, rng }, { type: 'SPY', empireId: enemy, targetId: me, mission: 'theft', spies: { terranNightjar: 200 } });
    for (let i = 0; i < SPY_TRAVEL_TICKS; i++) next = advanceTick(next);
    if (next.events.some((e) => e.type === 'SPY_INCIDENT' && e.empireId === me && e.success)) {
      state = next;
      break;
    }
  }
  return { session: { ...s, state }, enemyName: state.empires[enemy]!.name };
}

/** Spionage-Aktionspool (Phase 52): wie reconSession, dazu Schnelle Einsatzplanung 2, Einsatzreserve 1 (+3) und 3,4 Aktionen im Vorrat. */
export function spyPoolSession() {
  const recon = reconSession();
  const { session } = recon;
  const state = updateEmpire(session.state, session.playerId, (e) => ({
    ...e,
    spyActions: 3.4,
    research: { ...e.research, cloakingFields: 3, defenseGrid: 2, rapidDeployment: 2, operationsReserve: 1 },
  }));
  return { ...recon, session: { ...session, state } };
}

/**
 * Forschungsbaum: Tiefenbohrer 2 (erfüllt Modulare Werften, Erweiterte Kapazität, Dockerweiterung), Modulare Werften 1
 * (Hyperraumantrieb braucht 3) und Wirtschaftsentwicklung 3 (erfüllt Siedlungslogistik; Kolonialverwaltung braucht Siedlungslogistik 2).
 */
export function researchTreeSession() {
  const s = createSession({ playerName: 'E2E-Imperium', race: 'terran', opponents: 3, seed: 7 });
  const state = updateEmpire(s.state, s.playerId, (e) => ({
    ...e,
    resources: { ...e.resources, credits: 1_000_000 },
    research: { ...e.research, deepDrilling: 2, modularShipyards: 1, economicDevelopment: 3 },
  }));
  return { session: { ...s, state } };
}

/**
 * Forschungsplätze (Phase 59): alle Ebene-1/2-Forschungen auf 5, vier Ebene-3-Forschungen begonnen – die Plätze sind voll.
 */
export function researchSlotsSession() {
  const s = createSession({ playerName: 'E2E-Imperium', race: 'terran', opponents: 3, seed: 7 });
  const state = updateEmpire(s.state, s.playerId, (e) => ({
    ...e,
    resources: { ...e.resources, credits: 50_000_000 },
    research: {
      ...e.research,
      economicDevelopment: 5, deepDrilling: 5, weaponTech: 5, defenseBelt: 5,
      settlementLogistics: 5, reinforcedShields: 5, modularShipyards: 5, extendedCapacity: 5, dockExtension: 5, cloakingFields: 5, defenseGrid: 5,
      hyperdrive: 3, colonialAdministration: 2, planetaryBulwarks: 1, invasionDoctrine: 4,
    },
  }));
  return { session: { ...s, state } };
}

/** Meisterstufen (Phase 145): Planetare Bollwerke mit M1, Invasionsdoktrin auf 10, genug Nexium für die nächste Meisterstufe. */
export function masterLevelSession() {
  const s = createSession({ playerName: 'E2E-Imperium', race: 'terran', opponents: 3, seed: 7 });
  const state = updateEmpire(s.state, s.playerId, (e) => ({
    ...e,
    resources: { ...e.resources, credits: 50_000_000, nexium: 100_000 },
    research: {
      ...e.research,
      economicDevelopment: 5, deepDrilling: 5, weaponTech: 5, defenseBelt: 5,
      settlementLogistics: 5, reinforcedShields: 5, modularShipyards: 5, extendedCapacity: 5, dockExtension: 5, cloakingFields: 5, defenseGrid: 5,
      planetaryBulwarks: 11, invasionDoctrine: 10,
    },
  }));
  return { session: { ...s, state } };
}

/** Phase 146: Nexium-Synthese, 60 Späher-Stationen und 20 Docks, genug Nexium für Ausbauten. */
export function upgradeSession() {
  const s = createSession({ playerName: 'E2E-Imperium', race: 'terran', opponents: 3, seed: 7 });
  const state = updateEmpire(s.state, s.playerId, (e) => ({
    ...e,
    quadrants: 300,
    buildings: { ...e.buildings, scoutStation: 60, dock: 20 },
    resources: { ...e.resources, credits: 1_000_000, nexium: 20_000 },
    research: { ...e.research, deepDrilling: 3, economicDevelopment: 2, nexiumSynthesis: 1 },
  }));
  return { session: { ...s, state } };
}

/**
 * Aufträge (Phase 56): alle Aufträge vor `mission` (in MISSIONS-Reihenfolge) sind erledigt, aktiv ist, was danach frei ist –
 * im Tutorial genau `mission`, danach auch weitere.
 */
export function missionSession(mission: MissionId) {
  const s = createSession({ playerName: 'E2E-Imperium', race: 'terran', opponents: 3, seed: 7 });
  const done = MISSIONS.slice(0, MISSIONS.findIndex((m) => m.id === mission)).map((m) => m.id);
  const state = updateEmpire(s.state, s.playerId, (e) => withUnlockedMissions({ ...e, missionsDone: done, missionsActive: [] }));
  return { session: { ...s, state } };
}

/** Pionierprogramm (Phase 53): Stufe 10 bei 50 Quadranten (≈ 0,91 je Tick), schon ein halber Quadrant erschlossen. */
export function pioneerSession() {
  const s = createSession({ playerName: 'E2E-Imperium', race: 'terran', opponents: 3, seed: 7 });
  const state = updateEmpire(s.state, s.playerId, (e) => ({
    ...e,
    pioneerProgress: 0.5,
    research: { ...e.research, economicDevelopment: 5, pioneerProgram: 10 },
  }));
  return { session: { ...s, state } };
}

/**
 * Flotte 25 Schiffe über der Kapazität, alle als Patrouillenjäger im Heimatsektor (Phase 77):
 * Werft und Statusleiste warnen, im nächsten Tick verfallen 3 Schiffe (10 % von 25, aufgerundet).
 */
/** Tech-Kollektiv mit 100 Quadranten, 30 Spreng- und 10 Schutzdrohnen (Schiffsbrut, Phase 84); `full` füllt die Kapazität. */
export function broodSession(full = false) {
  const s = createSession({ playerName: 'E2E-Imperium', race: 'collective', opponents: 3, seed: 7 });
  const state = updateEmpire(s.state, s.playerId, (e) => {
    const base = { ...e, quadrants: 100, ships: {}, shipQueue: [], fleets: [] };
    const guard = full ? getShipCapacity(base) - 30 : 10;
    return { ...base, ships: { collectiveBlastDrone: 30, collectiveGuardDrone: guard } };
  });
  return { session: { ...s, state } };
}

/** Phase 92: Lumen-Imperium mit 120 Quadranten (2 Spezialschiffe erlaubt), reichlich Rohstoffen und optional Sonderprojekte. */
export function specialShipSession(researched = true, race: RaceId = 'lumen') {
  const s = createSession({ playerName: 'E2E-Imperium', race, opponents: 3, seed: 7 });
  const state = updateEmpire(s.state, s.playerId, (e) => ({
    ...e,
    quadrants: 120,
    ships: {},
    shipQueue: [],
    fleets: [],
    resources: { credits: 100_000, titanium: 100_000, nexium: 5_000 },
    research: { ...e.research, specialProjects: researched ? 1 : 0 },
  }));
  return { session: { ...s, state } };
}

/** Phase 93: Drakoniden-Angriff mit Hortplünderer auf ein KI-Imperium mit Vorräten; der Kampf ist schon geschlagen. */
export function plunderSession() {
  const s = createSession({ playerName: 'E2E-Imperium', race: 'drakonid', opponents: 3, seed: 7 });
  const me = s.playerId;
  const enemy = Object.keys(s.state.empires).find((id) => id !== me)!;
  let state = { ...s.state, tick: NEWBIE_PROTECTION_TICKS };
  state = updateEmpire(state, enemy, (e) => ({ ...e, ships: {}, resources: { credits: 300_000, titanium: 80_000, nexium: 2_000 } }));
  const ships = { drakonidWyrmDreadnought: 60, drakonidHoardRaider: 1 };
  state = updateEmpire(state, me, (e) => ({ ...e, ships, research: { ...e.research, specialProjects: 1 } }));
  state = applyAction(state, { type: 'LAUNCH_ATTACK', empireId: me, targetId: enemy, ships });
  const travel = getFleetTravelTicks(state.empires[me]!, ships);
  for (let i = 0; i < travel; i++) state = advanceTick(state);
  return { session: { ...s, state }, enemyName: state.empires[enemy]!.name };
}

/** Drakoniden mit Hortplünderern und Schlachtschiffen daheim, für die Beute im Kampfrechner (Phase 103). */
export function raiderHomeSession() {
  const s = createSession({ playerName: 'E2E-Imperium', race: 'drakonid', opponents: 3, seed: 7 });
  const state = updateEmpire({ ...s.state, tick: NEWBIE_PROTECTION_TICKS }, s.playerId, (e) => ({
    ...e,
    ships: { drakonidWyrmDreadnought: 60, drakonidHoardRaider: 1 },
    research: { ...e.research, specialProjects: 1 },
  }));
  return { session: { ...s, state } };
}

export function overCapacitySession() {
  const s = createSession({ playerName: 'E2E-Imperium', race: 'terran', opponents: 3, seed: 7 });
  const state = updateEmpire(s.state, s.playerId, (e) => {
    const base = { ...e, ships: {}, shipQueue: [], fleets: [] };
    return { ...base, ships: { terranPatrolFighter: getShipCapacity(base) + 25 } };
  });
  return { session: { ...s, state } };
}
