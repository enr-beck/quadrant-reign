#!/usr/bin/env node
// Writes /worlds.json, the list of game worlds that every web build reads, whatever its version (phase 165).
//
//   node deploy/worlds-json.mjs [deploy/worlds.json] > worlds.json
//
// The format is a permanent contract (packages/game-core/src/worldsFile.ts): stable worlds keep their web interface for as
// long as they like, so old builds read newer files. Only add fields, never rename or remove one.
// apps/server/test/worldsJson.test.ts checks that the game reads this output completely.
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const FORMAT_VERSION = 1;

const source = process.argv[2] ?? fileURLToPath(new URL('./worlds.json', import.meta.url));
const { worlds } = JSON.parse(readFileSync(source, 'utf8'));
if (!Array.isArray(worlds) || worlds.length === 0) throw new Error(`no worlds in ${source}`);

const file = {
  formatVersion: FORMAT_VERSION,
  worlds: worlds.map(({ id, name, path, channel, opensAt }) => {
    if (!/^[a-z][a-z0-9-]{0,31}$/.test(id) || typeof name !== 'string' || typeof path !== 'string') throw new Error(`invalid world ${JSON.stringify({ id, name, path })}`);
    return { id, name, path, webPath: `/w/${id}/`, channel: channel ?? 'edge', opensAt: opensAt ?? null };
  }),
  solo: { webPath: '/solo/' },
};
process.stdout.write(`${JSON.stringify(file, null, 2)}\n`);
