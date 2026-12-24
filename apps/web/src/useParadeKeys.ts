import { useEffect } from 'react';
import { discover, showEgg } from './game/easterEggs';
import { useI18n } from './i18n/I18nContext';
import { TYPING } from './useTabKeys';

const SEQUENCE = ['arrowup', 'arrowup', 'arrowdown', 'arrowdown', 'arrowleft', 'arrowright', 'arrowleft', 'arrowright', 'b', 'a'] as const;

/** Stand der Tastenfolge nach einer weiteren Taste; nach einem Fehlgriff zählt auch ein neuer Anfang (↑ ↑ ↑ …). */
export function sequenceStep(done: number, key: string): number {
  const pressed = key.toLowerCase();
  if (pressed === SEQUENCE[done]) return done + 1;
  // Dreimal ↑: Die letzten beiden sind schon wieder der Anfang
  if (pressed === SEQUENCE[0]) return done === 2 ? 2 : 1;
  return 0;
}

/** ↑ ↑ ↓ ↓ ← → ← → B A lässt alle Flotten vorbeifliegen (Phase 169); nicht beim Schreiben. */
export function useParadeKeys(): void {
  const { m } = useI18n();
  const text = m.eggs.parade;
  useEffect(() => {
    let done = 0;
    const onKey = (event: KeyboardEvent) => {
      if (event.target instanceof Element && event.target.closest(TYPING)) return;
      done = sequenceStep(done, event.key);
      if (done < SEQUENCE.length) return;
      done = 0;
      showEgg({ kind: 'parade' });
      showEgg({ kind: 'line', text });
      discover('parade');
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [text]);
}
