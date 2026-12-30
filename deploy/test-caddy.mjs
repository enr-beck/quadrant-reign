#!/usr/bin/env node
// Checks the routes of the Caddyfile written by deploy/setup-server.sh with a real Caddy (phase 165): WebSocket upgrades
// and /health reach the game server of the right world, everything else the right web build. Sites of other projects are
// imported and do not disturb the game.
//
//   node deploy/test-caddy.mjs [path to caddy]     (default: caddy from PATH)
//
// Runs on localhost with plain HTTP, fake game servers and web builds in a temporary folder; changes nothing else.
import { execFileSync, spawn } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import http from 'node:http';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const caddy = process.argv[2] ?? 'caddy';
const SITE = 'example.org';
const GAME_SITE = 'game.example.net';
const OLD_GAME_SITE = `quadrant-reign.${SITE}`;
const OTHER_SITE = `other-project.${SITE}`;
const CADDY_PORT = 18080;
const START_WAIT_MS = 10_000;

const work = mkdtempSync(path.join(tmpdir(), 'caddy-test-'));
const slashes = (p) => p.replaceAll('\\', '/');
const write = (file, text) => {
  mkdirSync(path.dirname(path.join(work, file)), { recursive: true });
  writeFileSync(path.join(work, file), text);
};
const { worlds } = JSON.parse(readFileSync(path.join(here, 'worlds.json'), 'utf8'));
write('web/current/index.html', 'web:newest');
write('web/current/assets/a.js', 'asset:newest');
write('web/current/website/page.json', 'page');
write('web/public/worlds.json', 'worlds');
write('conf/imprint.json', 'imprint');
write('sites/other-project.caddy', `http://${OTHER_SITE}:${CADDY_PORT} {\n\trespond "other project"\n}\n`);
for (const w of worlds) {
  write(`web/worlds/${w.id}/current/index.html`, `web:${w.id}`);
  write(`web/worlds/${w.id}/current/assets/a.js`, `asset:${w.id}`);
  write(`web/worlds/${w.id}/current/sw.js`, `sw:${w.id}`);
}

// Fake game servers: name themselves and the path they were asked for
const servers = await Promise.all(
  worlds.map(async (w) => {
    const server = http.createServer((req, res) => res.end(`server:${w.id}${req.url}`));
    server.on('upgrade', (req, socket) => {
      socket.write(`HTTP/1.1 101 Switching Protocols\r\nConnection: Upgrade\r\nUpgrade: websocket\r\nX-World: ${w.id}${req.url}\r\n\r\n`);
      socket.end();
    });
    await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
    return { world: w, server, port: server.address().port };
  }),
);

const print = (...gameSite) => execFileSync('bash', [slashes(path.join(here, 'setup-server.sh')), SITE, 'https://example.org', 'unused', ...gameSite], {
  encoding: 'utf8',
  env: {
    ...process.env,
    PRINT_CADDYFILE: '1',
    CADDY_TEST_WEB_DIR: slashes(path.join(work, 'web')),
    CADDY_TEST_CONF_DIR: slashes(path.join(work, 'conf')),
    CADDY_TEST_SITES_DIR: slashes(path.join(work, 'sites')),
  },
});
let caddyfile = print(GAME_SITE);
for (const { world, port } of servers) caddyfile = caddyfile.replaceAll(`127.0.0.1:${world.port}`, `127.0.0.1:${port}`);
// Plain HTTP on a local port, no certificates, no admin port
caddyfile = caddyfile.replace(`\n${GAME_SITE}, ${OLD_GAME_SITE} {`, `\nhttp://${GAME_SITE}:${CADDY_PORT}, http://${OLD_GAME_SITE}:${CADDY_PORT} {`).replace(`\n${SITE} {`, `\nhttp://${SITE}:${CADDY_PORT} {`);
writeFileSync(path.join(work, 'Caddyfile'), `{\n\tadmin off\n\tauto_https off\n}\n${caddyfile}`);

let log = '';
const child = spawn(caddy, ['run', '--config', path.join(work, 'Caddyfile'), '--adapter', 'caddyfile'], { stdio: ['ignore', 'pipe', 'pipe'] });
child.stdout.on('data', (d) => (log += d));
child.stderr.on('data', (d) => (log += d));
child.on('error', (e) => (log += e.message));

const request = (url, { upgrade = false, host = GAME_SITE } = {}) =>
  new Promise((resolve, reject) => {
    const headers = { Host: host, ...(upgrade ? { Connection: 'Upgrade', Upgrade: 'websocket', 'Sec-WebSocket-Key': 'dGhlIHNhbXBsZSBub25jZQ==', 'Sec-WebSocket-Version': '13' } : {}) };
    const req = http.request({ host: '127.0.0.1', port: CADDY_PORT, path: url, headers, agent: false }, (res) => {
      let body = '';
      res.on('data', (d) => (body += d));
      res.on('end', () => resolve({ status: res.statusCode, body, headers: res.headers }));
    });
    req.on('upgrade', (res, socket) => {
      socket.destroy();
      resolve({ status: 101, body: `upgrade:${res.headers['x-world']}`, headers: res.headers });
    });
    req.on('error', reject);
    req.end();
  });

let failures = 0;
// Without an address of its own the game stays on the subdomain of the server
if (!print().includes(`\n${OLD_GAME_SITE} {`)) {
  failures++;
  console.log('  FAIL default address');
}
const expect = async (what, url, wanted, options) => {
  const r = await request(url, options).catch((e) => ({ status: 0, body: e.message, headers: {} }));
  const got = { body: r.body, status: r.status, location: r.headers.location, cache: r.headers['cache-control'], frame: r.headers['x-frame-options'] };
  const ok = Object.entries(wanted).every(([k, v]) => got[k] === v);
  if (!ok) failures++;
  console.log(`  ${ok ? 'ok  ' : 'FAIL'} ${what}${ok ? '' : ` – got ${JSON.stringify(got)}, wanted ${JSON.stringify(wanted)}`}`);
};

try {
  const deadline = Date.now() + START_WAIT_MS;
  while (!(await request('/').then(() => true, () => false))) {
    if (child.exitCode !== null || Date.now() > deadline) throw new Error(`Caddy did not start:\n${log}`);
    await new Promise((r) => setTimeout(r, 100));
  }
  for (const { id, path: serverPath } of worlds) {
    const base = serverPath === '/' ? '' : serverPath;
    await expect(`${id}: upgrade on ${serverPath}`, serverPath, { status: 101, body: `upgrade:${id}/` }, { upgrade: true });
    await expect(`${id}: health`, `${base}/health`, { body: `server:${id}/health` });
    await expect(`${id}: web interface`, `/w/${id}/`, { status: 200, body: `web:${id}`, cache: 'no-cache', frame: 'DENY' });
    await expect(`${id}: asset`, `/w/${id}/assets/a.js`, { body: `asset:${id}`, cache: 'public, max-age=31536000, immutable' });
    await expect(`${id}: service worker`, `/w/${id}/sw.js`, { body: `sw:${id}`, cache: 'no-cache' });
    await expect(`${id}: without slash`, `/w/${id}`, { status: 302, location: `/w/${id}/` });
    if (base) {
      await expect(`${id}: upgrade with slash`, `${base}/`, { status: 101, body: `upgrade:${id}/` }, { upgrade: true });
      await expect(`${id}: upgrade on the old address`, serverPath, { status: 101, body: `upgrade:${id}/` }, { upgrade: true, host: SITE });
      await expect(`${id}: health on the old address`, `${base}/health`, { body: `server:${id}/health` }, { host: SITE });
    }
  }
  await expect('unknown world', '/w/nowhere/', { status: 302, location: '/#worlds' });
  await expect('overview', '/', { status: 200, body: 'web:newest', cache: 'no-cache', frame: 'DENY' });
  await expect('overview asset', '/assets/a.js', { body: 'asset:newest', cache: 'public, max-age=31536000, immutable' });
  await expect('single player', '/solo/', { status: 200, body: 'web:newest', cache: 'no-cache' });
  await expect('single player asset', '/solo/assets/a.js', { body: 'asset:newest' });
  await expect('single player without slash', '/solo', { status: 302, location: '/solo/' });
  await expect('worlds.json', '/worlds.json', { status: 200, body: 'worlds', cache: 'no-cache' });
  await expect('imprint.json', '/imprint.json', { status: 200, body: 'imprint', cache: 'no-cache' });
  await expect('missing file', '/nothing.txt', { status: 404 });
  // Phase 173: softcapgames.com fetches these, under the former address too
  for (const host of [GAME_SITE, OLD_GAME_SITE]) {
    await expect(`page for the website on ${host}`, '/website/page.json', { status: 200, body: 'page' }, { host });
    await expect(`missing picture for the website on ${host}`, '/website/nothing.webp', { status: 404 }, { host });
  }
  await expect('old address in the browser', '/', { status: 302, location: `https://${GAME_SITE}/` }, { host: SITE });
  await expect('old address: upgrade for the main world', '/', { status: 101, body: `upgrade:${worlds.find((w) => w.path === '/').id}/` }, { upgrade: true, host: SITE });
  // Phase 172: the former address serves the same files (they show the move page) and still takes connections
  await expect('former web address', '/', { status: 200, body: 'web:newest' }, { host: OLD_GAME_SITE });
  await expect('former web address: world', '/w/vega/', { status: 200, body: 'web:vega' }, { host: OLD_GAME_SITE });
  await expect('former web address: upgrade', '/w/vega', { status: 101, body: 'upgrade:vega/' }, { upgrade: true, host: OLD_GAME_SITE });
  await expect('site of another project', '/', { status: 200, body: 'other project' }, { host: OTHER_SITE });
} catch (error) {
  failures++;
  console.error(error instanceof Error ? error.message : error);
} finally {
  child.kill();
  for (const { server } of servers) server.close();
  await new Promise((r) => (child.exitCode !== null || child.signalCode ? r() : child.once('exit', r)));
  rmSync(work, { recursive: true, force: true });
}
console.log(failures ? `${failures} check(s) failed` : 'all checks passed');
process.exit(failures ? 1 : 0);
