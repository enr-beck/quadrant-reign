import { useState } from 'react';
import { getRecallTicks, type Fleet } from '@quadrant-reign/game-core';
import { finishEstimate } from '../game/progress';
import { empireName, reasonText, shipListByKind } from '../game/text';
import type { GameApi } from '../game/useGame';
import { useI18n } from '../i18n/I18nContext';
import { ConfirmAction } from './ui';

/**
 * Eigene Flotten unterwegs: Ziel, Hin- oder Rückflug, Restdauer und Schiffe.
 * Online zusätzlich die voraussichtliche Uhrzeit von Ankunft bzw. Rückkehr.
 * Flotten auf dem Hinflug lassen sich nach Rückfrage zurückrufen (Phase 119).
 */
export function FleetMovements({ game, fleets: shown }: { game: GameApi; fleets?: readonly Fleet[] }) {
  const i18n = useI18n();
  const { m, fmt, fmtTime } = i18n;
  const t = m.overview;
  const { view } = game;
  // Kommandozentrale (Phase 123): gefilterte und sortierte Liste nach den Einstellungen des Panels
  const fleets = shown ?? view.self.fleets;
  const online = game.online;
  const [confirming, setConfirming] = useState<number | null>(null);
  return (
    <ul className="list fleet-movements">
      {fleets.map((f) => {
        const eta = online ? finishEstimate(f.ticksLeft, online.nextTickAt, online.tickIntervalMs) : null;
        const recall = { type: 'RECALL_FLEET', empireId: view.playerId, fleetId: f.id } as const;
        const check = f.phase === 'outbound' ? game.check(recall) : null;
        return (
          <li key={f.id} data-testid={`fleet-${f.id}`}>
            #{f.id} {f.phase === 'outbound' ? '→' : '←'} {empireName(view, f.targetId)}{' '}
            {f.mission && <span className="tag">{t.spyMission(m.missions[f.mission])}</span>}{' '}
            <span className="dim">
              {f.phase === 'outbound' ? t.arrival(fmt(f.ticksLeft)) : t.returning(fmt(f.ticksLeft))}
              {eta !== null && ` (${t.around(fmtTime(eta))})`} · {shipListByKind(i18n, f.ships)}
            </span>{' '}
            {check && confirming !== f.id && (
              <span className="action">
                <button
                  type="button"
                  aria-label={t.recallLabel(String(f.id))}
                  disabled={!check.ok}
                  title={reasonText(i18n, check) || undefined}
                  onClick={() => setConfirming(f.id)}
                >
                  {t.recall}
                </button>
              </span>
            )}
            {check && confirming === f.id && <RecallConfirm game={game} fleet={f} action={recall} onClose={() => setConfirming(null)} />}
          </li>
        );
      })}
      {fleets.length === 0 && <li className="dim">{t.noFleets}</li>}
    </ul>
  );
}

/** Rückfrage vor dem Rückruf: Rückflugdauer und Hinweis, dass die Folgen des Starts bleiben. */
function RecallConfirm({
  game,
  fleet,
  action,
  onClose,
}: {
  game: GameApi;
  fleet: Fleet;
  action: { type: 'RECALL_FLEET'; empireId: string; fleetId: number };
  onClose: () => void;
}) {
  const { m, fmt } = useI18n();
  const t = m.overview;
  return (
    <ConfirmAction
      inline
      game={game}
      action={action}
      message={t.recallConfirm(String(fleet.id), fmt(getRecallTicks(game.view.self, fleet)))}
      confirmLabel={t.recallFinal}
      cancelLabel={t.recallCancel}
      onClose={onClose}
    />
  );
}
