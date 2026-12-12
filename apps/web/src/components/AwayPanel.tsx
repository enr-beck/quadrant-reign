import { BUILDING_IDS, type AwaySummary, type PlayerView } from '@quadrant-reign/game-core';
import { EventIcon } from './EventIcon';
import { describeEvent, empireName, eventTone, resourcesText, shipList } from '../game/text';
import { useI18n } from '../i18n/I18nContext';
import { routeHash } from '../route';
import type { Navigate } from '../tabs';

/** So viele Berichte verlinkt die Zusammenfassung direkt */
const REPORT_LINKS = 5;

/** „Während du weg warst“: steht über dem offenen Reiter, bis der Spieler sie schließt. */
export function AwayPanel({ summary: s, view, navigate, onDismiss }: { summary: AwaySummary; view: PlayerView; navigate: Navigate; onDismiss: () => void }) {
  const i18n = useI18n();
  const { m, fmt } = i18n;
  const t = m.away;
  const completed = [
    s.completed.quadrants > 0 ? t.completedQuadrants(fmt(s.completed.quadrants)) : null,
    s.completed.missions > 0 ? t.completedMissions(fmt(s.completed.missions)) : null,
  ].filter((x) => x !== null);
  const reports = s.reports.slice(0, REPORT_LINKS);
  const rankChanged = s.rank !== null && s.rank.before !== s.rank.after;
  const pointsChanged = s.points !== null && s.points.before !== s.points.after;

  return (
    <section className="panel wide away" aria-labelledby="away-title">
      <header className="panel-head">
        <h2 id="away-title">{t.title}</h2>
        <span className="dim">{t.range(fmt(s.fromTick), fmt(s.toTick))}</span>
      </header>
      {!s.complete && <p className="dim small">{t.incomplete}</p>}
      <ul className="list away-lines">
        {s.defense.battles > 0 && (
          <li className={s.defense.repelled < s.defense.battles ? 'bad' : 'good'}>
            {t.defense(fmt(s.defense.battles), fmt(s.defense.repelled))}
            {(s.defense.shipsLost > 0 || s.defense.quadrantsLost > 0) && (
              <span className="dim"> · {t.defenseLosses(fmt(s.defense.shipsLost), fmt(s.defense.quadrantsLost))}</span>
            )}
          </li>
        )}
        {s.revenge.map((r) => (
          <li key={r.attackerId}>{t.revenge(empireName(view, r.attackerId), fmt(r.until))}</li>
        ))}
        {s.offense.battles > 0 && (
          <li className={s.offense.won > 0 ? 'good' : 'bad'}>
            {t.offense(fmt(s.offense.battles), fmt(s.offense.won), fmt(s.offense.quadrantsConquered))}
            {s.offense.shipsLost > 0 && <span className="dim"> · {t.offenseLosses(fmt(s.offense.shipsLost))}</span>}
          </li>
        )}
        {s.spyIncidents.count > 0 && (
          <li className="bad">
            {t.spyIncidents(fmt(s.spyIncidents.count))}
            {(s.spyIncidents.stolen.credits > 0 || s.spyIncidents.stolen.titanium > 0 || s.spyIncidents.stolen.nexium > 0) && (
              <span className="dim"> · {t.spyStolen(resourcesText(i18n, s.spyIncidents.stolen))}</span>
            )}
            {s.spyIncidents.shipsDestroyed > 0 && <span className="dim"> · {t.spyDestroyed(fmt(s.spyIncidents.shipsDestroyed))}</span>}
          </li>
        )}
        {s.spyReports.count > 0 && <li>{t.spyReports(fmt(s.spyReports.count), fmt(s.spyReports.successful))}</li>}
        {completed.length > 0 && (
          <li className="good">
            {t.completed}: {completed.join(', ')}
          </li>
        )}
        {s.completed.buildings > 0 && (
          <li className="good">
            {t.completedBuildings}:{' '}
            {BUILDING_IDS.filter((id) => (s.completed.buildingsByType[id] ?? 0) > 0)
              .map((id) => m.common.countOf(fmt(s.completed.buildingsByType[id]!), m.buildings[id]))
              .join(', ')}
          </li>
        )}
        {s.completed.ships > 0 && (
          <li className="good">
            {t.completedShips}: {shipList(i18n, s.completed.shipsByType)}
          </li>
        )}
        {s.completed.research.length > 0 && (
          <li className="good">
            {t.completedResearch}: {s.completed.research.map((r) => t.researchStep(m.research[r.research].name, fmt(r.from), fmt(r.to))).join(', ')}
          </li>
        )}
        {s.queueDropped > 0 && <li className="bad">{t.queueDropped(fmt(s.queueDropped))}</li>}
        {(rankChanged || pointsChanged) && (
          <li>
            {[rankChanged ? t.rank(fmt(s.rank!.before), fmt(s.rank!.after)) : null, pointsChanged ? t.points(fmt(s.points!.before), fmt(s.points!.after)) : null]
              .filter((x) => x !== null)
              .join(' · ')}
          </li>
        )}
      </ul>
      {reports.length > 0 && (
        <>
          <h3 className="away-sub">{t.latestReports}</h3>
          <ul className="list events">
            {reports.map((ev) => (
              <li key={ev.id} className={eventTone(ev)}>
                <span className="tick">T{ev.tick}</span> <EventIcon event={ev} /> <a href={routeHash('reports', String(ev.id))}>{describeEvent(i18n, view, ev)}</a>
              </li>
            ))}
          </ul>
        </>
      )}
      {(s.idle.building || s.idle.research) && (
        <div className="away-idle">
          {s.idle.building && (
            <p className="notice">
              {t.idleBuilding} <button onClick={() => navigate('quadrants')}>{t.openQuadrants}</button>
            </p>
          )}
          {s.idle.research && (
            <p className="notice">
              {t.idleResearch} <button onClick={() => navigate('research')}>{t.openResearch}</button>
            </p>
          )}
        </div>
      )}
      <div className="away-actions">
        {s.reports.length > 0 && <button onClick={() => navigate('reports')}>{t.allReports}</button>}
        <button className="primary" onClick={onDismiss}>
          {t.dismiss}
        </button>
      </div>
    </section>
  );
}
