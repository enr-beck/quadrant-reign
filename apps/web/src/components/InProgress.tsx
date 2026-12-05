import { finishEstimate, sortWork, workDone, type WorkItem } from '../game/progress';
import type { GameApi } from '../game/useGame';
import { useI18n } from '../i18n/I18nContext';
import { Meter } from './ui';

/**
 * Liste laufender Aufträge mit Restdauer und Fortschritt.
 * Online zusätzlich die voraussichtliche Uhrzeit der Fertigstellung.
 */
export function InProgress({ game, items, empty }: { game: GameApi; items: readonly WorkItem[]; empty: string }) {
  const { m, fmt, fmtTime } = useI18n();
  const t = m.inProgress;
  if (items.length === 0) return <p className="dim">{empty}</p>;
  const online = game.online;
  return (
    <ul className="list in-progress">
      {sortWork(items).map((item) => {
        const eta = online ? finishEstimate(item.ticksLeft, online.nextTickAt, online.tickIntervalMs) : null;
        return (
          <li key={item.key}>
            <span className="in-progress-name">{item.label}</span>{' '}
            <span className="in-progress-time">
              {m.common.ticksLeft(fmt(item.ticksLeft))}
              {eta !== null && <span className="dim"> · {t.finishAt(fmtTime(eta))}</span>}
            </span>
            <Meter value={workDone(item)} max={item.totalTicks} label={t.progress(item.label)} />
          </li>
        );
      })}
    </ul>
  );
}
