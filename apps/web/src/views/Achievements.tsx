import { useEffect } from 'react';
import {
  ACHIEVEMENT_TOP_RESEARCH_LEVEL,
  ACHIEVEMENT_UPGRADE_STEPS,
  ACHIEVEMENTS,
  achievementTiers,
  SEASON_MEDAL_RANKS,
  type AchievementId,
  type AchievementTier,
  type EarnedAchievement,
} from '@quadrant-reign/game-core';
import { Medal } from '../components/Medal';
import { Meter, Panel } from '../components/ui';
import type { AchievementProgress } from '../game/achievements';
import type { GameApi } from '../game/useGame';
import { useI18n } from '../i18n/I18nContext';

/** Gruppen der Ansicht in Anzeigereihenfolge */
const GROUPS: readonly { id: 'growth' | 'progress' | 'combat' | 'espionage' | 'community'; achievements: readonly AchievementId[] }[] = [
  { id: 'growth', achievements: ['points', 'quadrants'] },
  { id: 'progress', achievements: ['researchLevel', 'topResearch', 'buildingLevels'] },
  { id: 'combat', achievements: ['attackPower', 'defensePower', 'conquest', 'attacksWon', 'defensesWon'] },
  { id: 'espionage', achievements: ['theft', 'sabotage'] },
  { id: 'community', achievements: ['seasonRank', 'allianceJoined', 'allianceFounded'] },
];

/** Ansicht „Erfolge“ (Phase 170): alle Achievements mit Stufen, Datum und dem Weg zur nächsten Stufe. */
export function Achievements({ game }: { game: GameApi }) {
  const { m, fmt } = useI18n();
  const t = m.achievements;
  const { scope, progress, available, fresh, query } = game.achievements;
  const connected = game.online?.connected ?? true;
  const { tick } = game.view;
  // Der Stand ändert sich mit jedem Tick und mit jeder neuen Stufe
  useEffect(() => {
    if (connected) query();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [connected, tick, fresh]);

  const groups = GROUPS.map((g) => ({ ...g, achievements: g.achievements.filter((id) => scope === 'account' || !ACHIEVEMENTS[id].onlineOnly) })).filter((g) => g.achievements.length > 0);
  const total = groups.flatMap((g) => g.achievements).reduce((sum, id) => sum + achievementTiers(ACHIEVEMENTS[id]).length, 0);
  return (
    <>
      <Panel title={m.app.tabs.achievements}>
        <p className="dim">{scope === 'account' ? t.intro : t.introLocal}</p>
        {!available ? (
          <p className="notice">{t.unavailable}</p>
        ) : progress === null ? (
          <p className="dim">{t.loading}</p>
        ) : (
          <p data-testid="achievements-count">
            <strong>{t.count(fmt(progress.earned.length), fmt(total))}</strong>
          </p>
        )}
      </Panel>
      {available &&
        progress &&
        groups.map((g) => (
          <Panel key={g.id} title={t.groups[g.id]}>
            <ul className="achievements">
              {g.achievements.map((id) => (
                <AchievementCard key={id} id={id} progress={progress} />
              ))}
            </ul>
          </Panel>
        ))}
    </>
  );
}

function AchievementCard({ id, progress }: { id: AchievementId; progress: AchievementProgress }) {
  const { m, fmt, fmtShort, fmtDate } = useI18n();
  const t = m.achievements;
  const def = ACHIEVEMENTS[id];
  const earned = new Map<AchievementTier, EarnedAchievement>(progress.earned.filter((e) => e.id === id).map((e) => [e.tier, e]));
  const last = [...earned.values()].reduce<EarnedAchievement | null>((latest, e) => (latest && latest.at > e.at ? latest : e), null);
  const target = def.kind === 'tiers' ? def.thresholds[achievementTiers(def).findIndex((tier) => !earned.has(tier))] : undefined;
  const value = progress.best[id] ?? 0;

  /** Was die Stufe verlangt: Zahl, Ausbau-Schritt oder Platz */
  const requirement = (tier: AchievementTier): string | null => {
    if (def.kind === 'single') return null;
    if (def.kind === 'medals') return t.place(fmt(SEASON_MEDAL_RANKS + 1 - tier));
    const step = id === 'buildingLevels' ? ACHIEVEMENT_UPGRADE_STEPS[tier - 1] : undefined;
    return step ? t.upgradeStep(fmt(step.types), fmt(step.level)) : fmtShort(def.thresholds[tier - 1]!);
  };

  return (
    <li className={earned.size > 0 ? 'achievement earned' : 'achievement'} data-testid={`achievement-${id}`}>
      <h3>{t.names[id]}</h3>
      <p className="dim small">{id === 'topResearch' ? t.goals.topResearch(fmt(ACHIEVEMENT_TOP_RESEARCH_LEVEL)) : t.goals[id]}</p>
      <ul className="achievement-tiers">
        {achievementTiers(def).map((tier) => {
          const reached = earned.get(tier);
          return (
            <li key={tier} className={reached ? 'earned' : undefined}>
              <Medal tier={tier} earned={reached !== undefined} />
              {def.kind !== 'single' && <span>{t.tiers[tier]}</span>}
              {requirement(tier) !== null && <span className="small">{requirement(tier)}</span>}
              {reached?.count !== undefined && <span className="small">{t.times(fmt(reached.count))}</span>}
              <span className="sr-only">{reached ? t.reached : t.open}</span>
            </li>
          );
        })}
      </ul>
      {target !== undefined && id !== 'buildingLevels' && (
        <div className="achievement-next">
          <Meter value={value} max={target} label={t.names[id]} />
          <span className="small">{t.progress(fmt(value), fmt(target))}</span>
        </div>
      )}
      {last && <p className="dim small">{t.earnedOn(fmtDate(new Date(last.at).toISOString().slice(0, 10)), last.world)}</p>}
    </li>
  );
}
