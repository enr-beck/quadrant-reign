import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import type { StorageLike } from '../src/game/persistence';
import { de } from '../src/i18n/de';
import { en } from '../src/i18n/en';
import { newsEntries as deEntries } from '../src/i18n/de/newsEntries';
import { newsEntries as enEntries } from '../src/i18n/en/newsEntries';
import { createI18n } from '../src/i18n/i18n';
import { NEWS_KINDS } from '../src/i18n/newsItems';
import { hasUnseenNews, LATEST_VERSION, loadSeenVersion, markNewsSeen, NEWS, NEWS_SEEN_KEY, releaseDate } from '../src/news';

function memoryStorage(): StorageLike & { data: Map<string, string> } {
  const data = new Map<string, string>();
  return {
    data,
    getItem: (k) => data.get(k) ?? null,
    setItem: (k, v) => void data.set(k, v),
    removeItem: (k) => void data.delete(k),
  };
}

/** "0.10.0" → [0, 10, 0] zum Vergleichen */
const parts = (v: string) => v.split('.').map(Number);
const newer = (a: string, b: string) => {
  const [x, y] = [parts(a), parts(b)];
  for (let i = 0; i < 3; i++) if (x[i] !== y[i]) return x[i]! > y[i]!;
  return false;
};

describe('Neuigkeiten', () => {
  it('Versionen eindeutig, neueste zuerst', () => {
    expect(new Set(NEWS.map((n) => n.version)).size).toBe(NEWS.length);
    for (let i = 1; i < NEWS.length; i++) expect(newer(NEWS[i - 1]!.version, NEWS[i]!.version)).toBe(true);
    expect(LATEST_VERSION).toBe(NEWS[0]!.version);
    // Commit-Zeitpunkt mit Zeitzone, neueste zuerst
    for (const n of NEWS) expect(n.published).toMatch(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}[+-]\d{2}:\d{2}$/);
    for (let i = 1; i < NEWS.length; i++) {
      expect(Date.parse(NEWS[i - 1]!.published)).toBeGreaterThan(Date.parse(NEWS[i]!.published));
    }
  });

  it('jeder Punkt hat eine Art (Neu, Geändert, Behoben), in beiden Sprachen gleich und in dieser Reihenfolge', () => {
    for (const { version } of NEWS) {
      const kinds = deEntries[version].items.map((item) => item.kind);
      expect(enEntries[version].items.map((item) => item.kind), version).toEqual(kinds);
      expect(kinds.every((k) => NEWS_KINDS.includes(k)), version).toBe(true);
      const order = kinds.map((k) => NEWS_KINDS.indexOf(k));
      expect(order, version).toEqual([...order].sort((a, b) => a - b));
      // Das Etikett nennt die Art: der Text wiederholt sie nicht
      for (const item of [...deEntries[version].items, ...enEntries[version].items]) {
        expect(item.text, version).not.toMatch(/^(Neu|New|Geändert|Changed|Behoben|Fixed):/);
      }
    }
    for (const messages of [de, en]) expect(Object.keys(messages.news.kinds)).toEqual([...NEWS_KINDS]);
  });

  it('geänderte Werte: in beiden Sprachen gleich viele, ab zwei je Punkt, mit eindeutiger Bezeichnung und echtem Unterschied', () => {
    let withValues = 0;
    for (const { version } of NEWS) {
      deEntries[version].items.forEach((item, i) => {
        const other = enEntries[version].items[i]!;
        expect(other.values?.length, `${version} #${i}`).toBe(item.values?.length);
        for (const values of [item.values, other.values]) {
          if (!values) continue;
          expect(values.length, `${version} #${i}: ein einzelner Wert gehört in den Satz`).toBeGreaterThanOrEqual(2);
          expect(new Set(values.map((v) => v.label)).size, version).toBe(values.length);
          for (const v of values) {
            expect(v.label && v.before && v.after, version).toBeTruthy();
            expect(v.before, `${version}: ${v.label}`).not.toBe(v.after);
          }
        }
        if (item.values) withValues++;
      });
    }
    expect(withValues).toBeGreaterThan(0);
  });

  it('Datum und Uhrzeit der Veröffentlichung in der Zeitzone des Spielers', () => {
    const release = NEWS.find((n) => n.version === '0.17.0')!;
    expect(releaseDate(release)).toBe('2026-12-05');
    expect(createI18n('de').fmtDateTime(release.published, 'Europe/Berlin')).toBe('5.12.2026, 21:21');
    expect(createI18n('en').fmtDateTime(release.published, 'UTC')).toBe('12/5/2026, 8:21 PM');
  });

  it('jede Version hat Titel und Punkte in beiden Sprachen – und nur diese', () => {
    const versions = NEWS.map((n) => n.version).sort();
    for (const entries of [deEntries, enEntries]) {
      expect(Object.keys(entries).sort()).toEqual(versions);
      for (const v of versions) {
        expect(entries[v].title.length).toBeGreaterThan(0);
        expect(entries[v].items.length).toBeGreaterThan(0);
      }
    }
  });

  it('CHANGELOG.md enthält jede Version mit Datum', () => {
    const changelog = readFileSync(new URL('../../../CHANGELOG.md', import.meta.url), 'utf8');
    const headings = [...changelog.matchAll(/^## \[(\d+\.\d+\.\d+)\] - (\d{4}-\d{2}-\d{2})$/gm)].map((m) => ({ version: m[1], date: m[2] }));
    expect(headings).toEqual(NEWS.map((n) => ({ version: n.version, date: releaseDate(n) })));
  });

  it('alle package.json tragen die neueste Version', () => {
    for (const file of ['../../../package.json', '../../../packages/game-core/package.json', '../../server/package.json', '../package.json']) {
      const pkg = JSON.parse(readFileSync(new URL(file, import.meta.url), 'utf8')) as { name: string; version: string };
      expect({ name: pkg.name, version: pkg.version }).toEqual({ name: pkg.name, version: LATEST_VERSION });
    }
  });

  it('ungelesen bis zum Öffnen, auch beim ersten Start', () => {
    const storage = memoryStorage();
    expect(hasUnseenNews(loadSeenVersion(storage))).toBe(true);
    markNewsSeen(storage);
    expect(storage.data.get(NEWS_SEEN_KEY)).toBe(LATEST_VERSION);
    expect(hasUnseenNews(loadSeenVersion(storage))).toBe(false);
    storage.setItem(NEWS_SEEN_KEY, '0.1.0');
    expect(hasUnseenNews(loadSeenVersion(storage))).toBe(true);
    // Phase 165: Eine neuere Welt hat ihre Neuigkeiten schon gezeigt; diese Fassung setzt den Merker nicht zurück
    storage.setItem(NEWS_SEEN_KEY, '99.0.0');
    expect(hasUnseenNews(loadSeenVersion(storage))).toBe(false);
    markNewsSeen(storage);
    expect(storage.data.get(NEWS_SEEN_KEY)).toBe('99.0.0');
  });

  it('ohne Speicher kein Fehler', () => {
    expect(loadSeenVersion(null)).toBeNull();
    expect(() => markNewsSeen(null)).not.toThrow();
  });
});
