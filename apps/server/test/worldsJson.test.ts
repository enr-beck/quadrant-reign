import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { SOLO_WEB_PATH, WORLDS_FILE_FORMAT, parseWorldsFile, worldWebPath } from '@quadrant-reign/game-core';
import { describe, expect, it } from 'vitest';

const deploy = (file: string) => fileURLToPath(new URL(`../../../deploy/${file}`, import.meta.url));

// Phase 165: Der Deploy erzeugt die Datei mit einem eigenen Skript (ohne TypeScript), das Spiel liest sie mit parseWorldsFile
describe('deploy/worlds-json.mjs', () => {
  it('erzeugt eine /worlds.json, die das Spiel vollständig liest', () => {
    const file: unknown = JSON.parse(execFileSync(process.execPath, [deploy('worlds-json.mjs')], { encoding: 'utf8' }));
    const parsed = parseWorldsFile(file);
    expect(parsed).toEqual(file);
    expect(parsed?.formatVersion).toBe(WORLDS_FILE_FORMAT);
    expect(parsed?.solo?.webPath).toBe(SOLO_WEB_PATH);
    expect(parsed?.worlds.map((w) => w.id)).toEqual(['vega', 'altair', 'prisma']);
    for (const world of parsed!.worlds) expect(world.webPath).toBe(worldWebPath(world.id));
  });
});
