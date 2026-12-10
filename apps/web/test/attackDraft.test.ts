import { describe, expect, it } from 'vitest';
import { attackSub, parseAttackSub, parseSpySub, spySub } from '../src/game/attackDraft';

describe('Unterziele der Galaxie', () => {
  it('Angriff und Spionage (Phase 66) lassen sich hin und zurück lesen', () => {
    expect(parseAttackSub(attackSub('empire-03'))).toBe('empire-03');
    expect(parseSpySub(spySub('empire-03'))).toBe('empire-03');
    expect(parseSpySub(attackSub('empire-03'))).toBeNull();
    expect(parseSpySub('spy-')).toBeNull();
    expect(parseSpySub('spy-a/b')).toBeNull();
    expect(parseSpySub(undefined)).toBeNull();
  });
});
