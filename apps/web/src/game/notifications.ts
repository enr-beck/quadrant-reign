/**
 * Text- und Tonbenachrichtigungen (0.57.1): Welche Ereignisse der Spielersicht und welche Direktnachrichten einen
 * Hinweis auslösen, wie sie je Tick zusammengefasst werden und wie die Einstellungen gespeichert sind.
 * Nur Anzeige – ob ein Ereignis feindlich ist, entscheidet game-core (isIncomingHostile).
 */
import { isIncomingHostile, type ChatMessage, type ChatReactionId, type EmpireId, type GameEvent } from '@quadrant-reign/game-core';

export const NOTIFY_KINDS = ['attacked', 'combat', 'espionage', 'construction', 'missions', 'market', 'messages', 'reactions'] as const;
export type NotifyKind = (typeof NOTIFY_KINDS)[number];

/** Klang eines Hinweises: Gefahr, Erfolg oder neutral. */
export type NotifyTone = 'alert' | 'good' | 'info';

/**
 * Wählbare Klänge (0.63.2): die drei automatischen plus weitere Tonfolgen, alle per Web Audio erzeugt.
 * Reihenfolge = Reihenfolge im Auswahlfeld.
 */
export const NOTIFY_SOUNDS = ['alert', 'good', 'info', 'chime', 'ping', 'radar', 'fanfare', 'siren', 'bubble'] as const;
export type NotifySound = (typeof NOTIFY_SOUNDS)[number];

/** Ton einer Art: "auto" = Gefahr/Erfolg/neutral nach Ausgang des Ereignisses (Verhalten bis 0.63.1), sonst ein fester Klang. */
export type NotifyToneChoice = 'auto' | NotifySound;
export const NOTIFY_TONE_CHOICES: readonly NotifyToneChoice[] = ['auto', ...NOTIFY_SOUNDS];

export function isNotifyToneChoice(value: unknown): value is NotifyToneChoice {
  return typeof value === 'string' && (NOTIFY_TONE_CHOICES as readonly string[]).includes(value);
}

export interface NotifyChannel {
  text: boolean;
  sound: boolean;
  /** System-Benachrichtigung, solange das Fenster im Hintergrund ist (0.60.3; braucht die Erlaubnis des Browsers) */
  system: boolean;
  /** gewählter Klang (0.63.2); unbekannte gespeicherte Werte gelten als "auto" */
  tone: NotifyToneChoice;
}

export interface NotificationSettings {
  kinds: Record<NotifyKind, NotifyChannel>;
  /** 0 … 1 */
  volume: number;
  /** schaltet alle Töne ab, Texte bleiben */
  muted: boolean;
}

/**
 * Voreinstellung: Wichtiges als Text, Ton nur bei Angriffen und Direktnachrichten; Fertigmeldungen (jeden Tick) aus.
 * System-Benachrichtigungen bei Angriffen, eigenen Kämpfen und Direktnachrichten (wirken erst nach der Erlaubnis).
 */
export const DEFAULT_NOTIFICATIONS: NotificationSettings = {
  kinds: {
    attacked: { text: true, sound: true, system: true, tone: 'auto' },
    combat: { text: true, sound: false, system: true, tone: 'auto' },
    espionage: { text: true, sound: false, system: false, tone: 'auto' },
    construction: { text: false, sound: false, system: false, tone: 'auto' },
    missions: { text: true, sound: false, system: false, tone: 'auto' },
    market: { text: true, sound: false, system: false, tone: 'auto' },
    messages: { text: true, sound: true, system: true, tone: 'auto' },
    reactions: { text: true, sound: false, system: false, tone: 'auto' },
  },
  volume: 0.5,
  muted: false,
};

/** Liest gespeicherte Einstellungen; Fehlendes oder Ungültiges nimmt die Voreinstellung. */
export function parseNotificationSettings(raw: unknown): NotificationSettings {
  const obj = typeof raw === 'object' && raw !== null ? (raw as Record<string, unknown>) : {};
  const kindsRaw = typeof obj.kinds === 'object' && obj.kinds !== null ? (obj.kinds as Record<string, unknown>) : {};
  const kinds = {} as Record<NotifyKind, NotifyChannel>;
  for (const kind of NOTIFY_KINDS) {
    const def = DEFAULT_NOTIFICATIONS.kinds[kind];
    const own = Object.prototype.hasOwnProperty.call(kindsRaw, kind) ? kindsRaw[kind] : undefined;
    const c = typeof own === 'object' && own !== null ? (own as Record<string, unknown>) : {};
    kinds[kind] = {
      text: typeof c.text === 'boolean' ? c.text : def.text,
      sound: typeof c.sound === 'boolean' ? c.sound : def.sound,
      system: typeof c.system === 'boolean' ? c.system : def.system,
      tone: isNotifyToneChoice(c.tone) ? c.tone : def.tone,
    };
  }
  const volume = typeof obj.volume === 'number' && Number.isFinite(obj.volume) ? Math.min(1, Math.max(0, obj.volume)) : DEFAULT_NOTIFICATIONS.volume;
  return { kinds, volume, muted: typeof obj.muted === 'boolean' ? obj.muted : DEFAULT_NOTIFICATIONS.muted };
}

/** Art eines Ereignisses für die Benachrichtigung; null = nie melden (z. B. eigene Aufträge, Flottenstart). */
export function notifyKindOf(event: GameEvent): NotifyKind | null {
  // Phase 128: entdeckte Flotte im Anflug meldet sich wie ein Angriff
  if (isIncomingHostile(event) || event.type === 'THREAT_SPOTTED') return 'attacked';
  switch (event.type) {
    case 'COMBAT':
      return 'combat';
    case 'SPY_REPORT':
      return 'espionage';
    case 'BUILDING_COMPLETED':
    case 'BUILDING_UPGRADED':
    case 'SHIPS_COMPLETED':
    case 'RESEARCH_COMPLETED':
    case 'QUADRANTS_ARRIVED':
      return 'construction';
    case 'MISSION_COMPLETED':
    case 'MISSION_UNLOCKED':
      return 'missions';
    case 'MARKET_FILL':
    case 'MARKET_EXPIRED':
      return 'market';
    default:
      return null;
  }
}

/** Klang je Ereignis: Angriffe und verlorene Kämpfe warnen, Gewonnenes klingt freundlich. */
export function notifyToneOf(event: GameEvent): NotifyTone {
  if (event.type === 'COMBAT') return (event.role === 'attacker') === event.report.attackerWon ? 'good' : 'alert';
  if (event.type === 'SPY_INCIDENT') return event.success ? 'alert' : 'good';
  if (event.type === 'SPY_REPORT') return event.report.success ? 'good' : 'alert';
  if (event.type === 'MISSION_COMPLETED') return 'good';
  if (event.type === 'THREAT_SPOTTED') return 'alert';
  return 'info';
}

/** Ein Hinweis; mehrere Ereignisse derselben Art in einem Schwung werden zu einem zusammengefasst. */
export interface NotificationGroup {
  kind: NotifyKind;
  tone: NotifyTone;
  /** neuestes Ereignis der Art (für Text und Link); bei Direktnachrichten die neueste Nachricht */
  event?: GameEvent;
  message?: ChatMessage;
  /** bei Reaktionen auf eigene Nachrichten (Phase 118) die neueste */
  reaction?: ChatReactionNotice;
  count: number;
}

/** Ein anderes Imperium hat auf eine eigene Nachricht reagiert (Phase 118). */
export interface ChatReactionNotice {
  message: ChatMessage;
  emoji: ChatReactionId;
  empireId: EmpireId;
  name: string;
}

/** Bekannte Reaktionen anderer je eigener Nachricht (Schlüssel `imperium|emoji`); auch eigene Nachrichten ohne Reaktion. */
export type OwnReactions = Map<number, Set<string>>;

export function ownReactions(messages: readonly ChatMessage[], selfId: EmpireId): OwnReactions {
  const result: OwnReactions = new Map();
  for (const msg of messages) {
    if (msg.empireId !== selfId) continue;
    const keys = new Set<string>();
    for (const r of msg.reactions ?? []) for (const b of r.by) if (b.empireId !== selfId) keys.add(`${b.empireId}|${r.emoji}`);
    result.set(msg.id, keys);
  }
  return result;
}

/**
 * Neue Reaktionen anderer auf eigene Nachrichten seit `before`. Nur Nachrichten, die schon bekannt waren: Nachgeladene
 * ältere Nachrichten bringen ihre Reaktionen mit, die sind nicht neu.
 */
export function freshReactions(before: OwnReactions, messages: readonly ChatMessage[], selfId: EmpireId): ChatReactionNotice[] {
  const result: ChatReactionNotice[] = [];
  for (const msg of messages) {
    const known = msg.empireId === selfId ? before.get(msg.id) : undefined;
    if (!known) continue;
    for (const r of msg.reactions ?? []) {
      for (const b of r.by) {
        if (b.empireId !== selfId && !known.has(`${b.empireId}|${r.emoji}`)) result.push({ message: msg, emoji: r.emoji, empireId: b.empireId, name: b.name });
      }
    }
  }
  return result;
}

const TONE_RANK: Record<NotifyTone, number> = { alert: 2, good: 1, info: 0 };

/**
 * Neue Ereignisse und Direktnachrichten seit dem letzten Stand, je Art zusammengefasst und nach den Einstellungen
 * gefiltert (nur Arten mit Text, Ton oder System-Benachrichtigung). Reihenfolge: wie NOTIFY_KINDS (Angriffe zuerst).
 */
export function collectNotifications(
  events: readonly GameEvent[],
  messages: readonly ChatMessage[],
  selfId: EmpireId,
  settings: NotificationSettings,
  reactions: readonly ChatReactionNotice[] = [],
): NotificationGroup[] {
  const groups = new Map<NotifyKind, NotificationGroup>();
  const add = (kind: NotifyKind, tone: NotifyTone, item: { event?: GameEvent; message?: ChatMessage; reaction?: ChatReactionNotice }) => {
    const c = settings.kinds[kind];
    if (!c.text && !c.sound && !c.system) return;
    const g = groups.get(kind);
    if (!g) {
      groups.set(kind, { kind, tone, ...item, count: 1 });
      return;
    }
    g.count += 1;
    if (TONE_RANK[tone] > TONE_RANK[g.tone]) g.tone = tone;
    if (item.event && (!g.event || item.event.id > g.event.id)) g.event = item.event;
    if (item.message && (!g.message || item.message.id > g.message.id)) g.message = item.message;
    if (item.reaction) g.reaction = item.reaction;
  };
  for (const e of events) {
    const kind = notifyKindOf(e);
    if (kind) add(kind, notifyToneOf(e), { event: e });
  }
  for (const msg of messages) {
    if (msg.channel.startsWith('dm:') && msg.empireId !== selfId) add('messages', 'info', { message: msg });
  }
  for (const reaction of reactions) add('reactions', 'info', { reaction });
  return NOTIFY_KINDS.flatMap((k) => (groups.has(k) ? [groups.get(k)!] : []));
}

/** Klang einer Art: der gewählte oder bei "auto" der nach Ausgang des Ereignisses. */
export function soundOf(choice: NotifyToneChoice, tone: NotifyTone): NotifySound {
  return choice === 'auto' ? tone : choice;
}

/**
 * Klang für einen Schwung (null = still). Es spielt nur ein Ton: der der dringendsten Art mit Ton – zuerst nach
 * Gefahr/Erfolg/neutral, bei Gleichstand nach der Reihenfolge der Arten (Angriffe zuerst).
 */
export function soundFor(groups: readonly NotificationGroup[], settings: NotificationSettings): NotifySound | null {
  if (settings.muted || settings.volume <= 0) return null;
  let best: NotificationGroup | null = null;
  for (const g of groups) {
    if (!settings.kinds[g.kind].sound) continue;
    if (best === null || TONE_RANK[g.tone] > TONE_RANK[best.tone]) best = g;
  }
  return best ? soundOf(settings.kinds[best.kind].tone, best.tone) : null;
}

/** Arten, die als System-Benachrichtigung erscheinen (Fenster im Hintergrund, Erlaubnis erteilt). */
export function systemGroups(groups: readonly NotificationGroup[], settings: NotificationSettings): NotificationGroup[] {
  return groups.filter((g) => settings.kinds[g.kind].system);
}

/** Zahl der Meldungen eines Schwungs (für den Zähler auf dem App-Symbol). */
export function countNotifications(groups: readonly NotificationGroup[]): number {
  return groups.reduce((sum, g) => sum + g.count, 0);
}
