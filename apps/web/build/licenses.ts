/**
 * Lizenzhinweise der ausgelieferten Bibliotheken (Phase 171): liest beim Build die Lizenztexte aller Laufzeit-Abhängigkeiten
 * von apps/web (samt deren Abhängigkeiten) aus node_modules und stellt sie als virtuelles Modul `virtual:licenses` bereit.
 * MIT & Co. verlangen, dass Copyright-Vermerk und Lizenztext mitgeliefert werden. Der Build bricht ab, wenn ein Paket keine
 * Lizenzdatei hat oder ein Paket im Bündel landet, das hier fehlt. Läuft nur in Node (Vite, Vitest).
 */
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { Plugin } from 'vite';
import type { LicenseGroup } from '../src/legal/licenses.ts';

const WEB_DIR = fileURLToPath(new URL('../', import.meta.url));
/** Eigene Pakete des Monorepos */
const OWN_SCOPE = '@quadrant-reign/';

const VIRTUAL_ID = 'virtual:licenses';
const RESOLVED_ID = `\0${VIRTUAL_ID}`;

interface PackageJson {
  name: string;
  version: string;
  license?: string;
  dependencies?: Record<string, string>;
}

const readPackage = (dir: string) => JSON.parse(readFileSync(join(dir, 'package.json'), 'utf8')) as PackageJson;

/** Ordner eines Pakets, gesucht wie in Node: node_modules von `from` aufwärts */
function packageDir(name: string, from: string): string {
  for (let dir = from; ; dir = dirname(dir)) {
    const candidate = join(dir, 'node_modules', name);
    if (existsSync(join(candidate, 'package.json'))) return candidate;
    if (dirname(dir) === dir) throw new Error(`Paket ${name} nicht gefunden (npm install?)`);
  }
}

/** Alle Laufzeit-Abhängigkeiten ab `root`, Pakete mit gleichem Lizenztext zusammengefasst. */
export function collectLicenses(root: string = WEB_DIR): LicenseGroup[] {
  const groups = new Map<string, LicenseGroup>();
  const seen = new Set<string>();
  const visit = (from: string) => {
    for (const name of Object.keys(readPackage(from).dependencies ?? {})) {
      if (name.startsWith(OWN_SCOPE)) continue;
      const dir = packageDir(name, from);
      if (seen.has(dir)) continue;
      seen.add(dir);
      const { version, license } = readPackage(dir);
      const file = readdirSync(dir).find((f) => /^(licen[sc]e|copying)(\.(md|txt))?$/i.test(f));
      if (!license || !file) throw new Error(`Paket ${name} hat keine Lizenzangabe oder keine Lizenzdatei`);
      const text = readFileSync(join(dir, file), 'utf8').replace(/\r\n/g, '\n').trim();
      const group = groups.get(text) ?? { license, text, packages: [] };
      group.packages.push({ name, version });
      groups.set(text, group);
      visit(dir);
    }
  };
  visit(root);
  return [...groups.values()];
}

/** Paketname zu einer Datei in node_modules, sonst null */
export function bundledPackage(moduleId: string): string | null {
  const path = moduleId.replaceAll('\\', '/');
  const at = path.lastIndexOf('/node_modules/');
  if (at < 0) return null;
  return /^(?:@[^/]+\/)?[^/]+/.exec(path.slice(at + '/node_modules/'.length))?.[0] ?? null;
}

export function licensesPlugin(): Plugin {
  return {
    name: 'quadrant-reign-licenses',
    resolveId(id) {
      return id === VIRTUAL_ID ? RESOLVED_ID : undefined;
    },
    load(id) {
      return id === RESOLVED_ID ? `export default ${JSON.stringify(collectLicenses())};` : undefined;
    },
    generateBundle(_options, bundle) {
      const listed = new Set(collectLicenses().flatMap((g) => g.packages.map((p) => p.name)));
      for (const chunk of Object.values(bundle)) {
        if (chunk.type !== 'chunk') continue;
        for (const id of chunk.moduleIds) {
          const name = bundledPackage(id);
          if (name && !listed.has(name)) this.error(`Lizenzhinweis fehlt: ${name} ist im Bündel, steht aber nicht in den dependencies von apps/web`);
        }
      }
    },
  };
}
