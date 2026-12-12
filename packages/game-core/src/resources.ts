import type { Resources } from './types';

/** Keine Ressourcen (Phase 89: mit Nexium). */
export const NO_RESOURCES: Resources = { credits: 0, titanium: 0, nexium: 0 };

/** a + factor × b je Ressource; fehlende Werte in b (ältere Berichte ohne Nexium) zählen als 0. */
export function addResources(a: Resources, b: Partial<Resources>, factor = 1): Resources {
  return {
    credits: a.credits + factor * (b.credits ?? 0),
    titanium: a.titanium + factor * (b.titanium ?? 0),
    nexium: a.nexium + factor * (b.nexium ?? 0),
  };
}
