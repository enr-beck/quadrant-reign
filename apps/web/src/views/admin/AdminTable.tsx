import { useState } from 'react';
import { Panel } from '../../components/ui';
import { RaceLabel } from '../../components/RaceEmblem';
import type { AdminApi } from '../../game/useGame';
import { useI18n } from '../../i18n/I18nContext';
import { routeHash } from '../../route';

export function AdminTable({ admin, missing }: { admin: AdminApi; missing: boolean }) {
  const { m, fmt } = useI18n();
  const t = m.admin;
  const [search, setSearch] = useState('');
  const [playersOnly, setPlayersOnly] = useState(false);
  const all = admin.view?.empires ?? [];
  const needle = search.trim().toLocaleLowerCase();
  const empires = all.filter((e) => (!playersOnly || !e.isAI) && [e.name, e.id, admin.empireAccounts[e.id] ?? ''].some((text) => text.toLocaleLowerCase().includes(needle)));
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
            <input type="search" autoComplete="off" value={search} onChange={(ev) => setSearch(ev.target.value)} />
          </label>
          <button type="button" className={playersOnly ? 'toggle active' : 'toggle'} aria-pressed={playersOnly} onClick={() => setPlayersOnly(!playersOnly)}>
            {t.playersOnly}
          </button>
          <span className="dim small" role="status">{t.shown(fmt(empires.length), fmt(all.length))}</span>
        </div>
        <table className="data admin-table">
          <thead>
            <tr>
              <th>{t.empire}</th>
              <th>{t.account}</th>
              <th>{t.race}</th>
              <th className="num">{t.points}</th>
              <th className="num">{m.common.credits}</th>
              <th className="num">{m.common.titanium}</th>
              <th className="num">{t.quadrants}</th>
              <th className="num">{t.ships}</th>
            </tr>
          </thead>
          <tbody>
            {empires.map((e) => {
              const home = Object.values(e.ships).reduce((sum, n) => sum + (n ?? 0), 0);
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
