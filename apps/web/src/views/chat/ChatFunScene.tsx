import { useEffect, useRef, useState } from 'react';
import type { EmpireId } from '@quadrant-reign/game-core';
import { FUN_FRESH_MS, type ChatFun } from '../../game/chatFun';
import { centerOf, showEgg } from '../../game/easterEggs';
import { useReducedMotion } from '../../useReducedMotion';

const SNOW = ['var(--snow)', 'var(--snow-shade)'] as const;

/** Tanz oder Schneeball statt des Befehls (Phase 169); gespielt wird die Szene nur, solange die Nachricht frisch ist. */
export function ChatFunScene({ fun, text, sentAt, self }: { fun: ChatFun; text: string; sentAt: number; self: EmpireId }) {
  const ref = useRef<HTMLSpanElement>(null);
  const reduced = useReducedMotion();
  const [fresh] = useState(() => Math.abs(Date.now() - sentAt) < FUN_FRESH_MS);
  const hit = fun.kind === 'snowball' && fun.targetId === self;
  useEffect(() => {
    if (!fresh || reduced || fun.kind !== 'snowball' || !ref.current) return;
    // Wer getroffen wird, bekommt den Schnee mitten auf den Bildschirm
    showEgg({ kind: 'sparks', at: hit ? { x: window.innerWidth / 2, y: window.innerHeight / 2 } : centerOf(ref.current), colors: SNOW, big: hit });
    // nur beim Erscheinen der Nachricht
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return (
    <span ref={ref} className={`chat-text chat-fun${fresh ? ` ${fun.kind}` : ''}`} data-testid="chat-fun">
      <span aria-hidden="true" className="chat-fun-icon">
        {fun.kind === 'dance' ? '🕺' : '❄️'}
      </span>{' '}
      {text}
    </span>
  );
}
