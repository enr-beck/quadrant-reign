import { describe, expect, it } from 'vitest';
import { buildPlayers, createSession } from '../src/game/setup';

describe('setup', () => {
  it('Spieler zuerst, Gegner reihum mit den anderen Rassen', () => {
    const players = buildPlayers({ playerName: 'Ich', race: 'elonid', opponents: 7, seed: 1 });
    expect(players.map((p) => [p.race, p.isAI])).toEqual([
      ['elonid', false],
      ['collective', true],
      ['korund', true],
      ['lumen', true],
      ['terran', true],
      ['drakonid', true],
      ['elonid', true],
      ['collective', true],
    ]);
    // doppelte Rassen bekommen unterschiedliche Namen
    expect(players[1]!.name).not.toBe(players[7]!.name);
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
