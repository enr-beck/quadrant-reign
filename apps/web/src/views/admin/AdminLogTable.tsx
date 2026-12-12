import type { AdminField, AdminLogEntry } from '@quadrant-reign/game-core';
import type { Messages } from '../../i18n/de';
import { useI18n } from '../../i18n/I18nContext';
import { routeHash } from '../../route';

/** Name eines Felds im Protokoll (unbekannte IDs aus alten Einträgen bleiben als ID stehen). */
function fieldLabel(m: Messages, f: AdminField): string {
  if (!('id' in f)) return f.field === 'quadrants' ? m.admin.quadrants : m.common[f.field];
  const names: Partial<Record<string, string>> = f.field === 'building' ? m.buildings : m.ships;
  return Object.prototype.hasOwnProperty.call(names, f.id) ? names[f.id]! : f.id;
}

/** Änderungsprotokoll, neueste zuerst; ohne Zielspalte, wenn nur ein Imperium gezeigt wird. */
export function AdminLogTable({ entries, showTarget }: { entries: readonly AdminLogEntry[]; showTarget: boolean }) {
  const { m, fmt, fmtDateTime } = useI18n();
  const t = m.admin;
  if (entries.length === 0) return <p className="dim">{t.logEmpty}</p>;
  return (
    <table className="data admin-log">
      <thead>
        <tr>
          <th>{t.logTime}</th>
          <th className="num">{t.logTick}</th>
          <th>{t.logAdmin}</th>
          {showTarget && <th>{t.empire}</th>}
          <th>{t.logChanges}</th>
        </tr>
      </thead>
      <tbody>
        {[...entries].reverse().map((entry) => (
          <tr key={entry.id}>
            <td>{fmtDateTime(new Date(entry.at).toISOString())}</td>
            <td className="num" data-label={t.logTick}>{fmt(entry.tick)}</td>
            <td data-label={t.logAdmin}>{entry.adminName}</td>
            {showTarget && (
              <td data-label={t.empire}>
                <a href={routeHash('admin', entry.targetId)}>{entry.targetName}</a>
              </td>
            )}
            <td data-label={t.logChanges}>
              {entry.fields.length === 0 ? (
                <span className="dim">{t.logNoChange}</span>
              ) : (
                <ul className="admin-log-fields">
                  {entry.fields.map((f, i) => (
                    <li key={i}>{t.logField(fieldLabel(m, f), fmt(f.before), fmt(f.after))}</li>
                  ))}
                </ul>
              )}
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
