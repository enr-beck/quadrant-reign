import type { AdminEmpire } from '@quadrant-reign/game-core';
import { Panel } from '../../components/ui';
import { RaceLabel } from '../../components/RaceEmblem';
import type { AdminApi } from '../../game/useGame';
import { useI18n } from '../../i18n/I18nContext';
import { routeHash } from '../../route';

const SORT_KEYS = ['id', 'empire', 'account', 'race', 'points', 'credits', 'titanium', 'quadrants', 'ships'] as const;
type SortKey = (typeof SORT_KEYS)[number];
/** Texte beginnen aufsteigend, Zahlen mit der größten */
const TEXT_KEYS: readonly SortKey[] = ['id', 'empire', 'account', 'race'];

export interface AdminFilter {
  search: string;
  playersOnly: boolean;
  sort: SortKey;
  descending: boolean;
}
export const DEFAULT_ADMIN_FILTER: AdminFilter = { search: '', playersOnly: false, sort: 'id', descending: false };

const homeShips = (e: AdminEmpire) => Object.values(e.ships).reduce((sum, n) => sum + (n ?? 0), 0);

export function AdminTable({ admin, missing, filter, onFilter }: { admin: AdminApi; missing: boolean; filter: AdminFilter; onFilter: (next: AdminFilter) => void }) {
  const { m, fmt } = useI18n();
  const t = m.admin;
  const { search, playersOnly, sort, descending } = filter;
  const sortLabels: Record<SortKey, string> = {
    id: 'ID', empire: t.empire, account: t.account, race: t.race, points: t.points,
    credits: m.common.credits, titanium: m.common.titanium, quadrants: t.quadrants, ships: t.ships,
  };
  const sortValue = (e: AdminEmpire): string | number => {
    switch (sort) {
      case 'id': return e.id;
      case 'empire': return e.name;
      case 'account': return admin.empireAccounts[e.id] ?? '';
      case 'race': return m.races[e.race].name;
      case 'points': return e.points;
      case 'credits': return e.resources.credits;
      case 'titanium': return e.resources.titanium;
      case 'quadrants': return e.quadrants;
      case 'ships': return homeShips(e) + e.shipsAway;
    }
  };
  const compare = (a: AdminEmpire, b: AdminEmpire): number => {
    const [x, y] = [sortValue(a), sortValue(b)];
    // Ohne Konto immer ans Ende, unabhängig von der Richtung
    if (sort === 'account' && (x === '') !== (y === '')) return x === '' ? 1 : -1;
    const order = typeof x === 'number' && typeof y === 'number' ? x - y : String(x).localeCompare(String(y));
    return descending ? -order : order;
  };
  const startDescending = (key: SortKey) => !TEXT_KEYS.includes(key);
  const sortHeader = (key: SortKey, num = false) => (
    <th className={num ? 'num' : undefined} aria-sort={sort === key ? (descending ? 'descending' : 'ascending') : undefined}>
      <button type="button" className="sort" onClick={() => onFilter({ ...filter, sort: key, descending: sort === key ? !descending : startDescending(key) })}>
        {sortLabels[key]}
        {sort === key && <span aria-hidden="true">{descending ? ' ▾' : ' ▴'}</span>}
      </button>
    </th>
  );
  const all = admin.view?.empires ?? [];
  const needle = search.trim().toLocaleLowerCase();
  const empires = all.filter((e) => (!playersOnly || !e.isAI) && [e.name, e.id, admin.empireAccounts[e.id] ?? ''].some((text) => text.toLocaleLowerCase().includes(needle))).sort(compare);
  return (
    <div className="grid">
      <Panel title={m.app.tabs.admin} wide aside={<span className="dim">{t.tick(fmt(admin.view?.tick ?? 0))}</span>}>
        <p className="dim">{t.intro}</p>
        {missing && (
          <p className="notice" role="status">
            {t.missing}
          </p>
        )}
        <div className="admin-filter">
          <label className="field">
            <span>{t.search}</span>
            <input type="search" autoComplete="off" value={search} onChange={(ev) => onFilter({ ...filter, search: ev.target.value })} />
          </label>
          <label className="field admin-sort">
            <span>{t.sortBy}</span>
            <select value={sort} onChange={(ev) => onFilter({ ...filter, sort: ev.target.value as SortKey, descending: startDescending(ev.target.value as SortKey) })}>
              {SORT_KEYS.map((key) => (
                <option key={key} value={key}>
                  {sortLabels[key]}
                </option>
              ))}
            </select>
          </label>
          <button type="button" className={playersOnly ? 'toggle active' : 'toggle'} aria-pressed={playersOnly} onClick={() => onFilter({ ...filter, playersOnly: !playersOnly })}>
            {t.playersOnly}
          </button>
          <span className="dim small" role="status">{t.shown(fmt(empires.length), fmt(all.length))}</span>
        </div>
        <table className="data admin-table">
          <thead>
            <tr>
              {sortHeader('empire')}
              {sortHeader('account')}
              {sortHeader('race')}
              {sortHeader('points', true)}
              {sortHeader('credits', true)}
              {sortHeader('titanium', true)}
              {sortHeader('quadrants', true)}
              {sortHeader('ships', true)}
            </tr>
          </thead>
          <tbody>
            {empires.map((e) => {
              const home = homeShips(e);
              return (
                <tr key={e.id}>
                  <td>
                    <a href={routeHash('admin', e.id)}>{e.name}</a>
                    {e.isAI && <span className="tag">{t.ai}</span>}
                    <span className="dim small admin-id">{e.id}</span>
                  </td>
                  <td className="admin-account" data-label={t.account}>{admin.empireAccounts[e.id] ?? '–'}</td>
                  <td data-label={t.race}>
                    <RaceLabel race={e.race} />
                  </td>
                  <td className="num" data-label={t.points}>{fmt(e.points)}</td>
                  <td className="num" data-label={m.common.credits}>{fmt(e.resources.credits)}</td>
                  <td className="num" data-label={m.common.titanium}>{fmt(e.resources.titanium)}</td>
                  <td className="num" data-label={t.quadrants}>
                    {t.quadrantsValue(fmt(e.quadrants), fmt(e.freeQuadrants))}
                  </td>
                  <td className="num" data-label={t.ships}>
                    {t.shipsValue(fmt(home), fmt(e.shipsAway))}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </Panel>
    </div>
  );
}
