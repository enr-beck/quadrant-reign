import { useState } from 'react';
import { getLateJoinHint, type LateJoinStep } from '@quadrant-reign/game-core';
import { awayGameKey } from '../game/away';
import { loadDismissedMarks, saveDismissedMarks } from '../game/dismissedMarks';
import { browserStorage, type GameApi } from '../game/useGame';
import { useI18n } from '../i18n/I18nContext';
import type { Navigate, TabId } from '../tabs';

const DISMISSED_KEY = 'quadrant-reign.late-join-dismissed';
const MARK = 'late-join';
const STEP_TAB: Record<LateJoinStep, TabId> = { build: 'quadrants', research: 'research', ships: 'shipyard' };

/**
 * Hinweis für Späteinsteiger in der Kommandozentrale (0.107.0): Startkapital liegt ungenutzt. Wann er erscheint und welche
 * Schritte passen, entscheidet game-core; hier steht nur, ob der Spieler ihn in dieser Partie ausgeblendet hat.
 */
export function LateJoinHint({ game, navigate }: { game: GameApi; navigate: Navigate }) {
  const { m, fmt } = useI18n();
  const t = m.overview.lateJoin;
  const { view } = game;
  const key = awayGameKey(game.online, view.playerId);
  const [dismissed, setDismissed] = useState(() => {
    const storage = browserStorage();
    return storage !== null && loadDismissedMarks(storage, DISMISSED_KEY, key).includes(MARK);
  });
  const hint = dismissed ? null : getLateJoinHint(view.self, view.tick);
  if (!hint) return null;
  const dismiss = () => {
    const storage = browserStorage();
    if (storage) saveDismissedMarks(storage, DISMISSED_KEY, key, [MARK]);
    setDismissed(true);
  };
  return (
    <section className="panel wide late-join-hint" aria-labelledby="late-join-title">
      <header className="panel-head">
        <h2 id="late-join-title">{t.title}</h2>
      </header>
      <p>
        {t.text(fmt(hint.credits))} {hint.protectionTicksLeft > 0 ? t.protection(fmt(hint.protectionTicksLeft)) : t.unprotected}
      </p>
      <div className="away-actions">
        {hint.steps.map((step) => (
          <button key={step} type="button" className="primary" onClick={() => navigate(STEP_TAB[step])}>
            {t.steps[step]}
          </button>
        ))}
        <button type="button" onClick={dismiss}>
          {t.dismiss}
        </button>
      </div>
    </section>
  );
}
