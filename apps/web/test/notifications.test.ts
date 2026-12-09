import { describe, expect, it } from 'vitest';
import type { ChatMessage, CombatReport, GameEvent } from '@quadrant-reign/game-core';
import {
  collectNotifications,
  DEFAULT_NOTIFICATIONS,
  notifyKindOf,
  parseNotificationSettings,
  countNotifications,
  soundFor,
  systemGroups,
  type NotificationSettings,
} from '../src/game/notifications';

const SELF = 'empire-01';
const report = (attackerWon: boolean): CombatReport => ({
  attackerId: 'empire-02',
  defenderId: SELF,
  attackPower: 100,
  defensePower: 50,
  attackerWon,
  attackerLosses: {},
  defenderLosses: {},
  quadrantsConquered: 0,
});
let nextId = 1;
const ev = (payload: Record<string, unknown>): GameEvent => ({ id: nextId++, tick: 5, empireId: SELF, ...payload }) as GameEvent;
const attacked = () => ev({ type: 'COMBAT', role: 'defender', report: report(true) });
const ownAttackWon = () => ev({ type: 'COMBAT', role: 'attacker', report: report(true) });
const built = () => ev({ type: 'BUILDING_COMPLETED', building: 'spaceport', count: 1 });
const mission = () => ev({ type: 'MISSION_COMPLETED', mission: 'buildSpaceports', reward: { credits: 1, titanium: 0 } });
const msg = (id: number, channel: string, empireId = 'empire-02'): ChatMessage => ({ id, channel, empireId, name: 'Gegner', text: 'Hallo', sentAt: 0 });

const allOn: NotificationSettings = {
  ...DEFAULT_NOTIFICATIONS,
  kinds: Object.fromEntries(Object.keys(DEFAULT_NOTIFICATIONS.kinds).map((k) => [k, { text: true, sound: true, system: true }])) as NotificationSettings['kinds'],
};

describe('Benachrichtigungen: Einstellungen', () => {
  it('ohne gespeicherte Werte gelten die Voreinstellungen', () => {
    expect(parseNotificationSettings(undefined)).toEqual(DEFAULT_NOTIFICATIONS);
    expect(parseNotificationSettings('kaputt')).toEqual(DEFAULT_NOTIFICATIONS);
  });

  it('übernimmt gültige Werte, begrenzt die Lautstärke und ergänzt Fehlendes', () => {
    const s = parseNotificationSettings({ kinds: { construction: { text: true }, market: { sound: 'ja' } }, volume: 3, muted: true });
    expect(s.kinds.construction).toEqual({ text: true, sound: false, system: false });
    expect(s.kinds.market).toEqual(DEFAULT_NOTIFICATIONS.kinds.market);
    expect(s.kinds.attacked).toEqual(DEFAULT_NOTIFICATIONS.kinds.attacked);
    expect(s.volume).toBe(1);
    expect(s.muted).toBe(true);
  });
});

describe('Benachrichtigungen: Einordnung und Zusammenfassen', () => {
  it('ordnet Ereignisse ihrer Art zu; Flottenstart und eigene Aufträge melden nichts', () => {
    expect(notifyKindOf(attacked())).toBe('attacked');
    expect(notifyKindOf(ev({ type: 'SPY_INCIDENT', mission: 'recon', success: false, attackerId: 'empire-02' }))).toBe('attacked');
    expect(notifyKindOf(ownAttackWon())).toBe('combat');
    expect(notifyKindOf(built())).toBe('construction');
    expect(notifyKindOf(mission())).toBe('missions');
    expect(notifyKindOf(ev({ type: 'QUADRANTS_ANNEXED', count: 1, cost: 1 }))).toBeNull();
  });

  it('fasst mehrere Ereignisse einer Art zusammen und nennt das neueste; Angriffe zuerst', () => {
    const b1 = built();
    const b2 = built();
    const a = attacked();
    const groups = collectNotifications([b1, b2, a], [], SELF, allOn);
    expect(groups.map((g) => g.kind)).toEqual(['attacked', 'construction']);
    expect(groups[1]).toMatchObject({ count: 2, event: b2 });
  });

  it('meldet nur fremde Direktnachrichten, keine eigenen und keine im allgemeinen Chat', () => {
    const groups = collectNotifications([], [msg(1, 'general'), msg(2, 'dm:empire-01:empire-02', SELF), msg(3, 'dm:empire-01:empire-02')], SELF, allOn);
    expect(groups).toHaveLength(1);
    expect(groups[0]).toMatchObject({ kind: 'messages', count: 1, message: { id: 3 } });
  });

  it('lässt Arten ohne Text, Ton und System weg (Voreinstellung: Fertigmeldungen aus)', () => {
    expect(collectNotifications([built()], [], SELF, DEFAULT_NOTIFICATIONS)).toEqual([]);
  });

  it('nur System an: Art wird gesammelt, aber nicht als Text oder Ton', () => {
    const onlySystem = { ...DEFAULT_NOTIFICATIONS, kinds: { ...DEFAULT_NOTIFICATIONS.kinds, construction: { text: false, sound: false, system: true } } };
    const groups = collectNotifications([built(), built()], [], SELF, onlySystem);
    expect(groups.map((g) => g.kind)).toEqual(['construction']);
    expect(soundFor(groups, onlySystem)).toBeNull();
    expect(systemGroups(groups, onlySystem)).toEqual(groups);
    expect(countNotifications(groups)).toBe(2);
  });

  it('System-Benachrichtigungen per Voreinstellung bei Angriffen, eigenen Kämpfen und Direktnachrichten', () => {
    const groups = collectNotifications([attacked(), ownAttackWon(), mission()], [msg(5, 'dm:empire-01:empire-02')], SELF, DEFAULT_NOTIFICATIONS);
    expect(systemGroups(groups, DEFAULT_NOTIFICATIONS).map((g) => g.kind)).toEqual(['attacked', 'combat', 'messages']);
    expect(countNotifications(groups)).toBe(4);
  });
});

describe('Benachrichtigungen: Ton', () => {
  it('spielt den dringendsten Ton unter den Arten mit Ton', () => {
    const groups = collectNotifications([mission(), attacked()], [], SELF, allOn);
    expect(soundFor(groups, allOn)).toBe('alert');
    expect(soundFor(collectNotifications([mission()], [], SELF, allOn), allOn)).toBe('good');
  });

  it('bleibt still bei „alles stumm“, Lautstärke 0 oder Arten ohne Ton', () => {
    const groups = collectNotifications([attacked()], [], SELF, allOn);
    expect(soundFor(groups, { ...allOn, muted: true })).toBeNull();
    expect(soundFor(groups, { ...allOn, volume: 0 })).toBeNull();
    const noSound = { ...allOn, kinds: { ...allOn.kinds, attacked: { text: true, sound: false, system: true } } };
    expect(soundFor(groups, noSound)).toBeNull();
  });
});
