import { SOLO_WEB_PATH, worldWebPath } from '@quadrant-reign/game-core';
import { DEV_WORLD } from '../build/siteLayout';

/** Bereiche der Seite (Phase 165): Einzelspiel, die Welt des Testservers (build/siteLayout.ts) und die Übersicht ohne Weiterleitung */
export const SOLO_PATH = SOLO_WEB_PATH;
export const WORLD_PATH = worldWebPath(DEV_WORLD.id);
export const WORLD_NAME = DEV_WORLD.name;
export const OVERVIEW_PATH = '/#worlds';
