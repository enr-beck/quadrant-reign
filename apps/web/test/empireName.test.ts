import { describe, expect, it } from 'vitest';
import { empireName, plainEmpireName, type NameSource } from '../src/game/text';

describe('Imperiumsnamen mit Allianz-Kürzel (0.97.1)', () => {
  const names: NameSource = {
    empires: { a: { name: 'Alpha', allianceId: 1 }, b: { name: 'Beta' }, c: { name: 'Gamma', allianceId: 9 } },
    alliances: [{ id: 1, tag: 'SUN' }],
  };

  it('hängt das Kürzel an, wenn das Imperium in einer bekannten Allianz ist', () => {
    expect(empireName(names, 'a')).toBe('Alpha [SUN]');
    expect(empireName(names, 'b')).toBe('Beta');
    // Allianz nicht (mehr) in der Sicht: nur der Name
    expect(empireName(names, 'c')).toBe('Gamma');
  });

  it('ohne Allianzen in der Quelle und für unbekannte IDs wie bisher', () => {
    expect(empireName({ empires: names.empires }, 'a')).toBe('Alpha');
    expect(empireName(names, 'x')).toBe('x');
    expect(empireName(names, 'toString')).toBe('toString');
  });

  it('plainEmpireName lässt das Kürzel weg', () => {
    expect(plainEmpireName(names, 'a')).toBe('Alpha');
  });
});
