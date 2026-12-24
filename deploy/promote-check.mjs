#!/usr/bin/env node
// Status report before a version goes to the stable (live) worlds (phase 157): which version every world runs,
// the newest version tag, and what changed in between – protocol, game-core and the CHANGELOG entries.
// Used by the skills /promote and /release; changes nothing.
//
//   node deploy/promote-check.mjs [--tag v0.112.0] [--base https://5-222-85-223.sslip.io] [--web https://quadrant-reign.5-222-85-223.sslip.io]
//
// Exit code 0; the line "verdict:" at the end sums up: up-to-date, promote, protocol-differs, rollback or unknown.
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';

const args = process.argv.slice(2);
const option = (name) => {
  const i = args.indexOf(name);
  return i >= 0 ? args[i + 1] : undefined;
};
const BASE = (option('--base') ?? 'https://5-222-85-223.sslip.io').replace(/\/$/, '');
// The web interface lives on its own subdomain (deploy/setup-server.sh, phase 165: every world under /w/<id>/)
const WEB = (option('--web') ?? BASE.replace('://', '://quadrant-reign.')).replace(/\/$/, '');
const HEALTH_TIMEOUT_MS = 8000;
const MAX_ENTRY_LENGTH = 140;

const git = (...a) => execFileSync('git', a, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim();
const gitOrNull = (...a) => {
  try {
    return git(...a);
  } catch {
    return null;
  }
};
const parseVersion = (v) => v.replace(/^v/, '').split('.').map(Number);
const compare = (a, b) => {
  const [x, y] = [parseVersion(a), parseVersion(b)];
  for (let i = 0; i < 3; i++) if (x[i] !== y[i]) return x[i] - y[i];
  return 0;
};
const protocolAt = (tag) => {
  const source = gitOrNull('show', `${tag}:packages/game-core/src/protocol.ts`);
  return source?.match(/^export const PROTOCOL_VERSION = (\d+);/m)?.[1] ?? null;
};

gitOrNull('fetch', '--tags', '--quiet', 'origin');
const tags = git('tag', '-l', 'v[0-9]*.[0-9]*.[0-9]*', '--sort=-v:refname').split('\n').filter(Boolean);
const tag = option('--tag') ?? tags[0];
if (!tag || !tags.includes(tag)) {
  console.log(`tag ${tag ?? '(none)'} not found`);
  console.log('verdict: unknown');
  process.exit(0);
}

// Worlds as configured now (the tag may predate the channel field)
const worlds = JSON.parse(readFileSync(new URL('./worlds.json', import.meta.url), 'utf8')).worlds;
const health = await Promise.all(
  worlds.map(async (w) => {
    const url = `${BASE}${w.path === '/' ? '' : w.path}/health`;
    try {
      // /health answers 503 with the same JSON when the world is stalled
      const res = await fetch(url, { signal: AbortSignal.timeout(HEALTH_TIMEOUT_MS) });
      return await res.json();
    } catch (error) {
      return { status: `unreachable (${error instanceof Error ? error.name : 'error'})` };
    }
  }),
);

const webVersion = async (path) => {
  try {
    const res = await fetch(`${WEB}${path}version.json`, { signal: AbortSignal.timeout(HEALTH_TIMEOUT_MS) });
    return res.ok ? ((await res.json()).version ?? null) : null;
  } catch {
    return null;
  }
};
const [overviewWeb, ...web] = await Promise.all(['/', ...worlds.map((w) => `/w/${w.id}/`)].map(webVersion));

const hours = (seconds) => (typeof seconds === 'number' ? `${Math.round(seconds / 360) / 10} h` : '?');
console.log(`newest tag: ${tags[0]}${tag !== tags[0] ? ` · chosen: ${tag}` : ''} · protocol ${protocolAt(tag) ?? '?'} · overview and single player: web ${overviewWeb ?? '?'}`);
console.log('');
console.log('world    channel  version   web       protocol  status    up');
worlds.forEach((w, i) => {
  const h = health[i];
  console.log(
    [w.id.padEnd(8), (w.channel ?? 'edge').padEnd(8), String(h.version ?? '?').padEnd(9), String(web[i] ?? '?').padEnd(9), String(h.protocol ?? '?').padEnd(9), String(h.status).padEnd(9), hours(h.uptimeSeconds)].join(' '),
  );
});

const stableVersions = [...new Set(worlds.flatMap((w, i) => (w.channel === 'stable' && health[i].version ? [health[i].version] : [])))];
const edge = worlds.map((w, i) => ({ w, h: health[i] })).find(({ w }) => (w.channel ?? 'edge') === 'edge');
console.log('');
if (stableVersions.length === 0) {
  console.log('stable worlds: no version known (unreachable?)');
  console.log('verdict: unknown');
  process.exit(0);
}
if (edge?.h.version) console.log(`edge (${edge.w.id}) runs ${edge.h.version}${edge.h.version === tag.slice(1) ? ` since ${hours(edge.h.uptimeSeconds)} (restarts reset this)` : ''}`);

const oldest = stableVersions.sort(compare)[0];
const verdicts = new Set();
// A world whose web interface does not match its server (patches aside) has no own web build yet: a protocol change locks its players out
const minorOf = (v) => v?.split('.').slice(0, 2).join('.');
const withoutOwnWeb = worlds.filter((w, i) => w.channel === 'stable' && health[i].version && minorOf(web[i]) !== minorOf(health[i].version)).map((w) => w.id);
if (withoutOwnWeb.length > 0) console.log(`web interface does not match the server: ${withoutOwnWeb.join(', ')}`);
for (const version of stableVersions) {
  const from = `v${version}`;
  const ids = worlds.filter((w, i) => w.channel === 'stable' && health[i].version === version).map((w) => w.id);
  const order = compare(tag, from);
  if (order === 0) {
    console.log(`${ids.join(', ')} ${version}: already on ${tag}`);
    verdicts.add('up-to-date');
    continue;
  }
  if (!tags.includes(from)) {
    console.log(`${ids.join(', ')} ${version}: no tag ${from} – cannot compare`);
    verdicts.add('unknown');
    continue;
  }
  const [older, newer] = order > 0 ? [from, tag] : [tag, from];
  const gameCore = gitOrNull('diff', '--name-only', older, newer, '--', 'packages/game-core/src')?.split('\n').filter(Boolean) ?? [];
  const server = gitOrNull('diff', '--name-only', older, newer, '--', 'apps/server/src')?.split('\n').filter(Boolean) ?? [];
  const [p1, p2] = [protocolAt(from), protocolAt(tag)];
  console.log(`${ids.join(', ')} ${version} → ${tag.slice(1)}${order < 0 ? ' (OLDER: this is a rollback)' : ''}`);
  console.log(`  protocol ${p1 ?? '?'} → ${p2 ?? '?'}${p1 !== p2 ? '  ← differs' : ''}`);
  console.log(`  game-core: ${gameCore.length} file(s) changed${gameCore.length ? ` (${gameCore.slice(0, 6).map((f) => f.replace('packages/game-core/src/', '')).join(', ')}${gameCore.length > 6 ? ', …' : ''})` : ''}`);
  console.log(`  server: ${server.length} file(s) changed`);
  verdicts.add(order < 0 ? 'rollback' : p1 !== p2 && ids.some((id) => withoutOwnWeb.includes(id)) ? 'protocol-differs' : 'promote');
}

// CHANGELOG entries after the oldest stable version up to the chosen tag (as the tag has them)
if (compare(tag, `v${oldest}`) > 0) {
  const changelog = gitOrNull('show', `${tag}:CHANGELOG.md`) ?? '';
  console.log('');
  console.log(`CHANGELOG ${oldest} → ${tag.slice(1)}:`);
  for (const section of changelog.split(/^## \[/m).slice(1)) {
    const version = section.slice(0, section.indexOf(']'));
    if (!/^\d+\.\d+\.\d+$/.test(version) || compare(version, oldest) <= 0 || compare(version, tag) > 0) continue;
    console.log(`  ${version}`);
    for (const line of section.split('\n')) {
      if (!line.startsWith('- ')) continue;
      const text = line.slice(2).replace(/\*\*|`/g, '');
      const sentence = text.split(/(?<=\.)\s/)[0];
      console.log(`    - ${sentence.length > MAX_ENTRY_LENGTH ? `${sentence.slice(0, MAX_ENTRY_LENGTH - 1)}…` : sentence}`);
    }
  }
}

const order = ['unknown', 'rollback', 'protocol-differs', 'promote', 'up-to-date'];
console.log('');
console.log(`verdict: ${order.find((v) => verdicts.has(v))}`);
