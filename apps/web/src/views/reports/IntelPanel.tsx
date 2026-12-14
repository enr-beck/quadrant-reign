import { useEffect, useMemo, useState } from 'react';
import type { EmpireId, GameEvent } from '@quadrant-reign/game-core';
import { Panel } from '../../components/ui';
import type { GameApi } from '../../game/useGame';
import { estimateDefense, estimateSpyDefense, intelTargets, isLowerBound, latestIntel, type KnownIntel, type SourcedIntel } from '../../game/intel';
import { attackSub, spySub } from '../../game/attackDraft';
import { useI18n } from '../../i18n/I18nContext';
import { Emblem } from '../../components/Emblem';
import { routeHash } from '../../route';
import { reportsWithSub, useArchive } from './archive';

/**
 * Letzter Aufklärungsstand je Imperium (Phase 66), neueste Berichte zuerst; aus `knownIntel` (also auch im Einzelspiel)
 * und der geteilten Aufklärung der Allianz (Phase 124, mit Quelle), je Ziel der neuere.
 */
export function IntelPanel({ game }: { game: GameApi }) {
  const { view } = game;
  const { m, fmt } = useI18n();
  const [historyFor, setHistoryFor] = useState<EmpireId | null>(null);
  const t = m.reports.intel;
  const age = m.quadrantIntel;
  const rows = intelTargets(view)
    .map((id): [EmpireId, SourcedIntel | null] => [id, latestIntel(view, id)])
    .filter((entry): entry is [EmpireId, SourcedIntel] => entry[1] !== null)
    .sort((a, b) => b[1].tick - a[1].tick);
  const estimate = (value: number, known: KnownIntel) => (isLowerBound(known) ? t.atLeast(fmt(value)) : t.approx(fmt(value)));
  return (
    <Panel title={t.title}>
      <p className="dim small">{t.intro}</p>
      {rows.length === 0 ? (
        <p className="dim">{t.empty}</p>
      ) : (
        <table className="data intel-overview">
          <thead>
            <tr>
              <th>{t.empire}</th>
              <th>{t.report}</th>
              <th className="num">{t.quadrants}</th>
              <th className="num">{m.common.credits}</th>
              <th className="num">{m.common.titanium}</th>
              <th className="num">{t.defense}</th>
              <th className="num">{t.spyDefense}</th>
              <th>{t.actions}</th>
            </tr>
          </thead>
          <tbody>
            {rows.map(([id, known]) => {
              const target = view.empires[id]!;
              const ticks = Math.max(0, view.tick - known.tick);
              return (
                <tr key={id} data-testid={`intel-${id}`}>
                  <td data-label={t.empire}>
                    <Emblem emblem={target.emblem} size={24} /> {target.name} <span className="dim small">{m.races[target.race].name}</span>
                  </td>
                  <td data-label={t.report}>
                    {t.tick(fmt(known.tick))} <span className="dim small">{ticks === 0 ? age.current : age.age(fmt(ticks))}</span>
                    {known.sharedBy !== undefined && (
                      <span className="dim small intel-source" data-testid="intel-source">
                        {t.source(view.empires[known.sharedBy]?.name ?? known.sharedBy, fmt(known.tick))}
                      </span>
                    )}
                  </td>
                  <td className="num" data-label={t.quadrants}>{fmt(known.intel.quadrants)}</td>
                  <td className="num" data-label={m.common.credits}>{fmt(known.intel.resources.credits)}</td>
                  <td className="num" data-label={m.common.titanium}>{fmt(known.intel.resources.titanium)}</td>
                  <td className="num" data-label={t.defense}>{estimate(estimateDefense(target, known), known)}</td>
                  <td className="num" data-label={t.spyDefense}>{estimate(estimateSpyDefense(target, known), known)}</td>
                  <td data-label={t.actions}>
                    <span className="intel-actions">
                      <a className="button" href={routeHash('galaxy', spySub(id))}>
                        {t.spy}
                      </a>
                      <a className="button" href={routeHash('galaxy', attackSub(id))}>
                        {t.attack}
                      </a>
                      <a className="button" href={routeHash('reports', reportsWithSub(id))}>
                        {t.allReports}
                      </a>
                      <button type="button" aria-expanded={historyFor === id} onClick={() => setHistoryFor(historyFor === id ? null : id)}>
                        {t.history} {historyFor === id ? '▾' : '▸'}
                      </button>
                    </span>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      )}
      {historyFor !== null && view.empires[historyFor] && <IntelHistory game={game} targetId={historyFor} />}
    </Panel>
  );
}

/** Ein erfolgreicher Aufklärungsstand aus einem Bericht. */
interface IntelEntry {
  eventId: number;
  known: KnownIntel;
}

function intelEntries(events: readonly GameEvent[], targetId: EmpireId): IntelEntry[] {
  const result: IntelEntry[] = [];
  for (const e of events) {
    if (e.type === 'SPY_REPORT' && e.report.targetId === targetId && e.report.intel) result.push({ eventId: e.id, known: { tick: e.tick, intel: e.report.intel } });
  }
  return result;
}

/**
 * Verlauf der Aufklärung über ein Ziel (Phase 66): Berichte aus den Ereignissen und – online – aus dem Archiv des Servers,
 * neueste zuerst, jeweils mit der Veränderung zum vorigen Stand.
 */
function IntelHistory({ game, targetId }: { game: GameApi; targetId: EmpireId }) {
  const { view } = game;
  const { m, fmt } = useI18n();
  const t = m.reports.intel;
  const target = view.empires[targetId]!;
  const archive = useArchive(game, `${view.playerId}:${targetId}`, { opponentId: targetId, reportType: 'SPY_REPORT' });
  useEffect(() => {
    if (archive.enabled && !archive.loaded && archive.pending === null) archive.load();
  }, [archive.key, archive.enabled]);
  const entries = useMemo(() => {
    const byId = new Map<number, IntelEntry>();
    const all = [...intelEntries(archive.events, targetId), ...intelEntries(view.events, targetId), ...intelEntries(view.allianceReports ?? [], targetId)];
    for (const entry of all) byId.set(entry.eventId, entry);
    return [...byId.values()].sort((a, b) => b.known.tick - a.known.tick || b.eventId - a.eventId);
  }, [archive.events, view.events, view.allianceReports, targetId]);
  const oldestId = Math.min(...archive.events.map((e) => e.id));
  /** Wert mit Veränderung zum vorigen (älteren) Stand */
  const cell = (value: number, previous: number | undefined, prefix = '') => (
    <>
      {prefix}
      {fmt(value)}
      {previous !== undefined && previous !== value && (
        <span className={`small ${value > previous ? 'good' : 'bad'}`}> {value > previous ? '+' : '−'}{fmt(Math.abs(value - previous))}</span>
      )}
    </>
  );
  return (
    <section className="intel-history" aria-label={t.historyTitle(target.name)}>
      <h3>{t.historyTitle(target.name)}</h3>
      {!archive.enabled && <p className="dim small">{t.historyLocal}</p>}
      {entries.length === 0 ? (
        <p className="dim">{archive.pending !== null ? m.reports.archive.loading : t.historyEmpty}</p>
      ) : (
        <table className="data intel-history-table">
          <thead>
            <tr>
              <th>{t.report}</th>
              <th className="num">{t.quadrants}</th>
              <th className="num">{m.common.credits}</th>
              <th className="num">{m.common.titanium}</th>
              <th className="num">{t.defense}</th>
            </tr>
          </thead>
          <tbody>
            {entries.map((entry, i) => {
              const prev = entries[i + 1]?.known;
              const { intel } = entry.known;
              const defense = estimateDefense(target, entry.known);
              return (
                <tr key={entry.eventId}>
                  <td data-label={t.report}>{t.tick(fmt(entry.known.tick))}</td>
                  <td className="num" data-label={t.quadrants}>{cell(intel.quadrants, prev?.intel.quadrants)}</td>
                  <td className="num" data-label={m.common.credits}>{cell(intel.resources.credits, prev?.intel.resources.credits)}</td>
                  <td className="num" data-label={m.common.titanium}>{cell(intel.resources.titanium, prev?.intel.resources.titanium)}</td>
                  <td className="num" data-label={t.defense}>
                    {cell(defense, prev ? estimateDefense(target, prev) : undefined, isLowerBound(entry.known) ? `${t.atLeastShort} ` : '≈ ')}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      )}
      {archive.enabled && archive.loaded && archive.hasMore && (
        <button type="button" onClick={() => archive.load(Number.isFinite(oldestId) ? oldestId : undefined)} disabled={archive.pending !== null}>
          {archive.pending !== null ? m.reports.archive.loading : m.reports.archive.load}
        </button>
      )}
    </section>
  );
}
