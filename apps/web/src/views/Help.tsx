import { useEffect, useState, type ReactNode } from 'react';
import {
  ANNEX_BASE_COST,
  ANNEX_COST_PER_QUADRANT,
  ANNEX_TICKS,
  MIN_BUILD_TICKS,
  STANDARD_BUILD_TICKS,
  ATTACK_COOLDOWN_TICKS,
  REVENGE_TICKS,
  SIEGE_LOSS_FACTOR,
  getSizeProtectionFactor,
  SPY_TRAVEL_TICKS,
  SIEGE_WINDOW_TICKS,
  BASE_SHIP_CAPACITY_PER_QUADRANT,
  BASE_SPY_ACTIONS_PER_TICK,
  OPERATIONS_RESERVE_ENEMY_SPY_LOSSES,
  PIONEER_HALF_EFFECT_QUADRANTS,
  CONQUEST_MAX_SHARE_OF_OWN,
  CONQUEST_RATE,
  CONSTRUCTION_HALL_DISCOUNT_MAX,
  CONSTRUCTION_HALL_DISCOUNT_PER_PERCENT,
  NANITE_FACTORY_DISCOUNT_MAX,
  NANITE_FACTORY_DISCOUNT_PER_PERCENT,
  NANITE_FACTORY_PERCENT_PER_TICK,
  NANITE_FACTORY_TICKS_MAX,
  RESOURCE_BUNKER_CREDITS,
  RESOURCE_BUNKER_TITANIUM,
  SHIP_DISMISS_REFUND_SHARE,
  SHIP_OVERCAPACITY_DECAY_RATE,
  UNDERGROUND_HANGAR_SHIPS,
  INTELLIGENCE_CENTER_BONUS_MAX,
  INTELLIGENCE_CENTER_BONUS_PER_PERCENT,
  RECON_EXTENDED_RATIO,
  RECON_FULL_RATIO,
  BUILDING_UPGRADE_NEXIUM,
  BUILDING_UPGRADE_TICKS,
  DOCK_CAPACITY_BY_LEVEL,
  PERCENT_BUILDING_DENSITY,
  DOCK_SHIP_CAPACITY,
  FLEET_TRAVEL_TICKS,
  LATE_JOIN_MAX_EXTRA_PROTECTION_TICKS,
  LATE_JOIN_PROTECTION_PER_TICK,
  LATE_JOIN_QUADRANT_SHARE,
  getSystemTradeQuote,
  MARKET_BASE_PRICE,
  MARKET_START_PRICE,
  BUILDINGS,
  REFINERY_CREDITS_PER_TICK,
  REFINERY_NEXIUM_PER_TICK,
  REFINERY_TITANIUM_PER_TICK,
  RESEARCH_NEXIUM_FROM_LEVEL,
  RESEARCH_NEXIUM_PER_LEVEL,
  RESOURCE_BUNKER_NEXIUM,
  THEFT_NEXIUM_CAP_PER_SPY,
  MARKET_FEE,
  MARKET_MAX_OPEN_ORDERS,
  MARKET_MIN_ORDER,
  MARKET_ORDER_LIFETIME_TICKS,
  MARKET_PRICE_BAND,
  MARKET_REFERENCE_MAX_CHANGE,
  MARKET_REFERENCE_MAX_FACTOR,
  MARKET_REFERENCE_MIN_FACTOR,
  MARKET_REFERENCE_TICKS,
  MIN_EMPIRE_QUADRANTS,
  MINE_TITANIUM_PER_TICK,
  FIRST_STEPS,
  MISSIONS,
  QUEUE_MAX_ENTRIES,
  RACE_IDS,
  RESEARCH,
  SPECIAL_SHIP_BUILD_TICKS,
  SPECIAL_SHIP_CAPACITY,
  SPECIAL_SHIP_COST_CREDITS,
  SPECIAL_SHIP_COST_NEXIUM,
  SPECIAL_SHIP_COST_TITANIUM,
  SPECIAL_SHIP_QUADRANTS_PER_SHIP,
  NEWBIE_PROTECTION_TICKS,
  ALLIANCE_MAX_MEMBERS,
  ALLIANCE_EXIT_PROTECTION_TICKS,
  ALLIANCE_REJOIN_COOLDOWN_TICKS,
  ALLIANCE_FOUNDER_INACTIVE_TICKS,
  RESEARCH_COST_GROWTH_PER_LEVEL,
  RESEARCH_MASTER_DURATION_TICKS,
  RESEARCH_MASTER_NEXIUM_BASE,
  RESEARCH_MASTER_NEXIUM_GROWTH,
  RESEARCH_TIER_SLOTS,
  RESEARCH_TIERS,
  SCOUT_STATION_BONUS_MAX,
  SCOUT_STATION_BONUS_PER_PERCENT,
  SIZE_CORRIDOR_MAX,
  SIZE_CORRIDOR_MIN,
  SPACEPORT_CREDITS_PER_TICK,
  STARTING_CREDITS,
  STARTING_QUADRANTS,
  STARTING_TITANIUM,
  TUTORIAL_MISSION_COUNT,
  COMBAT_RANDOM_VARIANCE,
  LOSER_BASE_LOSS_RATE,
  LOSER_LOSS_RATIO_CAP,
  SCORE_PER_BUILDING,
  SCORE_PER_QUADRANT,
  SCORE_PER_SHIP_POINT,
  SCORE_RESEARCH_CREDITS_PER_POINT,
  SIZE_PROTECTION_EXPONENT,
  SPY_LOSS_MIN_FACTOR,
  SPY_LOSS_RATE_ON_FAILURE,
  SPY_LOSS_RATE_ON_SUCCESS,
  SPY_MAX_SUCCESS_CHANCE,
  SPY_MIN_SUCCESS_CHANCE,
  SPY_MISSION_FACTORS,
  WINNER_BASE_LOSS_RATE,
  getDurationOverview,
  getFirstSteps,
  type Empire,
  type FirstStepId,
  type RaceId,
} from '@quadrant-reign/game-core';
import { Panel } from '../components/ui';
import { plannedRaceBonuses, raceBonusLines, raceShipTable, raceSpecialShip } from '../game/text';
import type { GameApi } from '../game/useGame';
import { useI18n } from '../i18n/I18nContext';
import type { HelpValues, Messages } from '../i18n/de';
import type { I18n } from '../i18n/i18n';
import { GAMEPLAY_HASH, routeHash } from '../route';
import type { Navigate } from '../tabs';
import { RaceFleet } from '../components/ShipArt';
import { RaceEmblem } from '../components/RaceEmblem';
import { useIllustrations } from '../useSettings';

type TopicId = keyof Messages['help']['topics'];

type GroupId = keyof Messages['help']['groups'];

type FaqId = keyof Messages['help']['faqItems'];

type GlossaryId = keyof Messages['help']['glossaryItems'];

type StrategyId = keyof Messages['help']['strategyItems'];

/** Erste Schritte (0.90.0): je Schritt das Thema mit allen Details (vollständig, sonst Typfehler); Reihenfolge aus FIRST_STEPS. */
const FIRST_STEP_TOPICS: Readonly<Record<FirstStepId, TopicId>> = {
  empire: 'races',
  economy: 'buildings',
  quadrants: 'quadrants',
  fleet: 'ships',
  research: 'research',
  protection: 'protection',
};

/** Glossar (0.90.0): je Begriff das Thema mit allen Details; angezeigt alphabetisch in der gewählten Sprache. */
const GLOSSARY_TOPICS: Readonly<Record<GlossaryId, TopicId>> = {
  tick: 'basics',
  quadrant: 'quadrants',
  capacity: 'ships',
  corridor: 'protection',
  sizeProtection: 'protection',
  attackStatus: 'protection',
  revenge: 'protection',
  spyAttack: 'espionage',
  spyDefense: 'espionage',
  power: 'combat',
  newbieProtection: 'protection',
  lateJoiner: 'online',
  nexium: 'nexium',
  queue: 'queues',
  cooldown: 'protection',
  spyAction: 'espionage',
  reportLevel: 'espionage',
  specialShip: 'specialShips',
  homeSector: 'combat',
  score: 'formulas',
  alliance: 'alliances',
  season: 'online',
};

/** Strategien (0.90.1) in Anzeigereihenfolge: passende Rassen (Empfehlung nach ihren Boni, leer = jede Rasse) und Thema mit allen Details. */
const STRATEGIES: Readonly<Record<StrategyId, { races: readonly RaceId[]; topic: TopicId }>> = {
  economy: { races: ['terran', 'lumen', 'sylph'], topic: 'buildings' },
  rush: { races: ['drakonid', 'chitari', 'pyrarch', 'umbrite'], topic: 'combat' },
  spy: { races: ['nyxari', 'sylph'], topic: 'espionage' },
  mass: { races: ['collective', 'terran'], topic: 'ships' },
  defense: { races: ['korund', 'umbrite', 'terran'], topic: 'buildings' },
  trade: { races: [], topic: 'market' },
  tech: { races: ['lumen', 'korund'], topic: 'nexium' },
};

/** Häufige Fragen (0.90.0) in Anzeigereihenfolge, je Frage das Thema mit allen Details (vollständig, sonst Typfehler). */
const FAQ_TOPICS: Readonly<Record<FaqId, TopicId>> = {
  attacked: 'interface',
  defend: 'combat',
  conquest: 'combat',
  noSpies: 'espionage',
  theft: 'espionage',
  raceBonus: 'races',
  fleets: 'ships',
  dismiss: 'ships',
  market: 'market',
  queues: 'queues',
  lateJoin: 'online',
};

/** Themen in Gruppen (0.90.0): links als Inhaltsverzeichnis, rechts nur das gewählte Thema. */
const TOPIC_GROUPS: readonly { id: GroupId; topics: readonly TopicId[] }[] = [
  { id: 'start', topics: ['firstSteps', 'basics', 'interface', 'faq', 'glossary', 'races', 'strategies', 'quests'] },
  { id: 'build', topics: ['quadrants', 'buildings', 'research', 'queues', 'nexium'] },
  { id: 'military', topics: ['ships', 'specialShips', 'combat', 'espionage', 'protection'] },
  { id: 'more', topics: ['market', 'online', 'alliances', 'formulas'] },
];

const TOPIC_IDS: readonly TopicId[] = TOPIC_GROUPS.flatMap((g) => g.topics);

/** Verwandte Themen je Thema („Siehe auch“, 0.90.0). */
const RELATED: Record<TopicId, readonly TopicId[]> = {
  firstSteps: ['basics', 'quests', 'interface'],
  basics: ['interface', 'races', 'quests'],
  interface: ['basics', 'online'],
  faq: ['basics', 'combat', 'espionage'],
  glossary: ['basics', 'faq', 'protection'],
  races: ['strategies', 'ships', 'specialShips'],
  strategies: ['races', 'combat', 'protection'],
  quests: ['basics', 'queues'],
  quadrants: ['buildings', 'queues', 'combat'],
  buildings: ['quadrants', 'nexium', 'ships'],
  research: ['nexium', 'specialShips', 'formulas'],
  queues: ['buildings', 'research'],
  nexium: ['buildings', 'research', 'market'],
  ships: ['specialShips', 'combat', 'races'],
  specialShips: ['nexium', 'ships', 'races'],
  combat: ['protection', 'espionage', 'formulas'],
  espionage: ['combat', 'buildings', 'formulas'],
  protection: ['combat', 'online'],
  market: ['nexium', 'quadrants'],
  formulas: ['combat', 'espionage', 'research'],
  online: ['alliances', 'protection', 'interface'],
  alliances: ['online', 'espionage', 'protection'],
};

function isTopic(id: string | undefined): id is TopicId {
  return TOPIC_IDS.includes(id as TopicId);
}

/** Alle Zahlen der Hilfe kommen aus den Konstanten – so bleibt sie beim Balancing aktuell. */
/** Eigene Werte (`my…`) nur mit Spielstand; ohne Spiel (Hilfe als eigene Seite, 0.63.1) bleiben sie leer. */
function helpValues({ fmt, fmtDecimal, fmtPct, fmtPrice }: I18n, self: Empire | undefined): HelpValues {
  const d = self ? getDurationOverview(self) : null;
  return {
    myBuild: d ? fmt(d.building) : '',
    myAnnex: d ? fmt(d.annex) : '',
    myShips: !d ? '' : d.shipsMin === d.shipsMax ? fmt(d.shipsMin) : `${fmt(d.shipsMin)}–${fmt(d.shipsMax)}`,
    myResearch1: d ? fmt(d.research[1]) : '',
    myResearch2: d ? fmt(d.research[2]) : '',
    myResearch3: d ? fmt(d.research[3]) : '',
    myFleet: d ? fmt(d.fleetTravel) : '',
    mySpy: d ? fmt(d.spyTravel) : '',
    scoreQuadrant: fmtDecimal(SCORE_PER_QUADRANT),
    scoreBuilding: fmtDecimal(SCORE_PER_BUILDING),
    scoreShipPoint: fmtDecimal(SCORE_PER_SHIP_POINT),
    scoreResearch: fmt(SCORE_RESEARCH_CREDITS_PER_POINT),
    combatVariance: fmtPct(COMBAT_RANDOM_VARIANCE),
    winnerLoss: fmtPct(WINNER_BASE_LOSS_RATE),
    loserLoss: fmtPct(LOSER_BASE_LOSS_RATE),
    loserCap: fmtDecimal(LOSER_LOSS_RATIO_CAP),
    loserMax: fmtPct(LOSER_BASE_LOSS_RATE * LOSER_LOSS_RATIO_CAP),
    sizeExponent: fmtDecimal(SIZE_PROTECTION_EXPONENT),
    spyMin: fmtPct(SPY_MIN_SUCCESS_CHANCE),
    spyMax: fmtPct(SPY_MAX_SUCCESS_CHANCE),
    missionTheft: fmtDecimal(SPY_MISSION_FACTORS.theft),
    missionSabotage: fmtDecimal(SPY_MISSION_FACTORS.sabotage),
    spyLossFail: fmtPct(SPY_LOSS_RATE_ON_FAILURE),
    spyLossSuccess: fmtPct(SPY_LOSS_RATE_ON_SUCCESS),
    spyLossMin: fmtPct(SPY_LOSS_MIN_FACTOR.theft),
    startQuadrants: fmt(STARTING_QUADRANTS),
    startCredits: fmt(STARTING_CREDITS),
    startTitanium: fmt(STARTING_TITANIUM),
    spaceportCredits: fmt(SPACEPORT_CREDITS_PER_TICK),
    mineTitanium: fmt(MINE_TITANIUM_PER_TICK),
    dockCapacity: fmt(DOCK_SHIP_CAPACITY),
    upgradeTicks: fmt(BUILDING_UPGRADE_TICKS),
    densify2: fmtDecimal(PERCENT_BUILDING_DENSITY[2]),
    densify3: fmtDecimal(PERCENT_BUILDING_DENSITY[3]),
    dock2: fmt(DOCK_CAPACITY_BY_LEVEL[2]),
    dock3: fmt(DOCK_CAPACITY_BY_LEVEL[3]),
    upgradeNexium2: fmt(BUILDING_UPGRADE_NEXIUM.scoutStation[2]!),
    upgradeNexium3: fmt(BUILDING_UPGRADE_NEXIUM.scoutStation[3]!),
    dockNexium2: fmt(BUILDING_UPGRADE_NEXIUM.dock[2]!),
    dockNexium3: fmt(BUILDING_UPGRADE_NEXIUM.dock[3]!),
    capacityPerQuadrant: fmt(BASE_SHIP_CAPACITY_PER_QUADRANT),
    scoutPerPercent: fmtPct(SCOUT_STATION_BONUS_PER_PERCENT),
    scoutMax: fmtPct(SCOUT_STATION_BONUS_MAX),
    hallPerPercent: fmtPct(CONSTRUCTION_HALL_DISCOUNT_PER_PERCENT),
    hallMax: fmtPct(CONSTRUCTION_HALL_DISCOUNT_MAX),
    nanitePerPercent: fmtPct(NANITE_FACTORY_DISCOUNT_PER_PERCENT),
    naniteMax: fmtPct(NANITE_FACTORY_DISCOUNT_MAX),
    nanitePercentPerTick: fmt(NANITE_FACTORY_PERCENT_PER_TICK),
    naniteTicksMax: fmt(NANITE_FACTORY_TICKS_MAX),
    bunkerCredits: fmt(RESOURCE_BUNKER_CREDITS),
    bunkerTitanium: fmt(RESOURCE_BUNKER_TITANIUM),
    hangarShips: fmt(UNDERGROUND_HANGAR_SHIPS),
    dismissRefund: fmtPct(SHIP_DISMISS_REFUND_SHARE),
    overCapacityDecay: fmtPct(SHIP_OVERCAPACITY_DECAY_RATE),
    intelPerPercent: fmtPct(INTELLIGENCE_CENTER_BONUS_PER_PERCENT),
    intelMax: fmtPct(INTELLIGENCE_CENTER_BONUS_MAX),
    reconExtended: fmtDecimal(RECON_EXTENDED_RATIO),
    reconFull: fmtDecimal(RECON_FULL_RATIO),
    annexBase: fmt(ANNEX_BASE_COST),
    annexTicks: fmt(ANNEX_TICKS),
    minTicks: fmt(MIN_BUILD_TICKS),
    logisticsPerLevel: fmtDecimal(RESEARCH.settlementLogistics.effectPerLevel),
    pioneerPerLevel: fmtDecimal(RESEARCH.pioneerProgram.effectPerLevel),
    pioneerHalf: fmt(PIONEER_HALF_EFFECT_QUADRANTS),
    annexPerQuadrant: fmt(ANNEX_COST_PER_QUADRANT),
    buildTicks: fmt(STANDARD_BUILD_TICKS),
    tier1Cost: fmt(RESEARCH_TIERS[1].baseCost),
    tier1Ticks: fmt(RESEARCH_TIERS[1].durationTicks),
    tier2Cost: fmt(RESEARCH_TIERS[2].baseCost),
    tier2Ticks: fmt(RESEARCH_TIERS[2].durationTicks),
    tier3Cost: fmt(RESEARCH_TIERS[3].baseCost),
    tier3Ticks: fmt(RESEARCH_TIERS[3].durationTicks),
    tier3Slots: fmt(RESEARCH_TIER_SLOTS[3] ?? 0),
    masterNexium: fmt(RESEARCH_MASTER_NEXIUM_BASE),
    masterGrowth: fmtDecimal(RESEARCH_MASTER_NEXIUM_GROWTH),
    masterTicks: fmt(RESEARCH_MASTER_DURATION_TICKS),
    researchGrowth: fmtPct(RESEARCH_COST_GROWTH_PER_LEVEL),
    travelTicks: fmt(FLEET_TRAVEL_TICKS),
    conquestRate: fmtPct(CONQUEST_RATE),
    conquestCap: fmtPct(CONQUEST_MAX_SHARE_OF_OWN),
    bulwarkPerLevel: fmtDecimal(RESEARCH.planetaryBulwarks.effectPerLevel),
    salvagePerLevel: fmtPct(RESEARCH.salvageTeams.effectPerLevel),
    carrierPerLevel: fmtPct(RESEARCH.carrierDocks.effectPerLevel),
    invasionPerLevel: fmtPct(RESEARCH.invasionDoctrine.effectPerLevel),
    minQuadrants: fmt(MIN_EMPIRE_QUADRANTS),
    spyActions: fmt(BASE_SPY_ACTIONS_PER_TICK),
    rapidActions: fmtDecimal(RESEARCH.rapidDeployment.effectPerLevel),
    reserveActions: fmt(RESEARCH.operationsReserve.effectPerLevel),
    reserveLosses: fmtPct(OPERATIONS_RESERVE_ENEMY_SPY_LOSSES),
    newbieTicks: fmt(NEWBIE_PROTECTION_TICKS),
    corridorMin: fmtPct(SIZE_CORRIDOR_MIN),
    corridorMax: Number.isFinite(SIZE_CORRIDOR_MAX) ? fmtPct(SIZE_CORRIDOR_MAX) : '',
    cooldown: fmt(ATTACK_COOLDOWN_TICKS),
    revengeTicks: fmt(REVENGE_TICKS),
    siegeWindow: fmt(SIEGE_WINDOW_TICKS),
    siegeYellow: fmtPct(SIEGE_LOSS_FACTOR.yellow),
    siegeRed: fmtPct(SIEGE_LOSS_FACTOR.red),
    sizeDouble: fmtPct(getSizeProtectionFactor(2, 1)),
    spyTravel: fmt(SPY_TRAVEL_TICKS),
    lateShare: fmtPct(LATE_JOIN_QUADRANT_SHARE),
    lateProtectionShare: fmtPct(LATE_JOIN_PROTECTION_PER_TICK),
    lateMaxProtection: fmt(LATE_JOIN_MAX_EXTRA_PROTECTION_TICKS),
    tutorialCount: fmt(TUTORIAL_MISSION_COUNT),
    missionCount: fmt(MISSIONS.length),
    queueMax: fmt(QUEUE_MAX_ENTRIES),
    allianceMax: fmt(ALLIANCE_MAX_MEMBERS),
    allianceExitProtection: fmt(ALLIANCE_EXIT_PROTECTION_TICKS),
    allianceRejoin: fmt(ALLIANCE_REJOIN_COOLDOWN_TICKS),
    allianceFounderInactive: fmt(ALLIANCE_FOUNDER_INACTIVE_TICKS),
    marketBase: fmtPrice(MARKET_BASE_PRICE),
    marketFee: fmtPct(MARKET_FEE),
    marketBand: `±${fmtPct(MARKET_PRICE_BAND)}`,
    marketMaxOrders: fmt(MARKET_MAX_OPEN_ORDERS),
    marketMinOrder: fmt(MARKET_MIN_ORDER.titanium),
    marketLifetime: fmt(MARKET_ORDER_LIFETIME_TICKS),
    marketReference: fmt(MARKET_REFERENCE_TICKS),
    marketRefMin: fmtPct(MARKET_REFERENCE_MIN_FACTOR),
    marketRefMax: fmtPct(MARKET_REFERENCE_MAX_FACTOR),
    marketRefChange: fmtPct(MARKET_REFERENCE_MAX_CHANGE),
    marketSystemTitanium: fmtPrice(getSystemTradeQuote('titanium', Infinity, 'sell', 1).priceCents / 100),
    marketSystemNexium: fmtPrice(getSystemTradeQuote('nexium', Infinity, 'sell', 1).priceCents / 100),
    refineryCost: fmt(BUILDINGS.refinery.costCredits),
    refineryTitanium: fmt(REFINERY_TITANIUM_PER_TICK),
    refineryCredits: fmt(REFINERY_CREDITS_PER_TICK),
    refineryNexium: fmt(REFINERY_NEXIUM_PER_TICK),
    nexiumRequiresLevel: fmt(RESEARCH.nexiumSynthesis.requires.find((r) => r.research === 'deepDrilling')?.level ?? 0),
    nexiumRequiresEconomyLevel: fmt(RESEARCH.nexiumSynthesis.requires.find((r) => r.research === 'economicDevelopment')?.level ?? 0),
    nexiumSynthesisPerLevel: fmtPct(RESEARCH.nexiumSynthesis.effectPerLevel),
    researchNexiumFrom: fmt(RESEARCH_NEXIUM_FROM_LEVEL),
    researchNexiumPerLevel: fmt(RESEARCH_NEXIUM_PER_LEVEL),
    bunkerNexium: fmt(RESOURCE_BUNKER_NEXIUM),
    theftNexium: fmt(THEFT_NEXIUM_CAP_PER_SPY),
    nexiumMarketBase: fmtPrice(MARKET_START_PRICE.nexium),
    nexiumMinOrder: fmt(MARKET_MIN_ORDER.nexium),
    specialCredits: fmt(SPECIAL_SHIP_COST_CREDITS),
    specialTitanium: fmt(SPECIAL_SHIP_COST_TITANIUM),
    specialNexium: fmt(SPECIAL_SHIP_COST_NEXIUM),
    specialTicks: fmt(SPECIAL_SHIP_BUILD_TICKS),
    specialCapacity: fmt(SPECIAL_SHIP_CAPACITY),
    specialPerQuadrants: fmt(SPECIAL_SHIP_QUADRANTS_PER_SHIP),
    specialRequiresLevel: fmt(RESEARCH.specialProjects.requires.find((r) => r.research === 'nexiumSynthesis')?.level ?? 0),
  };
}

type RaceGuideEntry = ReturnType<typeof raceGuide>[number];

/** Je Rasse: Name, Beschreibung, Boni, Spezialschiff mit Fähigkeit und Schiffstabelle (Zahlen aus game-core). */
function raceGuide(i18n: I18n) {
  return RACE_IDS.map((id) => {
    const special = raceSpecialShip(i18n, id);
    return {
      id,
      name: i18n.m.races[id].name,
      description: i18n.m.races[id].description,
      bonuses: `${i18n.m.raceGuide.bonuses}: ${raceBonusLines(i18n, id).join(', ')}`,
      planned: plannedRaceBonuses(i18n, id).length > 0 ? `${i18n.m.raceGuide.planned}: ${plannedRaceBonuses(i18n, id).join(', ')}` : null,
      special: special ? i18n.m.raceGuide.specialShipLine(special.name, special.ability) : null,
      strategies: `${i18n.m.help.raceStrategies}: ${raceStrategyNames(i18n, id).join(', ')}`,
      table: raceShipTable(i18n, id),
    };
  });
}

/** Strategien, zu denen die Rasse passt; „Handel“ (ohne feste Rassen) passt zu jeder. */
function raceStrategyNames(i18n: I18n, race: RaceId): string[] {
  return (Object.entries(STRATEGIES) as [StrategyId, (typeof STRATEGIES)[StrategyId]][])
    .filter(([, s]) => s.races.length === 0 || s.races.includes(race))
    .map(([id]) => i18n.m.help.strategyItems[id].title);
}

function raceTexts(race: RaceGuideEntry): string[] {
  return [race.name, race.description, race.bonuses, race.planned ?? '', race.special ?? '', race.strategies, ...race.table.rows.flatMap((r) => r.cells)];
}

function RaceDetails({ race, query }: { race: RaceGuideEntry; query: string }) {
  const illustrations = useIllustrations();
  const { columns, numeric, rows } = race.table;
  return (
    <section className="race-guide" aria-labelledby={`race-${race.id}`}>
      <h3 id={`race-${race.id}`} className="race-title">
        <RaceEmblem race={race.id} size={28} />
        {highlight(race.name, query)}
      </h3>
      {illustrations && <RaceFleet race={race.id} />}
      <p className="dim">{highlight(race.description, query)}</p>
      <p>{highlight(race.bonuses, query)}</p>
      {race.planned && <p className="dim planned">{highlight(race.planned, query)}</p>}
      {race.special && <p className="race-special">{highlight(race.special, query)}</p>}
      <p className="race-strategies">{highlight(race.strategies, query)}</p>
      <table className="data race-ships">
        <thead>
          <tr>
            {columns.map((c, i) => (
              <th key={c} className={numeric[i] ? 'num' : undefined}>
                {c}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.id}>
              {row.cells.map((cell, i) => (
                <td key={i} className={numeric[i] ? 'num' : undefined} data-label={i > 0 ? columns[i] : undefined}>
                  {highlight(cell, query)}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  );
}

/** Hebt alle Vorkommen des Suchbegriffs hervor (ohne Groß-/Kleinschreibung zu beachten). */
function highlight(text: string, query: string): ReactNode {
  if (!query) return text;
  const lower = text.toLowerCase();
  const parts: ReactNode[] = [];
  let from = 0;
  for (let at = lower.indexOf(query, from); at >= 0; at = lower.indexOf(query, from)) {
    if (at > from) parts.push(text.slice(from, at));
    parts.push(<mark key={at}>{text.slice(at, at + query.length)}</mark>);
    from = at + query.length;
  }
  parts.push(text.slice(from));
  return parts;
}

/** Springt zum Thema der Adresse (`#help/combat`), auch beim Direktaufruf. */
function scrollToTopic(topic: string | undefined) {
  if (topic) document.getElementById(`help-${topic}`)?.scrollIntoView({ block: 'start' });
}

/** Rassen einzeln: Auswahl je Rasse, bei einer Suche alle passenden Rassen untereinander. */
function RaceGuide({ races, query, chosen, choose, label }: { races: RaceGuideEntry[]; query: string; chosen: RaceId | undefined; choose: (id: RaceId) => void; label: string }) {
  if (query) {
    return races.filter((race) => raceTexts(race).some((s) => s.toLowerCase().includes(query))).map((race) => <RaceDetails key={race.id} race={race} query={query} />);
  }
  const race = races.find((r) => r.id === chosen) ?? races[0];
  if (!race) return null;
  return (
    <>
      <div className="filters race-picker" role="group" aria-label={label}>
        {races.map((r) => (
          <button key={r.id} type="button" className={r.id === race.id ? 'active' : undefined} aria-pressed={r.id === race.id} onClick={() => choose(r.id)}>
            {r.name}
          </button>
        ))}
      </div>
      <RaceDetails race={race} query="" />
    </>
  );
}

/** Hilfe; ohne `game` (eigene Seite vor dem Spiel) entfallen die eigenen Werte. */
export function Help({ game, sub }: { game?: GameApi; navigate: Navigate; sub?: string }) {
  const i18n = useI18n();
  const { m, fmt, lang } = i18n;
  const t = m.help;
  const [query, setQuery] = useState('');
  // „Alle Details“ bleibt beim Themenwechsel offen bzw. zu; bei einer Suche immer offen
  const [detailsOpen, setDetailsOpen] = useState(false);
  const [race, setRace] = useState<RaceId | undefined>(game?.view.self.race);
  const q = query.trim().toLowerCase();
  const selected: TopicId = isTopic(sub) ? sub : 'basics';
  useEffect(() => {
    scrollToTopic(sub);
  }, [sub]);

  const values = helpValues(i18n, game?.view.self);
  const races = raceGuide(i18n);
  const faq = (Object.entries(FAQ_TOPICS) as [FaqId, TopicId][]).map(([id, topic]) => ({ id, topic, question: t.faqItems[id].q, answer: t.faqItems[id].a(values) }));
  // Mit Spielstand abgehakt (game-core), ohne Spiel nur die Liste
  const done = game ? getFirstSteps(game.view.self) : FIRST_STEPS.map((step) => ({ id: step.id, done: false }));
  const firstSteps = done.map(({ id, done }) => ({ id, done, topic: FIRST_STEP_TOPICS[id], title: t.firstStepItems[id].title, text: t.firstStepItems[id].text(values) }));
  const strategies = (Object.entries(STRATEGIES) as [StrategyId, (typeof STRATEGIES)[StrategyId]][]).map(([id, { races: ids, topic }]) => {
    const item = t.strategyItems[id];
    const raceNames = ids.length > 0 ? ids.map((r) => m.races[r].name).join(', ') : t.strategyAnyRace;
    return { id, topic, title: item.title, idea: item.idea(), how: item.how(values), weakness: item.weakness(values), counter: item.counter(values), races: `${t.strategyRaces}: ${raceNames}` };
  });
  const glossary = (Object.entries(GLOSSARY_TOPICS) as [GlossaryId, TopicId][])
    .map(([id, topic]) => ({ id, topic, term: t.glossaryItems[id].term, text: t.glossaryItems[id].text(values) }))
    .sort((a, b) => a.term.localeCompare(b.term, lang));
  // Auch Listen außerhalb von „Alle Details“ sind durchsuchbar
  const extras: Partial<Record<TopicId, string[]>> = {
    races: races.flatMap(raceTexts),
    faq: faq.flatMap((f) => [f.question, f.answer]),
    firstSteps: firstSteps.flatMap((s) => [s.title, s.text]),
    glossary: glossary.flatMap((g) => [g.term, g.text]),
    strategies: strategies.flatMap((s) => [s.title, s.idea, s.how, s.weakness, s.counter, s.races]),
  };
  const topics = TOPIC_IDS.map((id) => ({
    id,
    title: t.topics[id].title,
    summary: t.topics[id].summary(values),
    // Leere Werte (eigene Dauern ohne Spielstand) entfallen
    facts: t.topics[id].facts(values).filter(([, value]) => value !== ''),
    body: t.topics[id].body(values),
    extra: extras[id] ?? [],
  }));
  const matches = q ? topics.filter((topic) => [topic.title, ...topic.summary, ...topic.facts.flat(), ...topic.body, ...topic.extra].some((s) => s.toLowerCase().includes(q))) : topics;
  // Ohne Suche nur das gewählte Thema, mit Suche alle Treffer untereinander
  const visible = q ? matches : topics.filter((topic) => topic.id === selected);
  const at = TOPIC_IDS.indexOf(selected);
  const prev = at > 0 ? topics[at - 1] : null;
  const next = at < topics.length - 1 ? topics[at + 1] : null;
  const link = (id: TopicId) => ({
    href: routeHash('help', id),
    // Gleiche Adresse löst keinen Wechsel aus: dann selbst hinspringen
    onClick: () => {
      if (location.hash === routeHash('help', id)) scrollToTopic(id);
    },
  });

  return (
    <div className="grid help">
      <Panel title={m.app.tabs.help}>
        <p className="help-guide">
          {m.gameplay.helpIntro}{' '}
          <a className="button" href={GAMEPLAY_HASH}>
            {m.gameplay.helpLink}
          </a>
        </p>
        <div className="help-search">
          <input
            type="search"
            aria-label={t.searchLabel}
            placeholder={t.searchPlaceholder}
            value={query}
            onChange={(ev) => setQuery(ev.target.value)}
          />
        </div>
        {q && <p className="dim" role="status">{matches.length > 0 ? t.results(fmt(matches.length)) : t.noResults(query.trim())}</p>}
      </Panel>
      {visible.length > 0 && (
        <div className="help-layout">
          <nav aria-label={t.contents} className="panel help-nav">
            {TOPIC_GROUPS.map((group) => {
              const shown = group.topics.filter((id) => matches.some((topic) => topic.id === id));
              if (shown.length === 0) return null;
              return (
                <section key={group.id} className="help-group" aria-labelledby={`help-group-${group.id}`}>
                  <h3 id={`help-group-${group.id}`}>{t.groups[group.id]}</h3>
                  <ul className="help-contents">
                    {shown.map((id) => (
                      <li key={id}>
                        <a {...link(id)} aria-current={!q && id === selected ? 'page' : undefined}>
                          {t.topics[id].title}
                        </a>
                      </li>
                    ))}
                  </ul>
                </section>
              );
            })}
          </nav>
          <div className="help-topics">
            {visible.map((topic) => (
              <section key={topic.id} id={`help-${topic.id}`} className="panel help-topic">
                <header className="panel-head">
                  <h2>{highlight(topic.title, q)}</h2>
                </header>
                <div className="help-summary" role="note" aria-label={t.summary}>
                  <strong>{t.summary}</strong>
                  {topic.summary.map((line, i) => (
                    <p key={i}>{highlight(line, q)}</p>
                  ))}
                </div>
                {topic.facts.length > 0 && (
                  <section className="help-facts" aria-label={t.facts}>
                    <h3>{t.facts}</h3>
                    <dl>
                      {topic.facts.map(([label, value]) => (
                        <div key={label}>
                          <dt>{highlight(label, q)}</dt>
                          <dd>{highlight(value, q)}</dd>
                        </div>
                      ))}
                    </dl>
                  </section>
                )}
                {topic.id === 'faq' && (
                  <dl className="help-faq">
                    {faq.map((f) => (
                      <div key={f.id}>
                        <dt>{highlight(f.question, q)}</dt>
                        <dd>
                          {highlight(f.answer, q)} <a {...link(f.topic)}>{t.faqMore(t.topics[f.topic].title)}</a>
                        </dd>
                      </div>
                    ))}
                  </dl>
                )}
                {topic.id === 'firstSteps' && (
                  <>
                    <ol className="help-steps" aria-label={t.firstStepsLabel}>
                      {firstSteps.map((s, i) => (
                        <li key={s.id} className={s.done ? 'done' : undefined}>
                          <span className="help-step-mark" aria-hidden="true">
                            {s.done ? '✓' : fmt(i + 1)}
                          </span>
                          <div>
                            <strong>{highlight(s.title, q)}</strong>
                            {s.done && <span className="help-step-done"> · {t.firstStepDone}</span>}
                            <p>
                              {highlight(s.text, q)} <a {...link(s.topic)}>{t.faqMore(t.topics[s.topic].title)}</a>
                              {s.id === 'empire' && !game && (
                                <>
                                  {' · '}
                                  <a href="#">{t.firstStepsStart}</a>
                                </>
                              )}
                            </p>
                          </div>
                        </li>
                      ))}
                    </ol>
                    <p className="help-steps-next">
                      {t.firstStepsNext}{' '}
                      {game && (
                        <>
                          <a href={routeHash('overview')}>{t.firstStepsCommand}</a>
                          {' · '}
                        </>
                      )}
                      <a {...link('quests')}>{t.topics.quests.title}</a>
                      {' · '}
                      <a href={GAMEPLAY_HASH}>{m.gameplay.helpLink}</a>
                    </p>
                  </>
                )}
                {topic.id === 'glossary' && (
                  <dl className="help-faq help-glossary" aria-label={t.glossaryLabel}>
                    {glossary.map((g) => (
                      <div key={g.id}>
                        <dt>{highlight(g.term, q)}</dt>
                        <dd>
                          {highlight(g.text, q)} <a {...link(g.topic)}>{t.faqMore(t.topics[g.topic].title)}</a>
                        </dd>
                      </div>
                    ))}
                  </dl>
                )}
                {topic.id === 'strategies' && (
                  <>
                    <dl className="help-faq help-strategies" aria-label={t.strategiesLabel}>
                      {strategies.map((s) => (
                        <div key={s.id}>
                          <dt>{highlight(s.title, q)}</dt>
                          <dd>
                            <p>{highlight(s.idea, q)}</p>
                            <p>
                              <strong>{t.strategyHow}:</strong> {highlight(s.how, q)}
                            </p>
                            <p>
                              <strong>{t.strategyWeakness}:</strong> {highlight(s.weakness, q)}
                            </p>
                            <p className="dim">
                              {highlight(s.races, q)} · <a {...link(s.topic)}>{t.faqMore(t.topics[s.topic].title)}</a>
                            </p>
                          </dd>
                        </div>
                      ))}
                    </dl>
                    <h3>{t.counterTitle}</h3>
                    <table className="data help-counters">
                      <thead>
                        <tr>
                          <th>{t.counterStrategy}</th>
                          <th>{t.counterHelps}</th>
                        </tr>
                      </thead>
                      <tbody>
                        {strategies.map((s) => (
                          <tr key={s.id}>
                            <td data-label={t.counterStrategy}>{highlight(s.title, q)}</td>
                            <td data-label={t.counterHelps}>{highlight(s.counter, q)}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </>
                )}
                {topic.id === 'races' && <RaceGuide races={races} query={q} chosen={race} choose={setRace} label={t.raceSelect} />}
                {topic.body.length > 0 && (
                  <details
                    className="help-details"
                    open={q !== '' || detailsOpen}
                    onToggle={(ev) => {
                      if (q === '') setDetailsOpen(ev.currentTarget.open);
                    }}
                  >
                    <summary>{t.details}</summary>
                    {topic.body.map((paragraph, i) => (
                      <p key={i}>{highlight(paragraph, q)}</p>
                    ))}
                  </details>
                )}
                {!q && (
                  <p className="help-see-also">
                    {t.seeAlso}:{' '}
                    {RELATED[topic.id].map((id, i) => (
                      <span key={id}>
                        {i > 0 && ' · '}
                        <a {...link(id)}>{t.topics[id].title}</a>
                      </span>
                    ))}
                  </p>
                )}
                {!q && (
                  <nav className="help-pager" aria-label={t.topicNav}>
                    {prev ? <a {...link(prev.id)}>{t.previous(prev.title)}</a> : <span />}
                    {next && <a {...link(next.id)}>{t.next(next.title)}</a>}
                  </nav>
                )}
              </section>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
