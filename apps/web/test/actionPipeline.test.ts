import { describe, expect, it } from 'vitest';
import type { PlayerAction, ValidationResult } from '@quadrant-reign/game-core';
import { ACTION_BUFFER_MAX, ACTION_RESPONSE_TIMEOUT_MS, ACTIONS_PENDING, ActionPipeline, NOT_CONNECTED } from '../src/game/actionPipeline';

const research = (id: number): PlayerAction => ({ type: 'SET_NOTES', empireId: 'p1', text: String(id) });

/** Server-Attrappe: Warteschlange mit `free` Plätzen; die Spielersicht wird erst mit onState() aktuell. */
function setup(free = 1) {
  let serverFree = free;
  let viewFree = free;
  let now = 0;
  let nextId = 0;
  let connected = true;
  const sent: { requestId: number; action: PlayerAction }[] = [];
  const rejected: string[] = [];
  const pipeline = new ActionPipeline({
    check: (): ValidationResult => (viewFree > 0 ? { ok: true } : { ok: false, reason: 'QUEUE_FULL' }),
    send: (action) => {
      if (!connected) return null;
      nextId += 1;
      sent.push({ requestId: nextId, action });
      return nextId;
    },
    reject: (reason) => rejected.push(reason),
    now: () => now,
  });
  /** Server verarbeitet die zuletzt gesendete Aktion: Ergebnis, bei Erfolg danach der neue Stand */
  const serve = () => {
    const last = sent[sent.length - 1]!;
    const ok = serverFree > 0;
    if (ok) serverFree -= 1;
    pipeline.onResult(last.requestId, ok);
    if (ok) {
      viewFree = serverFree;
      pipeline.onState();
    }
  };
  return {
    pipeline,
    sent,
    rejected,
    serve,
    advance: (ms: number) => (now += ms),
    disconnect: () => (connected = false),
  };
}

describe('ActionPipeline (online nacheinander senden, Feedback #30)', () => {
  it('schickt den zweiten Klick erst nach dem neuen Stand und prüft ihn dagegen', () => {
    const t = setup(1);
    expect(t.pipeline.submit(research(1))).toEqual({ ok: true });
    // Doppelklick: Die Sicht zeigt noch einen freien Platz, die Aktion wartet
    expect(t.pipeline.submit(research(2))).toEqual({ ok: true });
    expect(t.sent).toHaveLength(1);
    t.serve();
    // Nach dem neuen Stand ist die Warteschlange voll: nicht gesendet, sondern als Hinweis gemeldet
    expect(t.sent).toHaveLength(1);
    expect(t.rejected).toEqual(['QUEUE_FULL']);
    expect(t.pipeline.pending).toBe(0);
  });

  it('schickt wartende gültige Aktionen nacheinander ab', () => {
    const t = setup(3);
    for (const id of [1, 2, 3]) t.pipeline.submit(research(id));
    expect(t.sent).toHaveLength(1);
    t.serve();
    expect(t.sent).toHaveLength(2);
    t.serve();
    expect(t.sent.map((s) => s.action)).toEqual([research(1), research(2), research(3)]);
    t.serve();
    expect(t.rejected).toEqual([]);
    expect(t.pipeline.pending).toBe(0);
  });

  it('wartet nach angenommener Aktion auf den Stand, nach abgelehnter nicht', () => {
    const t = setup(1);
    t.pipeline.submit(research(1));
    t.pipeline.submit(research(2));
    t.pipeline.onResult(1, true);
    expect(t.sent).toHaveLength(1); // Stand fehlt noch
    t.pipeline.onState();
    expect(t.sent).toHaveLength(2);
    t.pipeline.submit(research(3));
    t.pipeline.onResult(2, false); // vom Server abgelehnt (Hinweis kommt vom Server)
    expect(t.sent).toHaveLength(3);
  });

  it('ein Tick vor der Antwort gibt die Aktion nicht frei', () => {
    const t = setup(2);
    t.pipeline.submit(research(1));
    t.pipeline.submit(research(2));
    t.pipeline.onState();
    expect(t.sent).toHaveLength(1);
    t.pipeline.onResult(99, true); // fremde Anfrage-Nummer
    expect(t.sent).toHaveLength(1);
  });

  it('lehnt direkt ab, was schon gegen die Sicht ungültig ist', () => {
    const t = setup(0);
    expect(t.pipeline.submit(research(1))).toEqual({ ok: false, reason: 'QUEUE_FULL' });
    expect(t.sent).toHaveLength(0);
  });

  it('begrenzt die wartenden Aktionen', () => {
    const t = setup(100);
    t.pipeline.submit(research(0));
    for (let i = 1; i <= ACTION_BUFFER_MAX; i++) expect(t.pipeline.submit(research(i)).ok).toBe(true);
    expect(t.pipeline.submit(research(999))).toEqual({ ok: false, reason: ACTIONS_PENDING });
  });

  it('gibt nach ausbleibender Antwort frei', () => {
    const t = setup(5);
    t.pipeline.submit(research(1));
    t.advance(ACTION_RESPONSE_TIMEOUT_MS);
    t.pipeline.submit(research(2));
    expect(t.sent).toHaveLength(2);
  });

  it('verwirft Wartendes bei Verbindungsabbruch', () => {
    const t = setup(5);
    t.pipeline.submit(research(1));
    t.pipeline.submit(research(2));
    t.pipeline.reset();
    expect(t.pipeline.pending).toBe(0);
    t.disconnect();
    expect(t.pipeline.submit(research(3))).toEqual({ ok: false, reason: NOT_CONNECTED });
  });
});
