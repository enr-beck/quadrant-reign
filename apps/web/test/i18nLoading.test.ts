import { afterEach, describe, expect, it, vi } from 'vitest';
import { en } from '../src/i18n/en';
import { newsEntries as deNews } from '../src/i18n/de/newsEntries';

/** Frisches i18n-Modul ohne die in test/setup.ts hinterlegten Texte */
async function freshI18n() {
  vi.resetModules();
  return import('../src/i18n/i18n');
}

afterEach(() => {
  vi.doUnmock('../src/i18n/en');
  vi.resetModules();
});

describe('Sprachdateien bei Bedarf laden', () => {
  it('lädt nur die angeforderte Sprache, einmalig', async () => {
    const i18n = await freshI18n();
    expect(i18n.loadedMessages('de')).toBeUndefined();
    expect(i18n.loadedMessages('en')).toBeUndefined();
    expect(() => i18n.createI18n('en')).toThrow(/nicht geladen/);
    const first = i18n.loadMessages('en');
    expect(i18n.loadMessages('en')).toBe(first);
    const messages = await first;
    expect(messages.app.tabs).toEqual(en.app.tabs);
    expect(i18n.loadedMessages('de')).toBeUndefined();
    expect(i18n.createI18n('en').m).toBe(messages);
  });

  it('Neuigkeiten getrennt von den übrigen Texten', async () => {
    const i18n = await freshI18n();
    await i18n.loadMessages('de');
    expect(i18n.loadedNewsEntries('de')).toBeUndefined();
    const entries = await i18n.loadNewsEntries('de');
    expect(Object.keys(entries)).toEqual(Object.keys(deNews));
    expect(i18n.loadedNewsEntries('de')).toBe(entries);
    expect(i18n.loadedNewsEntries('en')).toBeUndefined();
  });

  it('Ersatzsprache, wenn die gewünschte nicht lädt; danach neuer Versuch möglich', async () => {
    vi.resetModules();
    vi.doMock('../src/i18n/en', () => {
      throw new Error('offline');
    });
    const i18n = await import('../src/i18n/i18n');
    await expect(i18n.loadMessagesWithFallback('en')).resolves.toBe('de');
    expect(i18n.loadedMessages('de')).toBeDefined();
    expect(i18n.loadedMessages('en')).toBeUndefined();
    await expect(i18n.loadMessages('en')).rejects.toThrow();
    vi.doUnmock('../src/i18n/en');
    await expect(i18n.loadMessages('en')).resolves.toBeDefined();
  });
});
