import { describe, expect, it } from 'vitest';
import { chatDayBreaks, localDayKey } from '../src/game/chat';

const at = (iso: string) => Date.parse(iso);

describe('Chat: Trennlinien bei Tageswechsel', () => {
  it('bestimmt den Kalendertag in der Zeitzone des Spielers, nicht in UTC', () => {
    // 23:30 UTC ist in Berlin schon der nächste Tag, in New York noch derselbe
    expect(localDayKey(at('2026-12-08T23:30:00Z'), 'Europe/Berlin')).toBe('2026-12-09');
    expect(localDayKey(at('2026-12-08T23:30:00Z'), 'America/New_York')).toBe('2026-12-08');
  });

  it('setzt eine Trennlinie vor die erste Nachricht und bei jedem Tageswechsel', () => {
    const now = at('2026-12-09T12:00:00Z');
    const messages = [
      { sentAt: at('2026-12-05T10:00:00Z') },
      { sentAt: at('2026-12-05T18:00:00Z') },
      { sentAt: at('2026-12-08T09:00:00Z') },
      { sentAt: at('2026-12-09T08:00:00Z') },
      { sentAt: at('2026-12-09T09:00:00Z') },
    ];
    expect(chatDayBreaks(messages, now, 'UTC')).toEqual([
      { day: '2026-12-05', kind: 'date' },
      null,
      { day: '2026-12-08', kind: 'yesterday' },
      { day: '2026-12-09', kind: 'today' },
      null,
    ]);
  });

  it('trennt Nachrichten kurz vor und nach Mitternacht der eigenen Zeitzone', () => {
    const now = at('2026-12-09T12:00:00Z');
    const messages = [{ sentAt: at('2026-12-08T22:50:00Z') }, { sentAt: at('2026-12-08T23:10:00Z') }];
    // Berlin (UTC+1): 23:50 und 00:10 → zwei Tage
    expect(chatDayBreaks(messages, now, 'Europe/Berlin').map((b) => b?.kind ?? null)).toEqual(['yesterday', 'today']);
    // UTC: beide am 8.12. → eine Trennlinie
    expect(chatDayBreaks(messages, now, 'UTC').map((b) => b?.kind ?? null)).toEqual(['yesterday', null]);
  });

  it('ohne Nachrichten gibt es keine Trennlinie', () => {
    expect(chatDayBreaks([], Date.now())).toEqual([]);
  });
});
