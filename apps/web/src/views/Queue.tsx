import { useState } from 'react';
import { getOverviewPanelOptions, getQueueMode, getResearchQueueLevels, QUEUE_MODES, type QueueEntry } from '@quadrant-reign/game-core';
import { ORDER_ICONS } from '../components/EventIcon';
import { Icon } from '../components/Icon';
import { useQueueDrag } from '../components/QueueDrag';
import { QueueStepStatus, useQueuePlan } from '../components/QueuePanel';
import { ActionButton, ConfirmAction, Panel } from '../components/ui';
import { queuedOrderText } from '../game/text';
import type { GameApi } from '../game/useGame';
import { useI18n } from '../i18n/I18nContext';
import type { Navigate } from '../tabs';
import { QueueOverviewPanel } from './OverviewPanels';

/**
 * Reiter „Warteschlange“ (Phase 126): laufende Aufträge und die gemeinsame Warteschlange aller Arten in Startreihenfolge,
 * mit Verschieben (Ziehen am Griff, ↑ ↓, ganz nach oben), Entfernen, „Leeren“ und dem Schalter streng / erstes machbares.
 */
export function QueueView({ game }: { game: GameApi; navigate: Navigate }) {
  return (
    <div className="grid">
      <QueueOverviewPanel game={game} options={getOverviewPanelOptions(null, 'queue')} />
      <SharedQueuePanel game={game} />
    </div>
  );
}

function SharedQueuePanel({ game }: { game: GameApi }) {
  const i18n = useI18n();
  const { m, fmt } = i18n;
  const t = m.queue;
  const { playerId, self: e } = game.view;
  const entries = e.queue;
  const mode = getQueueMode(e);
  const plan = useQueuePlan(game);
  const researchIds = entries.filter((q) => q.kind === 'research').map((q) => q.id);
  const researchLevels = getResearchQueueLevels(e);
  const levelOf = (entry: QueueEntry) => (entry.kind === 'research' ? researchLevels[researchIds.indexOf(entry.id)] : undefined);
  const [confirming, setConfirming] = useState(false);
  const drag = useQueueDrag(entries.length, (entryId, index) => game.dispatch({ type: 'QUEUE_MOVE', empireId: playerId, entryId, direction: 'to', index }));
  const clearAll = () => {
    for (const entry of entries) game.dispatch({ type: 'QUEUE_REMOVE', empireId: playerId, entryId: entry.id });
    setConfirming(false);
  };

  return (
    <Panel
      title={t.sharedTitle}
      wide
      help="queues"
      forceOpen={confirming}
      aside={
        <span className="queue-aside">
          <span className="dim">{t.sharedFill(fmt(entries.length))}</span>
          {entries.length > 0 && !confirming && (
            <button type="button" className="danger" aria-label={t.clearLabel(t.sharedTitle)} onClick={() => setConfirming(true)}>
              {t.clear}
            </button>
          )}
        </span>
      }
    >
      <div className="filters queue-mode" role="group" aria-label={t.modeLabel}>
        {QUEUE_MODES.map((q) => (
          <button key={q} type="button" className={q === mode ? 'active' : undefined} aria-pressed={q === mode} onClick={() => game.dispatch({ type: 'SET_QUEUE_MODE', empireId: playerId, mode: q })}>
            {t.modes[q]}
          </button>
        ))}
      </div>
      <p className="dim small">{t.modeHints[mode]}</p>
      {confirming && entries.length > 0 && (
        <ConfirmAction
          message={t.sharedClearConfirm(fmt(entries.length), entries.length === 1)}
          confirmLabel={t.clearFinal}
          cancelLabel={t.cancel}
          onConfirm={clearAll}
          onClose={() => setConfirming(false)}
        />
      )}
      {entries.length === 0 ? (
        <p className="dim">{t.sharedEmpty}</p>
      ) : (
        <ol ref={drag.listRef} className="list queue shared-queue" aria-label={t.sharedTitle}>
          {entries.map((entry, i) => {
            const label = queuedOrderText(i18n, entry, levelOf(entry));
            return (
              <li key={entry.id} className={[i === 0 ? 'queue-head' : '', drag.itemClass(i) ?? ''].filter(Boolean).join(' ') || undefined}>
                <button {...drag.handleProps(entry.id, i, t.drag(label))}>⠿</button>
                <span className="queue-name">
                  <span className="queue-kind">
                    <Icon name={ORDER_ICONS[entry.kind]} /> <span className="dim">{t.kinds[entry.kind]}</span>
                  </span>
                  {label}
                  <QueueStepStatus i18n={i18n} step={plan.get(entry.id)} />
                </span>
                <span className="queue-buttons">
                  <ActionButton game={game} holdPosition={false} className="icon" label={t.top(label)} action={{ type: 'QUEUE_MOVE', empireId: playerId, entryId: entry.id, direction: 'top' }}>
                    ⤒
                  </ActionButton>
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
    </Panel>
  );
}
