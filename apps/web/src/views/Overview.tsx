import {
  BUILDING_IDS,
  getCreditsPerTick,
  getCurrentMission,
  getMissionProgress,
  getTitaniumPerTick,
  MISSIONS,
  TUTORIAL_MISSION_COUNT,
  type Empire,
} from '@quadrant-reign/game-core';
import { Meter, Panel } from '../components/ui';
import { questTab } from '../game/quests';
import type { GameApi } from '../game/useGame';
import { describeEvent, empireName, eventTone, missionTarget, resourcesText, shipList } from '../game/text';
import { useI18n } from '../i18n/I18nContext';
import type { Navigate } from '../tabs';

/** Aktueller Auftrag mit Fortschritt, Belohnung und Sprung in die passende Ansicht. */
function QuestPanel({ empire, navigate }: { empire: Empire; navigate: Navigate }) {
  const i18n = useI18n();
  const { m, fmt } = i18n;
  const t = m.quests;
  const mission = getCurrentMission(empire);
  if (!mission) {
    return (
      <Panel title={t.allDoneTitle}>
        <p className="dim">{t.allDone}</p>
      </Panel>
    );
  }
  const progress = getMissionProgress(empire, mission.goal);
  const text = t.items[mission.id];
  return (
    <Panel
      title={t.title(fmt(empire.missionIndex + 1), fmt(MISSIONS.length))}
      aside={empire.missionIndex < TUTORIAL_MISSION_COUNT ? <span className="tag">{t.tutorial}</span> : undefined}
    >
      <div className="quest">
        <p>
          <strong>{text.title(fmt(missionTarget(mission.goal)))}</strong>
        </p>
        <p className="dim">{text.hint}</p>
        <p>
          {t.progress(fmt(progress.current), fmt(progress.target))}{' '}
          <Meter value={progress.current} max={progress.target} label={t.progressLabel} />
        </p>
        <p>
          {t.reward} <span className="good">{resourcesText(i18n, mission.reward)}</span>
        </p>
        <button onClick={() => navigate(questTab(mission.goal))}>{t.open}</button>
      </div>
    </Panel>
  );
}

const RECENT_EVENTS = 10;

export function Overview({ game, navigate }: { game: GameApi; navigate: Navigate }) {
  const i18n = useI18n();
  const { m, fmt } = i18n;
  const t = m.overview;
  const { view } = game;
  const e = view.self;
  const recent = view.events.slice(-RECENT_EVENTS).reverse();

  return (
    <div className="grid two">
      <QuestPanel empire={e} navigate={navigate} />
      <Panel title={`${e.name} · ${m.races[e.race].name}`}>
        <table className="kv">
          <tbody>
            <tr><th>{m.common.credits}</th><td>{fmt(e.resources.credits)}</td><td className="dim">{m.common.perTick(fmt(getCreditsPerTick(e)))}</td></tr>
            <tr><th>{m.common.titanium}</th><td>{fmt(e.resources.titanium)}</td><td className="dim">{m.common.perTick(fmt(getTitaniumPerTick(e)))}</td></tr>
            <tr><th>{m.status.quadrants}</th><td colSpan={2}>{fmt(e.quadrants)}</td></tr>
            {BUILDING_IDS.map((b) => (
              <tr key={b}><th>{m.buildings[b]}</th><td colSpan={2}>{fmt(e.buildings[b])}</td></tr>
            ))}
          </tbody>
        </table>
      </Panel>

      <Panel title={t.queue}>
        <ul className="list">
          {e.buildQueue.map((o, i) => (
            <li key={`b${i}`}>{m.common.countOf(fmt(o.count), m.buildings[o.building])} <span className="dim">– {m.common.ticksLeft(fmt(o.ticksLeft))}</span></li>
          ))}
          {e.shipQueue.map((o, i) => (
            <li key={`s${i}`}>{m.common.countOf(fmt(o.count), m.ships[o.shipType])} <span className="dim">– {m.common.ticksLeft(fmt(o.ticksLeft))}</span></li>
          ))}
          {e.activeResearch && (
            <li>{t.researchItem} {m.research[e.activeResearch.research].name} <span className="dim">– {m.common.ticksLeft(fmt(e.activeResearch.ticksLeft))}</span></li>
          )}
          {e.buildQueue.length === 0 && e.shipQueue.length === 0 && !e.activeResearch && <li className="dim">{t.noQueue}</li>}
        </ul>
      </Panel>

      <Panel title={t.fleets}>
        <ul className="list">
          {e.fleets.map((f) => (
            <li key={f.id}>
              #{f.id} {f.phase === 'outbound' ? '→' : '←'} {empireName(view, f.targetId)}{' '}
              <span className="dim">
                {f.phase === 'outbound' ? t.arrival(fmt(f.ticksLeft)) : t.returning(fmt(f.ticksLeft))} · {shipList(i18n, f.ships)}
              </span>
            </li>
          ))}
          {e.fleets.length === 0 && <li className="dim">{t.noFleets}</li>}
        </ul>
        <p className="dim">{t.home} {shipList(i18n, e.ships)}</p>
      </Panel>

      <Panel title={t.recent}>
        <ul className="list events">
          {recent.map((ev) => (
            <li key={ev.id} className={eventTone(ev)}>
              <span className="tick">T{ev.tick}</span> {describeEvent(i18n, view, ev)}
            </li>
          ))}
          {recent.length === 0 && <li className="dim">{t.noEvents}</li>}
        </ul>
      </Panel>
    </div>
  );
}
