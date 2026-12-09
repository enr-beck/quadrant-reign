/**
 * Kurze Hinweistöne per Web Audio (0.57.1) – ohne Klangdateien. Browser spielen Ton erst nach einer Nutzeraktion
 * ab (Autoplay-Sperre); der AudioContext wird deshalb erst beim ersten Ton angelegt und bei Bedarf fortgesetzt.
 * Klappt das nicht (keine Nutzeraktion, kein Web Audio), bleibt es still.
 */
import type { NotifySound } from './notifications';

/** Klangfarbe je Klang (Standard: Dreieck) */
const WAVES: Partial<Record<NotifySound, OscillatorType>> = { radar: 'sine', siren: 'sawtooth', bubble: 'sine', ping: 'sine' };

/** Lautstärke je Klang relativ zu den anderen (Sägezahn klingt lauter) */
const LEVELS: Partial<Record<NotifySound, number>> = { siren: 0.5 };

/** Tonfolgen je Klang: Frequenz in Hz und Dauer in Sekunden. */
const PATTERNS: Record<NotifySound, readonly (readonly [number, number])[]> = {
  alert: [
    [880, 0.12],
    [660, 0.12],
    [880, 0.12],
    [660, 0.18],
  ],
  good: [
    [523, 0.1],
    [659, 0.1],
    [784, 0.18],
  ],
  info: [[740, 0.14]],
  chime: [
    [1047, 0.16],
    [784, 0.24],
  ],
  ping: [[1568, 0.22]],
  radar: [
    [988, 0.08],
    [988, 0.08],
    [988, 0.08],
  ],
  fanfare: [
    [392, 0.1],
    [523, 0.1],
    [659, 0.1],
    [784, 0.26],
  ],
  siren: [
    [587, 0.16],
    [784, 0.16],
    [587, 0.16],
    [784, 0.16],
  ],
  bubble: [
    [440, 0.06],
    [554, 0.06],
    [659, 0.06],
    [880, 0.1],
  ],
};

let context: AudioContext | null = null;

function audioContext(): AudioContext | null {
  if (context) return context;
  const Ctor = typeof window === 'undefined' ? undefined : (window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext);
  if (!Ctor) return null;
  try {
    context = new Ctor();
  } catch {
    return null;
  }
  return context;
}

/** Spielt den Klang in der Lautstärke 0 … 1. */
export function playTone(tone: NotifySound, volume: number): void {
  const ctx = audioContext();
  if (!ctx || volume <= 0) return;
  if (ctx.state === 'suspended') void ctx.resume().catch(() => undefined);
  let at = ctx.currentTime + 0.02;
  for (const [freq, duration] of PATTERNS[tone]) {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = WAVES[tone] ?? 'triangle';
    osc.frequency.value = freq;
    // weich ein- und ausblenden, sonst knackt es
    gain.gain.setValueAtTime(0, at);
    gain.gain.linearRampToValueAtTime(0.25 * volume * (LEVELS[tone] ?? 1), at + 0.01);
    gain.gain.linearRampToValueAtTime(0, at + duration);
    osc.connect(gain).connect(ctx.destination);
    osc.start(at);
    osc.stop(at + duration + 0.02);
    at += duration + 0.03;
  }
}
