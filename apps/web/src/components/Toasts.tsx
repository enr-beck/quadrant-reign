import type { PlayerView } from '@quadrant-reign/game-core';
import { notificationText } from '../game/notificationText';
import type { Toast } from '../game/useNotifications';
import { useI18n } from '../i18n/I18nContext';
import type { Navigate } from '../tabs';

/**
 * Kurze Hinweise zu neuen Ereignissen (0.57.1) unten rechts bzw. auf dem Smartphone unten über die ganze Breite.
 * Vorgelesen per aria-live; jeder Hinweis lässt sich schließen und führt zum passenden Bericht oder Chat.
 */
export function Toasts({ toasts, view, navigate, onDismiss }: { toasts: readonly Toast[]; view: PlayerView; navigate: Navigate; onDismiss: (id: number) => void }) {
  const i18n = useI18n();
  const t = i18n.m.notify;
  return (
    <div className="toasts" role="status" aria-live="polite" aria-label={t.regionLabel}>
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
