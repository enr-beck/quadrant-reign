import { describe, expect, it } from 'vitest';
import { applyAction, validateAction } from '../src/actions';
import { RESEARCH, RESEARCH_IDS, RESEARCH_TIER_SLOTS } from '../src/constants';
import { getUsedResearchSlots, hasFreeResearchSlot, isResearchAvailable } from '../src/research';
import { createInitialState, updateEmpire } from '../src/state';
import type { Empire, GameState, ResearchId } from '../src/types';

const A = 'empire-01';
const SLOTS = RESEARCH_TIER_SLOTS[3]!;

/** Alle Ebene-1/2-Forschungen auf 5 – damit ist jede Ebene-3-Forschung freigeschaltet. */
const PREREQS = Object.fromEntries(RESEARCH_IDS.filter((id) => RESEARCH[id].tier < 3).map((id) => [id, 5])) as Partial<Record<ResearchId, number>>;
const TIER3 = RESEARCH_IDS.filter((id) => RESEARCH[id].tier === 3);

function game(tier3: Partial<Record<ResearchId, number>> = {}, patch: Partial<Empire> = {}): GameState {
  const s = createInitialState({ seed: 1, players: [{ name: 'A', race: 'terran', isAI: false }] });
  return updateEmpire(s, A, (e) => ({
    ...e,
    resources: { credits: 100_000_000, titanium: 0 },
    research: { ...e.research, ...PREREQS, ...tier3 },
    ...patch,
  }));
}

/** Die ersten n Ebene-3-Forschungen auf Stufe 1. */
const started = (n: number) => Object.fromEntries(TIER3.slice(0, n).map((id) => [id, 1])) as Partial<Record<ResearchId, number>>;
const start = (research: ResearchId) => ({ type: 'START_RESEARCH', empireId: A, research }) as const;
const queue = (research: ResearchId) => ({ type: 'QUEUE_ADD', empireId: A, order: { kind: 'research', research } }) as const;
const abandon = (research: ResearchId) => ({ type: 'ABANDON_RESEARCH', empireId: A, research }) as const;

describe('Forschungsplätze (Phase 59)', () => {
  it('begrenzt nur Ebene 3, und zwar auf 4 Plätze', () => {
    expect(RESEARCH_TIER_SLOTS).toEqual({ 3: 4 });
    expect(TIER3.length).toBeGreaterThan(SLOTS);
  });

  it('Ebene-3-Forschungen sind nie Voraussetzung (Aufgeben bricht nichts)', () => {
    for (const id of RESEARCH_IDS) for (const r of RESEARCH[id].requires) expect(RESEARCH[r.research].tier).toBeLessThan(3);
  });

  it('eine neue Ebene-3-Forschung startet nur mit freiem Platz', () => {
    expect(validateAction(game(started(SLOTS - 1)), start(TIER3[SLOTS]!))).toEqual({ ok: true });
    const full = game(started(SLOTS));
    expect(getUsedResearchSlots(full.empires[A]!, 3)).toBe(SLOTS);
    expect(validateAction(full, start(TIER3[SLOTS]!))).toEqual({ ok: false, reason: 'RESEARCH_SLOTS_FULL' });
    expect(isResearchAvailable(full.empires[A]!, TIER3[SLOTS]!)).toBe(false);
  });

  it('begonnene Forschungen lassen sich bei vollen Plätzen weiter ausbauen', () => {
    expect(validateAction(game(started(SLOTS)), start(TIER3[0]!))).toEqual({ ok: true });
  });

  it('Ebene 1 und 2 bleiben unbegrenzt', () => {
    const s = game(started(SLOTS));
    for (const id of RESEARCH_IDS.filter((r) => RESEARCH[r].tier < 3)) expect(hasFreeResearchSlot(s.empires[A]!, id)).toBe(true);
  });

  it('Bestand über der Grenze bleibt und lässt sich ausbauen, Neues erst nach dem Aufgeben', () => {
    let s = game(started(SLOTS + 2));
    expect(validateAction(s, start(TIER3[SLOTS + 1]!))).toEqual({ ok: true });
    expect(validateAction(s, start(TIER3[SLOTS + 2]!))).toEqual({ ok: false, reason: 'RESEARCH_SLOTS_FULL' });
    for (const id of TIER3.slice(0, 2)) s = applyAction(s, abandon(id));
    expect(validateAction(s, start(TIER3[SLOTS + 2]!))).toEqual({ ok: false, reason: 'RESEARCH_SLOTS_FULL' });
    s = applyAction(s, abandon(TIER3[2]!));
    expect(validateAction(s, start(TIER3[SLOTS + 2]!))).toEqual({ ok: true });
  });

  it('die laufende Forschung belegt ihren Platz schon', () => {
    let s = game(started(SLOTS - 1));
    s = applyAction(s, start(TIER3[SLOTS - 1]!));
    expect(getUsedResearchSlots(s.empires[A]!, 3)).toBe(SLOTS);
    expect(validateAction(s, queue(TIER3[SLOTS]!))).toEqual({ ok: false, reason: 'RESEARCH_SLOTS_FULL' });
    expect(validateAction(s, queue(TIER3[SLOTS - 1]!))).toEqual({ ok: true });
  });

  it('geplante Einträge der Warteschlange zählen beim Einreihen mit', () => {
    let s = game(started(SLOTS - 2), { activeResearch: { research: 'weaponTech', ticksLeft: 5 } });
    s = applyAction(s, queue(TIER3[SLOTS - 2]!));
    s = applyAction(s, queue(TIER3[SLOTS - 2]!));
    expect(validateAction(s, queue(TIER3[SLOTS - 1]!))).toEqual({ ok: true });
    s = applyAction(s, queue(TIER3[SLOTS - 1]!));
    expect(validateAction(s, queue(TIER3[SLOTS]!))).toEqual({ ok: false, reason: 'RESEARCH_SLOTS_FULL' });
  });
});

describe('Forschung aufgeben (Phase 59)', () => {
  it('prüft Ebene, Stufe und laufende Forschung', () => {
    const s = game({ hyperdrive: 3 });
    expect(validateAction(s, abandon('weaponTech'))).toEqual({ ok: false, reason: 'RESEARCH_NOT_ABANDONABLE' });
    expect(validateAction(s, abandon('pioneerProgram'))).toEqual({ ok: false, reason: 'RESEARCH_NOT_STARTED' });
    expect(validateAction(s, { type: 'ABANDON_RESEARCH', empireId: A, research: 'nope' as ResearchId })).toEqual({
      ok: false,
      reason: 'UNKNOWN_RESEARCH',
    });
    const running = applyAction(s, start('hyperdrive'));
    expect(validateAction(running, abandon('hyperdrive'))).toEqual({ ok: false, reason: 'RESEARCH_IN_PROGRESS' });
    expect(validateAction(s, abandon('hyperdrive'))).toEqual({ ok: true });
  });

  it('setzt die Stufe auf 0 ohne Erstattung, entfernt Einträge der Warteschlange und meldet es', () => {
    let s = game({ hyperdrive: 3 }, { activeResearch: { research: 'weaponTech', ticksLeft: 5 } });
    s = applyAction(s, queue('hyperdrive'));
    s = applyAction(s, queue('pioneerProgram'));
    const before = s.empires[A]!;
    const next = applyAction(s, abandon('hyperdrive'));
    const e = next.empires[A]!;
    expect(e.research.hyperdrive).toBe(0);
    expect(e.resources).toEqual(before.resources);
    expect(e.queues.research.map((q) => (q.kind === 'research' ? q.research : null))).toEqual(['pioneerProgram']);
    expect(next.events.at(-1)).toMatchObject({ empireId: A, type: 'RESEARCH_ABANDONED', research: 'hyperdrive', level: 3 });
    // unverändert: der alte Zustand
    expect(s.empires[A]!.research.hyperdrive).toBe(3);
  });

  it('macht einen Platz frei', () => {
    let s = game(started(SLOTS));
    expect(validateAction(s, start(TIER3[SLOTS]!)).ok).toBe(false);
    s = applyAction(s, abandon(TIER3[0]!));
    expect(validateAction(s, start(TIER3[SLOTS]!))).toEqual({ ok: true });
  });
});
