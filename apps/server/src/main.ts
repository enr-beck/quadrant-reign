/**
 * Startpunkt des Spielservers: Konfiguration lesen, Partie laden oder neu anlegen, Server starten.
 *   npm run server            (aus dem Wurzelverzeichnis)
 *   npm run accounts -- reset-password <Name>   (Passwort zurücksetzen, siehe accountsCli.ts)
 *   npm run feedback                            (Feedback lesen, siehe feedbackCli.ts)
 * Umgebungsvariablen (Übersicht in planning/phase-06-server-security.md):
 *   Spiel:      PORT, HOST, TICK_SECONDS, DATA_FILE, AI_OPPONENTS, AI_PER_RACE, MAX_PLAYERS, SEED, CHAT_HISTORY
 *   Konten:     ACCOUNTS_FILE, SESSION_DAYS
 *   Feedback:   FEEDBACK_FILE, FEEDBACK_PER_IP_PER_HOUR, FEEDBACK_PER_HOUR
 *   Admin:      ADMIN_EMPIRES (kommagetrennte Imperiums-IDs, z. B. empire-04), ADMIN_ACCOUNTS (Benutzernamen), ADMIN_LOG_SIZE
 *   Sicherheit: ALLOWED_ORIGINS, TRUST_PROXY, MAX_CONNECTIONS, MAX_CONNECTIONS_PER_IP, MESSAGES_PER_SECOND,
 *               MESSAGE_BURST, NEW_EMPIRES_PER_IP_PER_HOUR, LOGIN_ATTEMPTS_PER_IP_PER_HOUR, ACCOUNTS_PER_IP_PER_HOUR, CHAT_MESSAGES_PER_MINUTE, CHAT_BURST,
 *               JOIN_TIMEOUT_SECONDS, HEARTBEAT_SECONDS,
 *               TLS_CERT_FILE, TLS_KEY_FILE
 */
import { randomBytes } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { AccountStore, AuthService } from './accounts';
import { readConfig } from './config';
import { FeedbackStore } from './feedback';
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
    chatHistory: config.chatHistory,
    adminLogSize: config.adminLogSize,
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
  if (config.aiPerRace > 0) {
    const added = room.ensureAiPerRace(config.aiPerRace);
    if (added.length > 0) {
      saveSnapshot(dataFile, room.snapshot());
      log(`KI-Imperien ergänzt (${config.aiPerRace} je Rasse): ${added.map((a) => `${a.name} (${a.empireId}, ${a.race})`).join(', ')}`);
    }
  }

  const accountsFile = resolve(config.accountsFile);
  const accounts = AccountStore.open(accountsFile);
  const auth = new AuthService(accounts, { sessionTtlMs: config.sessionDays * 24 * 60 * 60 * 1000 });
  log(`Kontendatenbank: ${accountsFile}`);
  const feedbackFile = resolve(config.feedbackFile);
  const feedback = FeedbackStore.open(feedbackFile);
  log(`Feedback-Datenbank: ${feedbackFile} (${feedback.unreadCount()} ungelesen)`);

  const { security } = config;
  if (security.allowedOrigins === '*') log('WARNUNG: ALLOWED_ORIGINS=* – jede Webseite darf sich verbinden');
  if (security.trustProxy) log('TRUST_PROXY aktiv: Client-IP aus X-Forwarded-For (nur hinter eigenem Proxy verwenden!)');
  const tls = config.tls ? { cert: readFileSync(config.tls.certFile), key: readFileSync(config.tls.keyFile) } : undefined;

  const server = await startGameServer({
    port: config.port,
    ...(config.host ? { host: config.host } : {}),
    ...(tls ? { tls } : {}),
    security,
    auth,
    feedback,
    adminEmpires: config.adminEmpires,
    adminAccounts: config.adminAccounts,
    tickIntervalMs: config.tickSeconds * 1000,
    room,
    onChange: (r) => saveSnapshot(dataFile, r.snapshot()),
    log,
  });
  if (config.adminAccounts.length > 0) log(`Admin-Konten: ${config.adminAccounts.join(', ')}`);
  if (config.adminEmpires.length > 0) {
    const unknown = config.adminEmpires.filter((id) => !Object.prototype.hasOwnProperty.call(room.state.empires, id));
    log(`Admin: ${config.adminEmpires.join(', ')}${unknown.length > 0 ? ` (noch nicht in der Partie: ${unknown.join(', ')})` : ''}`);
  }
  const scheme = tls ? 'wss' : 'ws';
  const origins = Array.isArray(security.allowedOrigins) ? security.allowedOrigins.join(', ') : security.allowedOrigins;
  log(`Spielserver läuft auf ${scheme}://${config.host ?? 'localhost'}:${server.port} (Tick alle ${config.tickSeconds} s, erlaubte Origins: ${origins})`);

  const shutdown = () => {
    log('Server wird beendet …');
    void server.close().then(() => {
      accounts.close();
      feedback.close();
      process.exit(0);
    });
  };
  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}

main().catch((error: unknown) => {
  console.error(error);
  process.exit(1);
});
