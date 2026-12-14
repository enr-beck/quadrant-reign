import { useState } from 'react';
import { getCancelRunningRefund, type PlayerAction } from '@quadrant-reign/game-core';
import { finishEstimate, sortWork, workDone, type WorkItem } from '../game/progress';
import { reasonText } from '../game/text';
import type { GameApi } from '../game/useGame';
import type { I18n } from '../i18n/i18n';
import { useI18n } from '../i18n/I18nContext';
import { ConfirmAction, Meter } from './ui';

/** Kurzfassung laufender Aufträge für ein eingeklapptes Panel (0.97.1): Anzahl und kürzeste Restdauer. */
export function workSummary(i18n: I18n, items: readonly { ticksLeft: number }[]): string {
  if (items.length === 0) return i18n.m.inProgress.summaryNone;
  return i18n.m.inProgress.summary(i18n.fmt(items.length), i18n.fmt(Math.min(...items.map((item) => item.ticksLeft))));
}

/**
 * Liste laufender Aufträge mit Restdauer und Fortschritt.
 * Online zusätzlich die voraussichtliche Uhrzeit der Fertigstellung.
 * Aufträge mit `cancel` lassen sich nach Rückfrage abbrechen (Phase 111).
 */
export function InProgress({ game, items, empty }: { game: GameApi; items: readonly WorkItem[]; empty: string }) {
  const i18n = useI18n();
  const { m, fmt, fmtTime } = i18n;
  const t = m.inProgress;
  const [confirming, setConfirming] = useState<string | null>(null);
  if (items.length === 0) return <p className="dim">{empty}</p>;
  const online = game.online;
  const { playerId, self } = game.view;
  return (
    <ul className="list in-progress">
      {sortWork(items).map((item) => {
        const eta = online ? finishEstimate(item.ticksLeft, online.nextTickAt, online.tickIntervalMs) : null;
        const action = item.cancel ? ({ type: 'CANCEL_RUNNING', empireId: playerId, ...item.cancel } as const) : null;
        const check = action ? game.check(action) : null;
        return (
          <li key={item.key}>
            <span className="in-progress-name">{item.label}</span>{' '}
            <span className="in-progress-time">
              {m.common.ticksLeft(fmt(item.ticksLeft))}
              {eta !== null && <span className="dim"> · {t.finishAt(fmtTime(eta))}</span>}
            </span>{" "}
            {action && confirming !== item.key && (
              <span className="action in-progress-cancel">
                <button
                  type="button"
                  className="danger"
                  aria-label={t.cancelLabel(item.label)}
                  disabled={!check!.ok}
                  title={reasonText(i18n, check!) || undefined}
                  onClick={() => setConfirming(item.key)}
                >
                  {t.cancel}
                </button>
              </span>
            )}
            <Meter value={workDone(item)} max={item.totalTicks} label={t.progress(item.label)} />
            {action && confirming === item.key && (
              <CancelConfirm game={game} action={action} label={item.label} refund={getCancelRunningRefund(self, action.order)} onClose={() => setConfirming(null)} />
            )}
          </li>
        );
      })}
    </ul>
  );
}

function CancelConfirm({
  game,
  action,
  label,
  refund,
  onClose,
}: {
  game: GameApi;
  action: PlayerAction;
  label: string;
  refund: { credits: number; titanium: number };
  onClose: () => void;
}) {
  const { m, fmt } = useI18n();
  const t = m.inProgress;
  const hasRefund = refund.credits > 0 || refund.titanium > 0;
  return (
    <ConfirmAction
      game={game}
      action={action}
      message={hasRefund ? t.cancelConfirmRefund(label, fmt(refund.credits), fmt(refund.titanium)) : t.cancelConfirm(label)}
      confirmLabel={t.cancelFinal}
      cancelLabel={t.keep}
      onClose={onClose}
    />
  );
}
