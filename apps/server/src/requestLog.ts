/**
 * Auffällige Anfragen im Server-Protokoll (Phase 152): zählt kaputte Nachrichten und abgelehnte Aktionen je Absender
 * und schreibt je Zeitfenster höchstens eine Zeile. Folgen für den Absender gibt es keine.
 * Inhalte kommen nie ins Protokoll, nur bekannte Nachrichtentypen und Gründe. Zeit wird eingespeist, damit es testbar ist.
 */
import { REASONS, type Reason } from '@quadrant-reign/game-core';
import type { SecurityOptions } from './security';

/**
 * Gründe, die nicht vom Spielstand abhängen. Der Web-Client prüft jede Aktion vor dem Senden mit demselben Regelcode
 * (validateActionInView) und schickt so etwas deshalb nie, auch nicht, wenn zwischendurch ein Tick läuft.
 * Alle übrigen Gründe (auch neue) gelten als normale Ablehnung.
 */
const SUSPICIOUS_REASONS: ReadonlySet<string> = new Set<Reason>([
  REASONS.UNKNOWN_ACTION,
  REASONS.INVALID_COUNT,
  REASONS.INVALID_FLAG,
  REASONS.INVALID_VALUE,
  REASONS.UNKNOWN_BUILDING,
  REASONS.BUILDING_NOT_UPGRADABLE,
  REASONS.UNKNOWN_SHIP_TYPE,
  REASONS.WRONG_RACE,
  REASONS.UNKNOWN_RESEARCH,
  REASONS.RESEARCH_NOT_FOR_RACE,
  REASONS.UNKNOWN_TRADE_GOOD,
  REASONS.UNKNOWN_TRADE_SIDE,
  REASONS.INVALID_PRICE,
  REASONS.SELF_TARGET,
  REASONS.EMPTY_FLEET,
  REASONS.NOT_A_COMBAT_SHIP,
  REASONS.NOT_A_SPY_AGENT,
  REASONS.UNKNOWN_SPY_MISSION,
  REASONS.UNKNOWN_QUEUE_ORDER,
  REASONS.UNKNOWN_QUEUE_MODE,
  REASONS.NOTES_TOO_LONG,
  REASONS.OVERVIEW_LAYOUT_INVALID,
  REASONS.OVERVIEW_LAYOUT_TOO_LONG,
  REASONS.INVALID_ALLIANCE_NAME,
  REASONS.INVALID_ALLIANCE_TAG,
  REASONS.INVALID_ALLIANCE_DESCRIPTION,
  REASONS.INVALID_ALLIANCE_RECRUITING,
]);

export function isSuspiciousReason(reason: string): boolean {
  return SUSPICIOUS_REASONS.has(reason);
}

/** So viele verschiedene Arten (Typ und Grund) nennt eine Zeile; der Rest steht als Zahl dahinter. */
const MAX_KINDS_PER_LINE = 5;

/** Absender: Konto, sonst Imperium, sonst IP-Adresse (nur vor der Anmeldung). */
export interface RequestSender {
  account: { id: number; username: string } | null;
  empireId: string | null;
  ip: string;
}

interface SenderStats {
  label: string;
  since: number;
  suspicious: Map<string, number>;
  rejected: Map<string, number>;
}

export type RequestLogOptions = Pick<SecurityOptions, 'requestLogWindowMs' | 'requestLogRejectedThreshold' | 'requestLogMaxSenders'>;

function identify({ account, empireId, ip }: RequestSender): { key: string; label: string } {
  if (account) return { key: `account:${account.id}`, label: `Konto ${account.username}${empireId ? ` (${empireId})` : ''}` };
  if (empireId) return { key: `empire:${empireId}`, label: empireId };
  return { key: `ip:${ip}`, label: `IP ${ip}` };
}

const total = (counts: ReadonlyMap<string, number>): number => [...counts.values()].reduce((sum, n) => sum + n, 0);

/** „14 verdächtig (BUILD UNKNOWN_BUILDING ×12, …)“, häufigste zuerst */
function describe(counts: ReadonlyMap<string, number>, name: string): string {
  const kinds = [...counts].sort((a, b) => b[1] - a[1]);
  const shown = kinds.slice(0, MAX_KINDS_PER_LINE).map(([kind, n]) => `${kind} ×${n}`);
  const more = kinds.length - shown.length;
  return `${total(counts)} ${name} (${shown.join(', ')}${more > 0 ? `, ${more} weitere Arten` : ''})`;
}

export class RequestLog {
  private readonly senders = new Map<string, SenderStats>();
  /** Anfragen von Absendern, für die kein Platz mehr war */
  private overflow = 0;

  constructor(
    private readonly options: RequestLogOptions,
    private readonly log: (message: string) => void,
  ) {}

  /** Nachricht mit ungültiger Struktur; `type` nur, wenn er zum Protokoll gehört, sonst null. */
  invalidMessage(sender: RequestSender, type: string | null, now: number): void {
    this.count(sender, 'suspicious', `${type ?? 'unbekannt'} INVALID_MESSAGE`, now);
  }

  /** Von den Spielregeln abgelehnte Aktion; `type` hat parseClientMessage schon geprüft. */
  rejectedAction(sender: RequestSender, type: string, reason: string, now: number): void {
    this.count(sender, isSuspiciousReason(reason) ? 'suspicious' : 'rejected', `${type} ${reason}`, now);
  }

  /** Schreibt abgelaufene Zeitfenster ins Protokoll; mit `all` (Server wird beendet) auch die laufenden. */
  flush(now: number, all = false): void {
    for (const [key, stats] of this.senders) {
      if (!all && now - stats.since < this.options.requestLogWindowMs) continue;
      this.senders.delete(key);
      this.write(stats);
    }
    // Erst melden, wenn wieder Platz ist: höchstens eine Zeile je vollem Zeitfenster
    if (this.overflow > 0 && (all || this.senders.size < this.options.requestLogMaxSenders)) {
      this.log(`Auffällige Anfragen: ${this.overflow} von weiteren Absendern (Grenze ${this.options.requestLogMaxSenders} erreicht)`);
      this.overflow = 0;
    }
  }

  private count(sender: RequestSender, group: 'suspicious' | 'rejected', kind: string, now: number): void {
    this.flush(now);
    const { key, label } = identify(sender);
    let stats = this.senders.get(key);
    if (!stats) {
      if (this.senders.size >= this.options.requestLogMaxSenders) {
        this.overflow++;
        return;
      }
      stats = { label, since: now, suspicious: new Map(), rejected: new Map() };
      this.senders.set(key, stats);
    }
    stats.label = label;
    stats[group].set(kind, (stats[group].get(kind) ?? 0) + 1);
  }

  private write({ label, suspicious, rejected }: SenderStats): void {
    const parts: string[] = [];
    if (suspicious.size > 0) parts.push(describe(suspicious, 'verdächtig'));
    if (total(rejected) >= this.options.requestLogRejectedThreshold) parts.push(describe(rejected, 'abgelehnt'));
    if (parts.length > 0) this.log(`Auffällige Anfragen von ${label}: ${parts.join('; ')}`);
  }
}
