import { useState, type ReactNode } from 'react';
import { formatIntel, type GameEvent, type PlayerView } from '@quadrant-reign/game-core';
import { stashReconReport } from '../../game/reportStash';
import type { GameApi } from '../../game/useGame';
import { ActionButton } from '../../components/ui';
import { useI18n } from '../../i18n/I18nContext';
import { routeHash } from '../../route';

/**
 * Bericht als Text kopieren oder über das Teilen-Menü des Geräts schicken (Web Share API, nur wo der Browser sie anbietet).
 * Abbrechen des Teilen-Menüs ist kein Fehler; sonst erscheint der Text zum Selbstkopieren. Weitere Aktionen als children.
 */
export function ShareActions({ text, title, copiedNote, children }: { text: string; title: string; copiedNote: string; children?: ReactNode }) {
  const t = useI18n().m.reports;
  const [copy, setCopy] = useState<'idle' | 'done' | 'failed'>('idle');
  const copyText = () => {
    const clipboard = typeof navigator === 'undefined' ? undefined : navigator.clipboard;
    if (!clipboard) {
      setCopy('failed');
      return;
    }
    clipboard.writeText(text).then(
      () => setCopy('done'),
      () => setCopy('failed'),
    );
  };
  const share = typeof navigator !== 'undefined' && typeof navigator.share === 'function' ? navigator.share.bind(navigator) : undefined;
  const shareText = () => {
    share?.({ title, text }).catch((err: unknown) => {
      if (!(err instanceof DOMException && err.name === 'AbortError')) setCopy('failed');
    });
  };
  const multiline = text.includes('\n');
  return (
    <div className="report-actions">
      <button type="button" onClick={copyText}>
        {t.copy}
      </button>
      {share && (
        <button type="button" onClick={shareText}>
          {t.share}
        </button>
      )}
      {children}
      {copy === 'done' && (
        <p className="dim small" role="status">
          {copiedNote}
        </p>
      )}
      {copy === 'failed' && (
        <label className="copy-fallback">
          <span className="small">{t.copyFailed}</span>
          {multiline ? (
            <textarea readOnly aria-label={t.copyCode} value={text} rows={text.split('\n').length} onFocus={(e) => e.target.select()} />
          ) : (
            <input readOnly aria-label={t.copyCode} value={text} onFocus={(e) => e.target.select()} />
          )}
        </label>
      )}
    </div>
  );
}

/**
 * Aufklärungsbericht kopieren oder teilen (Austauschformat) und im Kampfrechner öffnen; eigene Berichte zusätzlich
 * mit der Allianz teilen (Phase 124, nur Berichte im Spielstand, nicht aus dem Archiv).
 */
export function ReconActions({
  view,
  event,
  archived,
  game,
}: {
  view: PlayerView;
  event: Extract<GameEvent, { type: 'SPY_REPORT' }>;
  archived: boolean;
  game?: GameApi;
}) {
  const t = useI18n().m.reports;
  const target = view.empires[event.report.targetId];
  if (!target || !event.report.intel) return null;
  const own = event.empireId === view.playerId;
  const inAlliance = view.alliances.some((a) => a.members.includes(view.playerId));
  const code = formatIntel({ ...event.report.intel, race: target.race, tick: event.tick, targetId: target.id });
  return (
    <ShareActions text={code} title={t.shareTitle(target.name)} copiedNote={t.copied}>
      <a
        className="button"
        href={routeHash('calculator', String(event.id))}
        // Archivierte Berichte stehen nicht mehr in den Ereignissen: dem Rechner direkt übergeben (Phase 66)
        onClick={archived ? () => stashReconReport({ eventId: event.id, tick: event.tick, targetId: target.id, snapshot: { ...event.report.intel!, race: target.race, tick: event.tick, targetId: target.id } }) : undefined}
      >
        {t.openCalculator}
      </a>
      {own && !event.shared && inAlliance && !archived && game && (
        <ActionButton game={game} action={{ type: 'ALLIANCE_SHARE_REPORT', empireId: view.playerId, eventId: event.id }}>
          {t.shareWithAlliance}
        </ActionButton>
      )}
      {own && event.shared && (
        <span className="dim small report-shared" data-testid="report-shared">
          {t.sharedWithAlliance}
        </span>
      )}
    </ShareActions>
  );
}
