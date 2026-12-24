import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Saver, SAVE_BUNDLE_MS, SAVE_RETRY_MAX_MS, SAVE_RETRY_MS } from '../src/saver';

// Speichern mit Wiederholung (Phase 166)
describe('Saver', () => {
  beforeEach(() => vi.useFakeTimers({ now: 1_000_000 }));
  afterEach(() => vi.useRealTimers());

  function setup() {
    const lines: string[] = [];
    const disk = { error: null as Error | null, writes: 0 };
    const saver = new Saver({
      write: () => {
        disk.writes++;
        if (disk.error) throw disk.error;
        return 42;
      },
      warnMs: 1000,
      log: (line) => lines.push(line),
    });
    return { saver, disk, lines };
  }
  const full = () => Object.assign(new Error('ENOSPC: no space left, write /geheim/game.json'), { code: 'ENOSPC' });

  it('meldet die letzte Speicherung', () => {
    const { saver } = setup();
    expect(saver.save()).toBe(true);
    expect(saver.status()).toMatchObject({ lastSave: { at: 1_000_000, bytes: 42 }, saveFailure: null });
  });

  it('wirft nicht, zählt Fehlversuche ohne Pfad und versucht es von selbst erneut', () => {
    const { saver, disk, lines } = setup();
    disk.error = full();
    expect(saver.save()).toBe(false);
    expect(saver.status()).toEqual({ lastSave: null, saveFailure: { since: 1_000_000, attempts: 1, code: 'ENOSPC' } });
    vi.advanceTimersByTime(SAVE_RETRY_MS);
    expect(saver.status().saveFailure).toEqual({ since: 1_000_000, attempts: 2, code: 'ENOSPC' });
    disk.error = null;
    vi.advanceTimersByTime(2 * SAVE_RETRY_MS);
    expect(saver.status()).toMatchObject({ lastSave: { bytes: 42 }, saveFailure: null });
    expect(lines.at(-1)).toContain('wieder gespeichert');
    // danach keine weiteren Versuche
    const { writes } = disk;
    vi.advanceTimersByTime(10 * SAVE_RETRY_MAX_MS);
    expect(disk.writes).toBe(writes);
  });

  it('wartet zwischen den Versuchen höchstens SAVE_RETRY_MAX_MS', () => {
    const { saver, disk } = setup();
    disk.error = full();
    saver.save();
    vi.advanceTimersByTime(20 * SAVE_RETRY_MAX_MS);
    const { writes } = disk;
    vi.advanceTimersByTime(SAVE_RETRY_MAX_MS);
    expect(disk.writes).toBe(writes + 1);
  });

  it('versucht es beim Beenden ein letztes Mal, danach nicht mehr', () => {
    const { saver, disk } = setup();
    disk.error = full();
    saver.save();
    expect(saver.close()).toBe(false);
    expect(disk.writes).toBe(2);
    vi.advanceTimersByTime(10 * SAVE_RETRY_MAX_MS);
    expect(disk.writes).toBe(2);
    disk.error = null;
    expect(saver.close()).toBe(true);
  });

  it('bündelt Aktionen: höchstens alle SAVE_BUNDLE_MS eine Speicherung, beim Beenden geht nichts verloren (Phase 167)', () => {
    const { saver, disk } = setup();
    for (let i = 0; i < 10; i++) saver.saveSoon();
    expect(disk.writes).toBe(0);
    vi.advanceTimersByTime(SAVE_BUNDLE_MS);
    expect(disk.writes).toBe(1);
    vi.advanceTimersByTime(10 * SAVE_BUNDLE_MS);
    expect(disk.writes).toBe(1);
    // eine sofortige Speicherung (Tick) nimmt Ausstehendes mit
    saver.saveSoon();
    saver.save();
    vi.advanceTimersByTime(10 * SAVE_BUNDLE_MS);
    expect(disk.writes).toBe(2);
    // Beenden vor Ablauf der Wartezeit
    saver.saveSoon();
    expect(saver.close()).toBe(true);
    expect(disk.writes).toBe(3);
    vi.advanceTimersByTime(10 * SAVE_BUNDLE_MS);
    expect(disk.writes).toBe(3);
  });

  it('auch eine gebündelte Speicherung wird nach einem Fehler wiederholt (Phase 167)', () => {
    const { saver, disk } = setup();
    disk.error = full();
    saver.saveSoon();
    vi.advanceTimersByTime(SAVE_BUNDLE_MS);
    expect(saver.status().saveFailure).toMatchObject({ attempts: 1, code: 'ENOSPC' });
    disk.error = null;
    vi.advanceTimersByTime(SAVE_RETRY_MS);
    expect(saver.status()).toMatchObject({ lastSave: { bytes: 42 }, saveFailure: null });
  });

  it('saveOrThrow gibt den Fehler weiter (Start des Servers)', () => {
    const { saver, disk } = setup();
    disk.error = full();
    expect(() => saver.saveOrThrow()).toThrow('ENOSPC');
  });
});
