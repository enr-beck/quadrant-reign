import type { PlayerView } from '@quadrant-reign/game-core';
import type { Toast } from '../game/useNotifications';
import { describeEvent, hasReportDetails } from '../game/text';
import { useI18n } from '../i18n/I18nContext';
import type { Navigate } from '../tabs';

/** Länge, ab der eine Direktnachricht im Hinweis gekürzt wird */
const MESSAGE_PREVIEW = 80;

/**
 * Kurze Hinweise zu neuen Ereignissen (0.57.1) unten rechts bzw. auf dem Smartphone unten über die ganze Breite.
 * Vorgelesen per aria-live; jeder Hinweis lässt sich schließen und führt zum passenden Bericht oder Chat.
 */
export function Toasts({ toasts, view, navigate, onDismiss }: { toasts: readonly Toast[]; view: PlayerView; navigate: Navigate; onDismiss: (id: number) => void }) {
  const i18n = useI18n();
  const { m, fmt } = i18n;
  const t = m.notify;
  return (
    <div className="toasts" role="status" aria-live="polite" aria-label={t.regionLabel}>
      {toasts.map((toast) => {
        const { event, message } = toast;
        let text: string;
        if (message) {
          const preview = message.text.length > MESSAGE_PREVIEW ? `${message.text.slice(0, MESSAGE_PREVIEW)}…` : message.text;
          text = toast.count > 1 ? t.messages(fmt(toast.count), message.name, preview) : t.message(message.name, preview);
        } else {
          const latest = event ? describeEvent(i18n, view, event) : '';
          text = toast.count > 1 ? t.many(fmt(toast.count), t.kinds[toast.kind], latest) : latest;
        }
        const open = message
          ? () => navigate('chat')
          : event && hasReportDetails(event)
            ? () => navigate('reports', String(event.id))
            : null;
        return (
          <div key={toast.id} className={`toast ${toast.tone}`}>
            <span className="toast-text">
              <strong>{t.kinds[toast.kind]}</strong> {text}
            </span>
            <span className="toast-actions">
              {open && (
                <button
                  type="button"
                  onClick={() => {
                    onDismiss(toast.id);
                    open();
                  }}
                >
                  {message ? t.openChat : t.openReport}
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
