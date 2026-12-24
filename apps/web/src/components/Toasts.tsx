import { useEffect } from 'react';
import type { PlayerView } from '@quadrant-reign/game-core';
import type { EarnedTier } from '../game/achievements';
import { notificationText } from '../game/notificationText';
import { codeText } from '../game/text';
import type { Toast } from '../game/useNotifications';
import { useI18n } from '../i18n/I18nContext';
import type { Navigate } from '../tabs';
import { AchievementToast } from './AchievementToast';

/** So lange bleibt ein Hinweis auf eine abgelehnte Aktion stehen. */
const NOTICE_TOAST_MS = 8_000;

/** Online abgelehnte Aktion oder Fehler des Servers im Spiel (0.98.0, Feedback #30) */
export type NoticeToast = { code: string; seq: number; onDismiss: () => void };

/**
 * Kurze Hinweise zu neuen Ereignissen (0.57.1) unten rechts bzw. auf dem Smartphone unten über die ganze Breite.
 * Vorgelesen per aria-live; jeder Hinweis lässt sich schließen und führt zum passenden Bericht oder Chat.
 */
export function Toasts({
  toasts,
  view,
  navigate,
  onDismiss,
  notice,
  achievements = null,
}: {
  toasts: readonly Toast[];
  view: PlayerView;
  navigate: Navigate;
  onDismiss: (id: number) => void;
  notice?: NoticeToast | null;
  /** neu erreichte Achievements (Phase 170) */
  achievements?: readonly EarnedTier[] | null;
}) {
  const i18n = useI18n();
  const t = i18n.m.notify;
  return (
    <div className="toasts" role="status" aria-live="polite" aria-label={t.regionLabel}>
      {notice && <RejectedToast key={notice.seq} notice={notice} />}
      <AchievementToast fresh={achievements} navigate={navigate} />
      {toasts.map((toast) => {
        const { title, body, target } = notificationText(i18n, view, toast);
        return (
          <div key={toast.id} className={`toast ${toast.tone}`}>
            <span className="toast-text">
              <strong>{title}</strong> {body}
            </span>
            <span className="toast-actions">
              {target && (
                <button
                  type="button"
                  onClick={() => {
                    onDismiss(toast.id);
                    navigate(target.tab, target.sub);
                  }}
                >
                  {target.tab === 'chat' ? t.openChat : t.openReport}
                </button>
              )}
              <button type="button" className="icon" aria-label={t.dismiss} title={t.dismiss} onClick={() => onDismiss(toast.id)}>
                ✕
              </button>
            </span>
          </div>
        );
      })}
    </div>
  );
}

/** Hinweis, dass der Server eine Aktion nicht ausgeführt hat; schließt sich nach einer Weile selbst. */
function RejectedToast({ notice }: { notice: NoticeToast }) {
  const i18n = useI18n();
  const t = i18n.m.notify;
  const { onDismiss } = notice;
  useEffect(() => {
    const handle = window.setTimeout(onDismiss, NOTICE_TOAST_MS);
    return () => window.clearTimeout(handle);
  }, [onDismiss]);
  return (
    <div className="toast alert" role="alert" data-testid="rejected-toast">
      <span className="toast-text">
        <strong>{t.rejected}</strong> {codeText(i18n, notice.code)}
      </span>
      <span className="toast-actions">
        <button type="button" className="icon" aria-label={t.dismiss} title={t.dismiss} onClick={onDismiss}>
          ✕
        </button>
      </span>
    </div>
  );
}
