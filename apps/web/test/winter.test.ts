import { describe, expect, it } from 'vitest';
import type { StorageLike } from '../src/game/persistence';
import { claimSleighFlight, dismissGreeting, dropGifts, GIFT_MARGIN_PX, GIFTS_PER_CLICK, MAX_GIFTS, type SleighGift, isGreetingDismissed, SLEIGH_INTERVAL_MS, winterDecor } from '../src/game/winter';

function memoryStorage(): StorageLike {
  const data = new Map<string, string>();
  return { getItem: (k) => data.get(k) ?? null, setItem: (k, v) => void data.set(k, v), removeItem: (k) => void data.delete(k) };
}
/** Ortszeit, Monat 1–12 */
const day = (year: number, month: number, date: number, hour = 12) => new Date(year, month - 1, date, hour);

describe('Wintereffekte (Phase 162)', () => {
  it.each([
    ['30. November', day(2026, 11, 30, 23), false, false, null],
    ['1. Dezember', day(2026, 12, 1, 0), true, true, null],
    ['23. Dezember', day(2026, 12, 23, 23), true, true, null],
    ['24. Dezember', day(2026, 12, 24, 0), true, true, 'christmas'],
    ['26. Dezember', day(2026, 12, 26, 23), true, true, 'christmas'],
    ['27. Dezember', day(2026, 12, 27, 0), true, true, null],
    ['31. Dezember', day(2026, 12, 31, 0), true, true, 'newYear'],
    ['1. Januar', day(2027, 1, 1, 23), true, true, 'newYear'],
    ['2. Januar', day(2027, 1, 2, 0), true, true, null],
    ['6. Januar', day(2027, 1, 6, 23), true, true, null],
    ['7. Januar', day(2027, 1, 7, 0), true, false, null],
    ['29. Februar', day(2028, 2, 29, 23), true, false, null],
    ['1. März', day(2027, 3, 1, 0), false, false, null],
    ['Sommer', day(2027, 7, 24), false, false, null],
  ])('%s', (_name, now, snow, festive, greeting) => {
    expect(winterDecor(now)).toEqual({ snow, festive, greeting });
  });

  it('Gruß bleibt nach dem Schließen weg, auch über den Jahreswechsel, und kommt im nächsten Jahr wieder', () => {
    const storage = memoryStorage();
    dismissGreeting(storage, 'christmas', day(2026, 12, 24));
    expect(isGreetingDismissed(storage, 'christmas', day(2026, 12, 26))).toBe(true);
    expect(isGreetingDismissed(storage, 'newYear', day(2026, 12, 31))).toBe(false);
    dismissGreeting(storage, 'newYear', day(2026, 12, 31));
    expect(isGreetingDismissed(storage, 'newYear', day(2027, 1, 1))).toBe(true);
    expect(isGreetingDismissed(storage, 'newYear', day(2027, 12, 31))).toBe(false);
    expect(isGreetingDismissed(storage, 'christmas', day(2027, 12, 24))).toBe(false);
    expect(isGreetingDismissed(null, 'christmas', day(2026, 12, 24))).toBe(false);
  });

  it('Klick auf den Schlitten: Pakete landen im Fenster, mit eigener Kennung, höchstens MAX_GIFTS gleichzeitig', () => {
    const size = { width: 360, height: 700 };
    // Schlitten halb aus dem Bild: Die Pakete landen trotzdem ganz im Fenster
    for (const x of [-40, 180, 400]) {
      const gifts = dropGifts([], { x, y: 210 }, size);
      expect(gifts).toHaveLength(GIFTS_PER_CLICK);
      for (const g of gifts) {
        expect(g.x + g.dx).toBeGreaterThanOrEqual(GIFT_MARGIN_PX);
        expect(g.x + g.dx).toBeLessThanOrEqual(size.width - GIFT_MARGIN_PX);
        expect(g.y + g.dy).toBe(size.height - GIFT_MARGIN_PX);
      }
    }
    // Ausgepackte Pakete fehlen; die Kennungen bleiben trotzdem eindeutig
    const second = dropGifts(dropGifts([], { x: 0, y: 0 }, size).slice(-1), { x: 0, y: 0 }, size);
    expect(new Set(second.map((g) => g.id)).size).toBe(GIFTS_PER_CLICK + 1);
    let many: SleighGift[] = [];
    for (let i = 0; i < 10; i++) many = dropGifts(many, { x: 0, y: 0 }, size);
    expect(many).toHaveLength(MAX_GIFTS);
    // Aus der Mütze fällt nur eines (Phase 169)
    expect(dropGifts([], { x: 0, y: 0 }, size, 1)).toHaveLength(1);
  });

  it('Schlitten fliegt höchstens alle fünf Minuten; eine verstellte Uhr sperrt ihn nicht', () => {
    const storage = memoryStorage();
    const start = day(2026, 12, 24).getTime();
    expect(claimSleighFlight(storage, start)).toBe(true);
    expect(claimSleighFlight(storage, start + SLEIGH_INTERVAL_MS - 1)).toBe(false);
    expect(claimSleighFlight(storage, start + SLEIGH_INTERVAL_MS)).toBe(true);
    expect(claimSleighFlight(storage, start)).toBe(true);
  });
});
