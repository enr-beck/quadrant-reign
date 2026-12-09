import { finishEstimate } from '../game/progress';
import { empireName, shipListByKind } from '../game/text';
import type { GameApi } from '../game/useGame';
import { useI18n } from '../i18n/I18nContext';

/**
 * Eigene Flotten unterwegs: Ziel, Hin- oder Rückflug, Restdauer und Schiffe.
 * Online zusätzlich die voraussichtliche Uhrzeit von Ankunft bzw. Rückkehr.
 */
export function FleetMovements({ game }: { game: GameApi }) {
  const i18n = useI18n();
  const { m, fmt, fmtTime } = i18n;
  const t = m.overview;
  const { view } = game;
  const fleets = view.self.fleets;
  const online = game.online;
  return (
    <ul className="list fleet-movements">
      {fleets.map((f) => {
        const eta = online ? finishEstimate(f.ticksLeft, online.nextTickAt, online.tickIntervalMs) : null;
        return (
          <li key={f.id}>
            #{f.id} {f.phase === 'outbound' ? '→' : '←'} {empireName(view, f.targetId)}{' '}
            {f.mission && <span className="tag">{t.spyMission(m.missions[f.mission])}</span>}{' '}
            <span className="dim">
              {f.phase === 'outbound' ? t.arrival(fmt(f.ticksLeft)) : t.returning(fmt(f.ticksLeft))}
              {eta !== null && ` (${t.around(fmtTime(eta))})`} · {shipListByKind(i18n, f.ships)}
            </span>
          </li>
        );
      })}
      {fleets.length === 0 && <li className="dim">{t.noFleets}</li>}
    </ul>
  );
}
