/**
 * Text eines Hinweises (0.57.1, ausgelagert in 0.60.3): derselbe Wortlaut im Toast und in der System-Benachrichtigung,
 * dazu das Ziel beim Antippen (Bericht oder Chat).
 */
import type { PlayerView } from '@quadrant-reign/game-core';
import type { I18n } from '../i18n/i18n';
import type { TabId } from '../tabs';
import type { NotificationGroup } from './notifications';
import { describeEvent, hasReportDetails } from './text';

/** Länge, ab der eine Direktnachricht im Hinweis gekürzt wird */
const MESSAGE_PREVIEW = 80;

export interface NotificationTarget {
  tab: TabId;
  sub?: string;
}

export interface NotificationText {
  /** Art der Meldung, z. B. „Angriff auf dich“ */
  title: string;
  body: string;
  /** Wohin Antippen führt; null = kein eigenes Ziel */
  target: NotificationTarget | null;
}

export function notificationText(i18n: I18n, view: PlayerView, group: NotificationGroup): NotificationText {
  const { m, fmt } = i18n;
  const t = m.notify;
  const { event, message } = group;
  if (message) {
    const preview = message.text.length > MESSAGE_PREVIEW ? `${message.text.slice(0, MESSAGE_PREVIEW)}…` : message.text;
    const body = group.count > 1 ? t.messages(fmt(group.count), message.name, preview) : t.message(message.name, preview);
    return { title: t.kinds[group.kind], body, target: { tab: 'chat', sub: message.channel } };
  }
  const latest = event ? describeEvent(i18n, view, event) : '';
  const body = group.count > 1 ? t.many(fmt(group.count), t.kinds[group.kind], latest) : latest;
  const target = event && hasReportDetails(event) ? { tab: 'reports' as const, sub: String(event.id) } : null;
  return { title: t.kinds[group.kind], body, target };
}
