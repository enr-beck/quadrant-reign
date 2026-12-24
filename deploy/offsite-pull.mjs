// Fetches the encrypted backup sets of the game server to this PC (phase 168, docs/offsite-backup.md).
// Needs Node and ssh only; runs on Windows, Linux and macOS:
//
//   node deploy/offsite-pull.mjs --host qr-offsite@<server> --key <ssh key> --dir <folder> [--keep-days 14]
//
// Per world and UTC day it keeps the newest set, as <dir>/<world>/<set>.tar.age. Days missed while the PC was off are
// fetched later as long as the server still has them (48 hours). Copies older than --keep-days are deleted first, also
// when the server cannot be reached. The files are encrypted on the server; this PC needs no key for them.
// Exit code: 0 ok, 1 something failed (also if the newest copy of a world is older than two days), 2 wrong call.
import { spawn } from 'node:child_process';
import { closeSync, existsSync, mkdirSync, openSync, readdirSync, readSync, renameSync, rmSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { parseArgs } from 'node:util';

const DAY_MS = 24 * 60 * 60 * 1000;
const STALE_MS = 2 * DAY_MS;
const DEFAULT_KEEP_DAYS = 14;
const AGE_HEADER = 'age-encryption.org/v1';
const WORLD = /^[a-z][a-z0-9-]{0,31}$/;
const SET = /^(\d{4})-(\d{2})-(\d{2})T(\d{2})-(\d{2})-(\d{2})Z-tick\d+(?:-\d+)?$/;
const SUFFIX = '.tar.age';

const usage = () => {
  console.error('usage: node offsite-pull.mjs --host <user@server> --key <ssh key> --dir <folder> [--keep-days 14]');
  process.exit(2);
};

let values;
try {
  ({ values } = parseArgs({ options: { host: { type: 'string' }, key: { type: 'string' }, dir: { type: 'string' }, 'keep-days': { type: 'string' } } }));
} catch {
  usage();
}
const { host, key, dir } = values;
const keepDays = Number(values['keep-days'] ?? DEFAULT_KEEP_DAYS);
if (!host || host.startsWith('-') || !key || !dir || !Number.isInteger(keepDays) || keepDays < 1) usage();

const log = (text) => console.log(`${new Date().toISOString()} ${text}`);
let failed = false;
const fail = (text) => {
  failed = true;
  console.error(`${new Date().toISOString()} ERROR ${text}`);
};

/** Time of a set from its name (UTC), null for other names. */
function timeOf(set) {
  const m = SET.exec(set);
  return m ? Date.UTC(+m[1], +m[2] - 1, +m[3], +m[4], +m[5], +m[6]) : null;
}

/** Stored copies of a world, oldest first. */
function copiesOf(world) {
  const folder = join(dir, world);
  if (!existsSync(folder)) return [];
  return readdirSync(folder).filter((f) => f.endsWith(SUFFIX) && timeOf(f.slice(0, -SUFFIX.length)) !== null).sort();
}

/** Deletes expired copies and unfinished downloads; only files with our own names. */
function prune(now) {
  if (!existsSync(dir)) return;
  for (const world of readdirSync(dir).filter((w) => WORLD.test(w) && statSync(join(dir, w)).isDirectory())) {
    for (const file of readdirSync(join(dir, world))) {
      const part = file.endsWith(`${SUFFIX}.part`);
      if (!part && !file.endsWith(SUFFIX)) continue;
      const at = timeOf(file.slice(0, file.indexOf(SUFFIX)));
      if (at === null || (!part && now - at <= keepDays * DAY_MS)) continue;
      rmSync(join(dir, world, file));
      if (!part) log(`deleted (older than ${keepDays} days): ${world}/${file}`);
    }
  }
}

/** Runs one request on the server; stdout goes to `target` (a file) or is returned as text. */
function request(words, target) {
  return new Promise((resolve, reject) => {
    const out = target === undefined ? 'pipe' : openSync(target, 'w');
    // BatchMode: never wait for a password or a question, this runs unattended
    const args = ['-T', '-i', key, '-o', 'BatchMode=yes', '-o', 'IdentitiesOnly=yes', '-o', 'ConnectTimeout=20', '-o', 'ServerAliveInterval=15', host, ...words];
    const child = spawn(process.env.OFFSITE_TEST_SSH ?? 'ssh', args, { stdio: ['ignore', out, 'pipe'], windowsHide: true });
    let text = '';
    let errors = '';
    child.stdout?.on('data', (d) => (text += d));
    child.stderr.on('data', (d) => (errors += d));
    const close = () => typeof out === 'number' && closeSync(out);
    child.on('error', (error) => (close(), reject(error)));
    child.on('close', (code) => (close(), code === 0 ? resolve(text) : reject(new Error(errors.trim() || `ssh ended with code ${code}`))));
  });
}

function startsLikeAge(file) {
  const fd = openSync(file, 'r');
  try {
    const head = Buffer.alloc(AGE_HEADER.length);
    readSync(fd, head, 0, head.length, 0);
    return head.toString('latin1') === AGE_HEADER;
  } finally {
    closeSync(fd);
  }
}

const now = Date.now();
prune(now);
try {
  const newest = new Map(); // "<world> <day>" → set; the list is sorted, later sets win
  const worlds = new Set();
  for (const line of (await request(['list'])).split(/\r?\n/).filter(Boolean)) {
    const [world, set] = line.split(' ');
    if (!WORLD.test(world) || timeOf(set ?? '') === null) throw new Error('unexpected answer from the server');
    worlds.add(world);
    newest.set(`${world} ${set.slice(0, 10)}`, set);
  }
  if (worlds.size === 0) fail('the server has no backups');
  for (const [id, set] of newest) {
    const world = id.split(' ')[0];
    const day = set.slice(0, 10);
    const held = copiesOf(world).filter((f) => f.startsWith(day));
    if (now - timeOf(set) > keepDays * DAY_MS || held.includes(set + SUFFIX)) continue;
    mkdirSync(join(dir, world), { recursive: true });
    const file = join(dir, world, set + SUFFIX);
    try {
      await request(['get', world, set], `${file}.part`);
      if (!startsLikeAge(`${file}.part`)) throw new Error('the file is not encrypted with age');
      renameSync(`${file}.part`, file);
      log(`fetched ${world}/${set} (${Math.ceil(statSync(file).size / 1024)} KB)`);
      // One copy per day: the newer one replaces an earlier copy of the same day
      for (const old of held) rmSync(join(dir, world, old));
    } catch (error) {
      rmSync(`${file}.part`, { force: true });
      fail(`${world}/${set}: ${error.message}`);
    }
  }
  for (const world of worlds) {
    const last = copiesOf(world).at(-1);
    if (!last || now - timeOf(last.slice(0, -SUFFIX.length)) > STALE_MS) fail(`${world}: the newest copy is older than two days`);
  }
} catch (error) {
  fail(error.message);
}
log(failed ? 'finished with errors' : 'finished');
process.exitCode = failed ? 1 : 0;
