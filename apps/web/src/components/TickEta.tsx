import { finishEstimate } from '../game/progress';
import type { GameApi } from '../game/useGame';
import { useI18n } from '../i18n/I18nContext';

/**
 * Zeitpunkt eines Auftrags, der in `ticks` Ticks fertig wird bzw. ankommt: Restdauer und Ziel-Tick,
 * online zusätzlich die voraussichtliche Uhrzeit. Die Dauer selbst kommt aus game-core.
 */
export function TickEta({ game, ticks }: { game: GameApi; ticks: number }) {
  const { m, fmt, fmtTime } = useI18n();
  const online = game.online;
  const eta = online ? finishEstimate(ticks, online.nextTickAt, online.tickIntervalMs) : null;
  return (
    <span className="tick-eta">
      {m.common.eta(fmt(ticks), fmt(game.view.tick + ticks))}
      {eta !== null && <span className="dim"> · {m.common.around(fmtTime(eta))}</span>}
    </span>
  );
}
