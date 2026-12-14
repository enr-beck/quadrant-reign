import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { createInitialState, getPlayerView, type PlayerView } from '@quadrant-reign/game-core';
import { remainingText, SeasonEndNotice } from '../src/components/SeasonEndNotice';
import { INITIAL_ONLINE_STATE, onlineReducer } from '../src/game/online';
import { de } from '../src/i18n/de';
import { toLocalInput } from '../src/views/admin/seasons/SeasonEndForm';

const HOUR = 3_600_000;

describe('Season-Ende im Client (Phase 90)', () => {
  it('Restzeit in der größten sinnvollen Einheit', () => {
    const t = de.seasonEnd;
    expect(remainingText(t, 3 * 24 * HOUR + 5)).toBe('in 3 Tagen');
    expect(remainingText(t, 47 * HOUR)).toBe('in 47 Stunden');
    expect(remainingText(t, 2 * HOUR)).toBe('in 2 Stunden');
    expect(remainingText(t, 90 * 60_000)).toBe('in 90 Minuten');
    expect(remainingText(t, 10_000)).toBe('in 1 Minute');
    expect(remainingText(t, 0)).toBe('in Kürze');
  });

  const extra = { tick: 600, nameOf: (id: string) => (id === 'empire-02' ? 'Sternenreich' : id) };

  it('Siegbedingung (Phase 125): Regel, Stand der Serie und Sieger', () => {
    const rule = renderToStaticMarkup(<SeasonEndNotice season={{ endsAt: null, endedAt: null, victoryShare: 40 }} rankingOpen={false} {...extra} />);
    expect(rule).toContain('Siegbedingung: Wer 40 % aller Punkte 48 Ticks lang hält');
    const streak = renderToStaticMarkup(
      <SeasonEndNotice season={{ endsAt: null, endedAt: null, victoryShare: 40, victoryStreak: { empireId: 'empire-02', since: 590 } }} rankingOpen={false} {...extra} />,
    );
    expect(streak).toContain('Sternenreich hält die Schwelle: Sieg in 38 Ticks');
    const won = renderToStaticMarkup(<SeasonEndNotice season={{ endsAt: null, endedAt: 2, winnerId: 'empire-02' }} rankingOpen {...extra} />);
    expect(won).toContain('Sternenreich hat die Siegbedingung erfüllt');
    expect(won).not.toContain('Siegbedingung: Wer');
  });

  it('Hinweis nur mit angekündigtem oder erreichtem Ende', () => {
    expect(renderToStaticMarkup(<SeasonEndNotice season={{ endsAt: null, endedAt: null }} rankingOpen={false} {...extra} />)).toBe('');
    const announced = renderToStaticMarkup(<SeasonEndNotice season={{ endsAt: Date.now() + 5 * 24 * HOUR - 60_000, endedAt: null }} rankingOpen={false} {...extra} />);
    expect(announced).toContain('Die Season endet am');
    expect(announced).toContain('in 4 Tagen');
    expect(announced).toContain('href="#ranking"');
    const ended = renderToStaticMarkup(<SeasonEndNotice season={{ endsAt: 1, endedAt: 2 }} rankingOpen {...extra} />);
    expect(ended).toContain('zu Ende gegangen');
    expect(ended).toContain('season-end-notice ended');
    expect(ended).not.toContain('href="#ranking"');
  });

  it('WELCOME und SEASON_UPDATE setzen den Stand der Season', () => {
    const view: PlayerView = getPlayerView(createInitialState({ seed: 1, players: [{ name: 'Ich', race: 'terran', isAI: false }] }), 'empire-01');
    expect(INITIAL_ONLINE_STATE.season).toEqual({ endsAt: null, endedAt: null });
    const joined = onlineReducer(INITIAL_ONLINE_STATE, {
      type: 'message',
      receivedAt: 0,
      message: { type: 'WELCOME', playerId: 'empire-01', username: 'Cap', view, tickIntervalMs: 30_000, msUntilNextTick: 1, admin: false, adminEmpires: [], season: { endsAt: 50, endedAt: null } },
    });
    expect(joined.season).toEqual({ endsAt: 50, endedAt: null });
    const ended = onlineReducer(joined, { type: 'message', receivedAt: 1, message: { type: 'SEASON_UPDATE', season: { endsAt: 50, endedAt: 51 } } });
    expect(ended.season).toEqual({ endsAt: 50, endedAt: 51 });
  });

  it('Wert für das Datumsfeld in Ortszeit', () => {
    const at = new Date(2027, 2, 1, 18, 5).getTime();
    expect(toLocalInput(at)).toBe('2027-03-01T18:05');
    expect(new Date(toLocalInput(at)).getTime()).toBe(at);
  });
});
