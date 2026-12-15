import type { PlayerAction, ValidationResult } from '@quadrant-reign/game-core';

/** Höchstens so viele Aktionen warten hinter der laufenden (schnelles Mehrfachklicken). */
export const ACTION_BUFFER_MAX = 20;
/** Bleibt die Antwort so lange aus, gilt die laufende Aktion als erledigt und die nächste geht los. */
export const ACTION_RESPONSE_TIMEOUT_MS = 5_000;
/** Ablehnungsgrund, wenn schon zu viele Aktionen warten */
export const ACTIONS_PENDING = 'ACTIONS_PENDING';
/** Ablehnungsgrund ohne Verbindung */
export const NOT_CONNECTED = 'NOT_CONNECTED';

export type ActionPipelineDeps = {
  /** Prüft gegen die aktuelle Spielersicht */
  check: (action: PlayerAction) => ValidationResult;
  /** Schickt an den Server; Anfrage-Nummer oder null ohne Verbindung */
  send: (action: PlayerAction) => number | null;
  /** Hinweis für eine Aktion, die nach dem Warten nicht mehr gültig ist */
  reject: (reason: string) => void;
  now: () => number;
};

type InFlight = { requestId: number; sentAt: number; accepted: boolean };

/**
 * Schickt Spieleraktionen online nacheinander (0.98.0, Feedback #30). Die Knöpfe prüfen gegen die Spielersicht;
 * bis der neue Stand nach einer Aktion ankommt, ist diese Sicht veraltet, und ein zweiter Klick ginge sonst
 * mit altem Stand durch (volle Warteschlange, fehlende Credits …). Deshalb wartet jede weitere Aktion, bis der
 * Server die laufende abgelehnt oder den Stand danach geschickt hat, und wird dann gegen den neuen Stand geprüft.
 */
export class ActionPipeline {
  private inFlight: InFlight | null = null;
  private readonly waiting: PlayerAction[] = [];

  constructor(private readonly deps: ActionPipelineDeps) {}

  /** Aktion annehmen: sofort senden oder hinten anstellen. */
  submit(action: PlayerAction): ValidationResult {
    const result = this.deps.check(action);
    if (!result.ok) return result;
    this.expireStale();
    if (this.inFlight) {
      if (this.waiting.length >= ACTION_BUFFER_MAX) return { ok: false, reason: ACTIONS_PENDING };
      this.waiting.push(action);
      return result;
    }
    return this.sendNow(action) ? result : { ok: false, reason: NOT_CONNECTED };
  }

  /** Antwort des Servers auf eine Aktion */
  onResult(requestId: number, ok: boolean): void {
    if (this.inFlight?.requestId !== requestId) return;
    // Angenommen: Der neue Stand folgt direkt danach; erst mit ihm ist die Sicht aktuell.
    if (ok) this.inFlight = { ...this.inFlight, accepted: true };
    else this.release();
  }

  /** Neuer Stand vom Server (nach einer Aktion oder einem Tick) */
  onState(): void {
    if (this.inFlight?.accepted) this.release();
  }

  /** Verbindung weg: Wartendes verwerfen, die Knöpfe zeigen nach dem Wiederverbinden den neuen Stand. */
  reset(): void {
    this.inFlight = null;
    this.waiting.length = 0;
  }

  get pending(): number {
    return (this.inFlight ? 1 : 0) + this.waiting.length;
  }

  private expireStale(): void {
    if (this.inFlight && this.deps.now() - this.inFlight.sentAt >= ACTION_RESPONSE_TIMEOUT_MS) this.release();
  }

  private release(): void {
    this.inFlight = null;
    while (!this.inFlight && this.waiting.length > 0) {
      const next = this.waiting.shift()!;
      const result = this.deps.check(next);
      if (!result.ok) this.deps.reject(result.reason);
      else if (!this.sendNow(next)) this.reset();
    }
  }

  private sendNow(action: PlayerAction): boolean {
    const requestId = this.deps.send(action);
    if (requestId === null) return false;
    this.inFlight = { requestId, sentAt: this.deps.now(), accepted: false };
    return true;
  }
}
