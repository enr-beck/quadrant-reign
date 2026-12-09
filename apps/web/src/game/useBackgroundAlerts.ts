/**
 * Hinweise, während das Fenster im Hintergrund ist (0.60.3): System-Benachrichtigungen für die eingestellten Arten
 * und ein Zähler auf dem App-Symbol (ungelesener Chat plus verpasste Meldungen). Wer zurückkehrt, sieht die Meldungen
 * im Spiel; der Zähler für Verpasstes fällt dann weg.
 */
import type { PlayerView } from '@quadrant-reign/game-core';
import { useCallback, useEffect, useRef, useState } from 'react';
import type { I18n } from '../i18n/i18n';
import { routeHash } from '../route';
import { notificationPermission, setAppBadge, showSystemNotification } from '../systemNotify';
import { notificationText } from './notificationText';
import { countNotifications, systemGroups, type NotificationGroup, type NotificationSettings } from './notifications';

const isHidden = () => typeof document !== 'undefined' && document.visibilityState === 'hidden';

export function useBackgroundAlerts(i18n: I18n, settings: NotificationSettings, chatUnread: number) {
  const [missed, setMissed] = useState(0);
  const ref = useRef({ i18n, settings });
  ref.current = { i18n, settings };

  useEffect(() => {
    const onVisible = () => {
      if (!isHidden()) setMissed(0);
    };
    document.addEventListener('visibilitychange', onVisible);
    return () => document.removeEventListener('visibilitychange', onVisible);
  }, []);

  useEffect(() => setAppBadge(chatUnread + missed), [chatUnread, missed]);
  // Partie verlassen bzw. Seite zu: keine alte Zahl auf dem Symbol stehen lassen
  useEffect(() => () => setAppBadge(0), []);

  const onBatch = useCallback((groups: NotificationGroup[], view: PlayerView) => {
    if (!isHidden()) return;
    const { i18n: current, settings: s } = ref.current;
    // Direktnachrichten zählt schon der ungelesene Chat
    setMissed((n) => n + countNotifications(groups.filter((g) => g.kind !== 'messages')));
    if (notificationPermission() !== 'granted') return;
    for (const group of systemGroups(groups, s)) {
      const { title, body, target } = notificationText(current, view, group);
      void showSystemNotification({ title, body, hash: target ? routeHash(target.tab, target.sub) : '', tag: `quadrant-reign-${group.kind}` });
    }
  }, []);

  return { onBatch };
}
