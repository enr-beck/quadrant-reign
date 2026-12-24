/**
 * Startpunkt des Spielservers: Konfiguration lesen, Partie laden oder neu anlegen, Server starten.
 *   npm run server            (aus dem Wurzelverzeichnis)
 *   npm run accounts -- reset-password <Name>   (Passwort zurücksetzen, siehe accountsCli.ts)
 *   npm run feedback                            (Feedback lesen, siehe feedbackCli.ts)
 *   npm run backup                              (Sicherung von Hand, Wiederherstellen mit -- restore, siehe backupCli.ts)
 *   npm run season -- archive | end | races | list   (Season-Archiv, Runde beenden, siehe seasonCli.ts)
 *   npm run season -- discard                   (unlesbaren Spielstand beiseitelegen; ohne das startet der Server damit nicht)
 *   Sperrdatei <DATA_FILE>.lock: solange der Server läuft, startet kein zweiter und kein Wiederherstellen
 * Statusabfrage: GET /health (JSON; HTTP 503, wenn der Tick hängt oder das Speichern fehlschlägt)
 * Umgebungsvariablen (Übersicht in planning/phase-006-server-security.md):
 *   Spiel:      PORT, HOST, TICK_SECONDS, DATA_FILE, AI_OPPONENTS, AI_PER_RACE, MAX_PLAYERS, SEED
 *   Chat:       CHAT_FILE, CHAT_KEEP_DAYS, CHAT_HISTORY (Nachrichten je Kanal beim Beitritt), CHAT_ROOMS_PER_PLAYER, CHAT_REPORTS_PER_HOUR
 *   Konten:     ACCOUNTS_FILE, SESSION_DAYS
 *   Web-Push:   PUSH_ENABLED, PUSH_FILE (Standard push.db neben ACCOUNTS_FILE), PUSH_SUBJECT (Absender, sonst erster https-Eintrag aus ALLOWED_ORIGINS)
 *   Erfolge:    ACHIEVEMENTS_FILE (Standard achievements.db neben ACCOUNTS_FILE)
 *   Feedback:   FEEDBACK_FILE, FEEDBACK_PER_IP_PER_HOUR, FEEDBACK_PER_HOUR
 *   Protokoll:  HOSTILITY_FILE, HOSTILITY_KEEP_DAYS (Angriffe und Spionage für die Spielleitung)
 *   Seasons:    SEASONS_FILE, SEASON_SAMPLE_TICKS (Messpunkte je Imperium im Season-Archiv),
 *               SEASON_END_AT (Vorgabe für das Season-Ende als ISO-Zeit, falls noch keins angekündigt ist; sonst Admin-Ansicht)
 *   Betrieb:    BACKUP_DIR, BACKUP_INTERVAL_MINUTES, BACKUP_KEEP, HEALTH_STALL_TICKS, SAVE_WARN_MS
 *   Admin:      ADMIN_ACCOUNTS (kommagetrennte Benutzernamen), ADMIN_LOG_SIZE,
 *               SETTINGS_FILE (Überschreibungen aus dem Admin-Bereich, Phase 100; Standard settings.json neben DATA_FILE)
 * Tickdauer, Spielerzahl, KI je Rasse, Chat-Grenzen, Aufbewahrung, Sicherungen und Messpunkte können Admins zur Laufzeit
 * ändern (SETTING_RANGES in config.ts); die Umgebungsvariable ist dann nur noch der Standard.
 *   Sicherheit: ALLOWED_ORIGINS, TRUST_PROXY, MAX_CONNECTIONS, MAX_CONNECTIONS_PER_IP, MESSAGES_PER_SECOND,
 *               MESSAGE_BURST, NEW_EMPIRES_PER_IP_PER_HOUR, LOGIN_ATTEMPTS_PER_IP_PER_HOUR, ACCOUNTS_PER_IP_PER_HOUR, CHAT_MESSAGES_PER_MINUTE, CHAT_BURST,
 *               CHAT_REACTIONS_PER_MINUTE, CHAT_REACTION_BURST,
 *               JOIN_TIMEOUT_SECONDS, HEARTBEAT_SECONDS,
 *               TLS_CERT_FILE, TLS_KEY_FILE
 */
import { worldWebPath } from '@quadrant-reign/game-core';
import { randomBytes } from 'node:crypto';
import { mkdirSync, readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { AccountStore, AuthService } from './accounts';
import { AchievementService, AchievementStore } from './achievements';
import { BackupService, settingsSource, snapshotSource, sqliteSource } from './backup';
import { ChatStore } from './chat';
import { backupDirFor, pushSubjectFor, readConfig } from './config';
import { FeedbackStore } from './feedback';
import { DAY_MS, HostilityStore } from './hostility';
import { acquireLock, describeHolder, lockFileFor } from './lock';
import { GameRoom, type RoomOptions } from './room';
import { PushService, PushStore } from './push';
import { rawDirFor, SeasonStore } from './seasons';
import { Saver } from './saver';
import { startGameServer } from './server';
import { loadSnapshot, saveSnapshot, unreadableText } from './storage';
import { ServerSettings, settingDefaults } from './settings';
import { serverVersion } from './version';
import { createPushSender } from './webPush';
import { worldSetup } from './worlds';

function log(message: string): void {
  console.log(`[${new Date().toISOString()}] ${message}`);
}

async function main(): Promise<void> {
  const envConfig = readConfig(process.env);
  const version = serverVersion();
  // Spielwelt dieses Prozesses (Phase 153); Fehler in der Weltdatei brechen den Start ab
  const worlds = worldSetup(envConfig.worldsFile ? resolve(envConfig.worldsFile) : null, envConfig.worldId);
  const dataFile = resolve(envConfig.dataFile);

  // Sperrdatei: kein zweiter Server und kein Wiederherstellen auf denselben Dateien
  mkdirSync(dirname(dataFile), { recursive: true });
  const lockFile = lockFileFor(dataFile);
  const lock = acquireLock(lockFile, { pid: process.pid, role: 'server', startedAt: Date.now(), port: envConfig.port });
  if (!lock.ok) {
    console.error(`Start abgebrochen: ${describeHolder(lock.holder)} nutzt bereits ${dataFile}.`);
    console.error(`Ist das sicher nicht der Fall, die Sperrdatei ${lockFile} löschen.`);
    process.exit(1);
  }
  process.on('exit', lock.release);

  // Überschreibungen aus dem Admin-Bereich (Phase 100): gelten vor den Umgebungsvariablen
  const settingsFile = resolve(envConfig.settingsFile);
  const settings = ServerSettings.open(settingsFile, settingDefaults(envConfig), log);
  for (const o of settings.overridden()) log(`Einstellung aus dem Admin-Bereich: ${o.key} = ${o.value} (Standard ${o.defaultValue})`);
  /** Konfiguration mit den Werten beim Start; die zur Laufzeit änderbaren immer über `settings.get` lesen */
  const config = { ...envConfig, ...Object.fromEntries(settings.overridden().map((o) => [o.key, o.value])) };

  /** Während des Starts bricht ein Fehler beim Speichern ab (saveOrThrow), im Betrieb wird es erneut versucht (Phase 166) */
  const saver = new Saver({ write: () => saveSnapshot(dataFile, room.snapshot()), warnMs: config.saveWarnMs, log });
  // Chat-Datenbank vor der Partie öffnen: der Raum liest und schreibt den Chat dort
  const chatFile = resolve(config.chatFile);
  const chat = ChatStore.open(chatFile);
  const roomOptions: RoomOptions = {
    maxPlayers: config.maxPlayers,
    createToken: () => randomBytes(24).toString('base64url'),
    chatLimits: { history: config.chatHistory, roomsPerPlayer: config.chatRoomsPerPlayer, reportsPerHour: config.chatReportsPerHour },
    chat,
    adminLogSize: config.adminLogSize,
    tickSeconds: config.tickSeconds,
  };

  let room: GameRoom;
  /** Seed einer neu angelegten Partie; geloggt erst nach dem Auffüllen je Rasse, damit die KI-Zahl stimmt. */
  let newMatchSeed: number | undefined;
  const loaded = loadSnapshot(dataFile);
  if (loaded.status === 'ok') {
    room = GameRoom.fromSnapshot(loaded.snapshot, roomOptions);
    log(`Partie geladen: Tick ${room.state.tick}, ${room.playerIds().length} Spieler (${dataFile})`);
    // Spielstand vor Phase 33 bzw. 88: neue Kennung bzw. geschätzten Start der Partie gleich festhalten
    if (loaded.snapshot.matchId === undefined || loaded.snapshot.startedAt === undefined) saver.saveOrThrow();
  } else if (loaded.status !== 'none') {
    // Phase 166: nie von selbst eine neue Partie an die Stelle eines vorhandenen Spielstands setzen
    console.error(`Start abgebrochen: Spielstand ${dataFile} ist ${unreadableText(loaded)}`);
    console.error('Die Datei bleibt unverändert. Möglichkeiten: Sicherung zurückspielen (npm run backup -- restore <Name>, auf dem Server quadrant-reign-backup),');
    console.error('die passende Serverversion starten oder ausdrücklich eine neue Partie anlegen (npm run season -- discard, auf dem Server quadrant-reign-season).');
    process.exit(1);
  } else {
    const seed = config.seed ?? randomBytes(4).readUInt32LE(0);
    room = GameRoom.create(seed, config.aiOpponents, roomOptions);
    saver.saveOrThrow();
    newMatchSeed = seed;
  }
  // Eine beendete Season bleibt unverändert, bis der Betreiber eine neue Partie startet (Phase 90).
  const added = config.aiPerRace > 0 && !room.ended ? room.ensureAiPerRace(config.aiPerRace) : [];
  if (room.ended) log(`Season beendet (${new Date(room.season.endedAt!).toISOString()}): keine Ticks. Neue Partie: npm run season -- end, dann Neustart`);
  if (added.length > 0) saver.saveOrThrow();
  // Phase 153: Eröffnung aus der Weltdatei nur für eine neu angelegte Welt (danach im Admin-Bereich)
  if (newMatchSeed !== undefined && worlds.opensAt !== null && worlds.opensAt > Date.now()) {
    room.setOpening(worlds.opensAt);
    saver.saveOrThrow();
    log(`Welt öffnet am ${new Date(worlds.opensAt).toISOString()}: bis dahin keine Ticks, neue Imperien nur für Admins`);
  }
  if (newMatchSeed !== undefined) {
    log(`Neue Partie angelegt (Seed ${newMatchSeed}, ${room.aiEmpireCount()} KI-Imperien: ${config.aiOpponents} zum Start, ${added.length} je Rasse ergänzt)`);
  }
  if (added.length > 0) {
    log(`KI-Imperien ergänzt (${config.aiPerRace} je Rasse): ${added.map((a) => `${a.name} (${a.empireId}, ${a.race})`).join(', ')}`);
  }

  const accountsFile = resolve(config.accountsFile);
  const accounts = AccountStore.open(accountsFile);
  const auth = new AuthService(accounts, { sessionTtlMs: config.sessionDays * 24 * 60 * 60 * 1000 });
  log(`Kontendatenbank: ${accountsFile}`);
  // Nach dem Zurückspielen nur des Spielstands: Imperien gelöschter Konten übernimmt die KI
  const orphaned = room.releaseDeletedAccounts((id, createdAt) => accounts.wasDeleted(id, createdAt));
  if (orphaned.length > 0) {
    saver.saveOrThrow();
    log(`Imperien ohne Konto an die KI übergeben: ${orphaned.map((o) => `${o.empireId} (Konto #${o.accountId})`).join(', ')}`);
  }
  // Phase 167: Ist die Kontendatenbank älter als der Spielstand (Sicherung eingespielt), vergibt sie keine Nummer erneut,
  // auf die ein Imperium verweist; Imperien ohne Konto bleiben stehen und gehören niemandem.
  if (room.completeAccounts((id) => accounts.createdAt(id))) saver.saveOrThrow();
  accounts.reserveIds(Math.max(0, ...room.accountEmpires().map((e) => e.accountId)));
  const owned = new Set(room.ownedEmpires((id) => accounts.account(id)).map((e) => e.empireId));
  const ownerless = room.accountEmpires().filter((e) => !owned.has(e.empireId));
  if (ownerless.length > 0) log(`WARNUNG: Imperien ohne Konto, bleiben unverändert stehen: ${ownerless.map((o) => `${o.empireId} (Konto #${o.accountId})`).join(', ')}`);
  // Web-Push (Phase 158): eigene Datenbank neben den Konten, von allen Welten geteilt
  const pushFile = resolve(config.pushFile);
  const pushStore = config.pushEnabled ? PushStore.open(pushFile) : null;
  const pushSubject = pushSubjectFor(config) ?? 'mailto:quadrant-reign@localhost';
  let push: PushService | undefined;
  if (pushStore) {
    const keys = pushStore.vapidKeys(Date.now());
    push = new PushService({
      store: pushStore,
      sender: createPushSender({ keys, subject: pushSubject }),
      keys,
      worldName: worlds.world?.name ?? null,
      worldPath: worlds.world ? worldWebPath(worlds.world.id) : null,
      sessionValid: (hash) => auth.sessionValid(hash, Date.now()),
      log,
    });
    log(`Push-Datenbank: ${pushFile} (${pushStore.count()} Abos, Absender ${pushSubject})`);
    if (!pushSubjectFor(config)) log('WARNUNG: Kein PUSH_SUBJECT und kein https-Eintrag in ALLOWED_ORIGINS – manche Push-Dienste (Apple) lehnen Meldungen dann ab');
  } else log('Web-Push ist aus (PUSH_ENABLED=false)');
  // Achievements (Phase 170): eigene Datenbank neben den Konten, von allen Welten geteilt
  const achievementsFile = resolve(config.achievementsFile);
  const achievementStore = AchievementStore.open(achievementsFile);
  const achievements = new AchievementService({ store: achievementStore, worldName: worlds.world?.name ?? null, log });
  log(`Achievement-Datenbank: ${achievementsFile}`);
  const feedbackFile = resolve(config.feedbackFile);
  const feedback = FeedbackStore.open(feedbackFile);
  log(`Feedback-Datenbank: ${feedbackFile} (${feedback.unreadCount()} ungelesen)`);

  // Protokoll der Angriffe und Spionage: an den geladenen Spielstand angleichen, alte Einträge löschen
  const hostilityFile = resolve(config.hostilityFile);
  const hostility = HostilityStore.open(hostilityFile);
  const synced = hostility.reconcile(room.matchId, room.state, Date.now());
  // Season-Archiv: Chat und Protokoll abgeschlossener Seasons bleiben, Messpunkte alle SEASON_SAMPLE_TICKS Ticks
  const seasonsFile = resolve(config.seasonsFile);
  const seasons = SeasonStore.open(seasonsFile);
  const keptMatchIds = () => {
    try {
      return seasons.endedMatchIds();
    } catch (error) {
      log(`FEHLER beim Lesen des Season-Archivs: ${String(error)}`);
      return null;
    }
  };
  let lastSampleTick = -1;
  const recordSeasonSample = (r: GameRoom) => {
    const tick = r.state.tick;
    const every = settings.get('seasonSampleTicks');
    if (every === 0 || tick === lastSampleTick || tick % every !== 0) return;
    lastSampleTick = tick;
    try {
      seasons.addCurrentSamples(r.matchId, r);
    } catch (error) {
      log(`FEHLER beim Schreiben der Messpunkte ins Season-Archiv: ${String(error)}`);
    }
  };
  recordSeasonSample(room);
  const pruneHostility = () => {
    const keepDays = settings.get('hostilityKeepDays');
    if (keepDays === 0) return;
    const keep = keptMatchIds();
    if (keep === null) return;
    try {
      const removed = hostility.prune(Date.now() - keepDays * DAY_MS, keep);
      if (removed > 0) log(`Protokoll der Angriffe: ${removed} Einträge älter als ${keepDays} Tage gelöscht`);
    } catch (error) {
      log(`FEHLER beim Aufräumen des Protokolls der Angriffe: ${String(error)}`);
    }
  };
  // Chat und Meldungen auch beendeter Seasons (Phase 138): feste Frist laut Datenschutzerklärung
  const pruneChat = () => {
    const keepDays = settings.get('chatKeepDays');
    if (keepDays === 0) return;
    try {
      const removed = chat.prune(Date.now() - keepDays * DAY_MS);
      if (removed > 0) log(`Chat: ${removed} Nachrichten älter als ${keepDays} Tage gelöscht`);
    } catch (error) {
      log(`FEHLER beim Aufräumen des Chats: ${String(error)}`);
    }
  };
  pruneHostility();
  pruneChat();
  const pruneTimer = setInterval(() => {
    pruneHostility();
    pruneChat();
  }, 60 * 60_000);
  log(`Chat-Datenbank: ${chatFile} (${chat.count(room.matchId)} Nachrichten dieser Partie, Aufbewahrung ${config.chatKeepDays === 0 ? 'unbegrenzt' : `${config.chatKeepDays} Tage`})`);
  log(
    `Protokoll der Angriffe: ${hostilityFile} (${hostility.count()} Einträge, ${hostility.countReports()} archivierte Berichte` +
      `${synced.added > 0 ? `, ${synced.added} nachgetragen` : ''}${synced.removed > 0 ? `, ${synced.removed} nach Rücksetzen des Spielstands entfernt` : ''}` +
      `, Aufbewahrung ${config.hostilityKeepDays === 0 ? 'unbegrenzt' : `${config.hostilityKeepDays} Tage`})`,
  );
  log(
    `Season-Archiv: ${seasonsFile} (${seasons.list().length} archivierte Seasons, ${seasons.sampleCount(room.matchId)} Messpunkte dieser Partie, ` +
      `${config.seasonSampleTicks === 0 ? 'Messpunkte aus' : `Messpunkt alle ${config.seasonSampleTicks} Ticks`})`,
  );

  // Sicherungen: beim Start (vor jeder Änderung) und dann im Abstand von BACKUP_INTERVAL_MINUTES
  const backupDir = resolve(backupDirFor(config));
  const backups = new BackupService({
    dir: backupDir,
    keep: config.backupKeep,
    sources: () => [
      snapshotSource(() => room.snapshot()),
      // Phase 153: eine gemeinsame Kontendatenbank sichert nur eine Welt (BACKUP_ACCOUNTS)
      ...(config.backupAccounts ? [sqliteSource('accounts.db', accountsFile)] : []),
      // Phase 158: Push-Abos gehören zu den Konten
      ...(config.backupAccounts && pushStore ? [sqliteSource('push.db', pushFile)] : []),
      ...(config.backupAccounts ? [sqliteSource('achievements.db', achievementsFile)] : []),
      sqliteSource('feedback.db', feedbackFile),
      sqliteSource('hostility.db', hostilityFile),
      sqliteSource('chat.db', chatFile),
      sqliteSource('seasons.db', seasonsFile),
      settingsSource(settingsFile),
    ],
    tick: () => room.state.tick,
    log,
  });
  let backupTimer: ReturnType<typeof setInterval> | null = null;
  /** Zeitgeber der Sicherungen (neu) starten; beim Ändern im Admin-Bereich ohne sofortige Sicherung */
  const startBackupTimer = (minutes: number) => {
    if (backupTimer) clearInterval(backupTimer);
    backupTimer = minutes > 0 ? setInterval(() => backups.run(), minutes * 60_000) : null;
  };
  if (config.backupIntervalMinutes > 0) {
    log(`Sicherungen: ${backupDir} (alle ${config.backupIntervalMinutes} min, die neuesten ${config.backupKeep} bleiben)`);
    backups.run();
  } else {
    log('Automatische Sicherungen aus (BACKUP_INTERVAL_MINUTES=0)');
  }
  startBackupTimer(config.backupIntervalMinutes);

  const { security } = config;
  if (security.allowedOrigins === '*') log('WARNUNG: ALLOWED_ORIGINS=* – jede Webseite darf sich verbinden');
  if (security.trustProxy) log('TRUST_PROXY aktiv: Client-IP aus X-Forwarded-For (nur hinter eigenem Proxy verwenden!)');
  const tls = config.tls ? { cert: readFileSync(config.tls.certFile), key: readFileSync(config.tls.keyFile) } : undefined;

  const seasonOptions = { store: seasons, rawDir: rawDirFor(config), sampleEvery: config.seasonSampleTicks };
  // Änderungen aus dem Admin-Bereich, die nicht der Spielserver selbst anwendet (Phase 100)
  settings.onChange((key, value) => {
    if (key === 'hostilityKeepDays') pruneHostility();
    else if (key === 'chatKeepDays') pruneChat();
    else if (key === 'backupIntervalMinutes') startBackupTimer(value);
    else if (key === 'backupKeep') backups.setKeep(value);
    else if (key === 'seasonSampleTicks') seasonOptions.sampleEvery = value;
  });

  const server = await startGameServer({
    port: config.port,
    aiOpponents: config.aiOpponents,
    ...(config.host ? { host: config.host } : {}),
    ...(tls ? { tls } : {}),
    security,
    auth,
    feedback,
    hostility,
    ...(push ? { push } : {}),
    achievements,
    seasons: seasonOptions,
    settings,
    seasonEndAt: config.seasonEndAt,
    adminAccounts: config.adminAccounts,
    tickIntervalMs: config.tickSeconds * 1000,
    room,
    onChange: (r, urgent) => {
      if (urgent) saver.save();
      else saver.saveSoon();
      recordSeasonSample(r);
    },
    version,
    world: worlds.world,
    worlds: worlds.worlds,
    healthStallTicks: config.healthStallTicks,
    testTickEndpoint: config.testTickEndpoint,
    allAdmins: config.testAllAdmins,
    healthDetails: () => ({ ...saver.status(), lastBackup: backups.status() }),
    log,
  });
  if (config.testTickEndpoint) log('WARNUNG: TEST_TICK_ENDPOINT ist an – POST /test/tick löst sofort einen Tick aus (nur für Tests)');
  if (config.adminAccounts.length > 0) log(`Admin-Konten: ${config.adminAccounts.join(', ')}`);
  if (config.testAllAdmins) log('WARNUNG: TEST_ALL_ADMINS ist an – jedes Konto hat Admin-Rechte (nur für Tests)');
  if (process.env.ADMIN_EMPIRES?.trim()) log('WARNUNG: ADMIN_EMPIRES wird nicht mehr unterstützt und ignoriert – Admins über ADMIN_ACCOUNTS (Benutzernamen) festlegen');
  const scheme = tls ? 'wss' : 'ws';
  const origins = Array.isArray(security.allowedOrigins) ? security.allowedOrigins.join(', ') : security.allowedOrigins;
  if (worlds.world) log(`Welt: ${worlds.world.name} (${worlds.world.id}, Pfad ${worlds.world.path}; ${worlds.worlds.length} Welten insgesamt)${config.backupAccounts ? '' : ', Konten werden von einer anderen Welt gesichert'}`);
  log(`Spielserver ${version} läuft auf ${scheme}://${config.host ?? 'localhost'}:${server.port} (Tick alle ${config.tickSeconds} s, erlaubte Origins: ${origins})`);

  const shutdown = () => {
    log('Server wird beendet …');
    if (backupTimer) clearInterval(backupTimer);
    clearInterval(pruneTimer);
    void server.close().finally(() => {
      if (!saver.close()) log(`FEHLER: Der letzte Spielstand ist nicht gespeichert, ${dataFile} enthält einen älteren`);
      for (const store of [accounts, pushStore, achievementStore, feedback, hostility, chat, seasons]) {
        try {
          store?.close();
        } catch (error) {
          log(`FEHLER beim Schließen einer Datenbank: ${String(error)}`);
        }
      }
      process.exit(0);
    });
  };
  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
  // Letztes Netz nach dem Start (Phase 166): Was Handler, Zeitgeber und Speichern nicht selbst abfangen, beendet den Server nicht
  const unexpected = (error: unknown) => log(`UNERWARTETER FEHLER, Server läuft weiter: ${error instanceof Error ? (error.stack ?? String(error)) : String(error)}`);
  process.on('uncaughtException', unexpected);
  process.on('unhandledRejection', unexpected);
}

main().catch((error: unknown) => {
  console.error(error);
  process.exit(1);
});
