import { useEffect, useState, type FormEvent } from 'react';
import {
  BUILDING_IDS,
  SHIP_TYPE_IDS,
  SHIPS,
  type AdminEmpire,
  type AdminEmpireChanges,
  type BuildingId,
  type ShipTypeId,
} from '@quadrant-reign/game-core';
import { Panel } from '../components/ui';
import { reasonText } from '../game/text';
import type { AdminApi, GameApi } from '../game/useGame';
import { useI18n } from '../i18n/I18nContext';
import { routeHash } from '../route';
import type { Navigate } from '../tabs';

type Field = 'credits' | 'titanium' | 'quadrants' | `building:${BuildingId}` | `ship:${ShipTypeId}`;

/** Aktueller Wert eines Felds im Imperium. */
function currentValue(e: AdminEmpire, field: Field): number {
  if (field === 'credits' || field === 'titanium') return e.resources[field];
  if (field === 'quadrants') return e.quadrants;
  const [kind, id] = field.split(':') as ['building' | 'ship', string];
  return kind === 'building' ? (e.buildings[id as BuildingId] ?? 0) : (e.ships[id as ShipTypeId] ?? 0);
}

/** Geänderte Felder als Admin-Änderung; null, wenn eine Eingabe keine ganze Zahl ≥ 0 ist. */
export function adminChanges(e: AdminEmpire, draft: Partial<Record<Field, string>>): AdminEmpireChanges | null {
  const changes: AdminEmpireChanges = {};
  for (const [field, text] of Object.entries(draft) as [Field, string][]) {
    const trimmed = text.trim();
    if (!/^\d+$/.test(trimmed)) return null;
    const value = Number(trimmed);
    if (value === currentValue(e, field)) continue;
    if (field === 'credits' || field === 'titanium' || field === 'quadrants') changes[field] = value;
    else {
      const [kind, id] = field.split(':') as ['building' | 'ship', string];
      if (kind === 'building') changes.buildings = { ...changes.buildings, [id]: value };
      else changes.ships = { ...changes.ships, [id]: value };
    }
  }
  return changes;
}

/** Spielleitung: alle Imperien ansehen und Werte setzen. Rechte prüft der Server. */
export function Admin({ game, navigate, sub }: { game: GameApi; navigate: Navigate; sub?: string }) {
  const { m } = useI18n();
  const admin = game.online?.admin;
  if (!admin) {
    return (
      <div className="grid">
        <Panel title={m.app.tabs.admin}>
          <p className="dim">{m.admin.noAccess}</p>
        </Panel>
      </div>
    );
  }
  if (!admin.view) {
    return (
      <div className="grid">
        <Panel title={m.app.tabs.admin}>
          <p className="dim">{m.admin.loading}</p>
        </Panel>
      </div>
    );
  }
  const target = sub ? admin.view.empires.find((e) => e.id === sub) : undefined;
  if (target) return <AdminEditor key={target.id} admin={admin} empire={target} navigate={navigate} />;
  return <AdminTable admin={admin} missing={sub !== undefined} />;
}

function AdminTable({ admin, missing }: { admin: AdminApi; missing: boolean }) {
  const { m, fmt } = useI18n();
  const t = m.admin;
  const empires = admin.view?.empires ?? [];
  return (
    <div className="grid">
      <Panel title={m.app.tabs.admin} wide aside={<span className="dim">{t.tick(fmt(admin.view?.tick ?? 0))}</span>}>
        <p className="dim">{t.intro}</p>
        {missing && (
          <p className="notice" role="status">
            {t.missing}
          </p>
        )}
        <table className="data admin-table">
          <thead>
            <tr>
              <th>{t.empire}</th>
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
                  <td data-label={t.race}>
                    <span className={`race-${e.race}`}>{m.races[e.race].name}</span>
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

function AdminEditor({ admin, empire: e, navigate }: { admin: AdminApi; empire: AdminEmpire; navigate: Navigate }) {
  const i18n = useI18n();
  const { m, fmt } = i18n;
  const t = m.admin;
  const [draft, setDraft] = useState<Partial<Record<Field, string>>>({});
  const [pending, setPending] = useState<number | null>(null);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);

  // Antwort des Servers auf die eigene Anfrage
  const last = admin.lastResult;
  useEffect(() => {
    if (pending === null || !last || last.requestId !== pending) return;
    setPending(null);
    if (last.result.ok) {
      setDraft({});
      setMessage({ ok: true, text: t.saved });
    } else {
      setMessage({ ok: false, text: reasonText(i18n, last.result) });
    }
  }, [last, pending, i18n, t.saved]);

  const ships = SHIP_TYPE_IDS.filter((id) => SHIPS[id].race === e.race);
  const value = (field: Field) => draft[field] ?? String(currentValue(e, field));
  const changes = adminChanges(e, draft);
  const changed = changes !== null && Object.keys(changes).length > 0;

  const submit = (ev: FormEvent) => {
    ev.preventDefault();
    if (changes === null) return setMessage({ ok: false, text: m.reasons.INVALID_VALUE });
    if (!changed) return setMessage({ ok: false, text: m.reasons.NO_CHANGES });
    const requestId = admin.send({ type: 'ADMIN_SET_EMPIRE', targetId: e.id, changes });
    if (requestId === null) return setMessage({ ok: false, text: m.online.NOT_CONNECTED });
    setPending(requestId);
    setMessage(null);
  };

  const input = (field: Field, label: string) => (
    <label className="field" key={field}>
      <span>{label}</span>
      <input
        type="text"
        inputMode="numeric"
        pattern="[0-9]*"
        autoComplete="off"
        className={draft[field] !== undefined && draft[field] !== String(currentValue(e, field)) ? 'num changed' : 'num'}
        value={value(field)}
        onChange={(ev) => setDraft((d) => ({ ...d, [field]: ev.target.value }))}
      />
    </label>
  );

  return (
    <div className="grid">
      <Panel
        title={t.editTitle(e.name)}
        wide
        aside={
          <a href={routeHash('admin')} onClick={(ev) => (ev.preventDefault(), navigate('admin'))}>
            {t.back}
          </a>
        }
      >
        <p className="dim">
          {t.summary(m.races[e.race].name, e.id, fmt(e.freeQuadrants), fmt(e.usedCapacity), fmt(e.shipCapacity), fmt(e.shipsAway))}
        </p>
        <form className="admin-form" onSubmit={submit}>
          <fieldset>
            <legend>{t.resources}</legend>
            <div className="admin-fields">
              {input('credits', m.common.credits)}
              {input('titanium', m.common.titanium)}
              {input('quadrants', t.quadrants)}
            </div>
          </fieldset>
          <fieldset>
            <legend>{t.buildings}</legend>
            <div className="admin-fields">{BUILDING_IDS.map((id) => input(`building:${id}`, m.buildings[id]))}</div>
          </fieldset>
          <fieldset>
            <legend>{t.homeShips}</legend>
            <div className="admin-fields">{ships.map((id) => input(`ship:${id}`, m.ships[id]))}</div>
          </fieldset>
          <p className="dim small">{t.hint}</p>
          <div className="admin-actions">
            <button type="submit" className="primary" disabled={pending !== null || !changed}>
              {pending !== null ? t.saving : t.save}
            </button>
            <button type="button" disabled={Object.keys(draft).length === 0} onClick={() => (setDraft({}), setMessage(null))}>
              {t.reset}
            </button>
          </div>
          {message && (
            <p className={message.ok ? 'admin-ok' : 'notice'} role="status">
              {message.text}
            </p>
          )}
        </form>
      </Panel>
    </div>
  );
}
