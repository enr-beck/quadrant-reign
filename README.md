# Quadrant Reign

[![CI](https://github.com/enr-beck/quadrant-reign/actions/workflows/ci.yml/badge.svg?branch=master)](https://github.com/enr-beck/quadrant-reign/actions/workflows/ci.yml?query=branch%3Amaster)
[![E2E](https://github.com/enr-beck/quadrant-reign/actions/workflows/e2e.yml/badge.svg?branch=master)](https://github.com/enr-beck/quadrant-reign/actions/workflows/e2e.yml?query=branch%3Amaster)
[![Release](https://github.com/enr-beck/quadrant-reign/actions/workflows/release.yml/badge.svg)](https://github.com/enr-beck/quadrant-reign/actions/workflows/release.yml)
[![Deploy server](https://github.com/enr-beck/quadrant-reign/actions/workflows/deploy-server.yml/badge.svg)](https://github.com/enr-beck/quadrant-reign/actions/workflows/deploy-server.yml)

A tick-based space strategy game for the browser. You grow an empire of space quadrants, build facilities, assemble fleets, research technologies, spy, trade on the market and attack other empires. Play alone against AI opponents or online with others on a shared server.

The idea comes from classic browser games of the early 2000s. Names, texts and graphics are original.

**Play:** [quadrant-reign.softcapgames.com](https://quadrant-reign.softcapgames.com/) (single-player without an account, online with a username and password).

![Command center: mission, empire overview, events and the history chart](docs/screenshots/en/02-command-center.webp)

<p>
  <img src="docs/screenshots/en/07-market.webp" alt="Market with price chart" width="49%">
  <img src="docs/screenshots/en/09-ranking.webp" alt="Ranking with the empire treemap" width="49%">
</p>

<p>
  <img src="docs/screenshots/en/08-galaxy.webp" alt="Galaxy with reachable targets and an open attack form" width="49%">
  <img src="docs/screenshots/en/10-reports.webp" alt="Combat report of a won attack" width="49%">
</p>

<p>
  <img src="docs/screenshots/en/18-themes.webp" alt="The command center in four of the ten color themes" width="74%">
  <img src="docs/screenshots/en/12-mobile-command-center.webp" alt="Command center on a smartphone" width="24%">
</p>

[**How the game plays**](docs/gameplay.md) ([Deutsch](docs/gameplay.de.md)): a tour of every view with screenshots. The game shows the same guide under “How to play”.

## Features

- **Ten races**, each with its own bonuses and its own ships: 68 ships in total (four combat ships, one or two spy ships and one special ship per race, e.g. a jump corvette, an assimilator or a hoard raider)
- **Economy:**
  - annex quadrants and build ten kinds of facilities (spaceports, titanium mines, docks, refineries, resource bunkers, underground hangars and more)
  - three resources: credits, titanium and Nexium (refined from credits and titanium, needed for top-tier research and special ships)
  - a market of buy and sell offers between empires for titanium and Nexium
  - one shared build queue for facilities, ships, quadrants and research, with duration and earliest completion per entry
- **Research tree:** 23 technologies in three tiers, with prerequisites, maximum levels and limited research slots per tier
- **Combat and espionage:** fleets travel out and back and can be recalled; recon reports in three levels (full recon also shows fleets underway), theft and sabotage with any mix of your spy ships; a combat calculator that predicts an attack from a recon report (also pasted from other players) or manual input; a prominent warning when a spotted enemy fleet is incoming
- **Protection rules:** newbie protection (players can end it early), size corridor by quadrants, attack status after lost defenses, cooldown between attacks, right of revenge
- **Alliances:** found, invite, leave; no attacks or espionage between allies, shared recon, alliance chat channel and an alliance ranking; AI empires form alliances of their own
- **AI opponents** with a profile per race
- **Online games** on your own server:
  - accounts, chat (rooms, direct messages, emoji reactions, blocking and reporting) and an admin view (including a log of all attacks and espionage and chat reports)
  - seasons with an announced end, a final ranking, an archive, a hall of fame and an automatic start of the next season
- **Command center:** panels you can arrange, resize, hide and configure (threats, resource forecast, ranking excerpt, market, notes with a checklist, idle warnings and more)
- **Coming back:** a "While you were away" summary after a few ticks, and the number of new attacks in the browser tab title
- **Operations:** automatic backups of the game and databases, restoring them with one command, and a `/health` status check for monitoring
- **In-game feedback:** players send bugs and ideas from single-player or online; the admin view and `npm run feedback` list them
- **Charts:** history of your own empire (points, rank, quadrants, resources), market price history and an empire treemap in the ranking
- **Onboarding:**
  - mission chain with a tutorial
  - help with search, “First steps” and a glossary
  - catch-up bonus for late joiners
- **Interface:**
  - notice with a reload link when a new version is published
  - eight languages (German, English, French, Spanish, Polish, Portuguese, Turkish, Russian), ten colour themes, icons and illustrations for facilities and ships
  - desktop and smartphone layouts, installable as an app (PWA)
  - single-player game saved in the browser

All changes per version are listed in [CHANGELOG.md](CHANGELOG.md). Players see the same versions in short form in the in-game “News” tab.

## Project structure

An npm workspaces monorepo in TypeScript (`strict`):

| Package | Contents |
|---|---|
| [`packages/game-core`](packages/game-core) | Pure, deterministic game core:<br>• state, actions with validation, tick, combat, espionage, AI, market<br>• no DOM, Node or network dependencies<br>• randomness only through a seeded PRNG<br>• all balancing values in the topic files under `src/constants/` |
| [`apps/web`](apps/web) | React interface (Vite). It uses the game core and contains no game rules itself. Texts live in `src/i18n/`, colours in `src/theme/`. |
| [`apps/server`](apps/server) | Multiplayer server (Node.js, `ws`). It runs the same game core functions and sends each player only their own view. |

Plans and progress for each phase are in [`planning/`](planning/plan.md) (German). Working rules for the project are in [CLAUDE.md](CLAUDE.md).

## Requirements

- Node.js 24
- npm 11

## Install & run

```sh
npm install
npm run dev          # web interface at http://localhost:5173
```

Single-player runs entirely in the browser. All command line tools with their options: [docs/cli.md](docs/cli.md).

### Online server

```sh
npm run server       # WebSocket server on port 8787
```

Then choose “Online” on the start screen, register an account (username and password) and found an empire. The web interface always connects to one server: `VITE_GAME_SERVER_URL` at build time, otherwise `ws://<host>:8787`. Players cannot pick another server; a saved login for a different server is discarded. Only builds with `VITE_SERVER_SELECTION=true` show a server address field (the browser tests use it for their own servers).

The server is configured through environment variables. The full list is in [`apps/server/src/config.ts`](apps/server/src/config.ts).

| Variable | Default | Meaning |
|---|---|---|
| `PORT` / `HOST` | `8787` / all interfaces | server address |
| `TICK_SECONDS` | `30` | seconds per tick |
| `DATA_FILE` | `data/game.json` | save file |
| `AI_OPPONENTS` / `MAX_PLAYERS` | `3` / `8` | AI opponents in a new game and limit of human players |
| `AI_ALLIANCE_MAX_MEMBERS` | `3` | maximum size of an AI alliance (2–5); written into the game state, admins can change it in the admin area (lowering it removes no one) |
| `AI_ALLIANCE_MAX_SHARE` | `50` | maximum share of all AI empires (in %) that are in an AI alliance or invited (0–100, `0` = no AI alliances); written into the game state, admins can change it in the admin area (lowering it removes no one) |
| `AI_PER_RACE` | `0` (off) | at least this many AI empires per race; missing ones are added on start, also to a running game |
| `SEED` | random | seed for a reproducible game |
| `ALLOWED_ORIGINS` | localhost only | allowed origins of the web page |
| `TLS_CERT_FILE` / `TLS_KEY_FILE` | – | TLS in the server itself (`wss://`) |
| `TRUST_PROXY` | `false` | take the client IP from `X-Forwarded-For` behind a reverse proxy |
| `CHAT_FILE` | `data/chat.db` | SQLite database with the chat of the game |
| `CHAT_KEEP_DAYS` | `90` | days chat messages and reports are kept, also for ended seasons (the privacy policy names this period); `0` keeps them forever |
| `CHAT_HISTORY` | `100` | newest chat messages per channel sent to players when they join |
| `CHAT_ROOMS_PER_PLAYER` | `10` | chat rooms a player can be in at the same time |
| `CHAT_REPORTS_PER_HOUR` | `5` | reports a player can send per hour |
| `CHAT_MESSAGES_PER_MINUTE` / `CHAT_BURST` | `12` / `4` | chat rate per connection |
| `CHAT_REACTIONS_PER_MINUTE` / `CHAT_REACTION_BURST` | `30` / `10` | chat reaction rate per connection |
| `ADMIN_LOG_SIZE` | `200` | admin changes kept in the change log (saved with the game) |
| `ACCOUNTS_FILE` | `data/accounts.db` | SQLite database with accounts and sessions (password and session hashes only) |
| `SESSION_DAYS` | `30` | days a login stays valid without use |
| `WORLDS_FILE` / `WORLD_ID` | none | game worlds (phase 153): JSON list of all worlds (`deploy/worlds.json`) and the id of this server's world; each world is its own server process with its own port, data files and tick duration, all worlds share one `ACCOUNTS_FILE` |
| `BACKUP_ACCOUNTS` | `true` | include `accounts.db` in this world's backups; `false` for every world but one when the accounts are shared, so restoring one world never resets the accounts of all |
| `PUSH_ENABLED` | `true` | web push notifications (phase 158); `false` = no subscriptions and no notifications |
| `ACHIEVEMENTS_FILE` | `achievements.db` next to `ACCOUNTS_FILE` | SQLite database with the achievements of all accounts (created on first start, shared by all worlds, backed up with the accounts) |
| `PUSH_FILE` | `push.db` next to `ACCOUNTS_FILE` | SQLite database with push subscriptions and the VAPID keys (created on first start, shared by all worlds, backed up with the accounts) |
| `PUSH_SUBJECT` | first https entry of `ALLOWED_ORIGINS` | contact sent to the push services in the VAPID token (`mailto:…` or `https://…`) |
| `ADMIN_ACCOUNTS` | none | comma-separated usernames (case-insensitive) whose empires see the “Admin” tab and may change any empire; the only way to grant admin rights |
| `ACCOUNTS_PER_IP_PER_HOUR` / `LOGIN_ATTEMPTS_PER_IP_PER_HOUR` | `5` / `20` | new accounts and failed logins per IP address |
| `FEEDBACK_FILE` | `data/feedback.db` | SQLite database with player feedback |
| `FEEDBACK_PER_IP_PER_HOUR` / `FEEDBACK_PER_HOUR` | `5` / `30` | feedback messages per IP address and in total |
| `HOSTILITY_FILE` | `data/hostility.db` | SQLite database with the log of attacks and espionage for admins |
| `HOSTILITY_KEEP_DAYS` | `90` | days entries stay in the attack and espionage log; `0` keeps them forever |
| `SEASONS_FILE` | `seasons.db` next to `DATA_FILE` | SQLite database with the season archive (final standings, progress samples) |
| `SEASON_SAMPLE_TICKS` | `100` | every this many ticks, one progress sample per empire goes to the season archive; `0` turns it off |
| `SEASON_VICTORY_SHARE` | `0` | victory condition: an empire holding at least this percentage of all points for 48 ticks in a row (not before tick 480) wins and ends the season; `0` turns it off, admins can change it in the admin area |
| `BACKUP_DIR` | `backups` next to `DATA_FILE` | folder for backup sets |
| `BACKUP_INTERVAL_MINUTES` | `60` | minutes between automatic backups; `0` turns them off (also the one on start) |
| `BACKUP_KEEP` | `48` | newest backup sets to keep |
| `BACKUP_KEEP_BEFORE_RESTORE` | `5` | newest `…-before-restore` sets to keep (pruned after each restore) |
| `HEALTH_STALL_TICKS` | `3` | `/health` reports `stalled` after this many tick intervals without a successful tick |
| `SAVE_WARN_MS` | `250` | log a warning when saving the game takes longer |
| `TEST_TICK_ENDPOINT` | off | browser tests only: `POST /test/tick` from localhost runs a tick at once; never enable in production |

Connection and message limits can also be set. They are described in `config.ts` and `security.ts`.

#### Accounts

Players change their password, download their data and delete their account in the in-game “Account” tab. There is no e-mail, so a forgotten password is reset by the operator:

```sh
npm run accounts -- reset-password <username>   # prints a temporary password, ends all sessions
```

The command uses the same `ACCOUNTS_FILE` as the server and also works while the server is running. When an account is deleted, the AI takes over its empire under an AI name.

#### Feedback

Feedback from players (also from single-player, which connects briefly to the default server) is stored in `FEEDBACK_FILE`. Admins see the newest entries live in the “Admin” tab. On the server machine:

```sh
npm run feedback                # unread feedback
npm run feedback -- all [n]     # the newest n entries (default 50)
npm run feedback -- read <id|all>   # mark as read up to id, or everything
```

Feedback keeps the username and empire for online players. When an account is deleted, its feedback stays without a name and is part of the account's data download.

#### Attack and espionage log

The server records every attack and spy mission in `HOSTILITY_FILE`, including those of AI empires. Each entry has the attacker, target, kind, result, tick and time. Unlike the players' reports, the log also names the attacker of successful espionage.

- **Contents:** only empire ids and names, no accounts or IP addresses.
- **Retention:** entries older than `HOSTILITY_KEEP_DAYS` are deleted once an hour. At about three entries per 30-second tick, 90 days take roughly 150 MB.
- **On start:** the log is matched to the loaded game. Entries from ticks that were lost (a crash before saving) are removed, and missing ones are added from the game's events.

#### AI simulation

To check how aggressive the AI is, a simulation runs a game offline with AI empires and two kinds of players: passive ones that do nothing, and active ones that build and expand like the AI but never attack or spy. It counts all attacks and spy missions by target group, over time and by race, and shows the final size of each group. It needs no server and no data files.

```sh
npm run simulate                                         # 5 seeds × 600 ticks, 20 AI, 2 passive and 2 active players
npm run simulate -- --ticks 1000 --seeds 3 --ai 30 --players 4 --bucket 100
```

Race and strategy selection, late joiners, what-if runs with `--set`, the archive of saved runs and `simulate:compare`: see [docs/cli.md → simulate](docs/cli.md#simulate).

#### Seasons (ending a round)

The season archive (`SEASONS_FILE`) keeps the results of a round after the server is reset: one row per season, the final standings of every empire (rank, points split into quadrants, buildings and ships, race, AI or human, account, research and statistics) and a progress sample per empire every `SEASON_SAMPLE_TICKS` ticks. The full game is kept as a raw copy in `seasons/<matchId>.json` next to the database. The attack log of ended seasons is no longer deleted after `HOSTILITY_KEEP_DAYS`; chat is deleted after `CHAT_KEEP_DAYS` in every season (phase 138, privacy policy). The players' report archive of a season (table `reports` in `HOSTILITY_FILE`) is deleted by `end`, because nobody can open it after the season and it is the largest part of that database.

```sh
npm run season -- archive          # snapshot of the running round (also while the server is running)
npm run season -- races [matchId]  # results per race, AI and humans separately (default: last archived season)
npm run season -- list             # archived seasons
npm run season -- end              # end the round: server must be stopped; archives, sets game.json aside and deletes the season's report archive
npm run season -- end --keep-reports   # the same, but the report archive stays
npm run season -- discard          # set an unreadable game.json aside so that the next start creates a new game (server stopped)
npm run season -- drop-reports [matchId]   # delete the report archive of ended seasons later (default: all ended), server stopped
```

After `end`, the next server start creates a new game. Accounts, chat, attack log and feedback stay. Deleting reports also compacts the database (`VACUUM`) and prints its size before and after. On the VPS the same commands run as `quadrant-reign-season <command>` (installed by `deploy/setup-server.sh`).

Admins see the same data in the web client under **Admin → Seasons**: the current game (tick, samples, last snapshot) with an **Archive snapshot** button, the list of archived seasons, and per season the ranking, the race summary and the points/rank history of the top 10 empires. For the current game, ranking and race summary come from the live game state. Ending a season stays on the command line.

#### Backups

The server backs up on start and then every `BACKUP_INTERVAL_MINUTES`. Each backup is a folder in `BACKUP_DIR` named after the time (UTC) and tick, e.g. `2026-12-06T04-30-00Z-tick1234`. It contains:
- `game.json.gz`: the game from memory
- `accounts.db.gz`, `push.db.gz`, `achievements.db.gz`, `feedback.db.gz`, `hostility.db.gz`, `chat.db.gz`, `seasons.db.gz`: consistent copies of the databases

Every file is gzip-compressed (about a seventh of the size); `gunzip -k` or `zcat` unpacks one by hand. Sets from before 0.88.0 hold the same files uncompressed; `list` marks them `[ungepackt]`, and `restore` reads both kinds.

The newest `BACKUP_KEEP` sets are kept. Older sets are deleted, but only folders with this naming scheme: other files in the folder stay. Backups contain password and session hashes, so keep the folder as private as `data/`.

```sh
npm run backup            # back up now (also while the server is running)
npm run backup -- list    # list backup sets, newest first
```

To restore a set, stop the server, then:

```sh
npm run backup -- restore latest                  # the newest set
npm run backup -- restore <name>                  # a set from the list
npm run backup -- restore <name> --game-only      # only the game and the attack log; accounts, feedback, chat and season archive stay current
npm run backup -- restore <name> --with-settings  # also the server settings from the admin area (settings.json)
```

Then start the server again. Players lose everything that happened after the backup.

- **Server must be stopped:** while it runs, it holds the lock file `<DATA_FILE>.lock`, and the restore refuses to run. The lock also stops a second server on the same files. A lock left behind by a crashed server is ignored.
- **Checks first:** every file of the set is unpacked next to its target and checked first. A broken or unknown set changes nothing.
- **Unreadable game state:** if `DATA_FILE` is damaged or was written by an incompatible version, the server refuses to start, names the reason in the log and leaves the file unchanged. Restore a backup, start the matching version, or run `npm run season -- discard` if you really want a new game.
- **Undo:** the current state is backed up first as `…-before-restore`. These sets are not part of the normal rotation and are not picked by `latest`, so you can undo with `npm run backup -- restore <name>-before-restore`. After each restore only the newest `BACKUP_KEEP_BEFORE_RESTORE` (default 5) of them are kept; the set just restored is never deleted.
- **Server settings:** `settings.json` (changes from the admin area) is backed up, but restored only with `--with-settings`, so an old set does not silently undo current settings such as the tick length. It combines with `--game-only`.
- **`--game-only`:** keeps password changes and new accounts from after the backup. Empires of accounts deleted since then are taken over by the AI when the server starts.

#### Status check

`GET /health` on the server port returns JSON for an external monitor:
- version, protocol, tick, seconds since the last tick
- players and connections, uptime
- the last save (duration, size) and the last backup (time, success)

It contains no names or IP addresses. If no tick succeeded for `HEALTH_STALL_TICKS` tick intervals, it answers with HTTP 503 and `"status": "stalled"`. While the game state cannot be written to disk, it answers with HTTP 503 and `"status": "save-failed"`; `saveFailure` holds the time of the first failure, the number of attempts and the error code. The server keeps running and tries again on every change and at least once a minute. After the end of a season and before the opening of a world (`opensAt`) ticks pause on purpose; the status stays `ok`.

```sh
curl http://localhost:8787/health
```

### Production build

```sh
npm run build -w apps/web   # output in apps/web/dist
```

## Hosting

### Publishing the web interface

A **version tag** publishes the web interface: [`.github/workflows/deploy-web.yml`](.github/workflows/deploy-web.yml) runs typecheck and unit tests, builds and copies the files to the game server (see “Game server on a VPS (Hetzner)” below). It publishes the overview (`/`), the single player game (`/solo/`) and the world list `/worlds.json`; every world under `/w/<id>/` gets its web build together with its server (see “Automatic deployment”). Ordinary pushes to `master` do not deploy. There is one build per version: the app picks its mode (overview, world or single player) from the path, and it uses relative paths, so it works under any address. Players who have the game open get a notice with a reload link a few minutes after a deploy (the build writes `version.json`, which the client checks).

GitHub Pages used to serve the game (until 0.99.0). Since 0.100.0 [`.github/workflows/pages.yml`](.github/workflows/pages.yml) builds only a **move page** there on every version tag: it points to the repository variable `WEB_URL` and carries the local data of the old address (saved game, settings) to the new one in the link fragment. The workflow fails if `WEB_URL` is empty. A fork that wants to serve the game from Pages instead removes `VITE_MOVED_TO` from the build.

```sh
git tag v0.34.0              # must match the version in package.json, otherwise the workflow fails
git push origin v0.34.0      # deploys this version
gh workflow run pages.yml    # manual deploy of master without a tag
```

1. In the repository go to *Settings → Pages* and set *Source* to “GitHub Actions”.
2. Under *Settings → Environments → github-pages*, allow tags matching `v*` to deploy (by default only the default branch may).
3. Set the repository variable `VITE_GAME_SERVER_URL` (*Settings → Secrets and variables → Actions → Variables*) to your server's `wss://` address. The web interface always connects there.

Single-player works on any static host straight away. Online games need the game server running somewhere else (see below).

### Game server reachable from the internet

Pages is served over HTTPS, so browsers only allow encrypted WebSocket connections (`wss://`). The simplest free option is a Cloudflare quick tunnel from your own PC:

```sh
# Terminal 1: game server, accepting the Pages origin and trusting the tunnel's X-Forwarded-For
ALLOWED_ORIGINS=https://<user>.github.io TRUST_PROXY=true npm run server

# Terminal 2: public HTTPS/WSS address for port 8787 (install cloudflared first)
cloudflared tunnel --url http://localhost:8787
```

The `NAME=value command` form works in Linux/macOS shells and Git Bash. On Windows, set the variables first; they apply to the current terminal window only:

```bat
:: Command Prompt (cmd) – no spaces around "="
set ALLOWED_ORIGINS=https://<user>.github.io
set TRUST_PROXY=true
npm run server
```

```powershell
# PowerShell
$env:ALLOWED_ORIGINS = "https://<user>.github.io"; $env:TRUST_PROXY = "true"; npm run server
```

To install `cloudflared` on Windows, run `winget install Cloudflare.cloudflared`.

`cloudflared` prints an address like `https://<random>.trycloudflare.com`. Players use `wss://<random>.trycloudflare.com` as the server address. Quick tunnels get a new address on every start; a named Cloudflare tunnel keeps a fixed one. The game only runs while your PC and the server are running.

For games that run around the clock, use a small VPS instead (see the next section).

### Game server on a VPS (Hetzner)

The game server runs on a Hetzner Cloud server (Ubuntu) at `wss://quadrant-reign.softcapgames.com`; the web interface is served by the same server at `https://quadrant-reign.softcapgames.com` (`.github/workflows/deploy-web.yml` on every version tag; the former addresses under `5-222-85-223.sslip.io` keep working, see “Another web address” below). Caddy in front of it gets Let's Encrypt certificates, forwards WebSocket connections to the game server, which only listens on `127.0.0.1:8787`, and serves the built web files: overview and single player from `/var/www/quadrant-reign/current`, each world from `/var/www/quadrant-reign/worlds/<id>/current`. Other projects on the same server get their own subdomain, never a path below the game, because browsers separate storage by origin. [sslip.io](https://sslip.io) resolves the name to the IP without any DNS setup; with an own domain, only the Caddyfile, `ALLOWED_ORIGINS` and `VITE_GAME_SERVER_URL` change.

**One-time setup** of a fresh Ubuntu server, as root (can run again):

```sh
scp deploy/setup-server.sh deploy/worlds.json deploy_key.pub root@<ip>:/root/
ssh root@<ip> bash /root/setup-server.sh <ip-with-dashes>.sslip.io https://<user>.github.io /root/deploy_key.pub
```

`deploy_key.pub` is the public half of a separate key without passphrase, used only by GitHub Actions. The script installs Node.js 24, Caddy, swap and automatic security updates, and allows SSH with keys only. It creates two users:
- `quadrant` runs the service `quadrant-reign` and owns the data in `/var/lib/quadrant-reign`
- `deploy` is the SSH user for GitHub Actions; it owns the releases in `/opt/quadrant-reign` and may only restart the service and start a backup

The configuration is `/etc/quadrant-reign/env` (same variables as above). The script creates it once and never overwrites it. Restart the service after a change.

**Worlds** (phase 153): [`deploy/worlds.json`](deploy/worlds.json) lists the game worlds in display order, each with id, name, path, port and start tick duration. Every world is its own service with its own data and tick duration; all share the accounts (`ACCOUNTS_FILE`) and the admin accounts. The world on port 8787 with path `/` is the original service `quadrant-reign` with the data in `/var/lib/quadrant-reign`; every other world runs as `quadrant-reign@<id>` with its data in `/var/lib/quadrant-reign/worlds/<id>` and its own settings in `/etc/quadrant-reign/worlds/<id>.env` (created once, overrides `env`; the tick duration from the worlds file applies only at the start, afterwards the world's admin area changes it). Caddy forwards `wss://<site>/w/<id>` and `/w/<id>/health` to the world's port; every other request under `/w/<id>/` gets the world's web interface (the original world keeps its server at `/`, its interface is at `/w/<its id>/`). A new world in the file needs `setup-server.sh` again; deployments then back up, restart and check every installed world. The shared accounts are backed up only by the original world (`BACKUP_ACCOUNTS=false` in the others); after restoring them, restart all worlds. A world can open later: optional `opensAt` in the worlds file (ISO time with zone, e.g. `"2027-01-10T18:00:00+01:00"`) applies when the world is created; afterwards the admin area (Seasons → World opening) sets, moves or cancels it. “Date to be announced” there (phase 175) keeps the world closed without a date; it stays that way until a date is set or the opening is cancelled, which opens the world at once. A new date can only be set while no season is running (no tick yet, no empires except those of admins). Until then the start page shows the date (or that it will be announced), no ticks run and only admin accounts can found empires; at the opening a fresh season starts.

**Other projects on the same server** get their own subdomain and their own Caddy site in `/etc/caddy/sites/<project>.caddy`. The Caddyfile imports all of these files, and `setup-server.sh` never changes them. `caddy validate` checks them together with the game, so run it before every reload.

**Another web address** (phase 172): point the DNS record of the new name to the server first, then run this on the server as root. It shows the changes and asks before it applies them:

```sh
git clone --depth 1 https://github.com/enr-beck/quadrant-reign /root/quadrant-reign-address
bash /root/quadrant-reign-address/deploy/change-address.sh <ip-with-dashes>.sslip.io quadrant-reign.example.com
```

Both addresses then serve the same game. Set the variable `WEB_URL` (and `VITE_GAME_SERVER_URL`, if the game servers should use the new name too) and deploy every world: under any other address than `WEB_URL` the web interface shows the move page, which takes the data in the browser along. Players sign in once more. If you run `setup-server.sh` again later, pass the new name as its fourth argument, otherwise the Caddyfile loses it.

**Security headers:** The Caddyfile written by the script sends HSTS, `X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy`, `Permissions-Policy` and a Content-Security-Policy that allows nothing (`default-src 'none'`), because Caddy only serves the WebSocket and `/health`. The web client comes from GitHub Pages, which cannot set headers: its Content-Security-Policy is a `<meta>` tag that the build puts into `index.html` ([`apps/web/build/contentSecurityPolicy.ts`](apps/web/build/contentSecurityPolicy.ts)); it allows only the own origin and the game server from `VITE_GAME_SERVER_URL`. Deployments do not change the Caddyfile. `PRINT_CADDYFILE=1 bash deploy/setup-server.sh <site> x x` prints it without changing anything, and `node deploy/test-caddy.mjs <path to caddy>` (in CI) checks its routes with a real Caddy. After a change to the Caddy block in the script, either run `setup-server.sh` again as root (it needs `deploy_key.pub` again and also upgrades packages, rewrites the service and the deploy user's `authorized_keys` and reloads SSH), or replace only the Caddyfile:

```sh
PRINT_CADDYFILE=1 bash deploy/setup-server.sh <ip-with-dashes>.sslip.io x x <game-site> > Caddyfile.new
scp Caddyfile.new root@<ip>:/etc/caddy/Caddyfile.new
ssh root@<ip> 'caddy validate --config /etc/caddy/Caddyfile.new --adapter caddyfile \
  && cp /etc/caddy/Caddyfile /etc/caddy/Caddyfile.bak \
  && mv /etc/caddy/Caddyfile.new /etc/caddy/Caddyfile \
  && systemctl reload caddy'
curl -sI https://<ip-with-dashes>.sslip.io/health   # check the headers
```

To go back, move `Caddyfile.bak` back and reload again.

**Automatic deployment:** [`.github/workflows/deploy-server.yml`](.github/workflows/deploy-server.yml) deploys the server. Every world has a `channel` in `deploy/worlds.json` (phase 157): **edge** worlds (Prisma) get every **minor version tag** (`v0.39.0`, …) automatically, **stable** worlds (the live worlds Vega and Altair) only when a version is released for them by hand:

```sh
gh workflow run deploy-server.yml -f target=stable                  # newest version tag to the stable worlds
gh workflow run deploy-server.yml -f target=stable -f ref=v0.39.0   # a chosen tag, also an older one to go back
gh workflow run deploy-server.yml -f target=vega -f ref=v0.39.0     # a chosen tag to a single world
gh workflow run deploy-server.yml -f target=all                     # newest tag to every world
gh workflow run deploy-server.yml -f target=edge -f ref=master      # untagged state (branch or commit) to Prisma only
```

**Every world has its own web interface** (phase 165): a deployment carries the web build of the same commit, and `deploy.sh` switches server and interface of a world together, also on a rollback. So each world can run its own version with its own protocol for as long as you like; only the overview, the single player game and `/worlds.json` always follow the newest tag. Players log in on the overview through the edge world; if its protocol differs from the overview (an untagged state), the overview sends them to the world's own page to log in. Two formats are therefore a **permanent contract** between builds of different versions and may only gain fields: `/worlds.json` ([`worldsFile.ts`](packages/game-core/src/worldsFile.ts)) and the saved session in localStorage. The accounts database is shared as well, so its schema has to stay readable for the oldest version still in use.

Patch tags publish the web interface of the overview, the single player game and Prisma (if its server runs the same minor version and protocol); no world is restarted unless a manual run deploys them. Branches and commits go to Prisma only, without the E2E gate. A stable world that has no web build of its own yet (before its first deployment with phase 165) still uses the newest one; if a tag then changes `PROTOCOL_VERSION`, the same run starts a stable deployment (job `stable-follow`) that waits for the approval below. Stable deployments (`target=stable` or `all`) use the environment `game-server-stable`, which requires an approval (required reviewers, since 2026-12-21): the run waits until it is approved under Actions → the run → “Review deployments”, also in the GitHub app. Edge deployments (`game-server`) need none. Every deployment needs a full green E2E run for the tag's commit. Repository settings:

| Name | Kind | Content |
|---|---|---|
| `DEPLOY_HOST` | variable | server IP |
| `DEPLOY_SSH_KEY` | secret | private deploy key |
| `DEPLOY_KNOWN_HOSTS` | secret | `ssh-keyscan <ip>` output; compare the fingerprint with `ssh-keygen -lf /etc/ssh/ssh_host_ed25519_key.pub` on the server |
| `VITE_GAME_SERVER_URL` | variable | address of the game servers, e.g. `wss://quadrant-reign.example.com`, used by the web builds; a change signs players out |
| `WEB_URL` | variable | official address of the game, e.g. `https://quadrant-reign.example.com`; any other shows the move page |

[`deploy/deploy.sh`](deploy/deploy.sh) runs on the server:
1. unpacks the release to `/opt/quadrant-reign/releases/<version>-<time>` (its web build to `/var/www/quadrant-reign/releases`) and installs it with `npm ci --omit=dev`
2. checks that the server loads
3. chooses the worlds of the target (`edge`, `stable`, `all` or a world id, see above)
4. backs up their running games
5. switches their `current` symlinks (`/opt/quadrant-reign/current` for the original service, `/opt/quadrant-reign/worlds/<id>/current` for the others), their web interface (`/var/www/quadrant-reign/worlds/<id>/current`) along with them, and restarts them
6. waits up to 60 seconds for `/health` of every chosen world to report the new version; otherwise it switches them back to their previous release

The page of the run on GitHub then shows a table of all worlds: version before and now, web interface, and whether the world was updated, left alone or rolled back ([`deploy/deploy-summary.sh`](deploy/deploy-summary.sh)).

The newest 3 releases and web builds stay, and every one a world still uses. A lock on the server keeps `deploy.sh` and `deploy-web.sh` from switching links at the same time. `bash deploy/test-deploy.sh` (in CI) checks both scripts with stubbed system commands. Servers set up before phase 165 need `setup-server.sh` once more (Caddy routes, web folders); until then only the servers move and the deployment warns. Servers set up before phase 157 need `setup-server.sh` once more (own symlink per world); until then all worlds move together and the deployment warns.

**Operation** (as root on the server):

```sh
systemctl status quadrant-reign                  # state
journalctl -u quadrant-reign -f                  # log
nano /etc/quadrant-reign/env && systemctl restart quadrant-reign   # change settings, e.g. ADMIN_ACCOUNTS
sudo -u quadrant quadrant-reign-backup list      # backups (same commands as npm run backup)
systemctl status quadrant-reign@vega             # another world (phase 153)
sudo -u quadrant quadrant-reign-backup --world vega list   # its backups; quadrant-reign-season takes --world too
curl https://<ip-with-dashes>.sslip.io/health    # status from outside
```

To roll back by hand, point the symlink to an older release and restart:

```sh
ln -sfn /opt/quadrant-reign/releases/<release> /opt/quadrant-reign/current && systemctl restart quadrant-reign
```

To restore a backup, stop the service, then run `sudo -u quadrant quadrant-reign-backup restore <name>` and start the service again.

These backups are on the server's own disk. [docs/offsite-backup.md](docs/offsite-backup.md) describes daily encrypted copies on a PC and how to restore from them.

## Tests

```sh
npm run typecheck    # TypeScript in all packages
npm test             # unit tests (Vitest) in all packages
npm run e2e          # browser tests (Playwright): desktop, Android (Chromium) and iPhone (WebKit)
npm run screenshots  # regenerate the screenshots in docs/screenshots/{en,de} from a simulated game
npm run docs         # regenerate the race and ship tables in docs/gameplay*.md after balancing changes
npm run website      # texts and pictures for the page on softcapgames.com, into apps/web/dist/website (after the web build)
```

`deploy-web.yml` publishes the output of `npm run website` with the game, and [softcapgames.com](https://www.softcapgames.com/) fetches it every night. With the secret `WEBSITE_TOKEN`, the workflow also starts that right after publishing, see [there](https://github.com/enr-beck/softcapgames-website#pages-of-the-games). The texts are in `apps/web/build/website-texts.ts`, the pictures made only for that page in `docs/website` (start scene, fleets and emblems of the races, icons, sections of the screenshots; also from `npm run screenshots`).

On pull requests, [`.github/workflows/website-texts.yml`](.github/workflows/website-texts.yml) reminds you of these texts. If `CHANGELOG.md` gets a new entry under “Added”, either `website-texts.ts` changes too, or the description of the pull request says in a line of its own why the texts still hold. Read them before you write that line:

```
Website texts: not affected, because <reason>
```

The same check locally, for the commits of your branch: `npm run --silent website-texts -w apps/server -- $(git merge-base origin/master HEAD) HEAD` (the description comes from the environment variable `PR_BODY`).

Playwright needs its browsers once: `npx playwright install chromium webkit`. The browser tests start their own web and game servers, so stop `npm run dev` before running them.

On GitHub, [`.github/workflows/e2e.yml`](.github/workflows/e2e.yml) runs the browser tests on every push to `master` that changes the app (`apps/`, `packages/`, the guide or the dependencies), and on demand with `gh workflow run e2e.yml`. A newer push cancels a run still in progress. If a run fails, the Playwright report and traces are attached to it as an artifact for 7 days.

## Versions

Every completed phase gets the next minor version `0.<n+1>.0`; versions are numbered without gaps (up to 0.71.1 the minor number was the phase number, 0.72.0 contains phases 72–79). The version appears in four places, which a test keeps in sync:
- all `package.json` files
- `CHANGELOG.md`
- the in-game news list (`apps/web/src/news.ts`)
- the news texts in both language files

A completed version is published by pushing the tag `v0.<n>.0` (see *Hosting*). Every version tag also creates a GitHub release whose notes are the version's CHANGELOG section, plus the sections of older versions that never got a tag of their own.
