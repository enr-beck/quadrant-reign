import type { RaceDef, RaceId, RaceModifiers } from '../types';

// ---------------------------------------------------------------------------
// Rassen
// ---------------------------------------------------------------------------

const NO_MODIFIERS: RaceModifiers = {
  combatLosses: 0,
  conqueredQuadrants: 0,
  creditsProduction: 0,
  annexCost: 0,
  shipCapacity: 0,
  combatShipCost: 0,
  spyShipCost: 0,
  spyLosses: 0,
  extraSpyActionsPerTick: 0,
  titaniumProduction: 0,
  nexiumProduction: 0,
  buildingCost: 0,
  researchCost: 0,
  researchDuration: 0,
  buildingTicks: 0,
  shipTicks: 0,
  travelTicks: 0,
  recycling: 0,
  enemyLosses: 0,
  theftAmount: 0,
  enemySpyLosses: 0,
  enemySpyActionsDestroyed: 0,
  shipBrood: 0,
  cloakedAttacks: 0,
};

export const RACES: Readonly<Record<RaceId, RaceDef>> = {
  // Werte der Rassen seit Phase 32 nach der Vorlage (planning/reference/), eigene Namen
  terran: {
    id: 'terran',
    modifiers: { ...NO_MODIFIERS, annexCost: -0.15, buildingTicks: -5, shipCapacity: 0.15, recycling: 0.15 },
  },
  drakonid: {
    id: 'drakonid',
    modifiers: { ...NO_MODIFIERS, combatLosses: -0.3, travelTicks: -10, conqueredQuadrants: 0.2, nexiumProduction: -0.25 },
  },
  nyxari: {
    id: 'nyxari',
    modifiers: { ...NO_MODIFIERS, spyLosses: -0.5, extraSpyActionsPerTick: 1, theftAmount: 0.5, annexCost: -0.2 },
  },
  collective: {
    id: 'collective',
    modifiers: { ...NO_MODIFIERS, combatShipCost: -0.15, annexCost: -0.1, buildingCost: -0.15, shipCapacity: 0.7, shipBrood: 0.03 },
  },
  korund: {
    id: 'korund',
    modifiers: { ...NO_MODIFIERS, combatLosses: -0.4, shipTicks: -5, researchDuration: -0.25, nexiumProduction: 0.25 },
  },
  lumen: {
    id: 'lumen',
    modifiers: { ...NO_MODIFIERS, researchCost: -0.25, buildingCost: -0.5, researchDuration: -0.25, nexiumProduction: 0.5 },
  },
  sylph: {
    id: 'sylph',
    modifiers: { ...NO_MODIFIERS, travelTicks: -5, extraSpyActionsPerTick: 1, buildingTicks: -10, shipTicks: -9 },
  },
  chitari: {
    id: 'chitari',
    modifiers: { ...NO_MODIFIERS, combatLosses: -0.6, conqueredQuadrants: 0.4, shipCapacity: 0.1 },
  },
  pyrarch: {
    id: 'pyrarch',
    modifiers: { ...NO_MODIFIERS, travelTicks: -5, enemyLosses: 0.3, shipCapacity: 0.1, nexiumProduction: -0.25 },
  },
  umbrite: {
    id: 'umbrite',
    modifiers: { ...NO_MODIFIERS, travelTicks: -8, enemySpyLosses: 0.5, enemySpyActionsDestroyed: 0.5, cloakedAttacks: 0.8 },
  },
};
