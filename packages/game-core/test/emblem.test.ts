import { describe, expect, it } from 'vitest';
import { applyAction, validateActionInView } from '../src/actions';
import {
  EMBLEM_CHANGE_COOLDOWN_TICKS,
  EMBLEM_COLOR_COUNT,
  EMBLEM_PATTERN_COUNT,
  EMBLEM_SHAPE_COUNT,
  EMBLEM_SYMBOL_COUNT,
  STATE_VERSION,
} from '../src/constants';
import { emblemFromKey, isValidEmblem, parseEmblem, rollEmblem } from '../src/emblem';
import { parseAction } from '../src/protocol';
import { REASONS } from '../src/reasons';
import { addEmpire, createInitialState, migrateState } from '../src/state';
import type { Emblem, Empire, GameState, PlayerAction } from '../src/types';
import { getPlayerView } from '../src/view';
import { deepFreeze, reasonOf, testGame } from './helpers';

const A = 'empire-01';
const B = 'empire-02';
const EMBLEM: Emblem = { shape: 1, pattern: 3, symbol: 7, colors: [0, 4, 9] };
const set = (emblem: Emblem, empireId = A): PlayerAction => ({ type: 'SET_EMBLEM', empireId, emblem });

describe('isValidEmblem', () => {
  it('akzeptiert Indizes im Bereich und verschiedene Farben', () => {
    expect(isValidEmblem(EMBLEM)).toBe(true);
    const max = EMBLEM_COLOR_COUNT - 1;
    expect(isValidEmblem({ shape: EMBLEM_SHAPE_COUNT - 1, pattern: EMBLEM_PATTERN_COUNT - 1, symbol: EMBLEM_SYMBOL_COUNT - 1, colors: [max, 0, 1] })).toBe(true);
  });

  it('lehnt Werte außerhalb der Bereiche, Kommazahlen und falsche Strukturen ab', () => {
    expect(isValidEmblem({ ...EMBLEM, shape: EMBLEM_SHAPE_COUNT })).toBe(false);
    expect(isValidEmblem({ ...EMBLEM, pattern: -1 })).toBe(false);
    expect(isValidEmblem({ ...EMBLEM, symbol: 1.5 })).toBe(false);
    expect(isValidEmblem({ ...EMBLEM, colors: [0, 1, EMBLEM_COLOR_COUNT] })).toBe(false);
    expect(isValidEmblem({ ...EMBLEM, colors: [0, 1] })).toBe(false);
    expect(isValidEmblem(null)).toBe(false);
    expect(isValidEmblem('emblem')).toBe(false);
  });

  it('verlangt eine andere Symbolfarbe als das Feld', () => {
    expect(isValidEmblem({ ...EMBLEM, colors: [2, 4, 2] })).toBe(false);
  });

  it('verlangt bei einem Muster eine andere Musterfarbe als das Feld, einfarbig nicht', () => {
    expect(isValidEmblem({ ...EMBLEM, pattern: 2, colors: [2, 2, 5] })).toBe(false);
    expect(isValidEmblem({ ...EMBLEM, pattern: 0, colors: [2, 2, 5] })).toBe(true);
  });
});

describe('Zufallswappen', () => {
  it('rollEmblem liefert immer gültige Wappen', () => {
    let rng = 12345;
    for (let i = 0; i < 500; i++) {
      const [emblem, next] = rollEmblem(rng);
      expect(isValidEmblem(emblem)).toBe(true);
      rng = next;
    }
  });

  it('emblemFromKey ist deterministisch und unterscheidet Schlüssel', () => {
    expect(emblemFromKey('empire-01')).toEqual(emblemFromKey('empire-01'));
    const distinct = new Set(Array.from({ length: 20 }, (_, i) => JSON.stringify(emblemFromKey(`key-${i}`))));
    expect(distinct.size).toBeGreaterThan(15);
  });
});

describe('Wappen beim Erstellen', () => {
  it('jedes Imperium bekommt ein gültiges Wappen, ohne den Spiel-Zufall zu verändern', () => {
    const state = createInitialState({ seed: 7, players: [{ name: 'A', race: 'terran', isAI: false }, { name: 'B', race: 'drakonid', isAI: true }] });
    for (const empire of Object.values(state.empires)) {
      expect(isValidEmblem(empire.emblem)).toBe(true);
      expect(empire.emblemChangedTick).toBeNull();
    }
    expect(state.rng).toBe(7);
  });

  it('übernimmt ein gewähltes Wappen und hängt sonst vom Seed ab', () => {
    const chosen = createInitialState({ seed: 1, players: [{ name: 'A', race: 'terran', isAI: false, emblem: EMBLEM }] });
    expect(chosen.empires[A]!.emblem).toEqual(EMBLEM);
    const seeds = new Set([1, 2, 3, 4, 5, 6].map((seed) => JSON.stringify(testGame({ seed }).empires[A]!.emblem)));
    expect(seeds.size).toBeGreaterThan(1);
  });

  it('addEmpire vergibt ein Wappen oder übernimmt das gewählte', () => {
    const base = testGame();
    const random = addEmpire(base, { name: 'Neu', race: 'terran', isAI: true });
    expect(isValidEmblem(random.state.empires[random.empireId]!.emblem)).toBe(true);
    const chosen = addEmpire(base, { name: 'Neu', race: 'terran', isAI: false, emblem: EMBLEM });
    expect(chosen.state.empires[chosen.empireId]!.emblem).toEqual(EMBLEM);
  });

  it('die öffentliche Sicht enthält die Wappen aller Imperien', () => {
    const state = testGame({ players: ['terran', 'drakonid:ai'] });
    const view = getPlayerView(state, A);
    expect(view.empires[B]!.emblem).toEqual(state.empires[B]!.emblem);
  });
});

describe('SET_EMBLEM', () => {
  it('ändert das Wappen, merkt den Tick und lässt den Eingangsstand unverändert', () => {
    const before = deepFreeze(testGame({ tick: 10 }));
    const after = applyAction(before, set(EMBLEM));
    expect(after.empires[A]!.emblem).toEqual(EMBLEM);
    expect(after.empires[A]!.emblemChangedTick).toBe(10);
    expect(before.empires[A]!.emblemChangedTick).toBeNull();
  });

  it('lehnt ungültige Wappen ab', () => {
    expect(reasonOf(testGame(), set({ ...EMBLEM, symbol: 99 }))).toBe(REASONS.INVALID_EMBLEM);
    expect(reasonOf(testGame(), set({ ...EMBLEM, colors: [3, 4, 3] }))).toBe(REASONS.INVALID_EMBLEM);
  });

  it('erlaubt die nächste Änderung erst nach der Abklingzeit', () => {
    let state: GameState = applyAction(testGame({ tick: 10 }), set(EMBLEM));
    const other: Emblem = { ...EMBLEM, symbol: 2 };
    state = { ...state, tick: 10 + EMBLEM_CHANGE_COOLDOWN_TICKS - 1 };
    expect(reasonOf(state, set(other))).toBe(REASONS.EMBLEM_COOLDOWN);
    state = { ...state, tick: 10 + EMBLEM_CHANGE_COOLDOWN_TICKS };
    expect(reasonOf(state, set(other))).toBeUndefined();
  });

  it('gleiche Prüfung in der Spielersicht; fremde Imperien sind ausgeschlossen', () => {
    const state = testGame({ players: ['terran', 'drakonid:ai'] });
    const view = getPlayerView(state, A);
    expect(validateActionInView(view, set(EMBLEM)).ok).toBe(true);
    expect(validateActionInView(view, set(EMBLEM, B)).ok).toBe(false);
  });
});

describe('Protokoll', () => {
  it('parseAction liest SET_EMBLEM und baut ein sauberes Wappen', () => {
    const raw = { type: 'SET_EMBLEM', empireId: A, emblem: { ...EMBLEM, extra: 1 } };
    expect(parseAction(raw)).toEqual(set(EMBLEM));
  });

  it('lehnt falsche Strukturen ab', () => {
    expect(parseAction({ type: 'SET_EMBLEM', empireId: A })).toBeNull();
    expect(parseAction({ type: 'SET_EMBLEM', empireId: A, emblem: { ...EMBLEM, colors: [1, 2] } })).toBeNull();
    expect(parseEmblem({ ...EMBLEM, shape: '1' })).toBeNull();
  });
});

describe('Migration 22 → 23', () => {
  it('gibt jedem Imperium ein aus der ID abgeleitetes Wappen', () => {
    const current = testGame({ players: ['terran', 'drakonid:ai'] });
    const empires: Record<string, Omit<Empire, 'emblem' | 'emblemChangedTick'>> = {};
    for (const [id, { emblem: _e, emblemChangedTick: _t, ...rest }] of Object.entries(current.empires)) empires[id] = rest;
    const migrated = migrateState(JSON.parse(JSON.stringify({ ...current, version: 22, empires })))!;
    expect(migrated.version).toBe(STATE_VERSION);
    for (const [id, empire] of Object.entries(migrated.empires)) {
      expect(empire.emblem).toEqual(emblemFromKey(id));
      expect(empire.emblemChangedTick).toBeNull();
    }
  });
});
