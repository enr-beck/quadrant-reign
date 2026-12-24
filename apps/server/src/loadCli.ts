/**
 * Lastmessung je Spieleraktion (Phase 167): Wie viel schreibt und sendet der Server, und wie viel Rechenzeit braucht er?
 *   npx tsx apps/server/src/loadCli.ts                    Standard: 40 Imperien, 20 Verbundene, 1.200 Ticks
 *   … --empires 40 --clients 20 --ticks 1200              Größe der Partie
 *   … --actions 60 --pause 200                            Zahl der Aktionen und Abstand in ms
 *   … --state <Datei>                                     Spielstand dort ablegen bzw. wiederverwenden (gleiche Partie
 *                                                         für Vorher und Nachher)
 * Läuft nur lokal: eigener Server auf einem freien Port, eine Datei im Temp-Ordner und die Clients in einem zweiten
 * Prozess, damit ihre Rechenzeit nicht mitzählt. Die Aktionen kommen reihum von den verbundenen Spielern.
 */
import { fork } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { advanceTick, createInitialState, PROTOCOL_VERSION, runAiTurns, validateAction, type GameState, type PlayerAction, type ServerMessage } from '@quadrant-reign/game-core';
import { WebSocket } from 'ws';
import { AccountStore, AuthService } from './accounts';
import { aiPlayers, GameRoom } from './room';
import { Saver } from './saver';
import { hashToken } from './security';
import { startGameServer } from './server';
import { saveSnapshot } from './storage';

type ToClients = { port: number; clients: number } | { client: number; action: PlayerAction };
interface FromClients {
  kind: 'joined' | 'bytes' | 'updated';
  /** empfangene Bytes aller Clients seit dem Beitritt */
  bytes: number;
}

const token = (i: number): string => `load-${i}`;

/** Zweiter Prozess: verbindet die Clients, schickt Aktionen und zählt die empfangenen Bytes. */
function runClients(): void {
  const sockets: WebSocket[] = [];
  let bytes = 0;
  let requestId = 0;
  let acting: number | null = null;
  const tell = (kind: FromClients['kind']) => process.send!({ kind, bytes } satisfies FromClients);
  process.on('message', (message: ToClients) => {
    if ('action' in message) {
      acting = message.client;
      sockets[message.client]!.send(JSON.stringify({ type: 'ACTION', requestId: ++requestId, action: message.action }));
      return;
    }
    let joined = 0;
    for (let i = 0; i < message.clients; i++) {
      const socket = new WebSocket(`ws://127.0.0.1:${message.port}`);
      sockets.push(socket);
      socket.on('open', () => socket.send(JSON.stringify({ type: 'JOIN', protocol: PROTOCOL_VERSION, name: 'Last', race: 'terran', token: token(i), keepsHistory: true })));
      socket.on('message', (data) => {
        const text = data.toString();
        bytes += Buffer.byteLength(text);
        const type = /^\{"type":"([A-Z_]+)"/.exec(text)?.[1] as ServerMessage['type'] | undefined;
        if (type === 'CHAT_HISTORY' && ++joined === message.clients) {
          bytes = 0;
          tell('joined');
        }
        if (type === 'STATE_UPDATE' && acting === i) {
          acting = null;
          tell('updated');
        }
      });
    }
  });
  process.on('SIGTERM', () => process.exit(0));
  setInterval(() => tell('bytes'), 100).unref();
}

/** Nächste gültige Aktion des Spielers; wechselt zwischen Bauen, Handel und Einstellungen. */
function nextAction(state: GameState, empireId: string, n: number): PlayerAction {
  const options: PlayerAction[] = [
    { type: 'BUILD', empireId, building: 'titaniumMine', count: 1 },
    { type: 'SYSTEM_TRADE', empireId, good: 'titanium', side: 'sell', count: 1 },
    { type: 'BUILD_SHIPS', empireId, shipType: 'terranBattlecruiser', count: 1 },
    { type: 'SET_NOTES', empireId, text: `Notiz ${n}` },
  ];
  for (let i = 0; i < options.length; i++) {
    const action = options[(n + i) % options.length]!;
    if (validateAction(state, action).ok) return action;
  }
  throw new Error(`Keine gültige Aktion für ${empireId}`);
}

function buildState(empires: number, clients: number, ticks: number, file: string | undefined): GameState {
  if (file && existsSync(file)) return JSON.parse(readFileSync(file, 'utf8')) as GameState;
  let state = createInitialState({ seed: 1, players: aiPlayers(1, empires) });
  for (let i = 0; i < ticks; i++) state = advanceTick(runAiTurns(state));
  // Die Verbundenen haben bis hier wie KI gespielt, ab jetzt sind es Spieler
  const players = new Set(Object.keys(state.empires).slice(0, clients));
  state = { ...state, empires: Object.fromEntries(Object.entries(state.empires).map(([id, e]) => [id, players.has(id) ? { ...e, isAI: false } : e])) };
  if (file) writeFileSync(file, JSON.stringify(state));
  return state;
}

async function main(): Promise<void> {
  const { values } = parseArgs({
    options: {
      empires: { type: 'string', default: '40' },
      clients: { type: 'string', default: '20' },
      ticks: { type: 'string', default: '1200' },
      actions: { type: 'string', default: '60' },
      pause: { type: 'string', default: '200' },
      state: { type: 'string' },
    },
  });
  const [empires, clients, ticks, actions, pause] = [values.empires, values.clients, values.ticks, values.actions, values.pause].map(Number) as [number, number, number, number, number];
  const state = buildState(empires, clients, ticks, values.state);
  const ids = Object.keys(state.empires).slice(0, clients);
  const room = new GameRoom(state, ids.map((empireId, i) => ({ empireId, tokenHash: hashToken(token(i)) })), { maxPlayers: empires, createToken: () => 'x' });

  const dir = mkdtempSync(join(tmpdir(), 'load-'));
  const file = join(dir, 'game.json');
  let writes = 0;
  let written = 0;
  const saver = new Saver({
    write: () => {
      const bytes = saveSnapshot(file, room.snapshot());
      writes++;
      written += bytes;
      return bytes;
    },
    warnMs: 1000,
    log: () => {},
  });
  const server = await startGameServer({
    port: 0,
    tickIntervalMs: 3_600_000,
    room,
    auth: new AuthService(AccountStore.open(':memory:'), { sessionTtlMs: 3_600_000 }),
    onChange: (_room, urgent) => (urgent ? void saver.save() : saver.saveSoon()),
    security: { maxConnectionsPerIp: clients },
    log: (line) => console.error(line),
  });

  const child = fork(fileURLToPath(import.meta.url), ['--as-clients'], { execArgv: process.execArgv });
  let received = 0;
  const waiting = new Map<FromClients['kind'], () => void>();
  child.on('message', (message: FromClients) => {
    received = message.bytes;
    waiting.get(message.kind)?.();
    waiting.delete(message.kind);
  });
  const on = (kind: FromClients['kind']) => new Promise<void>((done) => waiting.set(kind, done));
  const joined = on('joined');
  child.send({ port: server.port, clients } satisfies ToClients);
  await joined;
  await sleep(1500);

  const cpu = process.cpuUsage();
  const latencies: number[] = [];
  for (let n = 0; n < actions; n++) {
    const client = n % clients;
    const updated = on('updated');
    const started = performance.now();
    child.send({ client, action: nextAction(room.state, ids[client]!, n) } satisfies ToClients);
    await updated;
    latencies.push(performance.now() - started);
    await sleep(Math.max(0, pause - (performance.now() - started)));
  }
  // Gebündeltes Speichern und Senden gehört noch zu diesen Aktionen
  await sleep(6000);
  const used = process.cpuUsage(cpu);

  const mb = (bytes: number) => `${(bytes / 1024 / 1024).toFixed(2)} MB`;
  latencies.sort((a, b) => a - b);
  console.log(`${empires} Imperien, ${clients} Verbundene, Tick ${room.state.tick}, ${actions} Aktionen im Abstand von ${pause} ms`);
  console.log(`Spielstand:                 ${mb(statSync(file).size)}`);
  console.log(`Geschrieben je Aktion:      ${mb(written / actions)} (${writes} Speicherungen)`);
  console.log(`Gesendet je Aktion:         ${mb(received / actions)}`);
  console.log(`Rechenzeit je Aktion:       ${((used.user + used.system) / 1000 / actions).toFixed(1)} ms`);
  console.log(`Antwort beim Handelnden:    ${latencies[Math.floor(latencies.length / 2)]!.toFixed(0)} ms (Median)`);

  child.kill();
  await server.close();
  saver.close();
  rmSync(dir, { recursive: true, force: true });
}

if (process.argv.includes('--as-clients')) runClients();
else await main();
