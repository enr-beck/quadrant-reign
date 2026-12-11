import { useEffect, useState, type FormEvent } from 'react';
import {
  BUILDING_IDS,
  SHIP_TYPE_IDS,
  SHIPS,
  parseChannel,
  type AdminEmpire,
  type AdminEmpireChanges,
  type AdminField,
  type AdminLogEntry,
  type BuildingId,
  type ChatReport,
  type EmpireId,
  type FeedbackEntry,
  type ShipTypeId,
} from '@quadrant-reign/game-core';
import { Panel } from '../components/ui';
import { reasonText } from '../game/text';
import type { AdminApi, GameApi } from '../game/useGame';
import type { Messages } from '../i18n/de';
import { useI18n } from '../i18n/I18nContext';
import { routeHash } from '../route';
import { AdminEmpireDetails, type AdminDetailPart } from './AdminEmpireDetails';
import { AdminHostility, AdminHostilityForEmpire, HOSTILITY_SUB, parseHostilitySub } from './AdminHostility';
import { AdminSeasons, parseSeasonsSub, SEASONS_SUB } from './AdminSeasons';
import type { Navigate } from '../tabs';

type Field = 'credits' | 'titanium' | 'quadrants' | `building:${BuildingId}` | `ship:${ShipTypeId}`;

/** Aktueller Wert eines Felds im Imperium. */
function currentValue(e: AdminEmpire, field: Field): number {
  if (field === 'credits' || field === 'titanium') return e.resources[field];
  if (field === 'quadrants') return e.quadrants;
  const [kind, id] = field.split(':') as ['building' | 'ship', string];
  return kind === 'building' ? (e.buildings[id as BuildingId] ?? 0) : (e.ships[id as ShipTypeId] ?? 0);
}

/** Eingabe eines Felds: `1597` setzt den Wert, `+1000` oder `-50` ändert ihn; null bei anderer Eingabe. */
export function parseAdminInput(text: string): { kind: 'set' | 'add'; value: number } | null {
  const match = /^([+\-\u2212])?\s*(\d+)$/.exec(text.trim());
  if (!match) return null;
  const n = Number(match[2]);
  if (!match[1]) return { kind: 'set', value: n };
  return { kind: 'add', value: match[1] === '+' ? n : -n };
}

/** Gesetzte Werte und Zuschläge für ADMIN_SET_EMPIRE. */
export interface AdminDraftChanges {
  changes: AdminEmpireChanges;
  deltas: AdminEmpireChanges;
}

function put(target: AdminEmpireChanges, field: Field, value: number): void {
  if (field === 'credits' || field === 'titanium' || field === 'quadrants') target[field] = value;
  else {
    const [kind, id] = field.split(':') as ['building' | 'ship', string];
    if (kind === 'building') target.buildings = { ...target.buildings, [id]: value };
    else target.ships = { ...target.ships, [id]: value };
  }
}

/**
 * Geänderte Felder: neue Werte als changes, Zuschläge als deltas (rechnet der Server mit dem Wert beim Anwenden).
 * Unveränderte Werte und Zuschläge von 0 fallen weg; null, wenn eine Eingabe ungültig ist.
 */
export function adminChanges(e: AdminEmpire, draft: Partial<Record<Field, string>>): AdminDraftChanges | null {
  const result: AdminDraftChanges = { changes: {}, deltas: {} };
  for (const [field, text] of Object.entries(draft) as [Field, string][]) {
    const parsed = parseAdminInput(text);
    if (!parsed) return null;
    if (parsed.kind === 'set' ? parsed.value === currentValue(e, field) : parsed.value === 0) continue;
    put(parsed.kind === 'set' ? result.changes : result.deltas, field, parsed.value);
  }
  return result;
}

const isEmpty = (c: AdminEmpireChanges) => Object.keys(c).length === 0;

/** Name eines Felds im Protokoll (unbekannte IDs aus alten Einträgen bleiben als ID stehen). */
function fieldLabel(m: Messages, f: AdminField): string {
  if (!('id' in f)) return f.field === 'quadrants' ? m.admin.quadrants : m.common[f.field];
  const names: Partial<Record<string, string>> = f.field === 'building' ? m.buildings : m.ships;
  return Object.prototype.hasOwnProperty.call(names, f.id) ? names[f.id]! : f.id;
}

/** Änderungsprotokoll, neueste zuerst; ohne Zielspalte, wenn nur ein Imperium gezeigt wird. */
function AdminLogTable({ entries, showTarget }: { entries: readonly AdminLogEntry[]; showTarget: boolean }) {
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

/** Ein Feedback-Eintrag mit Art, Absender, Zeit, Text und Kontext. */
function FeedbackItem({ entry: e }: { entry: FeedbackEntry }) {
  const { m, fmt, fmtDateTime } = useI18n();
  const t = m.adminFeedback;
  const c = e.context;
  const race = c.race && Object.prototype.hasOwnProperty.call(m.races, c.race) ? m.races[c.race].name : (c.race ?? '');
  const tab = c.view && Object.prototype.hasOwnProperty.call(m.app.tabs, c.view) ? m.app.tabs[c.view as keyof typeof m.app.tabs] : (c.view ?? '');
  const from = e.username ?? (e.empireName ? e.empireName : t.anonymous);
  return (
    <li className={e.read ? undefined : 'unread'}>
      <div className="feedback-head">
        <span className="tag">{m.feedback.kinds[e.kind]}</span>
        {!e.read && <span className="badge">{t.newTag}</span>}
        <strong>
          {t.from}: {from}
          {e.username && e.empireName ? ` (${e.empireName})` : ''}
        </strong>
        <span className="dim small">
          #{e.id} · {fmtDateTime(new Date(e.at).toISOString())}
        </span>
      </div>
      <p className="feedback-text">{e.text}</p>
      <p className="dim small">
        {t.context(c.version, m.feedback.modes[c.mode], c.tick !== null ? t.tick(fmt(c.tick)) : '', race, tab, m.feedback.screens[c.screen])}
      </p>
    </li>
  );
}

/** Feedback der Spieler, neueste zuerst; Ungelesenes hervorgehoben. */
function FeedbackPanel({ admin }: { admin: AdminApi }) {
  const { m, fmt } = useI18n();
  const t = m.adminFeedback;
  const { entries, unread, markRead } = admin.feedback;
  const newest = entries[0];
  return (
    <Panel
      title={t.title}
      wide
      aside={
        <span className="admin-feedback-aside">
          {unread > 0 && <span className="badge">{t.unread(fmt(unread))}</span>}
          <button disabled={unread === 0 || !newest} onClick={() => newest && markRead(newest.id)}>
            {t.markRead}
          </button>
        </span>
      }
    >
      {entries.length === 0 ? (
        <p className="dim">{t.empty}</p>
      ) : (
        <ul className="admin-feedback">
          {entries.map((e) => (
            <FeedbackItem key={e.id} entry={e} />
          ))}
        </ul>
      )}
      {entries.length > 0 && <p className="dim small">{t.limitNote(fmt(entries.length))}</p>}
    </Panel>
  );
}

/** Kanal einer Chatnachricht für die Spielleitung. */
function channelLabel(channel: string, t: { channelGeneral: string; channelDm: string }): string {
  const parsed = parseChannel(channel);
  if (!parsed || parsed.kind === 'general') return t.channelGeneral;
  return parsed.kind === 'room' ? `#${parsed.key}` : t.channelDm;
}

/** Eine Chat-Meldung: wer wen warum gemeldet hat, mit den Nachrichten, die der Melder sehen konnte. */
function ChatReportItem({ report: r, onDone }: { report: ChatReport; onDone: () => void }) {
  const { m, fmt, fmtTime, fmtDateTime } = useI18n();
  const t = m.adminChatReports;
  const open = r.handledAt === null;
  return (
    <li className={open ? 'unread' : undefined}>
      <div className="feedback-head">
        <span className={open ? 'badge' : 'tag'}>{open ? t.openTag : t.handled}</span>
        <strong>{t.heading(r.reporterName ?? t.deletedReporter, r.reportedName)}</strong>
        <span className="dim small">
          #{r.id} · {fmtDateTime(new Date(r.at).toISOString())}
        </span>
        {open && (
          <button type="button" className="chat-report-done" onClick={onDone}>
            {t.markDone}
          </button>
        )}
      </div>
      <p className="feedback-text">{r.reason}</p>
      {r.context.length === 0 ? (
        <p className="dim small">{t.noContext}</p>
      ) : (
        <details>
          <summary className="small">{t.context(fmt(r.context.length))}</summary>
          <ol className="chat-report-context">
            {r.context.map((msg) => (
              <li key={msg.id}>
                <span className="dim small">
                  {fmtTime(msg.sentAt)} · {channelLabel(msg.channel, t)}
                </span>{' '}
                <span className="chat-text">{msg.text}</span>
              </li>
            ))}
          </ol>
        </details>
      )}
    </li>
  );
}

/** Meldungen aus dem Chat, neueste zuerst; offene hervorgehoben. */
function ChatReportsPanel({ admin }: { admin: AdminApi }) {
  const { m, fmt } = useI18n();
  const t = m.adminChatReports;
  const { entries, open, markDone } = admin.chatReports;
  return (
    <Panel title={t.title} wide aside={open > 0 ? <span className="badge">{t.open(fmt(open))}</span> : undefined}>
      {entries.length === 0 ? (
        <p className="dim">{t.empty}</p>
      ) : (
        <ul className="admin-feedback">
          {entries.map((r) => (
            <ChatReportItem key={r.id} report={r} onDone={() => markDone(r.id)} />
          ))}
        </ul>
      )}
      {entries.length > 0 && <p className="dim small">{t.limitNote(fmt(entries.length))}</p>}
    </Panel>
  );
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
  const hostility = parseHostilitySub(sub);
  const seasons = parseSeasonsSub(sub);
  const section: AdminSection = hostility ? 'hostility' : seasons ? 'seasons' : (SECTION_BY_SUB[sub ?? ''] ?? 'empires');
  const empireSub = section === 'empires' && sub ? parseEmpireSub(sub) : null;
  const target = empireSub ? admin.view.empires.find((e) => e.id === empireSub.empireId) : undefined;
  let content;
  if (seasons) {
    content = <AdminSeasons admin={admin} {...(seasons.matchId ? { matchId: seasons.matchId } : {})} />;
  } else if (hostility) {
    content = <AdminHostility key={sub} admin={admin} view={admin.view} {...(hostility.targetId ? { initialTargetId: hostility.targetId } : {})} />;
  } else if (section === 'reports') {
    content = <ChatReportsPanel admin={admin} />;
  } else if (section === 'feedback') {
    content = <FeedbackPanel admin={admin} />;
  } else if (section === 'log') {
    content = (
      <Panel title={m.admin.logTitle} wide>
        <AdminLogTable entries={admin.log} showTarget />
      </Panel>
    );
  } else if (target) {
    content = <AdminEmpire key={target.id} admin={admin} empire={target} part={empireSub!.part} navigate={navigate} />;
  } else {
    content = <AdminTable admin={admin} missing={sub !== undefined} />;
  }
  return (
    <>
      <AdminSections admin={admin} active={section} navigate={navigate} />
      {section === 'reports' || section === 'feedback' || section === 'log' ? <div className="grid">{content}</div> : content}
    </>
  );
}

/** Bereiche der Admin-Ansicht als Untertabs; das Unterziel steht in der Adresse (#admin/feedback …). */
type AdminSection = 'empires' | 'hostility' | 'reports' | 'feedback' | 'log' | 'seasons';
const ADMIN_SECTIONS: readonly AdminSection[] = ['empires', 'hostility', 'reports', 'feedback', 'log', 'seasons'];
const SUB_OF_SECTION: Record<AdminSection, string | undefined> = {
  empires: undefined,
  hostility: HOSTILITY_SUB,
  reports: 'chat-reports',
  feedback: 'feedback',
  log: 'log',
  seasons: SEASONS_SUB,
};
const SECTION_BY_SUB: Record<string, AdminSection> = { 'chat-reports': 'reports', feedback: 'feedback', log: 'log' };

function AdminSections({ admin, active, navigate }: { admin: AdminApi; active: AdminSection; navigate: Navigate }) {
  const { m, fmt } = useI18n();
  const t = m.admin;
  const counts: Partial<Record<AdminSection, { n: number; title: string }>> = {
    reports: { n: admin.chatReports.open, title: m.adminChatReports.open(fmt(admin.chatReports.open)) },
    feedback: { n: admin.feedback.unread, title: m.adminFeedback.unread(fmt(admin.feedback.unread)) },
  };
  return (
    <nav className="sub-tabs" aria-label={t.sectionsLabel}>
      {ADMIN_SECTIONS.map((s) => {
        const count = counts[s];
        return (
          <button key={s} className={s === active ? 'active' : undefined} aria-current={s === active ? 'page' : undefined} onClick={() => navigate('admin', SUB_OF_SECTION[s])}>
            {t.sections[s]}
            {count && count.n > 0 && (
              <span className="badge" title={count.title} aria-hidden="true">
                {fmt(count.n)}
              </span>
            )}
          </button>
        );
      })}
    </nav>
  );
}

/** Untertabs eines Imperiums (0.69.1); die Adresse ist `#admin/<id>` (Übersicht) bzw. `#admin/<id>/<bereich>`. */
type EmpirePart = AdminDetailPart | 'edit' | 'hostility' | 'log';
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
                    <span className={`race-name race-${e.race}`}>{m.races[e.race].name}</span>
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

function AdminEmpire({ admin, empire: e, part, navigate }: { admin: AdminApi; empire: AdminEmpire; part: EmpirePart; navigate: Navigate }) {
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
  const draftChanges = adminChanges(e, draft);
  const changed = draftChanges !== null && !(isEmpty(draftChanges.changes) && isEmpty(draftChanges.deltas));

  const submit = (ev: FormEvent) => {
    ev.preventDefault();
    if (draftChanges === null) return setMessage({ ok: false, text: m.reasons.INVALID_VALUE });
    if (!changed) return setMessage({ ok: false, text: m.reasons.NO_CHANGES });
    const { changes, deltas } = draftChanges;
    const requestId = admin.send(
      isEmpty(deltas) ? { type: 'ADMIN_SET_EMPIRE', targetId: e.id, changes } : { type: 'ADMIN_SET_EMPIRE', targetId: e.id, changes, deltas },
    );
    if (requestId === null) return setMessage({ ok: false, text: m.online.NOT_CONNECTED });
    setPending(requestId);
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
