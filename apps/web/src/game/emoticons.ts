/**
 * Emojis im Chat: Textsmileys wie :( werden bei der Anzeige zum Emoji, die Nachricht selbst bleibt unverändert
 * (Server, Verlauf und Meldungen behalten den getippten Text). Dazu die Auswahl hinter dem Emoji-Knopf.
 */
import type { ChatReactionId } from '@quadrant-reign/game-core';

/** Textsmileys und ihr Emoji; ein Smiley gilt nur als eigenes Wort (z. B. nicht in „http://“). */
export const EMOTICONS: readonly { emoji: string; codes: readonly string[] }[] = [
  { emoji: '🙂', codes: [':)', ':-)'] },
  { emoji: '😀', codes: [':D', ':-D'] },
  { emoji: '😆', codes: ['xD', 'XD'] },
  { emoji: '😊', codes: ['^^', '^_^'] },
  { emoji: '😉', codes: [';)', ';-)'] },
  { emoji: '😛', codes: [':P', ':-P', ':p', ':-p'] },
  { emoji: '😮', codes: [':O', ':-O', ':o', ':-o'] },
  { emoji: '😕', codes: [':/', ':-/'] },
  { emoji: '😐', codes: [':|', ':-|'] },
  { emoji: '🙁', codes: [':(', ':-('] },
  { emoji: '😢', codes: [":'(", ":'-("] },
  { emoji: '😠', codes: ['>:(', '>:-('] },
  { emoji: '😎', codes: ['8-)', 'B-)'] },
  { emoji: '😇', codes: ['O:)', 'O:-)'] },
  { emoji: '😈', codes: ['>:)', '>:-)'] },
  { emoji: '😘', codes: [':*', ':-*'] },
  { emoji: '❤️', codes: ['<3'] },
  { emoji: '💔', codes: ['</3'] },
];

/** Emoji der Chat-Reaktionen (Phase 118); Protokoll und Server kennen nur die Kennungen. */
export const REACTION_EMOJI: Readonly<Record<ChatReactionId, string>> = {
  like: '👍',
  love: '❤️',
  laugh: '😂',
  wow: '😮',
  sad: '😢',
  fire: '🔥',
};

/** Auswahl hinter dem Emoji-Knopf: die Smileys von oben und ein paar passende zum Spiel */
export const EMOJI_PICKER: readonly string[] = [
  ...EMOTICONS.map((e) => e.emoji),
  '👍',
  '👎',
  '👋',
  '🤝',
  '🎉',
  '🔥',
  '🚀',
  '🛸',
  '⚔️',
  '🛡️',
  '💥',
  '💰',
  '🏆',
  '🌌',
];

const EMOJI_BY_CODE = new Map(EMOTICONS.flatMap((e) => e.codes.map((code) => [code, e.emoji] as const)));

/** Erster Textsmiley eines Emojis (als Tipp im Emoji-Knopf), sonst undefined */
export function emoticonFor(emoji: string): string | undefined {
  return EMOTICONS.find((e) => e.emoji === emoji)?.codes[0];
}

const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
// Längere zuerst, damit >:) nicht als :) erkannt wird. Davor Anfang oder Leerraum, danach Ende, Leerraum oder Satzzeichen.
const PATTERN = new RegExp(
  `(^|\\s)(${[...EMOJI_BY_CODE.keys()].sort((a, b) => b.length - a.length).map(escape).join('|')})(?=$|\\s|[.,!?;:])`,
  'g',
);

/** Ersetzt freistehende Textsmileys durch Emojis, z. B. „schade :(“ → „schade 🙁“. */
export function replaceEmoticons(text: string): string {
  return text.replace(PATTERN, (_, before: string, code: string) => before + EMOJI_BY_CODE.get(code)!);
}
