import type { BuildingId, RaceId, ResearchId, ShipTypeId } from '../types';
import { RACES } from './races';
import { BUILDINGS } from './buildings';
import { SHIPS } from './ships';
import { RESEARCH } from './research';

export const BUILDING_IDS = Object.keys(BUILDINGS) as BuildingId[];
export const RESEARCH_IDS = Object.keys(RESEARCH) as ResearchId[];
export const SHIP_TYPE_IDS = Object.keys(SHIPS) as ShipTypeId[];
export const RACE_IDS = Object.keys(RACES) as RaceId[];
