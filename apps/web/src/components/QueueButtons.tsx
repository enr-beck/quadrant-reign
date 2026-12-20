import type { GameApi } from '../game/useGame';
import { useI18n } from '../i18n/I18nContext';
import { ActionButton } from './ui';

/**
 * Knöpfe eines Warteschlangen-Eintrags: ganz nach oben, nach oben, nach unten, ganz nach unten, entfernen.
 * `count` = Einträge der angezeigten Liste; mit `sameKind` zählen und tauschen nur Einträge derselben Art.
 */
export function QueueButtons({ game, entryId, label, count, sameKind = false }: { game: GameApi; entryId: number; label: string; count: number; sameKind?: boolean }) {
  const t = useI18n().m.queue;
  const move = { type: 'QUEUE_MOVE', empireId: game.view.playerId, entryId, ...(sameKind ? { sameKind } : {}) } as const;
  return (
    <span className="queue-buttons">
      <ActionButton game={game} holdPosition={false} className="icon" label={t.top(label)} action={{ ...move, direction: 'top' }}>
        ⤒
      </ActionButton>
      <ActionButton game={game} holdPosition={false} className="icon" label={t.up(label)} action={{ ...move, direction: 'up' }}>
        ↑
      </ActionButton>
      <ActionButton game={game} holdPosition={false} className="icon" label={t.down(label)} action={{ ...move, direction: 'down' }}>
        ↓
      </ActionButton>
      <ActionButton game={game} holdPosition={false} className="icon" label={t.bottom(label)} action={{ ...move, direction: 'to', index: count - 1 }}>
        ⤓
      </ActionButton>
      <ActionButton game={game} holdPosition={false} className="icon danger" label={t.remove(label)} action={{ type: 'QUEUE_REMOVE', empireId: game.view.playerId, entryId }}>
        ✕
      </ActionButton>
    </span>
  );
}
