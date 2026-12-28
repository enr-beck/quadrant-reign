import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { ACHIEVEMENT_IDS, getPlayerView, updateEmpire } from '@quadrant-reign/game-core';
import { AchievementToast } from '../src/components/AchievementToast';
import { collectAchievements, loadAchievements, LOCAL_ACHIEVEMENT_IDS, saveAchievements, type AchievementsApi } from '../src/game/achievements';
import type { StorageLike } from '../src/game/persistence';
import { createSession } from '../src/game/setup';
import type { GameApi } from '../src/game/useGame';
import { Achievements } from '../src/views/Achievements';

function memoryStorage(): StorageLike {
  const data = new Map<string, string>();
  return { getItem: (k) => data.get(k) ?? null, setItem: (k, v) => void data.set(k, v), removeItem: (k) => void data.delete(k) };
}

const session = createSession({ playerName: 'Test', race: 'terran', opponents: 1, seed: 1 });
const withQuadrants = (quadrants: number) => updateEmpire(session.state, session.playerId, (e) => ({ ...e, quadrants }));

describe('Achievements im Einzelspiel', () => {
  it('sammelt neue Stufen einmal, behält sie bei Verlust und in der nächsten Partie', () => {
    const storage = memoryStorage();
    const first = collectAchievements(loadAchievements(storage), withQuadrants(6_000), session.playerId, 1_000);
    expect(first.fresh.filter((e) => e.id === 'quadrants')).toEqual([{ id: 'quadrants', tier: 1 }, { id: 'quadrants', tier: 2 }]);
    saveAchievements(storage, first.progress);

    const loaded = loadAchievements(storage);
    expect(loaded).toEqual(first.progress);
    const again = collectAchievements(loaded, withQuadrants(100), session.playerId, 2_000);
    expect(again.fresh).toEqual([]);
    expect(again.progress).toBe(loaded);
    const more = collectAchievements(loaded, withQuadrants(10_000), session.playerId, 3_000);
    expect(more.fresh).toContainEqual({ id: 'quadrants', tier: 3 });
    expect(more.progress.earned.at(-1)).toMatchObject({ at: 3_000 });
  });

  it('ohne Season und Allianzen; kaputte Daten zählen als leer', () => {
    expect(ACHIEVEMENT_IDS.filter((id) => !LOCAL_ACHIEVEMENT_IDS.includes(id))).toEqual(['seasonRank', 'allianceJoined', 'allianceFounded']);
    const storage = memoryStorage();
    for (const broken of ['{', '3', '[]', '{"earned":[{"id":"unbekannt","tier":1,"at":1},4],"best":{"points":"x"}}']) {
      storage.setItem('quadrant-reign.achievements', broken);
      expect(loadAchievements(storage)).toEqual({ earned: [], best: {} });
    }
  });
});

describe('Ansicht „Erfolge“', () => {
  const render = (achievements: Partial<AchievementsApi>) => {
    const game = {
      view: getPlayerView(session.state, session.playerId), check: () => ({ ok: true }), dispatch: () => ({ ok: true }), local: null, online: null,
      achievements: { scope: 'account', progress: { earned: [], best: {} }, available: true, fresh: null, query: () => {}, ...achievements },
    } as unknown as GameApi;
    return renderToStaticMarkup(<Achievements game={game} />);
  };

  it('zeigt Stufen, Fortschritt, Medaillen mit Anzahl sowie Datum und Welt', () => {
    const html = render({
      progress: {
        earned: [
          { id: 'points', tier: 1, at: Date.UTC(2026, 11, 24), world: 'Vega' },
          { id: 'seasonRank', tier: 3, at: Date.UTC(2026, 11, 20), world: 'Altair', count: 2 },
        ],
        best: { points: 42_000 },
      },
    });
    expect(html).toContain('2 von 53 Abzeichen gesammelt');
    expect(html).toContain('42.000 von 100.000');
    expect(html).toContain('Zuletzt am 24.12.2026 auf Vega');
    expect(html).toContain('2×');
    expect(html).toContain('3× Stufe\u00a03');
    expect(html).toContain('Forschungen der dritten Ebene auf Stufe 10');
  });

  it('Einzelspiel ohne Online-Achievements; Hinweise beim Laden und ohne Konto', () => {
    const local = render({ scope: 'browser' });
    expect(local).toContain('0 von 48 Abzeichen gesammelt');
    expect(local).not.toContain('Siegertreppchen');
    expect(render({ progress: null })).toContain('Erfolge werden geladen');
    expect(render({ available: false })).toContain('Sie brauchen ein Konto');
  });

  it('Hinweis: eines mit Name und höchster Stufe, mehrere als Zahl', () => {
    const toast = (fresh: Parameters<typeof AchievementToast>[0]['fresh']) => renderToStaticMarkup(<AchievementToast fresh={fresh} navigate={() => {}} />);
    expect(toast(null)).toBe('');
    expect(toast([{ id: 'points', tier: 1 }, { id: 'points', tier: 2 }])).toContain('Großmacht (Silber)');
    expect(toast([{ id: 'allianceFounded', tier: 1 }])).toContain('</strong> Gründer<');
    expect(toast([{ id: 'points', tier: 1 }, { id: 'quadrants', tier: 1 }])).toContain('2 neue Erfolge');
  });
});
