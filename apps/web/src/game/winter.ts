/**
 * Wintereffekte (Phase 162): welcher Schmuck an einem Tag zu sehen ist. Reine Darstellung nach dem Kalender des
 * Geräts, kein Einfluss auf das Spiel.
 */
import { trySetItem, type StorageLike } from './persistence';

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
export const SLEIGH_INTERVAL_MS = 5 * 60_000;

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
  if (storage) trySetItem(storage, GREETING_KEY, greetingMark(greeting, now));
}

/** Ein Paket, das vom Schlitten fällt und unten liegen bleibt, bis es ausgepackt wird oder verschwindet (reine Darstellung) */
export interface SleighGift {
  id: number;
  /** Abwurfstelle im Fenster in Pixeln */
  x: number;
  y: number;
  /** Weg bis zur Landestelle in Pixeln */
  dx: number;
  dy: number;
  /** Farbe 1–4 wie die Lichterkette */
  light: 1 | 2 | 3 | 4;
  /** Maßstab, Drehung (Grad), Falldauer und Verzögerung (s) */
  scale: number;
  spin: number;
  seconds: number;
  delay: number;
}

/** Mehr Pakete gibt es nie gleichzeitig, auch bei schnellem Klicken */
export const MAX_GIFTS = 18;
/** Halbe Größe der Klickfläche: So weit bleiben Pakete vom Fensterrand weg */
export const GIFT_MARGIN_PX = 26;
/** So breit verteilen sich die Pakete eines Klicks; jedes bekommt einen eigenen Platz, damit sie sich kaum verdecken */
const GIFT_SPREAD_PX = 400;
/** Reihenfolge der Plätze: benachbarte Pakete fallen nicht direkt nacheinander */
const GIFT_SLOTS = [2, 4, 0, 5, 1, 3] as const;
export const GIFTS_PER_CLICK = GIFT_SLOTS.length;

/** Lässt an der Stelle (x, y) bis zu `wanted` Pakete fallen, die im Fenster landen; ist die Grenze erreicht, kommen nur so viele dazu, wie noch passen. */
export function dropGifts(
  gifts: readonly SleighGift[],
  from: { x: number; y: number },
  size: { width: number; height: number },
  wanted: number = GIFTS_PER_CLICK,
  random: () => number = Math.random,
): SleighGift[] {
  const firstId = gifts.reduce((max, g) => Math.max(max, g.id), 0) + 1;
  const count = Math.max(0, Math.min(wanted, GIFTS_PER_CLICK, MAX_GIFTS - gifts.length));
  const spread = Math.min(GIFT_SPREAD_PX, size.width - 2 * GIFT_MARGIN_PX);
  const left = Math.max(GIFT_MARGIN_PX, Math.min(size.width - GIFT_MARGIN_PX - spread, from.x - spread / 2));
  const added = GIFT_SLOTS.slice(0, count).map((slot, i): SleighGift => {
    const landing = left + ((slot + 0.4 + random() * 0.2) / GIFTS_PER_CLICK) * spread;
    return {
      id: firstId + i,
      ...from,
      dx: landing - from.x,
      dy: size.height - GIFT_MARGIN_PX - from.y,
      light: (((firstId + i) % 4) + 1) as SleighGift['light'],
      scale: 0.9 + random() * 0.3,
      // Eine ganze Umdrehung, am Ende leicht schief
      spin: (random() < 0.5 ? -360 : 360) + (random() - 0.5) * 24,
      seconds: 1.7 + random(),
      delay: i * 0.09,
    };
  });
  return [...gifts, ...added];
}

/** Darf der Schlitten jetzt fliegen? Merkt sich den Flug, wenn ja. */
export function claimSleighFlight(storage: StorageLike | null, now: number): boolean {
  const last = Number(storage?.getItem(SLEIGH_KEY) ?? 0);
  // Ein Zeitpunkt in der Zukunft (Uhr verstellt) zählt nicht
  if (last <= now && now - last < SLEIGH_INTERVAL_MS) return false;
  // Lässt sich der Flug nicht merken (Speicher voll), fliegt der Schlitten nicht, sonst käme er ständig
  return storage === null || trySetItem(storage, SLEIGH_KEY, String(now));
}
