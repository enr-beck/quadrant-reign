import { useState, type FormEvent } from 'react';
import { BUILDING_IDS, SHIP_TYPE_IDS, SHIPS, type AdminEmpire as AdminEmpireData, type EmpireId } from '@quadrant-reign/game-core';
import { Panel } from '../../components/ui';
import { reasonText } from '../../game/text';
import type { AdminApi } from '../../game/useGame';
import { useRequest } from '../../game/useRequest';
import { useI18n } from '../../i18n/I18nContext';
import { routeHash } from '../../route';
import type { Navigate } from '../../tabs';
import { AdminEmpireDetails, type AdminDetailPart } from './AdminEmpireDetails';
import { AdminHostilityForEmpire } from './AdminHostility';
import { AdminLogTable } from './AdminLogTable';
import { passwordResetSub } from './AdminSettings';
import { adminChanges, currentValue, isEmpty, parseAdminInput, type Field } from './draft';

/** Untertabs eines Imperiums (0.69.1); die Adresse ist `#admin/<id>` (Übersicht) bzw. `#admin/<id>/<bereich>`. */
export type EmpirePart = AdminDetailPart | 'edit' | 'hostility' | 'log';
const EMPIRE_PARTS: readonly EmpirePart[] = ['overview', 'edit', 'build', 'fleet', 'hostility', 'chat', 'log'];
const DETAIL_PARTS: readonly EmpirePart[] = ['overview', 'build', 'fleet', 'chat'];
const isEmpirePart = (part: string): part is EmpirePart => (EMPIRE_PARTS as readonly string[]).includes(part);

/** Zerlegt `<id>` bzw. `<id>/<bereich>`; ein unbekannter Bereich zeigt die Übersicht. */
export function parseEmpireSub(sub: string): { empireId: EmpireId; part: EmpirePart } {
  const slash = sub.indexOf('/');
  if (slash < 0) return { empireId: sub, part: 'overview' };
  const part = sub.slice(slash + 1);
  return { empireId: sub.slice(0, slash), part: isEmpirePart(part) ? part : 'overview' };
}

const empirePartSub = (empireId: EmpireId, part: EmpirePart) => (part === 'overview' ? empireId : `${empireId}/${part}`);

export function AdminEmpire({ admin, empire: e, part, navigate }: { admin: AdminApi; empire: AdminEmpireData; part: EmpirePart; navigate: Navigate }) {
  const i18n = useI18n();
  const { m, fmt } = i18n;
  const t = m.admin;
  const [draft, setDraft] = useState<Partial<Record<Field, string>>>({});
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);

  // Antwort des Servers auf die eigene Anfrage
  const save = useRequest(admin.send, admin.lastResult, (answer) => {
    if (answer.result.ok) {
      setDraft({});
      setMessage({ ok: true, text: t.saved });
    } else {
      setMessage({ ok: false, text: reasonText(i18n, answer.result) });
    }
  });

  const ships = SHIP_TYPE_IDS.filter((id) => SHIPS[id].race === e.race);
  const account = admin.empireAccounts[e.id];
  const value = (field: Field) => draft[field] ?? String(currentValue(e, field));
  const draftChanges = adminChanges(e, draft);
  const changed = draftChanges !== null && !(isEmpty(draftChanges.changes) && isEmpty(draftChanges.deltas));

  const submit = (ev: FormEvent) => {
    ev.preventDefault();
    if (draftChanges === null) return setMessage({ ok: false, text: m.reasons.INVALID_VALUE });
    if (!changed) return setMessage({ ok: false, text: m.reasons.NO_CHANGES });
    const { changes, deltas } = draftChanges;
    const requestId = save.run(
      isEmpty(deltas) ? { type: 'ADMIN_SET_EMPIRE', targetId: e.id, changes } : { type: 'ADMIN_SET_EMPIRE', targetId: e.id, changes, deltas },
    );
    if (requestId === null) return setMessage({ ok: false, text: m.online.NOT_CONNECTED });
    setMessage(null);
  };

  const input = (field: Field, label: string) => {
    const text = draft[field];
    const parsed = text === undefined ? null : parseAdminInput(text);
    const current = currentValue(e, field);
    let preview: string | null = null;
    if (text !== undefined && text.trim() !== '' && !parsed) preview = t.invalidInput;
    else if (parsed?.kind === 'add') preview = t.preview(fmt(current + parsed.value));
    const id = `admin-${e.id}-${field}`;
    // Vorschau außerhalb des label, damit sie nicht zum Namen des Felds gehört
    return (
      <div className="field" key={field}>
        <label htmlFor={id}>
          <span>{label}</span>
        </label>
        <input
          id={id}
          aria-describedby={preview ? `${id}-preview` : undefined}
          type="text"
          autoComplete="off"
          spellCheck={false}
          className={text !== undefined && text !== String(current) ? 'num changed' : 'num'}
          value={value(field)}
          onChange={(ev) => setDraft((d) => ({ ...d, [field]: ev.target.value }))}
        />
        {preview && (
          <small id={`${id}-preview`} className={parsed ? 'admin-preview' : 'admin-preview notice'}>
            {preview}
          </small>
        )}
      </div>
    );
  };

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
        {account !== undefined && (
          <div className="admin-account-row">
            <span className="admin-account">{t.accountValue(account)}</span>
            <button type="button" onClick={() => navigate('admin', passwordResetSub(account))}>
              {m.adminSettings.passwordReset.submit}
            </button>
          </div>
        )}
        <nav className="sub-tabs empire-tabs" aria-label={t.empireSectionsLabel}>
          {EMPIRE_PARTS.map((p) => (
            <button key={p} className={p === part ? 'active' : undefined} aria-current={p === part ? 'page' : undefined} onClick={() => navigate('admin', empirePartSub(e.id, p))}>
              {t.empireSections[p]}
              {p === 'edit' && changed && (
                <span className="badge" title={t.unsaved}>
                  •<span className="sr-only">{t.unsaved}</span>
                </span>
              )}
            </button>
          ))}
        </nav>
      </Panel>
      {part === 'edit' && (
        <Panel title={t.editPanel} wide>
          <form className="admin-form" onSubmit={submit}>
            <fieldset>
              <legend>{t.resources}</legend>
              <div className="admin-fields">
                {input('credits', m.common.credits)}
                {input('titanium', m.common.titanium)}
                {input('nexium', m.common.nexium)}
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
              <button type="submit" className="primary" disabled={save.pending || !changed}>
                {save.pending ? t.saving : t.save}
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
      )}
      {DETAIL_PARTS.includes(part) && admin.view && (
        <AdminEmpireDetails admin={admin} view={admin.view} empireId={e.id} name={e.name} part={part as AdminDetailPart} />
      )}
      {part === 'hostility' && <AdminHostilityForEmpire admin={admin} empireId={e.id} name={e.name} />}
      {part === 'log' && (
        <Panel title={t.logTitleEmpire(e.name)} wide>
          <AdminLogTable entries={admin.log.filter((entry) => entry.targetId === e.id)} showTarget={false} />
        </Panel>
      )}
    </div>
  );
}
