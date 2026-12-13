import { useState } from 'react';
import { getResearchQueueLevels, getResearchQueueTimes, QUEUE_MAX_ENTRIES, queuedOrderAction, type QueueKind } from '@quadrant-reign/game-core';
import { finishEstimate } from '../game/progress';
import { queuedOrderText, reasonText } from '../game/text';
import type { GameApi } from '../game/useGame';
import { useI18n } from '../i18n/I18nContext';
import { ActionButton, ConfirmAction, Panel } from './ui';

/**
 * Eine Warteschlange: Einträge in Startreihenfolge mit Verschieben und Entfernen.
 * Beim ersten Eintrag steht, worauf er wartet (gleiche Prüfung wie beim direkten Auftrag).
 * Mit `hideEmpty` erscheint eine leere Warteschlange gar nicht. „Leeren“ entfernt nach einer Rückfrage alle Einträge
 * (je Eintrag ein QUEUE_REMOVE; höchstens QUEUE_MAX_ENTRIES Aktionen, online unter dem Nachrichtenlimit).
 * Die Rückfrage öffnet ein eingeklapptes Panel vorübergehend, damit sie sichtbar ist.
 */
export function QueuePanel({ game, kind, hideEmpty = false }: { game: GameApi; kind: QueueKind; hideEmpty?: boolean }) {
  const i18n = useI18n();
  const { m, fmt, fmtTime } = i18n;
  const t = m.queue;
  const { playerId, self: e } = game.view;
  const entries = e.queues[kind];
  const levels = kind === 'research' ? getResearchQueueLevels(e) : [];
  // Forschung (0.90.3): Dauer je Stufe und frühestes Ende, online auch als Uhrzeit
  const times = kind === 'research' ? getResearchQueueTimes(e) : [];
  const online = game.online;
  const title = t.titles[kind];
  const [confirming, setConfirming] = useState(false);
  if (hideEmpty && entries.length === 0) return null;
  const clearAll = () => {
    for (const entry of entries) game.dispatch({ type: 'QUEUE_REMOVE', empireId: playerId, entryId: entry.id });
    setConfirming(false);
  };

  return (
    <Panel
      title={title}
      help="queues"
      collapseId={`queue-${kind}`}
      forceOpen={confirming}
      aside={
        <span className="queue-aside">
          <span className="dim">{t.fill(fmt(entries.length), fmt(QUEUE_MAX_ENTRIES))}</span>
          {entries.length > 0 && !confirming && (
            <button type="button" className="danger" aria-label={t.clearLabel(title)} onClick={() => setConfirming(true)}>
              {t.clear}
            </button>
          )}
        </span>
      }
    >
      {confirming && entries.length > 0 && (
        <ConfirmAction
          message={t.clearConfirm(fmt(entries.length), entries.length === 1)}
          confirmLabel={t.clearFinal}
          cancelLabel={t.cancel}
          onConfirm={clearAll}
          onClose={() => setConfirming(false)}
        />
      )}
      {entries.length === 0 ? (
        <p className="dim">{t.empty}</p>
      ) : (
        <ol className="list queue" aria-label={title}>
          {entries.map((entry, i) => {
            const label = queuedOrderText(i18n, entry, levels[i]);
            const head = i === 0 ? game.check(queuedOrderAction(playerId, entry)) : null;
            return (
              <li key={entry.id} className={i === 0 ? 'queue-head' : undefined}>
                <span className="queue-name">
                  {label}
                  {head ? (
                    <span className={head.ok ? 'dim queue-status' : 'reason queue-status'}>{head.ok ? t.next : t.waiting(reasonText(i18n, head))}</span>
                  ) : (
                    <span className="dim queue-status">{t.afterPrevious}</span>
                  )}
                  {times[i] && queueTime(times[i])}
                </span>
                <span className="queue-buttons">
                  <ActionButton game={game} holdPosition={false} className="icon" label={t.up(label)} action={{ type: 'QUEUE_MOVE', empireId: playerId, entryId: entry.id, direction: 'up' }}>
                    ↑
                  </ActionButton>
                  <ActionButton game={game} holdPosition={false} className="icon" label={t.down(label)} action={{ type: 'QUEUE_MOVE', empireId: playerId, entryId: entry.id, direction: 'down' }}>
                    ↓
                  </ActionButton>
                  <ActionButton game={game} holdPosition={false} className="icon danger" label={t.remove(label)} action={{ type: 'QUEUE_REMOVE', empireId: playerId, entryId: entry.id }}>
                    ✕
                  </ActionButton>
                </span>
              </li>
            );
          })}
        </ol>
      )}
      {kind !== 'annex' && <p className="dim small">{t.note}</p>}
    </Panel>
  );

  function queueTime(time: { duration: number; finishIn: number }) {
    const eta = online ? finishEstimate(time.finishIn, online.nextTickAt, online.tickIntervalMs) : null;
    return (
      <span className="dim queue-time">
        {t.duration(fmt(time.duration))} · {t.finishIn(fmt(time.finishIn))}
        {eta !== null && <> · {t.finishAt(fmtTime(eta))}</>}
      </span>
    );
  }
}
