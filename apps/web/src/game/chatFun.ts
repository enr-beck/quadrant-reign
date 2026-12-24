/**
 * Spaßbefehle im Chat (Phase 169): `/dance` und `/snowball <spieler>`. Verschickt wird der Befehl selbst als gewöhnliche
 * Nachricht (Name statt Kennung, damit ihn auch ältere Versionen lesbar zeigen); jeder Client macht daraus eine Szene
 * in seiner Sprache. Der Server weiß nichts davon.
 */
import type { EmpireId } from '@quadrant-reign/game-core';
import type { Messages } from '../i18n/de';

export const FUN_COMMANDS = ['dance', 'snowball'] as const;
export type FunCommandName = (typeof FUN_COMMANDS)[number];

/** So lange nach dem Senden wird die Szene noch gespielt; im älteren Verlauf steht nur der Text */
export const FUN_FRESH_MS = 10_000;

export type ChatFun = { kind: 'dance' } | { kind: 'snowball'; targetId: EmpireId; name: string };

const SNOWBALL = '/snowball ';

export const danceMessage = (): string => '/dance';
export const snowballMessage = (name: string): string => `${SNOWBALL}${name}`;

/** Szene zu einer Nachricht, oder null für gewöhnlichen Text; ein Ziel, das es nicht gibt, bleibt Text. */
export function chatFun(text: string, empires: Readonly<Record<EmpireId, { name: string }>>): ChatFun | null {
  if (text === danceMessage()) return { kind: 'dance' };
  if (!text.startsWith(SNOWBALL)) return null;
  const name = text.slice(SNOWBALL.length);
  const target = Object.entries(empires).find(([, e]) => e.name === name);
  return target ? { kind: 'snowball', targetId: target[0], name } : null;
}

/** Nachricht, wie sie im Chat und in Hinweisen steht: Szenen in der Sprache des Lesers, alles andere unverändert */
export function chatFunText(t: Messages['eggs']['chat'], text: string, empires: Readonly<Record<EmpireId, { name: string }>>): string {
  const fun = chatFun(text, empires);
  if (!fun) return text;
  return fun.kind === 'dance' ? t.dance : t.snowball(fun.name);
}
