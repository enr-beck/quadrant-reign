import { describe, expect, it } from 'vitest';
import { applyAction, validateAction } from '../src/actions';
import { EMPIRE_NOTES_MAX_LENGTH } from '../src/constants';
import { parseAction } from '../src/protocol';
import { REASONS } from '../src/reasons';
import { getPlayerView } from '../src/view';
import { deepFreeze, reasonOf, testGame } from './helpers';

const A = 'empire-01';
const B = 'empire-02';

describe('Notizen am Imperium (Phase 121)', () => {
  it('setzt und löscht die Notizen, ohne den alten Stand zu ändern', () => {
    const s = deepFreeze(testGame({ players: ['terran', 'drakonid'] }));
    const withNotes = applyAction(s, { type: 'SET_NOTES', empireId: A, text: 'Spione ausbauen' });
    expect(withNotes.empires[A]!.notes).toBe('Spione ausbauen');
    expect(s.empires[A]!.notes).toBeUndefined();
    const cleared = applyAction(withNotes, { type: 'SET_NOTES', empireId: A, text: '' });
    expect('notes' in cleared.empires[A]!).toBe(false);
  });

  it('prüft Typ und Höchstlänge', () => {
    const s = testGame({ players: ['terran', 'drakonid'] });
    expect(validateAction(s, { type: 'SET_NOTES', empireId: A, text: 'x'.repeat(EMPIRE_NOTES_MAX_LENGTH) }).ok).toBe(true);
    expect(reasonOf(s, { type: 'SET_NOTES', empireId: A, text: 'x'.repeat(EMPIRE_NOTES_MAX_LENGTH + 1) })).toBe(REASONS.NOTES_TOO_LONG);
    expect(reasonOf(s, { type: 'SET_NOTES', empireId: A, text: 5 as unknown as string })).toBe(REASONS.INVALID_VALUE);
  });

  it('nur in der eigenen Spielersicht, nicht in der öffentlichen Sicht anderer', () => {
    const s = applyAction(testGame({ players: ['terran', 'drakonid'] }), { type: 'SET_NOTES', empireId: A, text: 'geheim' });
    expect(getPlayerView(s, A).self.notes).toBe('geheim');
    const other = getPlayerView(s, B);
    expect(JSON.stringify(other)).not.toContain('geheim');
  });

  it('Protokoll: nur mit Text als Zeichenkette', () => {
    expect(parseAction({ type: 'SET_NOTES', empireId: A, text: 'Hallo' })).toEqual({ type: 'SET_NOTES', empireId: A, text: 'Hallo' });
    expect(parseAction({ type: 'SET_NOTES', empireId: A, text: 3 })).toBeNull();
    expect(parseAction({ type: 'SET_NOTES', empireId: A })).toBeNull();
  });
});
