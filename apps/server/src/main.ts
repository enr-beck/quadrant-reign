/**
 * Startpunkt des Spielservers: Konfiguration lesen, Partie laden oder neu anlegen, Server starten.
 *   npm run server            (aus dem Wurzelverzeichnis)
 * Umgebungsvariablen: PORT, TICK_SECONDS, DATA_FILE, AI_OPPONENTS, MAX_PLAYERS, SEED
 */
import { randomBytes } from 'node:crypto';
import { resolve } from 'node:path';
import { readConfig } from './config';
import { GameRoom, type RoomOptions } from './room';
import { startGameServer } from './server';
import { loadSnapshot, saveSnapshot, setAsideSnapshot } from './storage';

function log(message: string): void {
  console.log(`[${new Date().toISOString()}] ${message}`);
}

async function main(): Promise<void> {
  const config = readConfig(process.env);
  const dataFile = resolve(config.dataFile);
  const roomOptions: RoomOptions = {
    maxPlayers: config.maxPlayers,
    createToken: () => randomBytes(24).toString('base64url'),
  };

  let room: GameRoom;
  const loaded = loadSnapshot(dataFile);
  if (loaded.status === 'ok') {
    room = GameRoom.fromSnapshot(loaded.snapshot, roomOptions);
    log(`Partie geladen: Tick ${room.state.tick}, ${room.playerIds().length} Spieler (${dataFile})`);
  } else {
    if (loaded.status !== 'none') {
      const backup = setAsideSnapshot(dataFile, Date.now());
      log(`Spielstand ${loaded.status === 'corrupt' ? 'beschädigt' : 'inkompatibel'} – verschoben nach ${backup}`);
    }
    const seed = config.seed ?? randomBytes(4).readUInt32LE(0);
    room = GameRoom.create(seed, config.aiOpponents, roomOptions);
    saveSnapshot(dataFile, room.snapshot());
    log(`Neue Partie angelegt (Seed ${seed}, ${config.aiOpponents} KI-Gegner)`);
  }

  const server = await startGameServer({
    port: config.port,
    tickIntervalMs: config.tickSeconds * 1000,
    room,
    onChange: (r) => saveSnapshot(dataFile, r.snapshot()),
    log,
  });
  log(`Spielserver läuft auf ws://localhost:${server.port} (Tick alle ${config.tickSeconds} s)`);

  const shutdown = () => {
    log('Server wird beendet …');
    void server.close().then(() => process.exit(0));
  };
  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}

main().catch((error: unknown) => {
  console.error(error);
  process.exit(1);
});
