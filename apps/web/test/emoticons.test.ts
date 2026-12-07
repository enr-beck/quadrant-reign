import { describe, expect, it } from 'vitest';
import { EMOJI_PICKER, EMOTICONS, emoticonFor, replaceEmoticons } from '../src/game/emoticons';

describe('Emojis im Chat', () => {
  it('ersetzt freistehende Textsmileys', () => {
    expect(replaceEmoticons('schade :(')).toBe('schade 🙁');
    expect(replaceEmoticons(':) gut gemacht :D')).toBe('🙂 gut gemacht 😀');
    expect(replaceEmoticons(':) :) :)')).toBe('🙂 🙂 🙂');
    expect(replaceEmoticons('ich <3 diesen Quadranten')).toBe('ich ❤️ diesen Quadranten');
    expect(replaceEmoticons("na toll :'(")).toBe('na toll 😢');
    // Satzzeichen direkt danach
    expect(replaceEmoticons('hallo ;-), wie gehts?')).toBe('hallo 😉, wie gehts?');
  });

  it('längere Smileys gehen vor', () => {
    expect(replaceEmoticons('>:) gleich knallts')).toBe('😈 gleich knallts');
    expect(replaceEmoticons('>:( schon wieder')).toBe('😠 schon wieder');
    expect(replaceEmoticons('O:) unschuldig')).toBe('😇 unschuldig');
    expect(replaceEmoticons('vorbei </3')).toBe('vorbei 💔');
  });

  it('lässt Smileys in Wörtern, Links und Zahlen stehen', () => {
    for (const text of ['https://example.org/a', 'Zeit 10:30', 'Plan:Pause', 'a:)b', 'x:D', 'Mixdown', '3<3']) {
      expect(replaceEmoticons(text), text).toBe(text);
    }
  });

  it('Textsmileys eindeutig, Auswahl ohne Doppelte, Tipp nennt den ersten Smiley', () => {
    const codes = EMOTICONS.flatMap((e) => e.codes);
    expect(new Set(codes).size).toBe(codes.length);
    expect(new Set(EMOJI_PICKER).size).toBe(EMOJI_PICKER.length);
    expect(emoticonFor('🙁')).toBe(':(');
    expect(emoticonFor('🚀')).toBeUndefined();
  });
});
