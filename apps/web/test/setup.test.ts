import { describe, expect, it } from 'vitest';
import { AI_NAME_PARTS, RACE_IDS } from '@quadrant-reign/game-core';
import { buildPlayers, createSession, MAX_OPPONENTS, MIN_OPPONENTS, opponentRaces } from '../src/game/setup';

describe('setup', () => {
  it('Spieler zuerst, Gegner reihum mit den anderen Rassen', () => {
    const players = buildPlayers({ playerName: 'Ich', race: 'nyxari', opponents: 7, seed: 1 });
    expect(players.map((p) => [p.race, p.isAI])).toEqual([
      ['nyxari', false],
      ['collective', true],
      ['korund', true],
      ['lumen', true],
      ['sylph', true],
      ['chitari', true],
      ['pyrarch', true],
      ['umbrite', true],
    ]);
    // mehr Gegner als Rassen: doppelte Rassen bekommen unterschiedliche Namen
    const many = buildPlayers({ playerName: 'Ich', race: 'nyxari', opponents: 12, seed: 1 });
    const twin = many.findIndex((p, i) => i > 1 && p.race === many[1]!.race);
    expect(twin).toBeGreaterThan(1);
    expect(many[1]!.name).not.toBe(many[twin]!.name);
  });

  it('Name wird um Leerraum bereinigt; KI-Imperien tragen sprachneutrale Namen', () => {
    const players = buildPlayers({ playerName: '  Ich ', race: 'terran', opponents: 3, seed: 1 });
    expect(players[0]!.name).toBe('Ich');
    expect(players[1]!.race).toBe('drakonid');
    expect(AI_NAME_PARTS.drakonid.prefixes.some((p) => players[1]!.name.startsWith(p))).toBe(true);
  });

  it('createSession begrenzt die Gegnerzahl auf 3–15 und setzt den Spieler', () => {
    expect(MIN_OPPONENTS).toBe(3);
    expect(MAX_OPPONENTS).toBe(15);
    const s = createSession({ playerName: 'Ich', race: 'terran', opponents: 40, seed: 1 });
    expect(Object.keys(s.state.empires)).toHaveLength(16);
    expect(s.state.empires[s.playerId]).toMatchObject({ name: 'Ich', isAI: false });
    expect(Object.keys(createSession({ playerName: 'Ich', race: 'terran', opponents: 1, seed: 1 }).state.empires)).toHaveLength(4);
  });

  it('zufällige Rassen sind aus dem Seed reproduzierbar', () => {
    const options = { playerName: 'Ich', race: 'terran' as const, opponents: 15, seed: 42, raceMode: 'random' as const };
    const a = opponentRaces(options);
    expect(a).toEqual(opponentRaces(options));
    expect(a).toHaveLength(15);
    expect(a.every((r) => RACE_IDS.includes(r))).toBe(true);
    // nicht einfach reihum, und ein anderer Seed ergibt eine andere Verteilung
    expect(a).not.toEqual(opponentRaces({ ...options, raceMode: 'cycle' }));
    expect(a).not.toEqual(opponentRaces({ ...options, seed: 43 }));
  });

  it('selbst gewählte Rassen je Gegner, fehlende und ungültige reihum ergänzt', () => {
    const races = opponentRaces({
      playerName: 'Ich',
      race: 'terran',
      opponents: 4,
      seed: 1,
      raceMode: 'custom',
      opponentRaces: ['sylph', 'sylph', 'nonsense' as never],
    });
    expect(races).toEqual(['sylph', 'sylph', 'collective', 'korund']);
  });

  it('viele Gegner einer Rasse: zufällige, eindeutige Namen aus dem Seed (Phase 76)', () => {
    const opts = { playerName: 'Ich', race: 'terran' as const, opponents: 7, seed: 1, raceMode: 'custom' as const, opponentRaces: Array(7).fill('nyxari') };
    const names = buildPlayers(opts).slice(1).map((p) => p.name);
    expect(new Set(names).size).toBe(7);
    expect(names.every((n) => AI_NAME_PARTS.nyxari.prefixes.some((p) => n.startsWith(p)))).toBe(true);
    expect(buildPlayers(opts).slice(1).map((p) => p.name)).toEqual(names);
    expect(buildPlayers({ ...opts, seed: 2 }).slice(1).map((p) => p.name)).not.toEqual(names);
  });
});
