import type { GameEvent, PlayerView } from '@quadrant-reign/game-core';
import { describeEvent, eventTone, hasReportDetails } from '../game/text';
import { useI18n } from '../i18n/I18nContext';
import { routeHash } from '../route';
import type { Navigate } from '../tabs';

/** So viele Aktionen nennt der Hinweis einzeln; der Rest steht in den Berichten */
const SHOWN = 3;

/**
 * Hinweis über dem offenen Reiter: Das eigene Imperium wurde angegriffen oder ausspioniert.
 * Bleibt, bis der Spieler ihn schließt oder die Berichte öffnet.
 */
export function HostileNotice({ events, view, navigate, onSeen }: { events: readonly GameEvent[]; view: PlayerView; navigate: Navigate; onSeen: () => void }) {
  const i18n = useI18n();
  const { m, fmt } = i18n;
  const t = m.hostileNotice;
  const lost = events.some((e) => eventTone(e) === 'bad');
  const shown = events.slice(0, SHOWN);
  return (
    <section className={`panel wide hostile-notice ${lost ? 'lost' : 'repelled'}`} role="alert" aria-labelledby="hostile-title">
      <header className="panel-head">
        <h2 id="hostile-title">{t.title}</h2>
        <span className="dim">{t.count(fmt(events.length))}</span>
      </header>
      <ul className="list events">
        {shown.map((ev) => (
          <li key={ev.id} className={eventTone(ev)}>
            <span className="tick">T{ev.tick}</span>{' '}
            {hasReportDetails(ev) ? (
              <a href={routeHash('reports', String(ev.id))} onClick={onSeen}>
                {describeEvent(i18n, view, ev)}
              </a>
            ) : (
              describeEvent(i18n, view, ev)
            )}
          </li>
        ))}
        {events.length > SHOWN && <li className="dim">{t.more(fmt(events.length - SHOWN))}</li>}
      </ul>
      <p className="dim small">{lost ? t.hintLost : t.hintRepelled}</p>
      <div className="away-actions">
        <button
          type="button"
          className="primary"
          onClick={() => {
            onSeen();
            navigate('reports');
          }}
        >
          {t.toReports}
        </button>
        <button type="button" onClick={onSeen}>
          {t.dismiss}
        </button>
      </div>
    </section>
  );
}
