import { describe, expect, it } from 'vitest';
import { isSuspiciousReason, RequestLog, type RequestSender } from '../src/requestLog';

const WINDOW = 1000;
const ALPHA: RequestSender = { account: { id: 1, username: 'Alpha' }, empireId: 'empire-04', ip: '10.0.0.1' };
const guest = (ip: string): RequestSender => ({ account: null, empireId: null, ip });

function create(options: { threshold?: number; maxSenders?: number } = {}) {
  const lines: string[] = [];
  const log = new RequestLog(
    { requestLogWindowMs: WINDOW, requestLogRejectedThreshold: options.threshold ?? 3, requestLogMaxSenders: options.maxSenders ?? 10 },
    (line) => lines.push(line),
  );
  return { log, lines };
}

describe('Auffällige Anfragen (Phase 152)', () => {
  it('ordnet Gründe ein; Spielstand und neue Gründe gelten als normal', () => {
    for (const reason of ['UNKNOWN_ACTION', 'UNKNOWN_BUILDING', 'WRONG_RACE', 'INVALID_COUNT']) expect(isSuspiciousReason(reason), reason).toBe(true);
    for (const reason of ['INSUFFICIENT_CREDITS', 'NOT_ENOUGH_SHIPS', 'UNKNOWN_FLEET', 'TARGET_PROTECTED', 'SEASON_ENDED', 'GANZ_NEU'])
      expect(isSuspiciousReason(reason), reason).toBe(false);
  });

  it('schreibt je Absender und Zeitfenster eine Zeile, häufigste Art zuerst', () => {
    const { log, lines } = create();
    log.invalidMessage(ALPHA, null, 0);
    log.rejectedAction(ALPHA, 'BUILD', 'UNKNOWN_BUILDING', 10);
    log.rejectedAction(ALPHA, 'BUILD', 'UNKNOWN_BUILDING', 20);
    log.flush(WINDOW - 1);
    expect(lines).toEqual([]);
    log.flush(WINDOW);
    expect(lines).toEqual(['Auffällige Anfragen von Konto Alpha (empire-04): 3 verdächtig (BUILD UNKNOWN_BUILDING ×2, unbekannt INVALID_MESSAGE ×1)']);
    log.flush(WINDOW * 5);
    expect(lines).toHaveLength(1);
  });

  it('meldet normale Ablehnungen erst ab der Schwelle', () => {
    const { log, lines } = create({ threshold: 3 });
    for (let i = 0; i < 2; i++) log.rejectedAction(ALPHA, 'BUILD', 'INSUFFICIENT_CREDITS', 0);
    log.flush(WINDOW);
    expect(lines).toEqual([]);
    for (let i = 0; i < 3; i++) log.rejectedAction(ALPHA, 'BUILD', 'INSUFFICIENT_CREDITS', WINDOW);
    log.flush(WINDOW * 2);
    expect(lines).toEqual(['Auffällige Anfragen von Konto Alpha (empire-04): 3 abgelehnt (BUILD INSUFFICIENT_CREDITS ×3)']);
  });

  it('nennt die IP nur ohne Anmeldung', () => {
    const { log, lines } = create();
    log.invalidMessage(guest('10.0.0.9'), 'AUTH', 0);
    log.invalidMessage({ ...ALPHA, account: null }, 'ACTION', 0);
    log.invalidMessage(ALPHA, 'ACTION', 0);
    log.flush(0, true);
    expect(lines[0]).toContain('von IP 10.0.0.9: 1 verdächtig (AUTH INVALID_MESSAGE ×1)');
    expect(lines[1]).toContain('von empire-04:');
    expect(lines.slice(1).join()).not.toContain('10.0.0.1');
  });

  it('begrenzt Absender und Länge der Zeile', () => {
    const { log, lines } = create({ maxSenders: 2 });
    for (let i = 0; i < 50; i++) log.invalidMessage(guest(`10.0.0.${i}`), null, 0);
    log.flush(WINDOW);
    expect(lines).toHaveLength(3);
    expect(lines[2]).toBe('Auffällige Anfragen: 48 von weiteren Absendern (Grenze 2 erreicht)');

    for (let i = 0; i < 8; i++) log.rejectedAction(ALPHA, `TYP_${i}`, 'INVALID_COUNT', WINDOW);
    log.flush(WINDOW, true);
    expect(lines[3]).toContain('8 verdächtig');
    expect(lines[3]).toContain(', 3 weitere Arten)');
  });
});
