import { describe, expect, it } from 'vitest';
import { buildPlayers, createSession } from '../src/game/setup';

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
    expect(players[1]!.name).toBe('Draconis Ignis');
  });

  it('createSession begrenzt die Gegnerzahl auf 3–5 und setzt den Spieler', () => {
    const s = createSession({ playerName: 'Ich', race: 'terran', opponents: 9, seed: 1 });
    expect(Object.keys(s.state.empires)).toHaveLength(6);
    expect(s.state.empires[s.playerId]).toMatchObject({ name: 'Ich', isAI: false });
    expect(Object.keys(createSession({ playerName: 'Ich', race: 'terran', opponents: 1, seed: 1 }).state.empires)).toHaveLength(4);
  });
});
