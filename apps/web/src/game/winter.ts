/**
 * Wintereffekte (Phase 162): welcher Schmuck an einem Tag zu sehen ist. Reine Darstellung nach dem Kalender des
 * Geräts, kein Einfluss auf das Spiel.
 */
import type { StorageLike } from './persistence';

export type Greeting = 'christmas' | 'newYear';

export interface WinterDecor {
  /** Schneefall und Schneekappen: Dezember bis Ende Februar */
  snow: boolean;
  /** Lichterkette, Mützen und Schlitten: 1. Dezember bis 6. Januar */
  festive: boolean;
  /** Grußkarte in der Kommandozentrale: 24.–26. Dezember bzw. 31. Dezember und 1. Januar */
  greeting: Greeting | null;
}

export const NO_WINTER: WinterDecor = { snow: false, festive: false, greeting: null };

const GREETING_KEY = 'quadrant-reign.greeting';
const SLEIGH_KEY = 'quadrant-reign.sleigh';
/** Frühestens so lange nach dem letzten Flug kommt der Schlitten wieder, auch nach dem Neuladen */
export const SLEIGH_INTERVAL_MS = 10 * 60_000;

export function winterDecor(now: Date): WinterDecor {
  const month = now.getMonth() + 1;
  const day = now.getDate();
  const greeting = month === 12 && day >= 24 && day <= 26 ? 'christmas' : (month === 12 && day === 31) || (month === 1 && day === 1) ? 'newYear' : null;
  return { snow: month === 12 || month <= 2, festive: month === 12 || (month === 1 && day <= 6), greeting };
}

/** Kennung eines Grußes, damit er jedes Jahr einmal erscheint; Silvester und Neujahr zählen als derselbe. */
function greetingMark(greeting: Greeting, now: Date): string {
  const year = greeting === 'newYear' && now.getMonth() === 11 ? now.getFullYear() + 1 : now.getFullYear();
  return `${greeting}-${year}`;
}

export function isGreetingDismissed(storage: StorageLike | null, greeting: Greeting, now: Date): boolean {
  return storage?.getItem(GREETING_KEY) === greetingMark(greeting, now);
}

export function dismissGreeting(storage: StorageLike | null, greeting: Greeting, now: Date): void {
  storage?.setItem(GREETING_KEY, greetingMark(greeting, now));
}

/** Darf der Schlitten jetzt fliegen? Merkt sich den Flug, wenn ja. */
export function claimSleighFlight(storage: StorageLike | null, now: number): boolean {
  const last = Number(storage?.getItem(SLEIGH_KEY) ?? 0);
  // Ein Zeitpunkt in der Zukunft (Uhr verstellt) zählt nicht
  if (last <= now && now - last < SLEIGH_INTERVAL_MS) return false;
  storage?.setItem(SLEIGH_KEY, String(now));
  return true;
}
