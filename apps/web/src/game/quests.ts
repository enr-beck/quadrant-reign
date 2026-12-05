import type { MissionGoal } from '@quadrant-reign/game-core';
import type { TabId } from '../tabs';

/** Ansicht, in der sich ein Auftragsziel erledigen lässt. */
export function questTab(goal: MissionGoal): TabId {
  switch (goal.type) {
    case 'buildings':
    case 'quadrants':
      return 'quadrants';
    case 'ships':
      return 'shipyard';
    case 'researchLevels':
    case 'researchTier':
      return 'research';
    case 'spyMissions':
    case 'attacks':
      return 'galaxy';
  }
}
