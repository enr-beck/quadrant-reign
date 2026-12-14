import { useState } from 'react';
import {
  getQueueMode,
  getQueueTimes,
  getResearchQueueLevels,
  planQueue,
  QUEUE_MAX_ENTRIES,
  queuedOrderAction,
  queueOf,
  type QueueKind,
  type QueueStep,
} from '@quadrant-reign/game-core';
import { finishEstimate } from '../game/progress';
import { queuedOrderText, reasonText } from '../game/text';
import type { GameApi } from '../game/useGame';
import type { I18n } from '../i18n/i18n';
import { useI18n } from '../i18n/I18nContext';
import { useQueueDrag } from './QueueDrag';
import { ActionButton, ConfirmAction, Panel } from './ui';

/** Vorschau des nächsten Abarbeitens (Phase 126, planQueue) für die ganze Warteschlange; Prüfung wie beim direkten Auftrag. */
export function useQueuePlan(game: GameApi): Map<number, QueueStep> {
  const { playerId, self: e } = game.view;
  const steps = planQueue(e.queue, getQueueMode(e), (entry) => game.check(queuedOrderAction(playerId, entry)));
  return new Map(steps.map((step) => [step.entry.id, step]));
}

/** Status eines Eintrags als Text mit Ton (Grund rot, sonst gedimmt). */
export function QueueStepStatus({ i18n, step }: { i18n: I18n; step: QueueStep | undefined }) {
  const t = i18n.m.queue;
  if (!step) return null;
  switch (step.step) {
    case 'start':
      return <span className="dim queue-status">{t.next}</span>;
    case 'blocked':
      return <span className="dim queue-status">{t.blocked}</span>;
    case 'waiting':
      return <span className="reason queue-status">{t.waiting(reasonText(i18n, { ok: false, reason: step.reason }))}</span>;
    case 'drop':
      return <span className="reason queue-status">{t.drop(reasonText(i18n, { ok: false, reason: step.reason }))}</span>;
  }
}

/**
 * Die Einträge einer Art aus der gemeinsamen Warteschlange (Phase 126) mit Verschieben (am nächsten Eintrag derselben Art
 * vorbei) und Entfernen. Je Eintrag steht, was beim nächsten Tick passiert (useQueuePlan).
 * Mit `hideEmpty` erscheint eine leere Warteschlange gar nicht. „Leeren“ entfernt nach einer Rückfrage alle Einträge
 * (je Eintrag ein QUEUE_REMOVE; höchstens QUEUE_MAX_ENTRIES Aktionen, online unter dem Nachrichtenlimit).
 * Die Rückfrage öffnet ein eingeklapptes Panel vorübergehend, damit sie sichtbar ist.
 */
export function QueuePanel({ game, kind, hideEmpty = false }: { game: GameApi; kind: QueueKind; hideEmpty?: boolean }) {
  const i18n = useI18n();
  const { m, fmt, fmtTime } = i18n;
  const t = m.queue;
  const { playerId, self: e } = game.view;
  const entries = queueOf(e, kind);
  const plan = useQueuePlan(game);
  const levels = kind === 'research' ? getResearchQueueLevels(e) : [];
  // Dauer je Eintrag und frühestes Ende (Forschung 0.90.3, übrige Arten 0.97.1), online auch als Uhrzeit
  const times = getQueueTimes(e, kind);
  const online = game.online;
  const title = t.titles[kind];
  const [confirming, setConfirming] = useState(false);
  // Ziehen nur unter den Einträgen dieser Art (sameKind), die übrigen Arten bleiben stehen
  const drag = useQueueDrag(entries.length, (entryId, index) =>
    game.dispatch({ type: 'QUEUE_MOVE', empireId: playerId, entryId, direction: 'to', index, sameKind: true }),
  );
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
      summary={entries.length > 0 ? t.summary(fmt(entries.length), queuedOrderText(i18n, entries[0]!, levels[0])) : undefined}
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
        <ol ref={drag.listRef} className="list queue" aria-label={title}>
          {entries.map((entry, i) => {
            const label = queuedOrderText(i18n, entry, levels[i]);
            return (
              <li key={entry.id} className={[i === 0 ? 'queue-head' : '', drag.itemClass(i) ?? ''].filter(Boolean).join(' ') || undefined}>
                <button {...drag.handleProps(entry.id, i, t.drag(label))}>⠿</button>
                <span className="queue-name">
                  {label}
                  <QueueStepStatus i18n={i18n} step={plan.get(entry.id)} />
                  {times[i] && queueTime(times[i])}
                </span>
                <span className="queue-buttons">
                  <ActionButton game={game} holdPosition={false} className="icon" label={t.up(label)} action={{ type: 'QUEUE_MOVE', empireId: playerId, entryId: entry.id, direction: 'up', sameKind: true }}>
                    ↑
                  </ActionButton>
                  <ActionButton game={game} holdPosition={false} className="icon" label={t.down(label)} action={{ type: 'QUEUE_MOVE', empireId: playerId, entryId: entry.id, direction: 'down', sameKind: true }}>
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
