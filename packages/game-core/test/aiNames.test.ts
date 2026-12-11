import { describe, expect, it } from 'vitest';
import { aiEmpireNames, aiNameRngFrom, pickAiEmpireName, randomAiEmpireName } from '../src/aiNames';
import { AI_NAME_MAX_ATTEMPTS, AI_NAME_PARTS, MAX_EMPIRE_NAME_LENGTH, RACE_IDS } from '../src/constants';
import { createRng } from '../src/rng';
import { isRaceName } from './helpers';

describe('KI-Namen aus Präfix und Suffix (Phase 76)', () => {
  it('Bausteine: je Rasse 12 × 12, Zusätze vorhanden, keine leeren oder doppelten Einträge', () => {
    for (const race of RACE_IDS) {
      const { prefixes, suffixes, epithets } = AI_NAME_PARTS[race];
      expect(prefixes.length, race).toBeGreaterThanOrEqual(12);
      expect(suffixes.length, race).toBeGreaterThanOrEqual(12);
      expect(epithets.length, race).toBeGreaterThanOrEqual(5);
      for (const list of [prefixes, suffixes, epithets]) {
        expect(new Set(list).size, race).toBe(list.length);
        expect(list.every((s) => s.length > 0 && !s.includes(' ')), race).toBe(true);
      }
      expect(prefixes.every((p) => /^[A-Z]/.test(p)), race).toBe(true);
      expect(suffixes.every((s) => /^[a-z]/.test(s)), race).toBe(true);
    }
  });

  it('jeder mögliche Name passt in die Längengrenze', () => {
    for (const race of RACE_IDS) {
      const { prefixes, suffixes, epithets } = AI_NAME_PARTS[race];
      const longest = Math.max(...prefixes.map((p) => p.length)) + Math.max(...suffixes.map((s) => s.length)) + 1 + Math.max(...epithets.map((e) => e.length));
      // Platz für eine Zählung („ 99“)
      expect(longest + 3, race).toBeLessThanOrEqual(MAX_EMPIRE_NAME_LENGTH);
    }
  });

  it('erzeugt Namen der Rasse, teils mit Zusatz, und ist reproduzierbar', () => {
    let rng = createRng(7);
    const names: string[] = [];
    for (let i = 0; i < 200; i++) {
      let name: string;
      [name, rng] = randomAiEmpireName(rng, 'drakonid');
      expect(isRaceName('drakonid', name), name).toBe(true);
      names.push(name);
    }
    const withEpithet = names.filter((n) => n.includes(' ')).length;
    expect(withEpithet).toBeGreaterThan(20);
    expect(withEpithet).toBeLessThan(120);
    expect(new Set(names).size).toBeGreaterThan(60);
    expect(randomAiEmpireName(createRng(7), 'drakonid')[0]).toBe(names[0]);
  });

  it('aiEmpireNames: eindeutig, gleiche Seeds gleiche Namen, andere Seeds andere Namen', () => {
    const races = RACE_IDS.flatMap((r) => [r, r, r, r, r]);
    const a = aiEmpireNames(42, races, ['Mein Reich']);
    expect(new Set(a).size).toBe(50);
    expect(a).not.toContain('Mein Reich');
    a.forEach((name, i) => expect(isRaceName(races[i]!, name), name).toBe(true));
    expect(aiEmpireNames(42, races, ['Mein Reich'])).toEqual(a);
    const b = aiEmpireNames(43, races, ['Mein Reich']);
    expect(b.filter((name, i) => name === a[i]).length).toBeLessThan(5);
  });

  it('pickAiEmpireName zählt hoch, wenn kein zufälliger Versuch frei ist', () => {
    // Alle Grundnamen und Namen mit Zusatz belegt
    const { prefixes, suffixes, epithets } = AI_NAME_PARTS.umbrite;
    const used = new Set<string>();
    for (const p of prefixes) for (const s of suffixes) {
      used.add(p + s);
      for (const e of epithets) used.add(`${p + s} ${e}`);
    }
    const [name] = pickAiEmpireName(createRng(1), 'umbrite', used);
    expect(name).toMatch(/ 2$/);
    expect(used.has(name)).toBe(false);
    used.add(name);
    expect(pickAiEmpireName(createRng(1), 'umbrite', used)[0]).toMatch(/ 3$/);
    expect(AI_NAME_MAX_ATTEMPTS).toBeGreaterThan(0);
  });

  it('aiNameRngFrom: je Rasse ein anderer Generator, aus demselben Zustand reproduzierbar', () => {
    expect(aiNameRngFrom(123, 'terran')).toBe(aiNameRngFrom(123, 'terran'));
    expect(aiNameRngFrom(123, 'terran')).not.toBe(aiNameRngFrom(123, 'drakonid'));
    expect(aiNameRngFrom(123, 'terran')).not.toBe(aiNameRngFrom(124, 'terran'));
  });
});
