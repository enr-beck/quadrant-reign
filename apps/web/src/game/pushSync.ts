/**
 * Abgleich des Web-Push-Abos mit dem Server (Phase 158): Ist Push auf diesem Gerät an, legt der Client nach jeder
 * Verbindung bzw. Änderung der Auswahl oder Sprache das Abo an und schickt die Texte der gewählten Arten; ist Push aus,
 * löscht er ein bestehendes Abo. Der Stand ist für die Einstellungen über `usePushSyncStatus` lesbar.
 */
import { useEffect, useRef, useSyncExternalStore } from 'react';
import { PUSH_KINDS, type PushKind, type PushTexts } from '@quadrant-reign/game-core';
import type { Messages } from '../i18n/de';
import { ensurePushSubscription, pushSupport, removePushSubscription } from '../push';
import { notificationPermission } from '../systemNotify';
import type { TabId } from '../tabs';
import { useFailedRequest } from './failedRequest';
import type { NotificationSettings } from './notifications';
import type { OnlineInfo } from './useGame';

/** Sprungziel beim Antippen je Art */
export const PUSH_TARGETS: Record<PushKind, TabId> = {
  attacked: 'reports',
  combat: 'reports',
  espionage: 'reports',
  construction: 'queue',
  missions: 'overview',
  market: 'market',
  messages: 'chat',
};

/** Texte der gewählten Arten in der Sprache des Geräts (Titel = Name der Art, Text mit `{name}` bei Direktnachrichten). */
export function pushTexts(m: Pick<Messages, 'notify'>, settings: NotificationSettings): PushTexts {
  const result: PushTexts = {};
  for (const kind of PUSH_KINDS) {
    if (settings.kinds[kind].push) result[kind] = { title: m.notify.kinds[kind], body: m.notify.pushBodies[kind], hash: `#${PUSH_TARGETS[kind]}` };
  }
  return result;
}

/** idle = nichts zu tun (aus, offline, ohne Konto); pending = Abo wird angelegt; active = Server hat es gespeichert. */
export type PushSyncStatus = 'idle' | 'pending' | 'active' | 'error';

let status: PushSyncStatus = 'idle';
const listeners = new Set<() => void>();

function setStatus(next: PushSyncStatus): void {
  if (status === next) return;
  status = next;
  listeners.forEach((fn) => fn());
}

export function usePushSyncStatus(): PushSyncStatus {
  return useSyncExternalStore(
    (fn) => {
      listeners.add(fn);
      return () => listeners.delete(fn);
    },
    () => status,
    () => status,
  );
}

export function usePushSync(online: OnlineInfo | null, settings: NotificationSettings, m: Pick<Messages, 'notify'>): void {
  const api = online?.push ?? null;
  const apiRef = useRef(api);
  apiRef.current = api;
  const connected = online?.connected === true;
  const key = api?.key ?? null;
  const texts = pushTexts(m, settings);
  const textsKey = JSON.stringify(texts);
  const textsRef = useRef(texts);
  textsRef.current = texts;
  const requestRef = useRef<number | null>(null);

  useEffect(() => {
    if (!key || !connected) {
      setStatus('idle');
      return;
    }
    let cancelled = false;
    if (!settings.push) {
      setStatus('idle');
      // Push wurde hier ausgeschaltet: Abo beim Push-Dienst und auf dem Server löschen
      if (pushSupport() === 'supported') {
        void removePushSubscription().then((endpoint) => {
          if (endpoint && !cancelled) apiRef.current?.unsubscribe(endpoint);
        });
      }
      return;
    }
    if (pushSupport() !== 'supported' || notificationPermission() !== 'granted') {
      setStatus('idle');
      return;
    }
    setStatus('pending');
    ensurePushSubscription(key)
      .then((data) => {
        if (cancelled) return;
        const id = data ? (apiRef.current?.subscribe(data, textsRef.current) ?? null) : null;
        requestRef.current = id;
        if (id === null) setStatus('error');
      })
      .catch(() => {
        if (!cancelled) setStatus('error');
      });
    return () => {
      cancelled = true;
    };
  }, [key, connected, settings.push, textsKey]);

  useFailedRequest((failed) => {
    if (failed.requestId === requestRef.current) setStatus('error');
  });
  const result = api?.lastResult ?? null;
  useEffect(() => {
    if (result && result.requestId === requestRef.current) setStatus(result.result.ok ? 'active' : 'error');
  }, [result]);
}
