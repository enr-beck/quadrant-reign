/**
 * Slash-Befehle im Chat-Eingabefeld (reine Funktionen, ohne React): zerlegt die Eingabe und löst Spielernamen auf.
 * Ob ein Befehl erlaubt ist (Raum vorhanden, blockiert, Grenzen), prüft der Server.
 *
 *   /create <raum>   /join <raum>   /leave [raum]
 *   /msg <spieler> [text]   /block <spieler>   /unblock <spieler>   /report <spieler> [grund]   /help
 *
 *   Versteckt, nicht in /help: /dance   /snowball <spieler> (Phase 169, siehe chatFun.ts)
 *
 * Spieler: Name in Anführungszeichen ("Liga von Sol"), der ganze Name oder ein eindeutiger Namensanfang (Groß-/Kleinschreibung egal).
 * Eine Nachricht, die mit einem Schrägstrich beginnen soll, beginnt mit zweien („//“).
 */
import type { EmpireId } from '@quadrant-reign/game-core';
import { danceMessage, FUN_COMMANDS, snowballMessage, type FunCommandName } from './chatFun';

export const CHAT_COMMANDS = ['create', 'join', 'leave', 'msg', 'block', 'unblock', 'report', 'help'] as const;
export type ChatCommandName = (typeof CHAT_COMMANDS)[number];

export interface ChatPlayer {
  id: EmpireId;
  name: string;
  isAI: boolean;
}

export type ChatCommand =
  | { kind: 'send'; text: string }
  | { kind: 'create' | 'join'; room: string }
  /** ohne Raum: der gerade offene */
  | { kind: 'leave'; room: string | null }
  /** ohne Text: nur das Gespräch öffnen */
  | { kind: 'msg'; target: ChatPlayer; text: string }
  | { kind: 'block' | 'unblock'; target: ChatPlayer }
  /** ohne Grund: Meldeformular öffnen */
  | { kind: 'report'; target: ChatPlayer; reason: string }
  /** Spaßbefehl; `text` ist die Nachricht, die verschickt wird */
  | { kind: 'fun'; fun: FunCommandName; text: string }
  | { kind: 'help' };

export type ChatCommandError =
  | { kind: 'error'; error: 'unknown'; command: string }
  | { kind: 'error'; error: 'usage'; command: ChatCommandName }
  | { kind: 'error'; error: 'snowballUsage' }
  | { kind: 'error'; error: 'notFound' | 'ambiguous'; name: string }
  | { kind: 'error'; error: 'self' | 'ai'; command: ChatCommandName | FunCommandName };

export type ParsedChatInput = ChatCommand | ChatCommandError;

const fold = (s: string) => s.toLocaleLowerCase();

type Resolved = { ok: true; player: ChatPlayer; rest: string } | { ok: false; error: 'notFound' | 'ambiguous'; name: string };

/** Spieler am Anfang von `input`; `rest` ist der Text danach. */
export function resolvePlayer(input: string, players: readonly ChatPlayer[]): Resolved {
  const text = input.trimStart();
  if (text.startsWith('"')) {
    const end = text.indexOf('"', 1);
    const name = end < 0 ? text.slice(1) : text.slice(1, end);
    const rest = end < 0 ? '' : text.slice(end + 1);
    return pick(name, rest, players);
  }
  // ganzer Name (auch mit Leerzeichen), der längste passende zuerst
  const lower = fold(text);
  const full = players
    .filter((p) => {
      const n = fold(p.name);
      return lower.startsWith(n) && (lower.length === n.length || /\s/.test(lower[n.length]!));
    })
    .sort((a, b) => b.name.length - a.name.length);
  if (full.length > 0 && (full.length === 1 || full[0]!.name.length > full[1]!.name.length)) {
    return { ok: true, player: full[0]!, rest: text.slice(full[0]!.name.length) };
  }
  const word = text.split(/\s/, 1)[0] ?? '';
  return pick(word, text.slice(word.length), players);
}

/** Genau dieser Name oder ein eindeutiger Anfang. */
function pick(name: string, rest: string, players: readonly ChatPlayer[]): Resolved {
  const wanted = fold(name.trim());
  if (wanted === '') return { ok: false, error: 'notFound', name };
  const exact = players.filter((p) => fold(p.name) === wanted);
  if (exact.length === 1) return { ok: true, player: exact[0]!, rest };
  const prefix = players.filter((p) => fold(p.name).startsWith(wanted));
  if (exact.length === 0 && prefix.length === 1) return { ok: true, player: prefix[0]!, rest };
  return { ok: false, error: exact.length + prefix.length === 0 ? 'notFound' : 'ambiguous', name: name.trim() };
}

function parseFun(fun: FunCommandName, args: string, players: readonly ChatPlayer[], selfId: EmpireId): ParsedChatInput {
  if (fun === 'dance') return { kind: 'fun', fun, text: danceMessage() };
  if (args.trim() === '') return { kind: 'error', error: 'snowballUsage' };
  const resolved = resolvePlayer(args.trim().replace(/^@/, ''), players);
  if (!resolved.ok) return { kind: 'error', error: resolved.error, name: resolved.name };
  if (resolved.player.id === selfId) return { kind: 'error', error: 'self', command: fun };
  return { kind: 'fun', fun, text: snowballMessage(resolved.player.name) };
}

/** Zerlegt die Eingabe in eine Nachricht oder einen Befehl. */
export function parseChatInput(input: string, players: readonly ChatPlayer[], selfId: EmpireId): ParsedChatInput {
  const trimmed = input.trim();
  if (trimmed.startsWith('//')) return { kind: 'send', text: trimmed.slice(1) };
  if (!trimmed.startsWith('/')) return { kind: 'send', text: input };
  const match = /^\/(\S*)\s*([\s\S]*)$/.exec(trimmed)!;
  const command = fold(match[1]!);
  const args = match[2]!;
  if ((FUN_COMMANDS as readonly string[]).includes(command)) return parseFun(command as FunCommandName, args, players, selfId);
  if (!(CHAT_COMMANDS as readonly string[]).includes(command)) return { kind: 'error', error: 'unknown', command: match[1]! };
  const name = command as ChatCommandName;

  switch (name) {
    case 'help':
      return { kind: 'help' };
    case 'create':
    case 'join': {
      const room = args.split(/\s+/)[0] ?? '';
      return room === '' || /\s/.test(args.trim()) ? { kind: 'error', error: 'usage', command: name } : { kind: name, room };
    }
    case 'leave': {
      const room = args.trim();
      if (/\s/.test(room)) return { kind: 'error', error: 'usage', command: name };
      return { kind: 'leave', room: room === '' ? null : room };
    }
    case 'msg':
    case 'block':
    case 'unblock':
    case 'report': {
      if (args.trim() === '') return { kind: 'error', error: 'usage', command: name };
      const resolved = resolvePlayer(args, players);
      if (!resolved.ok) return { kind: 'error', error: resolved.error, name: resolved.name };
      const target = resolved.player;
      if (target.id === selfId) return { kind: 'error', error: 'self', command: name };
      const rest = resolved.rest.trim();
      if (name === 'msg') return target.isAI ? { kind: 'error', error: 'ai', command: name } : { kind: 'msg', target, text: rest };
      if (name === 'report') return { kind: 'report', target, reason: rest };
      return rest === '' ? { kind: name, target } : { kind: 'error', error: 'usage', command: name };
    }
  }
}
