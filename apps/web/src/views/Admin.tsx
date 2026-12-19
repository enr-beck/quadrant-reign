import { useState } from 'react';
import { Panel } from '../components/ui';
import type { AdminApi, GameApi } from '../game/useGame';
import { useI18n } from '../i18n/I18nContext';
import type { Navigate } from '../tabs';
import { AdminEmpire, parseEmpireSub } from './admin/AdminEmpire';
import { AdminHostility, HOSTILITY_SUB, parseHostilitySub } from './admin/AdminHostility';
import { AdminLogTable } from './admin/AdminLogTable';
import { AdminSeasons, parseSeasonsSub, SEASONS_SUB } from './admin/AdminSeasons';
import { AdminSettings, parseServerSub, SERVER_SUB } from './admin/AdminSettings';
import { AdminTable, DEFAULT_ADMIN_FILTER } from './admin/AdminTable';
import { ChatReportsPanel } from './admin/ChatReportsPanel';
import { FeedbackPanel } from './admin/FeedbackPanel';

/** Spielleitung: alle Imperien ansehen und Werte setzen. Rechte prüft der Server. */
export function Admin({ game, navigate, sub }: { game: GameApi; navigate: Navigate; sub?: string }) {
  const { m } = useI18n();
  // Hier statt in der Tabelle, damit Suche und Sortierung den Besuch eines Imperiums überstehen
  const [filter, setFilter] = useState(DEFAULT_ADMIN_FILTER);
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
  const server = parseServerSub(sub);
  const section: AdminSection = hostility ? 'hostility' : seasons ? 'seasons' : server ? 'server' : (SECTION_BY_SUB[sub ?? ''] ?? 'empires');
  const empireSub = section === 'empires' && sub ? parseEmpireSub(sub) : null;
  const target = empireSub ? admin.view.empires.find((e) => e.id === empireSub.empireId) : undefined;
  let content;
  if (seasons) {
    content = <AdminSeasons admin={admin} season={game.online!.season} {...(seasons.matchId ? { matchId: seasons.matchId } : {})} />;
  } else if (hostility) {
    content = <AdminHostility key={sub} admin={admin} view={admin.view} {...(hostility.targetId ? { initialTargetId: hostility.targetId } : {})} />;
  } else if (section === 'reports') {
    content = <ChatReportsPanel admin={admin} />;
  } else if (server) {
    content = <AdminSettings admin={admin} {...server} />;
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
    content = <AdminTable admin={admin} missing={sub !== undefined} filter={filter} onFilter={setFilter} />;
  }
  return (
    <>
      <AdminSections admin={admin} active={section} navigate={navigate} />
      {section === 'reports' || section === 'feedback' || section === 'log' ? <div className="grid">{content}</div> : content}
    </>
  );
}

/** Bereiche der Admin-Ansicht als Untertabs; das Unterziel steht in der Adresse (#admin/feedback …). */
type AdminSection = 'empires' | 'hostility' | 'reports' | 'feedback' | 'log' | 'seasons' | 'server';
const ADMIN_SECTIONS: readonly AdminSection[] = ['empires', 'hostility', 'reports', 'feedback', 'log', 'seasons', 'server'];
const SUB_OF_SECTION: Record<AdminSection, string | undefined> = {
  empires: undefined,
  hostility: HOSTILITY_SUB,
  reports: 'chat-reports',
  feedback: 'feedback',
  log: 'log',
  seasons: SEASONS_SUB,
  server: SERVER_SUB,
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
