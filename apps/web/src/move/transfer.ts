/**
 * Umzug von GitHub Pages auf den eigenen Server (Phase 138). Der Browser trennt localStorage nach Adresse (Origin),
 * deshalb nimmt die alte Seite die Daten des Spiels mit: gepackt (gzip) im Fragment der Ziel-URL (`#import=…`).
 * Das Fragment geht nie an einen Server; die neue Seite entfernt es gleich nach dem Übernehmen.
 *
 * Sitzungen von Konten reisen nicht mit (die URL landet im Browserverlauf, der synchronisiert werden kann):
 * Kontospieler melden sich auf der neuen Adresse neu an. Nur ein Imperium ohne Konto behält sein Token, sonst wäre es verloren.
 */
import { loadOnlineRecord, ONLINE_KEY } from '../game/online';
import { SAVE_KEY, type StorageLike } from '../game/persistence';
import { currentServerUrl } from './address';

/** Alle Einträge des Spiels beginnen so; andere Seiten unter derselben Adresse (github.io) bleiben unberührt. */
export const TRANSFER_PREFIX = 'quadrant-reign.';
export const IMPORT_HASH = '#import=';
/** Fragment höchstens so lang (Zeichen); Firefox kappt URLs bei 1 MB, Chromium bei 2 MB. Ein Einzelspiel braucht gepackt ≈ 0,4 MB. */
export const MAX_TRANSFER_LENGTH = 900_000;

export type TransferEntries = Record<string, string>;

/** Einträge des Spiels zum Mitnehmen; der Online-Zugang nur ohne Konto-Sitzung und mit der heutigen Serveradresse. */
export function collectTransfer(storage: StorageLike & { length: number; key(index: number): string | null }, serverUrl: string): TransferEntries {
  const entries: TransferEntries = {};
  for (let i = 0; i < storage.length; i++) {
    const key = storage.key(i);
    if (key === null || !key.startsWith(TRANSFER_PREFIX) || key === ONLINE_KEY) continue;
    const value = storage.getItem(key);
    if (value !== null) entries[key] = value;
  }
  const online = loadOnlineRecord(storage);
  if (online?.token) entries[ONLINE_KEY] = JSON.stringify({ ...online, url: currentServerUrl(online.url, serverUrl), session: null, username: null });
  return entries;
}

export function hasSave(entries: TransferEntries): boolean {
  return SAVE_KEY in entries;
}

async function pipe(bytes: Uint8Array, stream: CompressionStream | DecompressionStream): Promise<Uint8Array> {
  const out = new Blob([bytes as BlobPart]).stream().pipeThrough(stream);
  return new Uint8Array(await new Response(out).arrayBuffer());
}

function toBase64Url(bytes: Uint8Array): string {
  let binary = '';
  const CHUNK = 0x8000;
  for (let i = 0; i < bytes.length; i += CHUNK) binary += String.fromCharCode(...bytes.subarray(i, i + CHUNK));
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function fromBase64Url(text: string): Uint8Array {
  const binary = atob(text.replace(/-/g, '+').replace(/_/g, '/'));
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return bytes;
}

export async function encodeTransfer(entries: TransferEntries): Promise<string> {
  return toBase64Url(await pipe(new TextEncoder().encode(JSON.stringify(entries)), new CompressionStream('gzip')));
}

/** Liest das Fragment; null bei allem, was nicht genau eine Liste von Text-Einträgen des Spiels ist. */
export async function decodeTransfer(text: string): Promise<TransferEntries | null> {
  try {
    const json = new TextDecoder().decode(await pipe(fromBase64Url(text), new DecompressionStream('gzip')));
    const parsed: unknown = JSON.parse(json);
    if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) return null;
    const entries: TransferEntries = {};
    for (const [key, value] of Object.entries(parsed)) {
      if (!key.startsWith(TRANSFER_PREFIX) || typeof value !== 'string') return null;
      entries[key] = value;
    }
    return entries;
  } catch {
    return null;
  }
}

/** Ziel-URL mit den Daten im Fragment; null, wenn sie zu lang würde. */
export function transferUrl(target: string, encoded: string): string | null {
  if (encoded.length > MAX_TRANSFER_LENGTH) return null;
  return `${target.replace(/\/+$/, '')}/${IMPORT_HASH}${encoded}`;
}

/** Text nach `#import=` oder null, wenn die Seite ohne Übertragung aufgerufen wurde. */
export function importFromHash(hash: string): string | null {
  return hash.startsWith(IMPORT_HASH) && hash.length > IMPORT_HASH.length ? hash.slice(IMPORT_HASH.length) : null;
}

/** Gibt es auf der neuen Adresse schon ein Einzelspiel, das die Übertragung ersetzen würde? */
export function saveConflict(storage: StorageLike, entries: TransferEntries): boolean {
  return hasSave(entries) && storage.getItem(SAVE_KEY) !== null;
}

/**
 * Übernimmt die Einträge. Vorhandenes auf der neuen Adresse bleibt (dort wurde schon gespielt bzw. eingestellt);
 * nur das Einzelspiel wird ersetzt, wenn der Spieler das gewählt hat. Gibt die Zahl der geschriebenen Einträge zurück.
 */
export function applyTransfer(storage: StorageLike, entries: TransferEntries, replaceSave: boolean): number {
  let written = 0;
  for (const [key, value] of Object.entries(entries)) {
    if (storage.getItem(key) !== null && !(key === SAVE_KEY && replaceSave)) continue;
    storage.setItem(key, value);
    written++;
  }
  return written;
}
