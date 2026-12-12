/**
 * Spielanleitung im Spiel: wandelt docs/gameplay*.md beim Build in HTML um (virtuelles Modul
 * `virtual:gameplay-docs`) und legt die Screenshots dazu in den Build. Läuft nur in Node (Vite, Vitest).
 */
import { createReadStream, existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join, normalize, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { marked } from 'marked';
import type { Plugin } from 'vite';

export const DOCS_DIR = fileURLToPath(new URL('../../../docs/', import.meta.url));
export const SCREENSHOTS_DIR = join(DOCS_DIR, 'screenshots');
/** Anleitung je Sprache der Oberfläche */
export const GAMEPLAY_FILES = { de: 'gameplay.de.md', en: 'gameplay.md' } as const;
/** Adresse der Screenshots im Spiel, relativ zur Seite */
export const SCREENSHOT_URL = './gameplay/screenshots/';
/** Dateiendung der Screenshots (WebP statt PNG seit 0.88.0, hält das Repo klein) */
export const SCREENSHOT_EXT = '.webp';

const VIRTUAL_ID = 'virtual:gameplay-docs';
const RESOLVED_ID = `\0${VIRTUAL_ID}`;

/** Entfernt Abschnitte, die nur auf GitHub erscheinen sollen. */
export function stripAppSkip(markdown: string): string {
  return markdown.replace(/<!-- app:skip -->[\s\S]*?<!-- \/app:skip -->\n?/g, '');
}

/** Markdown → HTML für die Seite im Spiel: Bilder auf die Build-Adresse umgeschrieben und verzögert geladen. */
export function renderGameplayDoc(markdown: string): string {
  const html = marked.parse(stripAppSkip(markdown), { async: false, gfm: true });
  return html.replace(/<img\s([^>]*?)src="screenshots\//g, `<img loading="lazy" $1src="${SCREENSHOT_URL}`);
}

/** Alle Bildpfade (relativ zu docs/screenshots), auf die eine Anleitung verweist. */
export function screenshotRefs(markdown: string): string[] {
  return [...markdown.matchAll(/(?:\]\(|src=")screenshots\/([^)"\s]+)/g)].map((m) => m[1]!);
}

function renderAll(): Record<keyof typeof GAMEPLAY_FILES, string> {
  return {
    de: renderGameplayDoc(readFileSync(join(DOCS_DIR, GAMEPLAY_FILES.de), 'utf8')),
    en: renderGameplayDoc(readFileSync(join(DOCS_DIR, GAMEPLAY_FILES.en), 'utf8')),
  };
}

/** Alle Screenshot-Dateien als Pfade relativ zu docs/screenshots, z. B. „de/01-start.webp“. */
function listScreenshots(): string[] {
  if (!existsSync(SCREENSHOTS_DIR)) return [];
  return readdirSync(SCREENSHOTS_DIR, { recursive: true, encoding: 'utf8' })
    .map((f) => f.split(sep).join('/'))
    .filter((f) => f.endsWith(SCREENSHOT_EXT));
}

export function gameplayDocsPlugin(): Plugin {
  return {
    name: 'quadrant-reign-gameplay-docs',
    resolveId(id) {
      return id === VIRTUAL_ID ? RESOLVED_ID : undefined;
    },
    load(id) {
      if (id !== RESOLVED_ID) return undefined;
      for (const file of Object.values(GAMEPLAY_FILES)) this.addWatchFile(join(DOCS_DIR, file));
      return `export default ${JSON.stringify(renderAll())};`;
    },
    configureServer(server) {
      // Dev-Server: Screenshots direkt aus docs/screenshots ausliefern
      server.middlewares.use('/gameplay/screenshots/', (req, res, next) => {
        const rel = decodeURIComponent((req.url ?? '').split('?')[0]!).replace(/^\/+/, '');
        const file = normalize(join(SCREENSHOTS_DIR, rel));
        if (!/^[\w/-]+\.webp$/.test(rel) || !file.startsWith(SCREENSHOTS_DIR) || !existsSync(file) || !statSync(file).isFile()) {
          next();
          return;
        }
        res.setHeader('Content-Type', 'image/webp');
        createReadStream(file).pipe(res);
      });
    },
    generateBundle() {
      for (const rel of listScreenshots()) {
        this.emitFile({ type: 'asset', fileName: `gameplay/screenshots/${rel}`, source: readFileSync(join(SCREENSHOTS_DIR, rel)) });
      }
    },
  };
}
