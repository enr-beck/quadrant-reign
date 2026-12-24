/**
 * Format der Datei `/worlds.json` (Phase 165): Liste der Spielwelten für jeden Web-Build, unabhängig von seiner Version.
 *
 * DAUERHAFTER VERTRAG: Stabile Welten behalten ihre Oberfläche beliebig lange, eine alte Oberfläche liest also neuere
 * Dateien. Felder dürfen deshalb nur dazukommen, nie umbenannt, entfernt oder umgedeutet werden (`worldsFile.test.ts`).
 * Erzeugt wird die Datei beim Deploy aus `deploy/worlds.json` (`deploy/worlds-json.mjs`).
 */
export const WORLDS_FILE_FORMAT = 1;

/** Pfad des Einzelspiels auf der Webseite */
export const SOLO_WEB_PATH = '/solo/';

/** Pfad der Oberfläche einer Welt auf der Webseite, z. B. `/w/vega/` */
export function worldWebPath(id: string): string {
  return `/w/${id}/`;
}

export interface WorldsFileWorld {
  id: string;
  /** Eigenname, wird nicht übersetzt */
  name: string;
  /** Adresse des Spielservers der Welt relativ zur Adresse des Spielservers (`/` oder `/w/vega`) */
  path: string;
  /** Adresse der Oberfläche der Welt auf der Webseite, beginnt und endet mit `/` */
  webPath: string;
  /** Deploy-Kanal (`edge`, `stable`); unbekannte Werte sind erlaubt */
  channel: string;
  /** geplante Eröffnung (ISO 8601), sonst null */
  opensAt: string | null;
}

export interface WorldsFile {
  formatVersion: number;
  /** Welten in Anzeigereihenfolge */
  worlds: WorldsFileWorld[];
  /** Einzelspiel; null, wenn die Seite keins anbietet */
  solo: { webPath: string } | null;
}

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
/** Nur Pfade derselben Seite: kein `//rechner`, kein Schema */
const isWebPath = (v: unknown): v is string => typeof v === 'string' && /^\/([a-z0-9-]+\/)*$/.test(v);

/**
 * Liest die Datei nachsichtig: unbekannte Felder und höhere Formatnummern stören nicht, ungültige Welten fallen weg.
 * null, wenn es keine Weltliste ist.
 */
export function parseWorldsFile(value: unknown): WorldsFile | null {
  if (!isRecord(value) || typeof value.formatVersion !== 'number' || !Array.isArray(value.worlds)) return null;
  const worlds: WorldsFileWorld[] = [];
  for (const raw of value.worlds as unknown[]) {
    if (!isRecord(raw)) continue;
    const { id, name, path, webPath, channel, opensAt } = raw;
    if (typeof id !== 'string' || !/^[a-z][a-z0-9-]*$/.test(id) || typeof name !== 'string' || name === '') continue;
    if (typeof path !== 'string' || !path.startsWith('/') || !isWebPath(webPath)) continue;
    worlds.push({ id, name, path, webPath, channel: typeof channel === 'string' ? channel : 'edge', opensAt: typeof opensAt === 'string' ? opensAt : null });
  }
  const solo = isRecord(value.solo) && isWebPath(value.solo.webPath) ? { webPath: value.solo.webPath } : null;
  return { formatVersion: value.formatVersion, worlds, solo };
}
