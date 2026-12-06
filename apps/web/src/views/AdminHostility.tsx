import { useId, useMemo, useState } from 'react';
import { HOSTILE_KINDS, type AdminFleet, type AdminView, type EmpireId, type HostileFilter, type HostileKind, type HostileLogEntry } from '@quadrant-reign/game-core';
import { Panel } from '../components/ui';
import { useHostileLog } from '../game/hostility';
import { shipList } from '../game/text';
import type { AdminApi } from '../game/useGame';
import type { Messages } from '../i18n/de';
import { useI18n } from '../i18n/I18nContext';
import { routeHash } from '../route';
import type { Navigate } from '../tabs';

/** Unterziel der Admin-Ansicht: `#admin/hostility` bzw. `#admin/hostility/<Ziel>` */
export const HOSTILITY_SUB = 'hostility';

/** Liest `hostility` bzw. `hostility/<id>` aus dem Unterziel; null bei anderem Unterziel. */
export function parseHostilitySub(sub: string | undefined): { targetId?: EmpireId } | null {
  if (sub === HOSTILITY_SUB) return {};
  if (sub?.startsWith(`${HOSTILITY_SUB}/`)) {
    const targetId = sub.slice(HOSTILITY_SUB.length + 1);
    return targetId ? { targetId } : {};
  }
  return null;
}

/** Anzahl Einträge im Abschnitt des Editors */
const EDITOR_ENTRIES = 10;

function kindLabel(m: Messages, kind: HostileKind): string {
  return kind === 'attack' ? m.adminHostility.attack : m.missions[kind];
}

function EmpireLink({ id, name }: { id: EmpireId; name: string }) {
  return <a href={routeHash('admin', id)}>{name}</a>;
}

/** Ergebnis und Einzelheiten eines Eintrags. */
function Outcome({ entry: e }: { entry: HostileLogEntry }) {
  const i18n = useI18n();
  const { m, fmt } = i18n;
  const t = m.adminHostility;
  const lines: string[] = [];
  if (e.kind === 'attack') {
    lines.push(t.attackerLosses(shipList(i18n, e.attackerLosses)), t.defenderLosses(shipList(i18n, e.defenderLosses)));
    if (e.quadrantsConquered > 0) lines.push(t.conquered(fmt(e.quadrantsConquered)));
  } else {
    lines.push(t.spies(fmt(e.spiesSent), fmt(e.spiesLost)));
    if (e.stolen) lines.push(t.stolen(fmt(e.stolen.credits), fmt(e.stolen.titanium)));
    if (e.destroyed) lines.push(t.destroyed(shipList(i18n, e.destroyed)));
  }
  return (
    <ul className="admin-log-fields">
      {lines.map((line, i) => (
        <li key={i}>{line}</li>
      ))}
    </ul>
  );
}

/** Tabelle der Einträge, neueste zuerst. */
export function HostileTable({ entries }: { entries: readonly HostileLogEntry[] }) {
  const { m, fmt, fmtDateTime } = useI18n();
  const t = m.adminHostility;
  return (
    <table className="data hostile-log">
      <thead>
        <tr>
          <th>{t.time}</th>
          <th className="num">{t.tick}</th>
          <th>{t.kind}</th>
          <th>{t.actor}</th>
          <th>{t.target}</th>
          <th>{t.result}</th>
          <th>{t.details}</th>
        </tr>
      </thead>
      <tbody>
        {entries.map((e) => (
          <tr key={e.id}>
            <td>{fmtDateTime(new Date(e.at).toISOString())}</td>
            <td className="num" data-label={t.tick}>{fmt(e.tick)}</td>
            <td data-label={t.kind}>{kindLabel(m, e.kind)}</td>
            <td data-label={t.actor}>
              <EmpireLink id={e.actorId} name={e.actorName} />
            </td>
            <td data-label={t.target}>
              <EmpireLink id={e.targetId} name={e.targetName} />
            </td>
            <td data-label={t.result}>
              {e.success ? <strong>{e.kind === 'attack' ? t.won : t.success}</strong> : <span className="dim">{e.kind === 'attack' ? t.repelled : t.failed}</span>}
            </td>
            <td data-label={t.details}>
              <Outcome entry={e} />
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

/** Flotten auf dem Hinflug, die zuerst ankommenden zuerst. */
export function IncomingFleets({ fleets, view }: { fleets: readonly AdminFleet[]; view: AdminView }) {
  const i18n = useI18n();
  const { m, fmt } = i18n;
  const t = m.adminHostility;
  const name = (id: EmpireId) => view.empires.find((e) => e.id === id)?.name ?? id;
  if (fleets.length === 0) return <p className="dim">{t.fleetsEmpty}</p>;
  return (
    <table className="data hostile-fleets">
      <thead>
        <tr>
          <th>{t.owner}</th>
          <th>{t.target}</th>
          <th>{t.ships}</th>
          <th className="num">{t.arrival}</th>
        </tr>
      </thead>
      <tbody>
        {fleets.map((f) => (
          <tr key={f.fleetId}>
            <td>
              <EmpireLink id={f.ownerId} name={name(f.ownerId)} />
            </td>
            <td data-label={t.target}>
              <EmpireLink id={f.targetId} name={name(f.targetId)} />
            </td>
            <td data-label={t.ships}>{shipList(i18n, f.ships)}</td>
            <td className="num" data-label={t.arrival}>
              {t.arrivesIn(fmt(f.ticksLeft))}
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

/** Liste mit Lade- und Leerzustand und „Ältere laden“. */
function HostileList({ admin, filter, pageSize }: { admin: AdminApi; filter: HostileFilter; pageSize?: number }) {
  const { m } = useI18n();
  const t = m.adminHostility;
  const { list, busy, loadMore } = useHostileLog(admin, filter, pageSize);
  if (!list.loaded) return <p className="dim">{t.loading}</p>;
  if (list.entries.length === 0) return <p className="dim">{t.empty}</p>;
  return (
    <>
      <HostileTable entries={list.entries} />
      {list.hasMore && pageSize === undefined && (
        <div className="admin-actions">
          <button disabled={busy} onClick={loadMore}>
            {busy ? t.loading : t.loadMore}
          </button>
        </div>
      )}
    </>
  );
}

/** Auswahlfeld eines Filters: „Alle“ oder ein Wert. */
function FilterSelect({ label, value, options, onChange }: { label: string; value: string; options: readonly { value: string; label: string }[]; onChange: (value: string) => void }) {
  const { m } = useI18n();
  const id = useId();
  // Beschriftung über htmlFor statt umschließendem label: sonst gehören alle Optionen zum Namen des Felds
  return (
    <div className="field">
      <label htmlFor={id}>
        <span>{label}</span>
      </label>
      <select id={id} value={value} onChange={(ev) => onChange(ev.target.value)}>
        <option value="">{m.adminHostility.all}</option>
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
    </div>
  );
}

/** Eigene Seite: Filter, anfliegende Flotten und das ganze Protokoll. */
export function AdminHostility({ admin, view, navigate, initialTargetId }: { admin: AdminApi; view: AdminView; navigate: Navigate; initialTargetId?: EmpireId }) {
  const { m, fmt } = useI18n();
  const t = m.adminHostility;
  const [targetId, setTargetId] = useState(initialTargetId ?? '');
  const [actorId, setActorId] = useState('');
  const [kind, setKind] = useState('');
  const filter = useMemo<HostileFilter>(() => {
    const f: HostileFilter = {};
    if (targetId) f.targetId = targetId;
    if (actorId) f.actorId = actorId;
    if (kind && (HOSTILE_KINDS as readonly string[]).includes(kind)) f.kind = kind as HostileKind;
    return f;
  }, [targetId, actorId, kind]);
  const empires = useMemo(() => [...view.empires].sort((a, b) => a.name.localeCompare(b.name)).map((e) => ({ value: e.id, label: e.name })), [view.empires]);
  const kinds = HOSTILE_KINDS.map((k) => ({ value: k, label: kindLabel(m, k) }));
  const fleets = view.incomingFleets.filter((f) => (!targetId || f.targetId === targetId) && (!actorId || f.ownerId === actorId));

  return (
    <div className="grid">
      <Panel
        title={t.title}
        wide
        aside={
          <a href={routeHash('admin')} onClick={(ev) => (ev.preventDefault(), navigate('admin'))}>
            {m.admin.back}
          </a>
        }
      >
        <p className="dim">{t.intro}</p>
        <div className="hostile-filters">
          <FilterSelect label={t.filterTarget} value={targetId} options={empires} onChange={setTargetId} />
          <FilterSelect label={t.filterActor} value={actorId} options={empires} onChange={setActorId} />
          <FilterSelect label={t.filterKind} value={kind} options={kinds} onChange={setKind} />
        </div>
      </Panel>
      <Panel title={t.fleetsTitle} wide aside={fleets.length > 0 ? <span className="dim">{t.fleetsCount(fmt(fleets.length))}</span> : undefined}>
        <IncomingFleets fleets={fleets} view={view} />
      </Panel>
      <Panel title={t.logTitle} wide>
        <HostileList admin={admin} filter={filter} />
      </Panel>
    </div>
  );
}

/** Abschnitt im Editor: die letzten Einträge mit diesem Imperium als Täter oder Ziel. */
export function AdminHostilityForEmpire({ admin, empireId, name }: { admin: AdminApi; empireId: EmpireId; name: string }) {
  const { m } = useI18n();
  const t = m.adminHostility;
  const filter = useMemo<HostileFilter>(() => ({ involvedId: empireId }), [empireId]);
  return (
    <Panel title={t.titleEmpire(name)} wide>
      <HostileList admin={admin} filter={filter} pageSize={EDITOR_ENTRIES} />
      <p>
        <a href={`${routeHash('admin', HOSTILITY_SUB)}/${encodeURIComponent(empireId)}`}>{t.showAll(name)}</a>
      </p>
    </Panel>
  );
}

/** Kasten in der Übersicht: Einstieg ins Protokoll und Zahl der anfliegenden Flotten. */
export function AdminHostilityTeaser({ view }: { view: AdminView }) {
  const { m, fmt } = useI18n();
  const t = m.adminHostility;
  const n = view.incomingFleets.length;
  return (
    <Panel title={t.title} wide aside={n > 0 ? <span className="dim">{t.fleetsCount(fmt(n))}</span> : undefined}>
      <p className="dim">{t.overview}</p>
      <p>
        <a className="button" href={routeHash('admin', HOSTILITY_SUB)}>
          {t.open}
        </a>
      </p>
    </Panel>
  );
}
