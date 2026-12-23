import type { MissionGoal } from '@quadrant-reign/game-core';
import type { TabId } from '../tabs';

/** Ansicht, in der sich ein Auftragsziel erledigen lässt. */
export function questTab(goal: MissionGoal): TabId {
  switch (goal.type) {
    case 'buildings':
    case 'quadrants':
    case 'queued':
      return 'quadrants';
    case 'ships':
    case 'defensePower':
    case 'defensePerQuadrant':
    case 'spyDefensePower':
      return 'shipyard';
    case 'researchLevels':
    case 'researchTier':
    case 'research':
    case 'researchMaxLevel':
      return 'research';
    case 'defensesWon':
      return 'reports';
    case 'trades':
      return 'market';
    case 'spyMissions':
    case 'attacks':
      return 'galaxy';
  }
}
