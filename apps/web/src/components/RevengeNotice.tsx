import { attackSub } from '../game/attackDraft';
import type { ExpiringRevenge } from '../game/revengeNotice';
import { empireName } from '../game/text';
import type { GameApi } from '../game/useGame';
import { useI18n } from '../i18n/I18nContext';
import type { Navigate } from '../tabs';
import { TickEta } from './TickEta';

/** Hinweis über dem offenen Reiter: Ein Racherecht läuft bald ab (Phase 105). Bleibt, bis der Spieler ihn ausblendet. */
export function RevengeNotice({ entries, game, navigate, onDismiss }: { entries: readonly ExpiringRevenge[]; game: GameApi; navigate: Navigate; onDismiss: () => void }) {
  const { m } = useI18n();
  const t = m.revengeNotice;
  return (
    <section className="panel wide revenge-notice" role="status" aria-labelledby="revenge-title">
      <header className="panel-head">
        <h2 id="revenge-title">{t.title}</h2>
      </header>
      <ul className="list revenge-list">
        {entries.map((r) => (
          <li key={r.targetId}>
            <span>
              {t.entry(empireName(game.view, r.targetId))} <TickEta game={game} ticks={r.ticksLeft} />
            </span>
            <button type="button" onClick={() => navigate('galaxy', attackSub(r.targetId))}>
              {t.attack}
            </button>
          </li>
        ))}
      </ul>
      <p className="dim small">{t.hint}</p>
      <div className="away-actions">
        <button type="button" onClick={onDismiss}>
          {t.dismiss}
        </button>
      </div>
    </section>
  );
}
