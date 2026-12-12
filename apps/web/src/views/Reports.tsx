import { useEffect, useMemo, useState } from 'react';
import type { EmpireId, GameEvent } from '@quadrant-reign/game-core';
import { Panel } from '../components/ui';
import type { GameApi } from '../game/useGame';
import { describeEvent, eventCategory, eventTone, hasReportDetails, type EventCategory } from '../game/text';
import { useI18n } from '../i18n/I18nContext';
import { EventIcon } from '../components/EventIcon';
import { IconText, type IconName } from '../components/Icon';
import type { Navigate } from '../tabs';
import { Details } from './reports/Details';
import { eventOpponent, parseReportsWithSub, useReportArchive } from './reports/archive';
import { IntelPanel } from './reports/IntelPanel';
import { StatisticsPanel } from './reports/StatisticsPanel';

type Filter = 'all' | EventCategory;

const FILTERS: Filter[] = ['all', 'combat', 'espionage', 'economy'];

/** Icons der Filter (0.63.4); „Alle“ bleibt reiner Text. */
const FILTER_ICONS: Record<EventCategory, IconName> = { combat: 'attack', espionage: 'spyAttack', economy: 'credits' };

const matches = (event: GameEvent, filter: Filter) => filter === 'all' || eventCategory(event) === filter;

/**
 * Berichte; `sub` ist die Ereignis-ID aus der Adresse (`#reports/<id>`): Der Bericht ist aufgeklappt und angesprungen.
 * Auf- und Zuklappen ändert die Adresse, die Zurück-Taste klappt also wieder zu.
 */
export function Reports({ game, navigate, sub }: { game: GameApi; navigate: Navigate; sub?: string }) {
  const i18n = useI18n();
  const t = i18n.m.reports;
  const { view } = game;
  const [filter, setFilter] = useState<Filter>('all');
  // Nur Berichte zu einem Imperium (Phase 66); bleibt beim Auf- und Zuklappen, bis der Spieler ihn aufhebt
  const [opponent, setOpponent] = useState<EmpireId | null>(() => parseReportsWithSub(sub));
  const withTarget = parseReportsWithSub(sub);
  useEffect(() => {
    if (withTarget !== null) setOpponent(withTarget);
  }, [withTarget]);
  const archive = useReportArchive(game, opponent);
  // Ereignisse der Spielersicht und nachgeladene ältere Berichte, älteste zuerst
  const all = useMemo(() => {
    const inView = new Set(view.events.map((e) => e.id));
    return [...archive.events.filter((e) => !inView.has(e.id)), ...view.events].sort((a, b) => a.id - b.id);
  }, [view.events, archive.events]);
  const archivedIds = useMemo(() => new Set(archive.events.map((e) => e.id)), [archive.events]);
  const target = sub !== undefined && /^\d+$/.test(sub) ? all.find((e) => e.id === Number(sub)) : undefined;
  const open = target && hasReportDetails(target) ? target.id : null;
  const events = all.filter((e) => matches(e, filter) && (opponent === null || eventOpponent(e) === opponent)).reverse();

  // Verlinkter Bericht passt nicht zum Filter: alle zeigen; dann hinspringen
  const targetId = target?.id;
  useEffect(() => {
    if (target && !matches(target, filter)) setFilter('all');
    if (target && opponent !== null && eventOpponent(target) !== opponent) setOpponent(null);
    // Nur beim Wechsel des Ziels, nicht bei jeder Filteränderung
  }, [targetId]);
  useEffect(() => {
    if (targetId !== undefined) document.getElementById(`report-${targetId}`)?.scrollIntoView({ block: 'nearest' });
  }, [targetId]);

  const chooseFilter = (f: Filter) => {
    setFilter(f);
    // Ein offener Bericht, der im neuen Filter fehlt, wird zugeklappt
    if (target && !matches(target, f)) navigate('reports');
  };

  return (
    <div className="grid">
      <Panel
        title={t.title}
        aside={
          <span className="filters">
            {FILTERS.map((f) => (
              <button key={f} className={f === filter ? 'active' : undefined} title={t.filters[f]} onClick={() => chooseFilter(f)}>
                {f === 'all' ? t.filters[f] : <IconText name={FILTER_ICONS[f]} textClass="filter-label">{t.filters[f]}</IconText>}
              </button>
            ))}
          </span>
        }
      >
        {opponent !== null && (
          <p className="notice report-opponent" role="status">
            <span>{t.opponent.only(view.empires[opponent]?.name ?? opponent)}</span>
            <button
              type="button"
              onClick={() => {
                setOpponent(null);
                if (withTarget !== null) navigate('reports');
              }}
            >
              {t.opponent.showAll}
            </button>
          </p>
        )}
        {sub !== undefined && withTarget === null && !target && (
          <p className="notice" role="status">
            {t.missing}
          </p>
        )}
        <ul className="list events">
          {events.map((ev) => (
            <li key={ev.id} id={`report-${ev.id}`} className={eventTone(ev)} aria-current={ev.id === targetId ? 'true' : undefined}>
              {hasReportDetails(ev) ? (
                <button
                  className="link"
                  onClick={() => (open === ev.id ? navigate('reports') : navigate('reports', String(ev.id)))}
                  aria-expanded={open === ev.id}
                >
                  <span className="tick">T{ev.tick}</span> <EventIcon event={ev} /> {describeEvent(i18n, view, ev)} {open === ev.id ? '▾' : '▸'}
                </button>
              ) : (
                <>
                  <span className="tick">T{ev.tick}</span> <EventIcon event={ev} /> {describeEvent(i18n, view, ev)}
                </>
              )}
              {open === ev.id && <Details view={view} event={ev} archived={archivedIds.has(ev.id) && !view.events.some((e) => e.id === ev.id)} />}
            </li>
          ))}
          {events.length === 0 && <li className="dim">{t.empty}</li>}
        </ul>
        {archive.enabled && filter !== 'economy' && (
          <div className="report-archive">
            {!archive.available ? (
              <p className="dim small">{t.archive.unavailable}</p>
            ) : archive.hasMore ? (
              <>
                <button type="button" onClick={() => archive.load()} disabled={archive.pending !== null}>
                  {archive.pending !== null ? t.archive.loading : t.archive.load}
                </button>
                <p className="dim small">{t.archive.hint}</p>
              </>
            ) : (
              <p className="dim small" role="status">
                {t.archive.end}
              </p>
            )}
          </div>
        )}
      </Panel>
      <IntelPanel game={game} />
      <StatisticsPanel game={game} />
    </div>
  );
}
