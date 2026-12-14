import type { PlayerView } from '@quadrant-reign/game-core';
import type { ThreatEvent } from '../game/threatNotice';
import { empireName, shipList } from '../game/text';
import { useI18n } from '../i18n/I18nContext';
import type { Navigate } from '../tabs';

/**
 * Auffälliger Hinweis über dem offenen Reiter (Phase 128): Eine Aufklärung hat eine feindliche Flotte entdeckt, die auf
 * das eigene Imperium zufliegt. Bleibt bis zur Ankunft oder bis der Spieler ihn ausblendet.
 */
export function ThreatNotice({ threats, view, navigate, onDismiss }: { threats: readonly ThreatEvent[]; view: PlayerView; navigate: Navigate; onDismiss: () => void }) {
  const i18n = useI18n();
  const { m, fmt } = i18n;
  const t = m.threatNotice;
  return (
    <section className="panel wide threat-notice" role="alert" aria-labelledby="threat-title" data-testid="threat-notice">
      <header className="panel-head">
        <h2 id="threat-title">
          <span className="threat-icon" aria-hidden="true">⚠</span> {threats.length === 1 ? t.title : t.titleMany(fmt(threats.length))}
        </h2>
      </header>
      <ul className="threat-list">
        {threats.map((e) => {
          const attacker = empireName(view, e.attackerId);
          const ticks = e.arrivalTick - view.tick;
          return (
            <li key={e.id}>
              <strong className="threat-what">{e.mission ? t.spies(attacker, m.missions[e.mission]) : t.attack(attacker)}</strong>
              <span className="threat-eta">{ticks <= 1 ? t.arrivalNext(fmt(e.arrivalTick)) : t.arrival(fmt(e.arrivalTick), fmt(ticks))}</span>
              <span className="dim small">
                {t.fleet}: {shipList(i18n, e.ships)} · {e.spotterId === e.empireId ? t.spottedSelf(fmt(e.tick)) : t.spottedBy(empireName(view, e.spotterId), fmt(e.tick))}
              </span>
            </li>
          );
        })}
      </ul>
      <p className="small">{t.hint}</p>
      <div className="away-actions">
        <button type="button" className="primary" onClick={() => navigate('shipyard')}>
          {t.toShipyard}
        </button>
        <button type="button" onClick={onDismiss}>
          {t.dismiss}
        </button>
      </div>
    </section>
  );
}
