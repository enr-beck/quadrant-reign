import { useEffect, useRef, useState } from 'react';
import {
  getCreditsPerTick,
  getActiveMissions,
  getEmpireScore,
  getSiegeStatus,
  getTitaniumPerTick,
  MISSIONS,
  QUEUE_KINDS,
  RESEARCH_IDS,
  type AdminView,
  type EmpireId,
} from '@quadrant-reign/game-core';
import { Panel } from '../components/ui';
import type { AdminEmpireDetail } from '../game/online';
import { empireName, missionTarget, queuedOrderText, shipList, shipListByKind, SHIP_KINDS } from '../game/text';
import type { AdminApi } from '../game/useGame';
import { useI18n } from '../i18n/I18nContext';

/**
 * Lädt die Details eines Imperiums vom Server: beim Öffnen und bei jedem Tick neu.
 * Es zählt nur die Antwort auf die eigene, zuletzt gestellte Anfrage.
 */
function useEmpireDetail(admin: AdminApi, empireId: EmpireId): AdminEmpireDetail | null {
  const { query, last } = admin.empireDetail;
  const tick = admin.view?.tick ?? 0;
  const requestId = useRef<number | null>(null);
  const [detail, setDetail] = useState<AdminEmpireDetail | null>(null);
  useEffect(() => {
    requestId.current = query(empireId);
  }, [query, empireId, tick]);
  useEffect(() => {
    if (last && last.requestId === requestId.current) setDetail(last);
  }, [last]);
  // Anderes Imperium: alte Details nicht weiter zeigen
  useEffect(() => setDetail(null), [empireId]);
  return detail !== null && (detail.empire === null || detail.empire.id === empireId) ? detail : null;
}

/** Teile der Details, je einer pro Untertab der Imperiumsansicht (0.69.1). */
export type AdminDetailPart = 'overview' | 'build' | 'fleet' | 'chat';

/** Ein Teil aus dem Spielstand eines Imperiums bzw. seine letzten Nachrichten im allgemeinen Chat (Phase 49). */
export function AdminEmpireDetails({ admin, view, empireId, name, part }: { admin: AdminApi; view: AdminView; empireId: EmpireId; name: string; part: AdminDetailPart }) {
  const i18n = useI18n();
  const { m, fmt, fmtDateTime, fmtDecimal } = i18n;
  const t = m.adminDetail;
  const detail = useEmpireDetail(admin, empireId);
  const names = { empires: Object.fromEntries(view.empires.map((e) => [e.id, { name: e.name }])) };

  if (!detail) {
    return (
      <Panel title={t.title(name)} wide>
        <p className="dim">{t.loading}</p>
      </Panel>
    );
  }
  const e = detail.empire;
  if (!e) {
    return (
      <Panel title={t.title(name)} wide>
        <p className="notice">{t.gone}</p>
      </Panel>
    );
  }
  const tick = detail.tick;

  if (part === 'overview') {
    const missions = getActiveMissions(e);
    const revenge = Object.entries(e.revengeUntilByTarget).filter((entry): entry is [string, number] => entry[1] !== undefined && entry[1] > tick);
    return (
      <Panel title={t.title(name)} wide>
        <table className="kv admin-detail">
          <tbody>
            <tr><th>{t.points}</th><td>{fmt(getEmpireScore(e))}</td></tr>
            <tr><th>{t.production}</th><td>{t.productionValue(fmt(getCreditsPerTick(e)), fmt(getTitaniumPerTick(e)))}</td></tr>
            <tr><th>{t.protection}</th><td>{e.protectedUntilTick > tick ? t.protectedUntil(fmt(e.protectedUntilTick)) : t.none}</td></tr>
            <tr><th>{t.siege}</th><td>{m.galaxy.siegeLevels[getSiegeStatus({ tick }, e)]}</td></tr>
            <tr>
              <th>{t.revenge}</th>
              <td>{revenge.length === 0 ? t.none : revenge.map(([id, until]) => t.revengeValue(empireName(names, id), fmt(until))).join(', ')}</td>
            </tr>
            <tr>
              <th>{t.mission}</th>
              <td>
                {missions.length === 0 && e.missionsDone.length >= MISSIONS.length
                  ? t.missionsDone
                  : t.missionValue(
                      fmt(e.missionsDone.length),
                      fmt(MISSIONS.length),
                      missions.map((q) => m.quests.items[q.id].title(fmt(missionTarget(q.goal)))).join(', ') || t.none,
                    )}
              </td>
            </tr>
            <tr><th>{t.stats}</th><td>{t.statsValue(fmt(e.stats.attacks), fmt(e.stats.spyMissions))}</td></tr>
            <tr><th>{t.spyActions}</th><td>{fmtDecimal(e.spyActions)}</td></tr>
          </tbody>
        </table>
      </Panel>
    );
  }

  if (part === 'build') {
    const queued = QUEUE_KINDS.flatMap((kind) => e.queues[kind]);
    const working = e.annexQueue.length + e.buildQueue.length + e.shipQueue.length + (e.activeResearch ? 1 : 0);
    return (
      <>
        <Panel title={m.overview.queue}>
          <ul className="list">
            {e.annexQueue.map((o, i) => (
              <li key={`a${i}`}>{m.queue.annexEntry(fmt(o.count))} <span className="dim">– {m.common.ticksLeft(fmt(o.ticksLeft))}</span></li>
            ))}
            {e.buildQueue.map((o, i) => (
              <li key={`b${i}`}>{m.common.countOf(fmt(o.count), m.buildings[o.building])} <span className="dim">– {m.common.ticksLeft(fmt(o.ticksLeft))}</span></li>
            ))}
            {e.shipQueue.map((o, i) => (
              <li key={`s${i}`}>{m.common.countOf(fmt(o.count), m.ships[o.shipType])} <span className="dim">– {m.common.ticksLeft(fmt(o.ticksLeft))}</span></li>
            ))}
            {e.activeResearch && (
              <li>
                {m.overview.researchItem} {m.research[e.activeResearch.research].name}{' '}
                <span className="dim">– {m.common.ticksLeft(fmt(e.activeResearch.ticksLeft))}</span>
              </li>
            )}
            {working === 0 && <li className="dim">{m.overview.noQueue}</li>}
          </ul>
          <h3>{t.queues}</h3>
          <ol className="list">
            {queued.map((entry) => (
              <li key={entry.id}>{queuedOrderText(i18n, entry)}</li>
            ))}
            {queued.length === 0 && <li className="dim">{t.queuesEmpty}</li>}
          </ol>
        </Panel>

        <Panel title={t.research}>
          {e.activeResearch && (
            <p>
              {t.researchActive(m.research[e.activeResearch.research].name, fmt(e.research[e.activeResearch.research] + 1), fmt(e.activeResearch.ticksLeft))}
            </p>
          )}
          <table className="kv admin-research">
            <tbody>
              {RESEARCH_IDS.map((id) => (
                <tr key={id} className={e.research[id] === 0 ? 'dim' : undefined}>
                  <th>{m.research[id].name}</th>
                  <td>{fmt(e.research[id])}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </Panel>
      </>
    );
  }

  if (part === 'fleet') {
    return (
      <Panel title={m.overview.fleets} wide>
        <ul className="list fleet-movements">
          {e.fleets.map((f) => (
            <li key={f.id}>
              #{f.id} {f.phase === 'outbound' ? '→' : '←'} {empireName(names, f.targetId)}{' '}
              {f.mission && <span className="tag">{m.overview.spyMission(m.missions[f.mission])}</span>}{' '}
              <span className="dim">
                {f.phase === 'outbound' ? m.overview.arrival(fmt(f.ticksLeft)) : m.overview.returning(fmt(f.ticksLeft))} · {shipListByKind(i18n, f.ships)}
              </span>
            </li>
          ))}
          {e.fleets.length === 0 && <li className="dim">{m.overview.noFleets}</li>}
        </ul>
        <p className="dim">{m.overview.home}</p>
        <ul className="list">
          {SHIP_KINDS.map((kind) => (
            <li key={kind}>
              <span className="dim">{m.common.shipKinds[kind]}:</span> {shipList(i18n, e.ships, kind)}
            </li>
          ))}
        </ul>
      </Panel>
    );
  }

  return (
    <Panel title={t.chat} wide>
      <p className="dim small">{t.chatNote}</p>
      <ul className="list admin-chat">
        {detail.chat.map((msg) => (
          <li key={msg.id}>
            <span className="dim small">{fmtDateTime(new Date(msg.sentAt).toISOString())}</span> {msg.text}
          </li>
        ))}
        {detail.chat.length === 0 && <li className="dim">{t.chatEmpty}</li>}
      </ul>
    </Panel>
  );
}
