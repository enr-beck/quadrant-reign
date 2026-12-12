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

describe('Unterziel „alle Berichte zu einem Imperium“ (Phase 66)', () => {
  it('hin und zurück, nur gültige IDs', async () => {
    const { parseReportsWithSub, reportsWithSub } = await import('../src/views/reports/archive');
    expect(parseReportsWithSub(reportsWithSub('empire-04'))).toBe('empire-04');
    expect(parseReportsWithSub('12')).toBeNull();
    expect(parseReportsWithSub('with-')).toBeNull();
    expect(parseReportsWithSub(undefined)).toBeNull();
  });
});
