# Changelog

All notable changes to Quadrant Reign. The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/).

Larger changes and everything that affects the server (server code, protocol, save format) are a phase from [planning/plan.md](planning/plan.md) and get the next minor version `0.<n+1>.0`. Small client-only changes and small bug fixes get the next patch version `0.<n>.<m+1>`. Up to 0.71.1 the minor number was the phase number; since 0.72.0 versions are numbered without gaps, independent of the phase number. Players see the same versions in short form, in German and English, in the in-game “News” tab.

## [0.116.1] - 2027-01-01

### Changed
- The page on softcapgames.com gets everything for its brighter look (phase 176, `npm run website`): a wide scene with planet and fleet, an icon for every feature, sections of the ranking, a battle report and the research instead of the two smartphone screenshots, four of the themes, and for every race its name, its emblem and up to three bonuses. The bonuses come from `raceBonuses`, so they always match the game.
- `npm run screenshots` draws these pictures into `docs/website`. The sections and themes are cut from the screenshots of the guide.

## [0.116.0] - 2027-01-01

### Changed
- Brighter start screen (phase 176): the space scene spans the whole window, with a brighter sky, a lit ringed planet, a moon and a fleet, and ends at a curved horizon. Every theme has its own sky (`sky-top`, `sky-bottom`, `sky-star`, `sky-title`, `planet-glow`, `planet-shade` in `themes.ts`).
- Race selection: every card is tinted in the color of its race, with the fleet across its full width in front of a colored sky. Text keeps a contrast of at least 4.5:1 in all ten themes, checked by a browser test.
- Brighter views in the game: every theme has brighter surfaces, lines and secondary text (“High contrast” keeps its near-black surfaces). The open menu group and primary buttons are filled with the accent color, panel heads are a tinted band in the accent color or, with the style of the race, in the color of the race. Ships, facilities and research are drawn on a colored sky, in the help as well. Highlighted rows have a stripe in the accent color. `applyTheme` also sets `data-scheme` (dark or light).
- Race names reach a contrast of 4.5:1 on panels and highlighted rows in every theme, the heads of panels in every combination of theme and race.
- Help (all eight languages): describes the achievements and the licenses page; the guide mentions the licenses.

## [0.115.0] - 2026-12-31

### Added
- World opening without a date (phase 175): the admin area (Seasons → World opening) has a button “Date to be announced”. The world stays closed (no ticks, only admins found empires) until an admin schedules an opening or cancels it. The start page and the notice in the game then say that the date will be announced.
- `OPENING_TO_BE_ANNOUNCED` is a fixed value of `opensAt` in the year 9999, exempt from the limit of one year (`WORLD_OPENING_TOO_FAR`). Older web builds and servers therefore still treat the world as closed, also after going back to an earlier version. The protocol version stays the same.

## [0.114.2] - 2026-12-31

### Changed
- The start page shows the logo of Soft Cap Games at the end, light or dark to match the theme (`StudioLogo`). The files are unchanged copies from [soft-cap-brand](https://github.com/enr-beck/soft-cap-brand).

## [0.114.1] - 2026-12-29

### Added
- Address of its own (phase 172): the game moves to https://quadrant-reign.softcapgames.com. Every web build knows its official address (`VITE_WEB_URL`, from the repository variable `WEB_URL`) and shows the move page under any other, which leads to the same world or the single-player game. The former address keeps serving the files and taking connections.
- `deploy/change-address.sh` gives a running server a new web address: Caddyfile with both addresses and `ALLOWED_ORIGINS` for every world, with a preview, a question and a way back if a world does not answer. `deploy/test-change-address.sh` checks it in CI.
- The deployments stop if the official address does not answer.

### Changed
- Privacy policy, imprint and licenses open in a tab of their own, so nobody leaves a running game. The tab shows the overview, because a second tab of the same world would take over its connection.
- The move page ends the push subscription of the former address, otherwise notifications would arrive twice. An empire without an account takes its access along with the new server address.
- `setup-server.sh` with a game site of its own keeps `quadrant-reign.<site>` as the former address.

## [0.114.0] - 2026-12-28

### Added
- Achievements (phase 170): 15 achievements with 53 badges in the new “Achievements” tab. They cover score, quadrants, research and facility levels, attack and defense power, conquests, thefts, sabotage, attacks won and repelled, alliances and the top three of a season. Most have the tiers bronze, silver, gold and platinum. They give no advantage in the game.
- Online they belong to the account across all worlds, in a new shared database `achievements.db` (`ACHIEVEMENTS_FILE`, next to `ACCOUNTS_FILE`), backed up with the accounts, part of the data export (format 7) and deleted with the account. Finished seasons in the archive are taken over once at the first start: final rank, score, quadrants, research, attacks won and repelled.
- A notice for new badges, right away or at the next join. Single player collects the same achievements, without season and alliances, in the browser.
- Empires whose values an admin has changed collect nothing for the rest of the season (`Empire.adminAdjusted`).
- “Licenses” page (`#licenses`, phase 171), linked next to the privacy policy and the imprint: copyright notices and license texts of the bundled libraries (React, MIT), which were missing from the build. `apps/web/build/licenses.ts` collects them from `node_modules`; the build fails if a bundled package has no license text.

### Changed
- Protocol version 58: `ACHIEVEMENTS_QUERY`, `ACHIEVEMENTS` and `ACHIEVEMENTS_EARNED`.
- Privacy policy (all languages): mentions the achievements stored with the account.

## [0.113.1] - 2026-12-24

### Added
- Hidden extras (phase 169), decoration only, client only: clicking the own emblem in the command center spins it, throws sparks in its colors, shows a shield, sends a fleet across the screen or shows a line. The Santa hat hops, changes color, drops a present, flies off, calls the sleigh, throws snow or shows a line. Each click does something different until everything has been shown.
- The Christmas picture reacts to clicks on baubles, star, presents, snow globe, rocket and moon. Clicks in the New Year sky launch own fireworks, every tenth one a finale.
- A small homeworld in the shipyard answers after three clicks (a line per race), a rare comet crosses the galaxy view, seven clicks on the version number roll the credits, and a well-known key sequence starts a parade of all fleets.
- Chat: the hidden commands `/dance` and `/snowball <player>` are sent as plain messages and shown as a small scene in the reader's language; the server and the protocol are unchanged (`game/chatFun.ts`).
- Album “Discoveries” under Settings → Game counts the secrets found in this browser (`game/finds.ts`). With reduced motion the lines appear without movement.

### Changed
- Queue panels online: the estimated finish of an entry names the day when it is not today (“Fri, Dec 25, around 8:57 PM”, new `fmtDay` in `i18n.ts`), and “at the earliest” appears only once per entry, after the number of ticks. In all eight languages, for every queue (research, quadrants, buildings, ships).
- Privacy policy (all languages): mentions the daily encrypted copies of the backups on a computer of the operator, deleted after 14 days (`docs/offsite-backup.md`).

## [0.113.0] - 2026-12-24

### Added
- World selection under `/`: all worlds and the single player game, login, account, settings, help, news. With a saved login it leads to the world played last, “To the world selection” goes back without redirecting (phase 165).
- Every world has its own web interface under `/w/<id>/`, always the build of the version its server runs, so each world can run its own version and protocol. The single player game is at `/solo/` (existing saved games stay).
- Direct switch between worlds and the single player game in the header (in the menu on phones), without a new login; a started chat message is kept.
- `/worlds.json` lists the worlds for every build. Its format and the format of the saved session may only gain fields.
- `SEASONS_INFO` carries the server's protocol version (optional field, the protocol version stays 57); push notifications open the world they come from.
- `deploy-server.yml` accepts a single world as target (`-f target=vega`).
- `/health` reports `save-failed` (HTTP 503) with `saveFailure` (first failure, attempts, error code) while the game state cannot be written (phase 166).
- `npm run season -- discard` sets an unreadable `game.json` aside; the next start then creates a new game.
- Error code `SERVER_ERROR` for unexpected errors while the server handles a message, with a text in all eight languages. The protocol version stays 57.
- A notice in single player while the game cannot be saved because the browser storage is full or blocked, and an error page with a reload button when a view cannot be displayed (phase 167).
- `apps/server/src/loadCli.ts` measures what one player action costs the server (bytes written and sent, CPU time).
- Encrypted off-site copies of the backups on a PC (phase 168): `deploy/setup-offsite.sh`, `deploy/offsite-send.sh`, `deploy/offsite-pull.mjs` and the guide `docs/offsite-backup.md`. Not active until set up by hand. `deploy/test-offsite.sh` rehearses fetching and restoring in CI.
- Accessibility checks with axe (`axe-core`, tests only) in `e2e/accessibility.spec.ts`, on desktop and phone widths.

### Changed
- A server deployment carries the web build of the same commit; `deploy.sh` switches (and rolls back) server and web interface of a world together. `deploy-web.yml` publishes the overview, the single player game and `/worlds.json`, patch tags also Prisma's interface. Needs `setup-server.sh` once on the server (Caddy routes, web folders).
- The accounts and push databases, which all worlds share, also open when a newer server has already extended them; before, an older world would have refused to start. Their migrations may only add.
- One service worker per area of the site; the one of the overview no longer answers for worlds and single player.
- The average market price stays between half and twice the starting price (titanium 2–8, nexium 50–200) and changes by at most 1 % per tick; the system trader buys at no more than its price at the starting price (titanium 2, nexium 50). Values in `constants/market.ts`, explained in the help and the guide.
- Errors in message handlers, timers, broadcasts and saving are logged and no longer stop the server. A failed save is retried after 5 seconds, then at growing intervals up to a minute, and on every change.
- The server refuses to start with a damaged or incompatible game state, names the reason and leaves the file unchanged. Before, it set the file aside and created a new game.
- A new season starts only once the state of the old one is stored in the archive folder; otherwise the admin gets a message, and scheduled starts try again. A world that ticked before its opening is archived as a snapshot.
- An opening date can only be planned for a world without a running season; the admin area shows a note instead of the form.
- `deploy.sh` checks after a rollback that the worlds answer again, and otherwise names the way back to the backup.
- The guide mentions settings, push notifications and number keys.
- Player actions are saved together, at most every 5 seconds; ticks, new empires, account deletions and season changes are still saved at once, and a normal shutdown writes everything (phase 167). With 40 empires and 20 connections an action now writes about 0.3 MB instead of 5.7 MB and sends 0.2 MB instead of 3.4 MB.
- Other players get the effects of an action within a second and only when something changed for them; the acting player still gets them at once. A client that does not read gets no further views until it catches up and is disconnected above a limit.
- Clients can announce in `JOIN` that they keep the history of their own empire (`keepsHistory`, optional; protocol version stays 57). They then get only new samples (`historyTail`) instead of the whole history, the largest part of a view; older clients and servers work as before.
- The server mixes fresh randomness into the generator before every tick and stores the last 100 values in the save file, so a tick can be recomputed from a backup. Combat reports round the luck factor to two digits.
- Empires store the creation time of their account next to its number, and restoring a backup never frees used account numbers. Empires without an account stay as they are and are named in the log at startup.
- Deleting an account and changing a password take effect in all worlds within 10 seconds; a world that was not running catches up at startup. Deletion also removes chat messages from earlier seasons. The privacy policy describes this.
- Alliances: only a player's own actions, including queueing, count as activity for the founder handover and “last active”. Orders that the queue starts later no longer count.
- Every game view has a level-one heading for screen readers, and the buttons that explain a value include the visible value in their name.
- `deploy.sh` also rolls back when the restart command itself fails, and says so.

### Fixed
- When a new season starts, open connections are separated from their old empire right away.
- Forms are usable again after an unexpected error on the server: `ERROR` names the request it answers (`requestId`, optional; phase 167).
- Locked research rows reach a text contrast of at least 4.5 in every theme.

## [0.112.5] - 2026-12-23

### Added
- Clicking or tapping Santa or the sack on the passing sleigh drops six presents (at most 18 at once). They land at the bottom of the window and stay for 25 seconds; opening one (click, tap or keyboard) shows confetti and one of eight short lines, in all eight languages. Decoration only, no effect on the game. The rest of the sleigh lets clicks through. As before, there is no sleigh with `prefers-reduced-motion` or with seasonal effects turned off. Client only.
- Number keys (phase 164): 1–9 and 0 open the first ten tabs that exist both offline and online (`KEY_TABS` in `tabs.ts`). Not while typing in a field, with a modifier key or while a dialog is open. Tabs carry `aria-keyshortcuts` and a tooltip. Setting `tabKeys` (Settings → Game, on by default).
- Contrast in every theme (phase 164): setting `contrast` (Settings → Display) with `off` (default), `text` and `full` (also borders and lines). Text colors are mixed toward white or black until they reach 7:1 on panels and 4.5:1 on highlighted surfaces; borders reach 4.5:1 (`themeVars` in `theme/themes.ts`).
- Chat options (phase 164) under Settings → Game: alliance tags next to names (`chatAllianceTags`), time on messages (`chatTimes`) and text size of the messages (`chatScale`, 90 to 130 %). Defaults look as before.
- Santa hat on phones (phase 164): it sits on the planet of the “Empire” menu group, because the header has no race emblem there.

### Changed
- The sleigh flies past at most every five minutes instead of every ten.

## [0.112.4] - 2026-12-23

### Changed
- The winter effects switch is now “Seasonal effects”, so later decorations for other times of year can use the same switch: setting `winterEffects` → `seasonalEffects` (a stored `winterEffects` from 0.112.2/0.112.3 is still read, so a choice made there is kept), build variable `VITE_WINTER_EFFECTS` → `VITE_SEASONAL_EFFECTS` (browser tests and documentation screenshots), test ID `seasonal-effects-setting`, label and hint in all eight languages, help text in German and English. The winter decorations themselves keep their names (`game/winter.ts`, `winter.css`, `data-winter`). Client only.

## [0.112.3] - 2026-12-23

### Changed
- The settings view is split into four pages (phase 163): Display, Notifications, Game and App, with a tab bar like in the admin area and one address each (`#settings`, `#settings/notifications`, `#settings/game`, `#settings/app`; unknown addresses show Display). Every display and game setting is a row with title, explanation and control. Language and theme can now also be chosen on the Display page; both stay in the menu. “Share intelligence with the alliance” moved from Display to Game. Stored settings are unchanged. Client only; no change to server, protocol or save format.

## [0.112.2] - 2026-12-23

### Added
- Winter effects (phase 162), shown by the date of the device in every view and theme: quiet snowfall behind the panels and snow caps on their top edge from December to the end of February; fairy lights below the menu, Santa hats on the race emblem and the start screen logo, and a sleigh that flies past at most every ten minutes from December 1 to January 6. The command center shows a greeting card on December 24–26 and one with fireworks on December 31 and January 1, each until it is closed (once per year and browser). The new setting `winterEffects` (Settings → Display, stored per browser, on by default) turns everything off. With `prefers-reduced-motion` there are no flakes, no sleigh and no twinkling. Dates live in `apps/web/src/game/winter.ts`, styles in `winter.css` (depends only on `data-winter` on `<html>`), colors in new theme variables. Browser tests and documentation screenshots start with `VITE_WINTER_EFFECTS=off`, so they do not depend on the date. Client only; no change to server, protocol or save format.

## [0.112.1] - 2026-12-23

### Added
- Race style for the interface (phase 161): menu, panels and buttons take on the look of your race, for all ten races and in every theme. The new setting `raceStyle` (Settings → Display, stored per browser) has three levels: `off`, `soft` (default: trims below the menu and panel headings, the race emblem in the header, the active tab in the race color) and `full` (also reshapes panels and buttons). It is independent of the existing background pattern. All rules live in `apps/web/src/race-ui.css` and depend only on `data-ui-race` and `data-race-ui` on `<html>`, which are set only while a game is shown. Client only; no change to server, protocol or save format.

## [0.112.0] - 2026-12-21

### Added
- Push notifications (phase 158): with an account, online games can notify you even while the game is closed, from every world where you have an empire and only while you are not connected. Turn push on per device under Settings and choose the events in the new "Push" column (attacks, your own battles and direct messages by default; reactions never). Web Push with VAPID and `aes128gcm` encryption is implemented with `node:crypto` (no new dependency). Subscriptions and the VAPID keys live in their own `push.db` next to the accounts database (`PUSH_FILE`, shared by all worlds, backed up with the accounts), so worlds on an older server version keep running. A subscription belongs to the login session and lapses with it; only known push services are accepted, at most 10 subscriptions per account and one notification per kind and minute. The texts come from the client in its language. New settings `PUSH_ENABLED` and `PUSH_SUBJECT` (default: first https origin from `ALLOWED_ORIGINS`). Protocol version 57, data export format 6 (lists push subscriptions without their secret address), privacy policy updated.
- The world choice shows the server version of every world (phase 157): `SEASONS_INFO` has the optional field `serverVersion` (missing from older servers, `unknown` counts as missing), so players see when the live worlds Vega and Altair run another version than the dev world Prisma.

### Changed
- The guide shows the online game: new screenshots of the world choice with the season overview, an alliance with three members and its profile, and the alliance chat (20 images instead of 17). `npm run screenshots` now starts its own game server (port 8792, data in the temp folder) where three accounts per language found an alliance and write in its chat. The world choice is simulated by a WebSocket route, because the local server runs a single world; chat times, the tick countdown and the rolled emblems are fixed, so repeated runs produce identical images.
- Stable deployments can no longer be bypassed (phase 157): when a tag changes `PROTOCOL_VERSION`, its edge deployment no longer switches the stable worlds; `deploy.sh` names them (`STABLE_BEHIND=`), and the job `stable-follow` of `deploy-server.yml` deploys the same tag to them after the approval of the environment `game-server-stable`. The steps of one deployment moved to the reusable `deploy-server-run.yml`.
- `deploy-server.yml`: the manual input `tag` is now `ref` and also takes a branch or commit with `target=edge` (dev world Prisma only, without the E2E gate, with a warning if its protocol differs from the web interface).

## [0.111.0] - 2026-12-20

### Added
- The live worlds Vega and Altair no longer get every version (phase 157). Each world has a `channel` in `deploy/worlds.json`: minor tags deploy only the `edge` world Prisma; the `stable` worlds get a version when it is released for them (`gh workflow run deploy-server.yml -f target=stable [-f tag=v…]`, also to go back to an older tag). Every world runs from its own release symlink, and backups, health checks and rollback cover only the worlds that are switched. Because all worlds share one web interface, a version that changes the protocol takes the stable worlds along; other `game-core` changes produce a warning. `deploy/test-deploy.sh` checks the deploy script in CI with stubbed system commands. The server needs `setup-server.sh` once more.

### Changed
- More varied screenshots in the guide and the README: the start screen is split into the introduction, the race selection and the emblem editor (one image was over 3,000 px tall), and new images show the combat calculator, the queue and four color themes. In the demo game behind the screenshots the player's attack now wins, and the shipyard and the queue have orders.

### Fixed
- `/health` no longer reports `stalled` (HTTP 503) for a world that has not opened yet (phase 156). Ticks pause on purpose until `opensAt`, but the check only made an exception for an ended season, so the “Server monitor” workflow failed for Altair and would have failed for Vega. Once the world is open, missing ticks raise the alarm as before.

## [0.110.2] - 2026-12-20

### Changed
- Desktop: the fixed header in the game is about 120 px high instead of just over 200 px. All values of the status bar, the tick countdown, the world dropdown and the connection state fit in one line (no minimum width per value, smaller gaps, narrower world dropdown), and both menu rows are slimmer. The tabs of the open group are underlined instead of boxed.
- Between 721 and 1240 px window width the header hides the “QUADRANT REIGN” lettering, so that the values stay in one line. The smartphone header is unchanged.

### Fixed
- Upgraded facilities: the share column and its tooltip show the share of quadrants actually built on (`getBuildingLandShare`), e.g. 9.4 % instead of 14.1 % for 295 of 3,138 quadrants on level 2. Before, the upgrade factor was included there but not in the share for the full effect, so the tooltip asked for more buildings although the shown share was already above it. Bonuses are unchanged.
- Help, guide and the upgrade panel (all languages) describe upgrades as more bonus per % of your quadrants instead of “counts ×1.5 towards the share”.

## [0.110.1] - 2026-12-20

### Added
- Queues: every entry has a button to move it to the bottom (⤓), in the shared queue and in the queues of Quadrants, Shipyard and Research. It uses the existing `QUEUE_MOVE` with `direction: 'to'` and the last index, so server and protocol are unchanged.
- The queues of Quadrants, Shipyard and Research now also have the button to move an entry to the top (⤒), which only the shared queue had. Both buttons move only among entries of the same kind there.

### Changed
- The buttons of a queue entry are one shared component (`QueueButtons`).
- Start page: the world choice preselects the first world that is already open (`defaultWorld` in `apps/web/src/game/worlds.ts`) instead of the first in the list. The world of a saved login still comes first.
- World choice: the card of Prisma says that it is the dev (test) world and that its tick time varies (`newGame.worlds.notes` by world id, all languages).
- World choice: Vega, Altair and Prisma each have their own color and star motif (`WorldArt`, by world id; other worlds keep the neutral card). Colors come from theme variables; “Graphics: Off” hides the motifs.

## [0.110.0] - 2026-12-20

### Added
- **Several game worlds with their own tick duration** (Phase 153): every world is its own server process with its own port, data files, seasons, chat, Hall of Fame and admin area; all worlds share the accounts. [`deploy/worlds.json`](deploy/worlds.json) lists them in display order with id, name, path, port and start tick duration: **Vega** (`/w/vega`, port 8790, 60 min per tick), **Altair** (`/w/altair`, port 8791, 30 min) and **Prisma** (`/`, port 8787, the existing world and service, its tick duration unchanged). World names are proper names and are not translated.
- Server: `WORLDS_FILE` and `WORLD_ID` tell a server its world (`apps/server/src/worlds.ts`, checked at start: unique id, path and port, name 1–32 characters). `SEASONS_INFO` carries `world` and `worlds` (new `WorldInfo` with `id`, `name`, `path`), `/health` names the `world`. Without `WORLDS_FILE` a server works as before (`world: null`, `worlds: []`).
- Shared accounts: SQLite databases are opened with `busy_timeout` (2 s) and transactions start with `BEGIN IMMEDIATE`, so several processes can write `accounts.db`. `BACKUP_ACCOUNTS=false` keeps the shared accounts out of a world's backups and restores; only the original world backs them up. A restore that replaces `accounts.db` in a world setup reminds to restart the other worlds.
- Start page: **world choice** (`WorldPicker`) with one card per world showing tick duration, players and the planned end of its season; the chosen world decides where login, registration and “Continue in …” connect. The season overview and Hall of Fame below show the chosen world. Logged in without an empire in the chosen world, picking another world reconnects there with the same session.
- Status bar: a **“World”** dropdown next to the tick display lists the current world and every other world where the account has an empire (`SEASONS_INFO_QUERY` takes an optional `session`, `SEASONS_INFO` then carries `empire`, without logging in); choosing one switches directly, “Choose another world …” returns to the world choice; the session works in every world of the same server (`recordForServer`, `recordFor` and `resume(url)` accept other paths on the same host). Texts in all eight languages; help and gameplay guide explain worlds.
- **World opening**: a world can open at a set time (`opensAt` in the worlds file for a new world, or Admin → Seasons → “World opening”, new message `ADMIN_WORLD_OPENING`). Until then no ticks run, only admin accounts can found empires (`WORLD_NOT_OPEN` for everyone else), and the world choice and the game show the date (`opensAt` in `SeasonSchedule` and `PublicSeason`, saved in the game state); at the opening the server starts a fresh season without archiving the empty one.
- **Command center panels over several rows** (Phase 155): besides its width, every panel has a height of 1 to 3 rows, set under “Arrange”. Layouts such as `ABB / ACD` are possible. The height only applies to the three-column grid (from 1100 px); narrower screens neither use nor offer it. Row heights follow the content, the panel order is kept (gaps are not filled with later panels), and collapsed or hidden panels take one row.
- `OverviewLayoutEntry.rows` (optional, 2 or 3; missing = one row), `OVERVIEW_ROWS` and `setOverviewRows` in game-core. `SET_OVERVIEW_LAYOUT` accepts the new field, so the server has to be updated together with the web interface. Existing layouts stay valid; layout, save and protocol versions are unchanged.

### Changed
- `deploy/setup-server.sh` installs a hardened `quadrant-reign@<id>` service per additional world with `/etc/quadrant-reign/worlds/<id>.env` (created once; port, data folder `/var/lib/quadrant-reign/worlds/<id>`, start tick duration, `BACKUP_ACCOUNTS=false`), adds `WORLDS_FILE`/`WORLD_ID` to the main configuration and Caddy routes for `wss://<site>/w/<id>` and `/w/<id>/health`. It takes the worlds file as an optional fifth argument (default `worlds.json` next to the script). `quadrant-reign-backup` and `quadrant-reign-season` take `--world <id>`.
- `deploy/deploy.sh` backs up, restarts and health-checks every installed world and rolls all of them back if one fails; a world in `worlds.json` that is not installed yet only gives a warning.
- The server monitor (`monitor.yml`) checks `/health` of every world; a world answering 404 is not installed yet and only gives a warning.
- Protocol version 55 → 56 (older clients do not know the world fields).
- Help (all languages) and gameplay guide: worlds, world switch and opening; your own alliance highlighted in the ranking (0.108.0); the “QUADRANT REIGN” link only exists on desktop since 0.109.1.
- Help (all languages) and gameplay guide: panel height, tick button on smartphones; scheduled review for 0.108–0.110.

### Fixed
- **Command center panels hidden by their own setting could not be brought back**: “Idle” with “Hide when there is no warning” and “Protection & threats” with “Only show when under threat” disappeared together with their gear button, and “Arrange” only showed a placeholder. They now appear normally under “Arrange”, with a note that they are currently hidden, and stay visible while their settings are open.

## [0.109.1] - 2026-12-20

### Changed
- **Compact header on smartphones** (up to 720 px): about 200 px instead of 360 px high. The game title is hidden in the game, the values take two rows instead of up to four, and the tick button shows the current tick (“◷ 96 ▸”). Newbie protection only shows the tick it ends at and is hidden without protection; the online state is a dot while connected. Screen readers still get the full texts. The desktop layout is unchanged.
- **Resources stay visible on smartphones**: the row with credits, titanium, nexium and quadrants sticks to the top while scrolling (below an update banner); jump targets keep clear of it (`--status-resources-height`).

## [0.109.0] - 2026-12-20

### Added
- **Suspicious requests in the server log** (Phase 152): the server counts malformed messages and rejected game actions per sender (account, else empire, else IP address) and writes at most one line per sender and time window (`RequestLog` in `apps/server/src/requestLog.ts`). Rejection reasons that do not depend on the game state (`UNKNOWN_BUILDING`, `WRONG_RACE`, `INVALID_COUNT`, …) count as suspicious, because the web client checks every action with the same rules before sending it. All other rejections are only logged from a threshold on. Lines contain known message types and reasons only, never message content. Answers to the client are unchanged, nobody is blocked, protocol version stays 55.
- Server configuration: `REQUEST_LOG_WINDOW_SECONDS` (600), `REQUEST_LOG_REJECTED_THRESHOLD` (30), `REQUEST_LOG_MAX_SENDERS` (200; requests of further senders are only counted in total).

### Changed
- Privacy policy (all languages): the section on security and the server log covers suspicious requests.

### Fixed
- **Idle panel in the command center**: a single warning was squeezed into one narrow grid column and wrapped over several lines. Empty columns now collapse (`auto-fit`), and the button of a single warning follows its text.

## [0.108.1] - 2026-12-20

### Fixed
- **Help icon in the command center** (player feedback): the “?” of the missions panel sat in the middle of the panel header instead of right after the title. Heading and `.help-link` both had `margin-right: auto` and shared the free space; inside `.overview-slot` the heading now only gets it when no help link follows.

## [0.108.0] - 2026-12-20

### Added
- **AI reacts to runaway rivals** (Phase 149): an AI empire recognizes a non-allied empire that pulls away in quadrants (`getRunawayRivals` in `game-core/src/aiRivals.ts`, values `AI_PURSUIT`: more points than the AI but at most 2× as many, at least 1.25× the quadrants, a quadrant ratio at least 1.1× the score ratio, grown by at least 10% within 48 ticks and faster than the AI). It then annexes with the expansion rush values (`AI_RUSH_*`), picks the rival first for recon, theft and sabotage (sabotage even if the rival is no threat) and attacks it right after revenge targets, provided `attackMargin` is reached. Humans and AI count alike as rivals.
- **Allies highlighted in the ranking**: members of your own alliance get a tinted row with an accent stripe and the tag “Ally”, in the ranking and in the ranking panel of the command center (`rankingRowClass` in `components/rankingRow.ts`, class `tr.ally`). Texts in all eight languages.
- `npm run simulate -- --set` accepts the roots `aiPursuit` (`AI_PURSUIT`) and `spyLossMin` (`SPY_LOSS_MIN_FACTOR`; `1` for every mission restores the old loss rule).

### Changed
- **Only one facility upgrade at a time** (Phase 151, player feedback): `UPGRADE_BUILDING` is rejected with `UPGRADE_IN_PROGRESS` while any upgrade runs, not only one of the same type (`hasRunningUpgrade`). Queued upgrades run one after another (`getQueueTimes` adds up their durations) and hold back only later upgrades. The AI follows the same rule and saves for its next upgrade meanwhile. Parallel upgrades in existing saves finish normally.
- **Spy losses depend on the balance of power** (Phase 150): the loss rates (5% on success, 30% on failure) are multiplied by spy defense ÷ spy attack of the mission, at most 1 (`getSpyLossFactor`). Recon has no lower limit, theft and sabotage keep at least 10% of the rates (`SPY_LOSS_MIN_FACTOR`, so 0.5% / 3%). A failed mission still costs at least one spy; race bonuses and Operations Reserve apply as before, and intercepted missions follow the same factor. The espionage calculator, the hint in the spy form, the help (all eight languages) and the gameplay guide are updated. Protocol and save format are unchanged.

## [0.107.0] - 2026-12-19

### Added
- **Account names in the admin area** (Phase 147): `ADMIN_STATE` carries `accounts: Record<EmpireId, string>`, the username of every empire with an account, built by the server (`empireAccounts` in `handlers/createContext.ts`, shared message `adminStateMessage`). It is sent to admins only and stays out of `AdminView`, because `game-core` knows no accounts; AI empires and empires without an account are missing. The admin table has a new “Account” column (“–” without an account), the admin page of an empire shows the account below its summary. `AdminApi.empireAccounts` in the client.
- **Race in the alliance member list**: new column with the race emblem and name (`RaceLabel`), labelled in the card layout on phones. Texts in all eight languages.
- **Score breakdown** in the ranking (“Your score in detail”, collapsed above the table): per facility type, ship type and research the count × points each = points. New `getEmpireScoreDetails` in `game-core/src/protection.ts` (ships include fleets in flight, empty items are left out), component `ScoreBreakdown`.
- **Hint for late joiners** in the command center: shown while the starting capital lies idle (`getLateJoinHint` in `game-core/src/idle.ts`; joined at tick `LATE_JOIN_HINT_MIN_JOIN_TICK` or later, at least `LATE_JOIN_HINT_CREDITS_SHARE` of the capital per quadrant left, until `LATE_JOIN_HINT_AFTER_PROTECTION_TICKS` after protection ends). Links to the steps that fit (build, research, ships) and can be dismissed per match.
- Alliance applications show the race of the applicant.
- **Admin table**: search by empire name, ID or account, a “Players only” toggle and sorting by column (a select on phones). Filter and sorting survive opening an empire.
- **Alliance reports channel** (Phase 148): second, read-only chat channel per alliance (`alliance-reports:<id>`, tab “[TAG] Reports”). The server posts a system message for every newly shared recon report (notice `allyReport`, detected from `allianceIntel`, so sharing via checkbox and afterwards both count) with a link to the report. Own shares are not counted as unread. AI alliances get no messages.
- **Password reset from an empire**: the admin page of an empire links to `#admin/server/<username>`, which opens the reset form first and filled in.

### Changed
- Help and gameplay guide reviewed for 0.105–0.107: strict queue entries also wait for nexium (since 0.106.0; help, queue view and guide), the alliance member list mentions the race.
- Race labels in tables share the baseline of the text next to them; the buttons of the alliance forms line up with their fields.
- System messages about attacks on members and spotted fleets (Phases 124, 128) go to the new reports channel instead of the alliance chat; older ones stay where they are.
- Protocol version 54 → 55 (older clients do not know the reports channel).

## [0.106.1] - 2026-12-17

### Changed
- The effect text of Nexium Synthesis (`research.nexiumSynthesis.effect`, all eight languages) now says that it also unlocks facility upgrade levels (`BUILDING_UPGRADE_REQUIRES`, Phase 146), not only the refinery.

## [0.106.0] - 2026-12-17

### Added
- **Facility upgrade levels** (Phase 146): scout stations, intelligence centers, construction halls, nanite factories and docks (`UPGRADABLE_BUILDING_IDS`) can be upgraded per type to level 2 and 3 (`BUILDING_MAX_LEVEL`), unlocked by Nexium Synthesis (`BUILDING_UPGRADE_REQUIRES`). New optional save fields `Empire.buildingLevels` (missing = level 1) and `Empire.upgradeQueue` (`UpgradeOrder { building, level, ticksLeft }`, at most one per type); older saves run without migration.
- **Densification**: percent facilities count `PERCENT_BUILDING_DENSITY` (×1.5 at level 2, ×2 at level 3) towards their share (`getBuildingPercent`, `getBuildingDensity`); the caps in `PERCENT_BUILDINGS` are unchanged, so `getBuildingEffectCap(Info)` needs fewer buildings. Docks hold `DOCK_CAPACITY_BY_LEVEL` 20 → 24 → 28 slots (`getDockShipCapacity`), Carrier Docks still multiply total capacity.
- **Action `UPGRADE_BUILDING { building }`**: costs `BUILDING_UPGRADE_NEXIUM[building][level]` (densification 100/200, docks 30/60) × facilities of that type including those under construction (`getBuildingUpgradeCost`), paid at start, takes `BUILDING_UPGRADE_TICKS` (24); completion emits `BUILDING_UPGRADED`. New reasons `BUILDING_NOT_UPGRADABLE`, `BUILDING_UPGRADE_LOCKED`, `BUILDING_MAX_LEVEL`, `UPGRADE_IN_PROGRESS`. Running upgrades can be cancelled via `CANCEL_RUNNING` (no refund).
- **Build surcharge**: every new facility of an upgraded type costs the sum of the level costs up to its (planned, including a running upgrade) level in nexium (`getBuildingUpgradeSurcharge`, part of `getBuildingCost`), without race or nanite discounts.
- **Queue kind `upgrade`** (`QueuedOrder { kind: 'upgrade', building }`), also in the resource forecast (`OVERVIEW_FORECAST_QUEUES`).
- **Recon**: `SpyIntel.buildingLevels` (only levels above 1) in every recon report; the intel code `QRINTEL2` gets an optional eleventh field and the long form `lv=`, both read by the battle calculator (`intelToProfile`, `empireFromIntel`).
- **AI** (`AI_UPGRADE`): `aiChooseUpgrade` (percent facilities before docks, at least `minBuildings` = 20), `aiUpgrade` pays only from nexium above the reserve for research and special ships, the next upgrade cost is added to `aiNexiumTarget`; `aiBuildingTargets` divides the mix of percent facilities by their density, `aiHallsWorthIt` counts it; `aiDemolishSurplus` slowly replaces percent facilities above their effect cap with spaceports or mines.
- **Web**: “Upgrade levels” panel in the Quadrants view (level, effect now/next, nexium cost, surcharge, build time, upgrade and queue buttons), level badge in the facilities table, running upgrades under “In progress”, upgrade levels in spy reports; texts in all eight languages, help topic and gameplay guide.
- **`simulate`**: share and average level of the upgradable facilities at the end; `--set` roots `aiUpgrade` and `upgradeNexium`. Measurement (3 seeds × 1,940 ticks, 20 AI, 4 + 4 players, A/B with `aiUpgrade.enabled=false`): nexium stock of active players at the end median 758 → 341, P90 1,514 → 469 ticks of income; AI 126 → 96; scout stations 12 % → 8 % of quadrants; points +6 % (active) / +9 % (AI).

### Changed
- Queue entries waiting for nexium (`INSUFFICIENT_NEXIUM`) now wait like those lacking credits or titanium (and block later entries in strict order) instead of being dropped.
- Protocol version 53 → 54.
- Spy reports show research master levels as `level 10 + M2` instead of the raw level 12 (`researchValueText`, new text `reports.researchValueMaster` in all eight languages); the report-text parser (`parseReportText`) reads both forms.

## [0.105.0] - 2026-12-16

### Added
- **Master levels for tier-3 research** (Phase 145): research listed in `RESEARCH_MASTER` (`packages/game-core/src/constants/research.ts`) can be researched beyond `maxLevel` (10), with no upper limit; the level simply keeps counting (11, 12, …), no save-format change or migration. Master level m costs `RESEARCH_MASTER_NEXIUM_BASE` (10,000) × `RESEARCH_MASTER_NEXIUM_GROWTH` (1.4)^(m−1) nexium × the race research-cost factor and no credits, and takes `RESEARCH_MASTER_DURATION_TICKS` (24) × the race duration factor. Effect per master level (in effect units): Carrier Docks +1 % capacity, Planetary Bulwarks +0.35 defense per quadrant, Salvage Teams +0.5 % (total cap 30 %), Invasion Doctrine +0.15 pp (cap +3 pp over level 10), Pioneer Program +0.03, Rapid Deployment +0.03, Operations Reserve +1, Colonial Administration −0.75 % (total cap −35 %). Trace Analysis, Hyperdrive and Special Projects have none. New helpers in `research.ts`: `hasMasterLevels`, `getMasterLevel`, `isMasterStep`, `isResearchLevelMaxed`, `getResearchLevelLimit`, `getMasterEffect`, `getResearchEffect`, `getEffectiveResearchLevel`; all effect formulas (combat, modifiers, spy actions, spy losses, annex breakdown) read the effect through `getResearchEffect`. `START_RESEARCH` and `QUEUE_ADD` accept master steps (`RESEARCH_MAX_LEVEL` only without master levels). Score: each master level counts like the last normal level (`getResearchScore`). `getResearchCostBreakdown` gets `master`.
- **AI master levels**: `chooseMasterResearch` picks, once `chooseResearch` has nothing left, the research of the profile's plan with the fewest master levels (ties by plan order); `aiResearch` starts it only with nexium above `aiNexiumTarget` plus its cost.
- **Research view**: level shown as `10 / 10 + M2`, the master effect below the normal effect, nexium-only cost tooltip, note on master levels in tier 3, running/queued master levels named “master level n” (`researchLevelText`). The battle calculator allows levels above 10 for research with master levels. Texts in all eight languages; help topic and gameplay guide updated.
- **Research tree**: the tooltip of each node shows its effect (and master effect) before its state; selecting a locked research highlights its missing requirements and their edges, recursively (`research-node.missing`, `research-edge.missing`).

### Changed
- **Operations Reserve** gives +3 stored spy actions per level instead of +5 (`RESEARCH.operationsReserve.effectPerLevel`; level 10: +30 instead of +50). Saved-up reserves allowed salvos of many theft/sabotage missions on one target in a single tick, whose 5 % shares add up. Stored actions above the new cap are cut at the next refill. The extra enemy spy losses per level (`OPERATIONS_RESERVE_ENEMY_SPY_LOSSES`) stay unchanged.
- **Nexium Synthesis** also requires Economic Development 2.
- `Cost` omits “0 credits” when something else costs.

## [0.104.0] - 2026-12-16

### Added
- **Build version in the footer**: `LegalLinks` (`apps/web/src/views/Legal.tsx`) shows the version of the running build (`CURRENT_BUILD.version`) next to the privacy policy and imprint links, on the start screen, below every view and on the move page; new text `legal.versionLabel` in all eight languages, no line break inside the version. Help topic and gameplay guide mention it.
- **`simulate`: repeat-win metric** (Phase 144): wins over AI empires summed over all seeds, the repeat wins among them (same attacker beat the same AI within 100 ticks before) and the most wins of one attacker over one target in a seed (`repeat` in the summary and the archived JSON). New `--set` roots `aiRebuild` (`AI_REBUILD`) and `aiRecon` (`AI_RECON`), documented in `docs/cli.md`.

### Changed
- **AI rebuild plan after a lost defense** (Phase 144): when an AI empire loses a defense, `recordAiRebuild` (`packages/game-core/src/aiRebuild.ts`, called from `advanceFleets`) stores the attack power from the defender's report in the new optional empire field `aiRebuild` (strongest attack within `AI_REBUILD.memoryTicks` = 60). `aiRebuildPlan` targets a home defense of `AI_REBUILD.margin` (1.2) × that attack, capped at base defense + `maxTargetFactor` (2) × the normal fleet target; home ships, the build queue and returning fleets count (`aiRebuildDefense`). The ship type is the best defense per cost including the dock slot it takes (`aiRebuildShip`). While something is missing the AI orders these ships with all spendable credits, buys missing titanium (order book up to the top of the price band, then the system trader), builds only the docks the ships need (annexing land for them if necessary), keeps the titanium for them, and does not annex, start research or attack. Repelled attacks are not remembered (`onRepelled: false`): measured, they hardly reduce repeat wins but cost over-capacity decay. No backward deadline: a second attack can arrive 12 ticks after the battle (`ATTACK_COOLDOWN_TICKS`) while ships take 20, so the AI orders at once. The dock calculation and the immediate titanium purchase of the protection plan (Phase 143) are shared (`aiDocksFor`, `aiBuyTitaniumNow`).
- **AI recon timed to attack readiness** (Phase 144): `aiAttackReadyIn` tells when the AI may launch its next attack fleet (`maxAttackFleets`); within `AI_RECON.leadTicks` (4) of that, and if no target would then have intel young enough and reaching `attackMargin`, `aiSpy` sends a recon mission without a dice roll (`aiPlannedReconTarget`): revenge targets first, then the target with the oldest or no intel. The dice-based missions stay as before.
- **AI intel after lost defenses** (Phase 144): `aiFreshIntel` treats a report as stale once the target has lost a defense since (public siege status). For a target that lost a defense within `AI_REBUILD.memoryTicks`, `aiSeenTarget` counts the attack fleets listed in the report as home and, for reports without ships, estimates the whole fleet at home instead of `AI_GUESS_HOME_COMBAT_SHARE`.
- Simulation (6 seeds, 1,200 ticks, new vs. old): wins over AI empires 3,065 → 1,261, repeat wins 1,030 → 134 (34 % → 11 %), most wins of one attacker over one AI 19 → 8, AI quadrants +9.5 %, AI attacks on active players 15 → 88; the win rate of AI attacks drops from 93 % to 68 % (open point in `planning/phase-144-ai-rebuild-plan.md`).
- Save format: `aiRebuild` is optional, older saves load unchanged; it never reaches a client (only `self` is sent in full), protocol version unchanged.

## [0.103.0] - 2026-12-16

### Added
- **Six new languages** (Phase 141): French (`fr`), Spanish (`es`), Polish (`pl`), Brazilian Portuguese (`pt`, locale `pt-BR`), Turkish (`tr`) and Russian (`ru`). `LANGUAGES` in `apps/web/src/i18n/i18n.ts` now lists eight languages and derives the `Language` type; each new language is its own lazily loaded bundle (`i18n/<lang>.ts` plus area files in `i18n/<lang>/`, typed against `Messages`). The language menu, browser language detection (`detectLanguage`), the per-language web app manifests and the report text parser (`game/reportText.ts`, now matching names in all eight languages) pick them up automatically.
- **Plural helper** `pluralizer(locale)` in `i18n/plural.ts` on top of `Intl.PluralRules`, for languages with more than two plural forms (Polish, Russian).
- **`simulate`: market metrics** (Phase 142): `simulateMarket.ts` counts per good the traded amount, the amount the AI traded immediately and, per side, the AI orders placed into the book with their amount, the amount filled by others, cancels and expiries, plus the reference price at the end (section „Markt“ in the report, `market` in the archived summary, so `simulate:compare` shows it). New `--set` root `aiRequote` (`AI_MARKET_REQUOTE`).
- **Percent sign per language** (`PCT_STYLE`): `25 %` with a non-breaking space (de, fr, es, ru), `25%` (en, pl, pt) or `%25` (tr); number and date formats follow the locale of each language.

### Changed
- **AI re-quotes outbid market orders** (Phase 142): until now the AI withdrew its open orders only after `AI_MARKET_ORDER_MAX_AGE_TICKS` (120) or (buy orders) once its titanium target was reached, so an order behind many better ones could sit unused for 120 ticks. Now an own order that is at least `AI_MARKET_REQUOTE.minAgeTicks` (40) old and has more than `AI_MARKET_REQUOTE.aheadFactor` (3) × its remaining amount in better-priced foreign orders on the same side ahead of it (`aiOrderOutbid`) is cancelled and placed again one cent better than the best foreign order (`aiRequotePrice`), with the amount recomputed after the cancel; if the new order cannot be placed, the old one stays. Limits: titanium buys at most `AI_MARKET_MAX_BUY_FACTOR` × break-even price, titanium sells at least `AI_MARKET_MIN_SELL_FACTOR` × break-even price, nexium sells at least `AI_SELL_MAX_DISCOUNT` (30 %) below the reference price, always inside the price band. First placement and the 120-tick limit are unchanged. Simulation (1940 ticks, 6 seeds, AI-only order book): titanium traded 47.0 → 74.7 M per seed, price at the end 2.64 → 3.50 (break-even without bonuses 4), filled share of AI orders 47 → 68 % (buy) and 45 → 72 % (sell); variants 20/2, 60/2, 20/5 and 10/1 compared in the phase file.
- **AI uses its newbie protection to grow** (Phase 143): until now the AI researched, built its full late-game building mix and ships from tick 0 and annexed only once its fleet reached `AI_ANNEX_MIN_FLEET_SHARE` of its target, although nobody can attack it during the protection. Now, while protected, it starts no research, puts a spaceport on every free quadrant and buys quadrants whenever none is free (no fleet condition, up to `AI_PROTECTION_MAX_PENDING_SHARE` pending). It plans the fleet it wants at the end of the protection (`aiProtectionPlan`): attack and defense power of `AI_PROTECTION_FLEET_SHARE` × its fleet target (what `aiAnnex` needs to keep growing afterwards) with the cheapest ships per power, plus spy ships from the profile; construction halls up to the effect cap if their discount on this fleet covers their cost (`AI_PROTECTION_HALL_MIN_GAIN`), docks for the capacity. It keeps back what that fleet costs (`aiProtectionGrowthCredits`: credits now plus income until the order tick), builds the missing titanium mines while they can still produce in time (`aiProtectionMinesNeeded`), docks and halls early enough (build time plus annex time for the land) and buys titanium the mines cannot cover with spare credits (buy orders before, order book and system trader at the order tick; useful for races whose ships cost titanium only). It orders the fleet one ship build time before the protection ends (race and research included), so it is ready when the protection ends; research starts afterwards. Simulation (4 seeds, 600 ticks): AI quadrants at tick 100 65 → 122, tick 300 175 → 397, tick 600 741 → 1116; attacks suffered by the AI unchanged (2.05 per 100 ticks); titanium traded 0.18 → 2.36 M per seed, price at the end 2.93 → 3.57.
- **`simulate`: average quadrants** per group in the score and stock progress (`Qu.`, `ProgressStats.quadrants`).
- Season server tests for the victory condition no longer expect the win at exactly `SEASON_VICTORY_MIN_TICK` (a lead change shortly before moves it); the exact rules stay covered by `victory.test.ts`.
- News entries, the gameplay guide (`docs/gameplay*.md`) and its screenshots stay German and English only: `contentLanguage(lang)` maps every other language to English (`NEWS_ENTRIES` loaders, `Gameplay.tsx` with `lang="en"` on the article). The screenshot scripts stay limited to German and English.
- New Playwright tests: switching through all new languages in the menu (`e2e/game/app.spec.ts`) and every single-player tab in each new language on phone widths without horizontal scrolling or overlapping content (`e2e/mobile/start-nav.spec.ts`). Client only; save format and protocol unchanged.

## [0.102.1] - 2026-12-16

### Changed
- **Installed app: no browser context menu**: when the game runs as an installed app (`display-mode: standalone` or iOS `navigator.standalone`), `setupInstalledApp()` in `pwa.ts` (called early in `main.tsx`) cancels the browser's context menu on right click / long press, so the app feels less like a web page. `allowsNativeContextMenu(target, selectedText)` keeps it in input fields (`input`, `textarea`, `select`, `contenteditable`) and on selected text, so copy, paste and spell checking still work. In a normal browser tab nothing changes. The developer tools are deliberately not blocked: that cannot be enforced in a browser, and the server already validates every action and only sends the filtered player view.
- **Installed app: no pull-to-refresh**: `setupInstalledApp()` also sets the class `installed-app` on `<html>`; `styles.css` then sets `overscroll-behavior-y: none` on `html` and `body`, so pulling down at the top of the page no longer reloads the game and the page no longer bounces at its edges. In a browser tab pull-to-refresh stays.
- **Controls are not selectable**: `button`, `a.button` and the navigation (`.tabs`) get `user-select: none` and `-webkit-touch-callout: none` (in the browser tab too), so a long press on a button or tab no longer selects its label or opens the iOS preview menu. Tables, reports and chat stay selectable.

## [0.102.0] - 2026-12-16

### Changed
- **Shadow Courier: loot bonus per courier** (Phase 140): until now a single courier on a theft got past `SHADOW_COURIER_BUNKER_BYPASS` (50 %) of the target's resource bunkers; further couriers added nothing and only shared the spy losses, and the AI sent all its couriers on every spy mission (recon and sabotage included), so live four of five Nyxari AIs kept only 1–3 couriers. The simulation showed the bunker bypass to be a weak lever (even 100 % bypass ≈ +6 % points for the Nyxari, doubled loot +22 %). The ability `bunkerBypass` is replaced by `theftBoost` (`bonusPerShip` `SHADOW_COURIER_THEFT_BONUS_PER_SHIP` = 0.2, `maxBonus` `SHADOW_COURIER_THEFT_BONUS_MAX` = 2 in `constants/ships.ts`): `getTheftBonus(sent)` adds 20 % per courier up to +200 %, and `getTheftFromExposed(thief, exposed, spies, theftBonus)` multiplies both the theft rate and the per-spy caps by `(1 + theftBonus)` on top of the race bonus. `getExposedResources` loses its bypass parameter. New field `SpyReport.theftBonus`; reports from before keep `bunkerBypass` and still show it.
- **Couriers take no losses on successful missions**: `resolveSpyMission` distributes the losses of a successful mission only over the other spies (`withoutShadowShips`, capped at their number); failed missions still distribute them over all ships including couriers. The spy calculator (`simulateSpyMission`) uses the same rule and returns `theftBonus` instead of `theftFromBunker`; the calculator view shows the bonus next to the expected loot.
- **AI sends couriers only on thefts** (`aiSpy`): after the target is chosen, and only for missions that stay thefts, with as many couriers as the full bonus needs (`getTheftBonusShipsNeeded`, 10). Simulation (1940 ticks, 6 seeds, against 0.101.0): couriers per Nyxari AI at the end 24 → ≈ 120, Nyxari AI 143k → 161k points (still below Pyrarch and Sylph), Umbrite −5 %. Save format and protocol unchanged.

## [0.101.0] - 2026-12-16

### Changed
- **AI home fleet reserve** (Phase 139): the AI sent `AI_ATTACK_FLEET_SHARE` (80 %) of every attack ship type on each attack and launched further attacks while earlier fleets were still out, so at home often only 2–15 % of its attack power remained. Live (season 2, tick 1941) attacks on AI empires won 79 % while the target's fleet was out against 56 % while it was home, and players hit 107 of 111 times while the AI fleet was away. New `AiProfile` values in `constants/ai-profiles.ts`: `attackFleetShare` (0.8; strategy `defense` ×0.75; capped via `AI_STRATEGY_CAPPED_KEYS`) replaces the constant; `maxAttackFleets` (1; strategy `attack` ×2): `aiAttack` launches no attack while that many own attack fleets are outbound or returning (spy fleets do not count, new helper `aiAttackFleetsOut`); `holdAttackOnThreat` (1): no attack while a `THREAT_SPOTTED` event for the empire itself announces a hostile attack fleet that has not arrived yet (`aiThreatSpotted`, spy fleets do not count). Both checks run after the attack roll, so the random stream of the other AI moves stays unchanged. `chooseAttackFleet(empire, share)` takes the share from the profile. All three values can be changed per race with `simulate --set ai.<race>.<key>=…`. Simulation (1940 ticks, 6 seeds, against the 0.100.0 code): AI attacks −62 %, AI win rate 76 → 94 %, defence per quadrant +20 to +148 % per race, Collective −25 % points, Sylph +67 %, Drakonid +35 %, Pyrarch/Umbrite +32 %, Lumen +29 %, Nyxari +23 %, all AI together +3 %, active players −3 %; with two fleets for all races most of the old picture returns. Save format and protocol unchanged.
- **Help and gameplay guide** reviewed for 0.99–0.101 (`planning/docs-review.md`, next review due with 0.104.0): help mentions the interface size under Settings → Display, links to the privacy policy and imprint, and refers to the privacy policy for chat retention; the guide points to the privacy policy and imprint.

## [0.100.0] - 2026-12-15

### Added
- **Privacy policy and imprint** as pages of their own (`#privacy`, `#imprint` in `route.ts`, view `views/Legal.tsx`), shown like the gameplay guide above a running game, reachable from the start screen, below every in-game view and from the move page. German and English texts in the new language area `i18n/de|en/legal.ts`; the retention periods they name follow the data inventory in `planning/phase-138-privacy-imprint.md`. The operator's name, address and email are not in the repository: the page loads `./imprint.json` at runtime (`legal/imprint.ts`, format in the header of `deploy/setup-server.sh`), Caddy serves it from `/etc/quadrant-reign/public/`, the service worker never caches it, and without it the pages say the details are missing.
- **Web interface on the Hetzner server** at `https://quadrant-reign.5-222-85-223.sslip.io`: new workflow `deploy-web.yml` (every version tag, behind `e2e-gate.yml`) builds the client and publishes it with `deploy/deploy-web.sh` into `/var/www/quadrant-reign/releases/<version>-<time>` (checks `index.html`, `sw.js` and the version in `version.json`, switches the `current` symlink atomically, keeps three releases). Each project gets its own subdomain instead of a path, because browsers separate storage by origin. The bare address keeps the WebSocket server (`VITE_GAME_SERVER_URL` is unchanged, saved logins are keyed by it) and redirects browsers to the subdomain.
- **Move page for the old address**: `pages.yml` now builds the client with `VITE_MOVED_TO` (repository variable `WEB_URL`, the build fails without it), which renders only `move/MovePage.tsx`. It packs all `quadrant-reign.*` entries of `localStorage` (gzip via `CompressionStream`, base64url) into the fragment `#import=…` of the new address; the fragment never reaches a server, a single-player game is about 0.4 MB packed (limit 900,000 characters). Account sessions stay behind because the URL ends up in the browser history; only the token of an empire without an account comes along. `move/ImportPage.tsx` on the new address takes the data before the game reads storage, asks when a single-player game already exists there, shows a notice for a damaged link and reloads without the fragment (`location.replace`). Installed apps on the old address get the move page through the usual update notice.
- Unit tests for transfer, imprint parsing, routes and service worker; browser tests for the move and the legal pages on desktop and all phone widths.

### Changed
- **Caddy** (`deploy/setup-server.sh`): two sites sharing the snippets `security` and `game_server` (WebSocket upgrades and `/health` to the game server); the game subdomain serves the web files with `encode zstd gzip`, immutable caching for `/assets/*` and `no-cache` for everything else. The Content-Security-Policy header only adds `frame-ancestors 'none'; object-src 'none'`; the page keeps its `<meta>` policy. Optional fourth setup argument `<game-site>` (default `quadrant-reign.<site>`); new installs list it in `ALLOWED_ORIGINS`.
- **Journal retention** of 14 days (`/etc/systemd/journald.conf.d/10-quadrant-reign-retention.conf`, `MaxRetentionSec=14day`, `MaxFileSec=1day`), because the service log holds IP addresses; already applied on the live server.
- **Chat retention without exceptions**: `ChatStore.prune(before)` deletes messages and reports older than `CHAT_KEEP_DAYS` in every match, also in ended seasons (until now archived for good, phase 69) and also unhandled reports. The attack log of ended seasons stays archived.
- **Backups made before a restore** are deleted after `BEFORE_RESTORE_MAX_AGE_MS` (14 days) by the regular rotation in `pruneBackups`, besides the existing `BACKUP_KEEP_BEFORE_RESTORE` limit.
- **Deleting an account** also removes its link from the season archive: `SeasonStore.anonymizeAccount` clears `standings.account_id`, `anonymizeArchivedAccount` drops the player record from archived game states (`raw_file`). Empire names in past final rankings stay as game results.

## [0.99.0] - 2026-12-15

### Added
- **Interface size** (Settings → Display): 80, 90, 100 (default), 110, 125 or 150 %, stored per browser like theme and language (`uiScale` in `settings.ts`). `applySettings` sets `--ui-scale` on the root element; `styles.css` computes the base font size at `:root` as `14px × --ui-scale`, and almost all sizes are `rem`, so text, spacing and controls scale together. Touch inputs stay at 16 px. On screens up to 720 px the scale is capped at 125 %; the status bar there now fills as many columns as fit (three at 100 %, two at 125 %), and the action buttons in table cards and the section switches wrap instead of running off the side. Browser tests check every tab at the cap on all phone widths.
- **Command line reference** [`docs/cli.md`](docs/cli.md): every npm command with its options, defaults and examples, above all `simulate` (races, strategies, late joiners, `--set` paths and their short names, `--ab`), the simulation archive and `simulate:compare`, plus accounts, feedback, backup, season and changelog. The README links to it. A unit test fails when an option of `simulate`, a race, a strategy, a `--set` root or a root npm script is missing from the reference.
- **Four new emblem colours** (pink, burgundy, brown, lavender; `EMBLEM_COLOR_COUNT` 16). They are appended, so stored emblems keep their colours. The editor shows the swatches as a colour wheel (`EMBLEM_SWATCH_ORDER`): similar hues next to each other, white and black last.

### Changed
- **Emblem colours with too little contrast** can no longer be chosen or rolled: `EMBLEM_LOW_CONTRAST_PAIRS` in `constants/limits.ts` lists 30 pairs with similar hue and similar lightness (OKLab distance < 0.23 and WCAG contrast < 2, e.g. magenta on red, navy on black, gold on white). `isSelectableEmblem` checks symbol and pattern against the field for new emblems (start screen, single-player setup, joining online in `room.ts`), and `rollEmblem` only draws contrasting colours. Stored emblems stay valid (`isValidEmblem` is unchanged for saves and the season archive). A web unit test recomputes the pairs from the palette.
- **Short recon code** (`QRINTEL2_…`, `formatIntelCode`): reports and shared recon now end with a code made only of letters, digits and `_`, so a double click selects all of it. Numbers are base 36; buildings, ships and research are referenced by their position in the frozen `INTEL_CODE_ORDER` (append only); not scouted = `x`. A large full report shrinks from about 840 to under 200 characters. The calculator still reads the long `[QR-INTEL v1 …]` form; codes of a future version are reported as unsupported.

### Fixed
- **Unread feedback count for admins after marking read on the command line** (Phase 137, Feedback #33): `feedbackCli.ts read <ID>` runs as its own process and writes to `feedback.db` directly, so the running server kept sending the old count until an admin reconnected. The server context now remembers the unread count it last sent with `ADMIN_FEEDBACK`; after every tick `syncAdminFeedback()` compares it with `FeedbackStore.unreadCount()` and, if it differs, sends the current list to all connected admins. Protocol version unchanged.

## [0.98.0] - 2026-12-15

### Added
- **Simulation archive** (Phase 129): `npm run simulate -- --save` writes the run as JSON (`meta` with version, commit, dirty flag, date, all options, seeds, runtime, Node version, plus the `summary`) and the text output to `simulations/v<version>/<date>_<commit>_<parameters>` (runs with uncommitted changes to game-core/server go to the git-ignored `simulations/wip/`). `npm run simulate:reference` runs and saves the fixed reference run (`--ticks 1500 --seeds 3 --special 1`); the 0.97.1 reference run is checked in. `npm run simulate:compare -- <a> <b> [--min 5 | --all]` compares two runs (file, `v<version>` = its reference run, `latest` or `wip`) value by value with Δ and Δ %, warns when parameters differ and treats options unknown to older runs as their defaults. The evaluation is now a pure data structure (`summarizeSimulation` → `SimulationSummary`) from which `formatSummary` builds the text.
- **Score breakdown and stock over time in `simulate`** (Phase 130): a snapshot per bucket (`--bucket`) of every empire's score parts (quadrants, buildings, ships incl. fleets, research; `getEmpireScoreParts`), stock and net income per resource (`getResourceDeltaPerTick`). New summary section `progress` per group, AI race and top 10 per seed: average score parts, stock absolute and in ticks of income (median / 90th percentile). Text section "Verlauf Punkte & Vorräte"; races and top 10 per bucket with `--detail 1` (text only, not part of the file name or `meta.options`). `compare` collapses values present in only one run into one line per section.
- **Composition and late joiners in `simulate`** (Phase 131): `--ai-races collective:5,nyxari,lumen` (fixed counts, the rest of `--ai` round robin, sum of counts when `--ai` is omitted; clear errors for unknown or duplicate races), `--passive-races` / `--active-races`, and `--late T --late-players N`: late joiners enter like live via `addEmpire` (bonus quadrants, starting capital, longer protection; behaviors alternate because each join lowers the next bonus) as the new groups `spät-passiv` / `spät-aktiv`, which only appear in runs with `--late`. Metrics from joining: protection, share attacked, ticks to first attack/spy mission, quadrants and score at join and end, lost defenses.
- **What-if runs** (Phase 132): `--set path=value[,…]` (repeatable) changes numbers or booleans in the balancing objects (`AI_PROFILES`, `SHIPS`, `BUILDINGS`, `RACES`, `RESEARCH`, research tiers, spy factors, siege losses, combat tiers, start prices, AI strategies; `SET_ROOTS` in `simulateSet.ts`) for one run only, copying along the path and restoring afterwards. Unknown paths or a different type abort with the keys under the longest valid prefix and the closest paths. `--ab 1` runs the same seeds without the change and prints the differences like `compare` (base summary stored under `ab`).
- **AI strategies per race** (Phase 133): six strategies `standard`, `economy`, `defense`, `attack`, `espionage`, `rush` as deviations from the race profile (`AI_STRATEGIES` in `constants/ai-profiles.ts`: factors on profile numbers with shares and chances capped at 1, building mix reweighted to its previous total, rush researches nexium synthesis 2 and special projects after the first four plan steps including prerequisites). New optional field `Empire.aiStrategy` (not part of `PublicEmpire`) and `getAiProfile(empire)`, which `runAiTurn` now uses; without a strategy it returns the race profile itself, so live AI behavior is unchanged. `simulate --strategies 1` assigns the strategies round robin per race, `--strategy race:id` fixes one, `--active-strategy id` applies to active players; the summary per race × strategy shows average rank, quadrants, score, ship share, combat and spy balance (missions, success, loot, lost probes) and progress per bucket.

- **Alliance applications and profile** (Phase 134): alliances get an optional one-line `description` and a `recruiting` status (`open`, `apply`, `closed`; missing = `closed`), set by the founder with `ALLIANCE_SET_PROFILE`. Players without an alliance join open ones directly (`ALLIANCE_JOIN`) or apply (`ALLIANCE_APPLY`, `ALLIANCE_WITHDRAW_APPLICATION`); the founder admits or rejects (`ALLIANCE_APPLICATION_ACCEPT` / `_REJECT`). Entry follows the same rules as accepting an invitation (member limit incl. open invitations, humans only, rejoin cooldown, no incoming fleet of the alliance). At most `ALLIANCE_APPLICATIONS_MAX` (10) open applications per alliance and `ALLIANCE_APPLICATIONS_PER_EMPIRE_MAX` (3) per player; joining or founding drops all own invitations and applications. Applications are visible to the own alliance and the applicant only. New events `applied` and `applicationRejected`. The list of all alliances is sorted by score (`getAllianceRanking`) and shows description and recruiting status.
- **Alliance member overview and founder handover** (Phase 134): `applyAction` stores `Empire.lastActionTick` for human empires; the player view carries `allianceActivity` (last action tick per member of the own alliance only). The member table shows quadrants, last activity and remaining newbie protection. If the founder has not acted for `ALLIANCE_FOUNDER_INACTIVE_TICKS` (432), the tick hands the lead to the longest-standing active member (event `founderInactive`); members without a known activity (saves before 0.98.0) get the current tick once. Protocol version 53.
- **Spy calculator** (Phase 135): the combat calculator tab gets a mode switch *Combat / Espionage*. The espionage mode uses the same opponent (from a report, pasted or entered: spy ships, defense grid, operations reserve, intelligence centers) and predicts a mission with the game's formulas (`simulateSpyMission` in the new `spyCalculator.ts`): spy attack and defense, success chance including interceptor nets, report level on success, losses on success/failure and expected, loot for theft from the report's unprotected stock (note when a shadow courier also reaches the bunker), destroyed ships for sabotage. Per own spy type `getSpiesNeeded` gives the smallest count for an extended/full report and for the best chance; a click takes it over. *Use in the spy form* hands spies and mission to the galaxy's spy form for the chosen target (`setSpyDraft`, like the attack draft; capped at the spies at home).
- **Returning fleets in the combat calculator** (Phase 135): a full recon report lists the target's fleets (since Phase 128). The calculator now computes the arrival of your attack (`getAttackArrivalTick`) and adds the ships of fleets that are home by then (`getReturningShips`: returning fleets by their arrival tick, outbound ones after arrival plus the return flight; same-tick arrivals count) to the defense, with a toggle, the extra defense, fleets returning later and the report's age. Without a full report it says that fleets away are unknown. The espionage formulas now take `Pick<…>` profiles instead of full empires (`getTheftFromExposed` split out of `getTheftAmount`).

### Changed
- **Help and gameplay guide reviewed** (first regular review, `planning/docs-review.md`): new help topic *Alliances* (founding, profile and recruiting, applications, attack notices, shared reports, exit protection and rejoin cooldown, founder handover, alliance ranking, AI alliances) with values from `constants/limits.ts`; the online topic now covers seasons (announced end, victory condition, next season, Hall of Fame, *My seasons*) and chat reactions; controls cover Command Center layout, panel settings, notes checklist, system notifications and the race background pattern; espionage, combat and protection mention fleets underway in full reports, the incoming-fleet warning, the spy calculator, returning fleets and the galaxy labels; glossary gains *Alliance* and *Season*. The gameplay guide (de/en) lists all facilities, nexium, the drag handle in the queue, the nexium market, the combat and spy calculator, attack status, alliance ranking and Hall of Fame, and a new section on alliances and seasons; the wrong "13 missions, 8 tutorial" count is gone and "space quadrants" now reads "quadrants".
- **Regular review of help and guide**: `apps/web/test/docs-review.test.ts` fails once the version reaches the due version in `planning/docs-review.md` (every 3 minor versions); the release skill points to it.
- **Copied and shared reports are complete**: "Copy report" / "Share" on a recon report now gives readable text with every row of the report (spies, loot, recon level, resources, estimated defense, buildings, ships, research and the fleets underway) and the calculator code `[QR-INTEL …]` as the last line, which the calculator still finds inside the text (`spyReportText`). The combat report text includes the power breakdown, the ratio and the own loss rate when the report has a breakdown. Table and text share `powerPartsText` / `combatRatioText`.

- **Recalling a fleet undoes its launch** (Phase 136, Feedback #31): fleets store what their launch triggered (`Fleet.launch` with `tick`, the previous `lastAttackTickByTarget`/`lastSpyTickByTarget` value and the expiry of a revenge right used for it; `fleetLaunch.ts`). `RECALL_FLEET` now lifts the attack cooldown on the target (only if it still comes from this launch, so a later attack on the same target keeps its cooldown), gives back a used revenge right with its original expiry (if not expired yet; a newer revenge right keeps the later expiry), decrements `stats.attacks`, and for spies refunds the spy action (up to the capacity), decrements `stats.spyMissions` and restores the AI spy cooldown. Fleets launched before this version have no `launch` and keep the old behaviour. Help and the recall confirmation are updated.

### Fixed
- **Online actions are sent one after another** (Feedback #30): buttons check an action against the last player view, which stays stale until the new state arrives after an action. A fast second click (e.g. queueing more research than fits) therefore reached the server with an outdated view and was rejected. `ActionPipeline` (`apps/web/src/game/actionPipeline.ts`) now keeps further actions waiting until the server has rejected the running one or sent the state after it, checks each against the new state before sending, and reports the ones that no longer fit (at most 20 waiting, `ACTIONS_PENDING` beyond; a missing answer is given up after 5 s, a disconnect discards the waiting ones). Rejections, by the server or after waiting, now appear as a toast *Not carried out: …* at the bottom (bottom right on desktop; closes after 8 s) instead of next to the connection status in the header.
- Alliance intro text no longer claims that the AI is never in an alliance (AI alliances exist since 0.96.0).
- **Season start date:** the running season showed 2026-12-03 as its start. Cause: a version before 0.84.0 did not store `startedAt`; when 0.84.0 first loaded the game at tick 1190 it estimated the start with `TICK_SECONDS` = 600, although ticks had run faster until then. Current code always stores `startedAt` (new game, restart, snapshot); the live value was corrected once to 2026-12-11T19:37:38.567Z (server stopped, backup first). No code change needed.

## [0.97.1] - 2026-12-14

### Added
- **Spotted fleets in the “Protection & threats” panel:** the command center panel lists spotted enemy fleets heading for you (`THREAT_SPOTTED` with arrival tick still ahead, next arrival first) with attacker, type and arrival, until they arrive. Unlike the warning banner it cannot be hidden, and it counts as danger for “Only show when threatened”. New `getIncomingThreats` and `ThreatOverview.incoming` in game-core; the warning banner uses the same function.
- **Duration in the building, ship and quadrant queues:** like the research queue (0.90.3), every queued facility, ship and quadrant order shows its duration and earliest completion, online also as clock time. These orders run in parallel, so the earliest end is the next tick plus the duration (not cumulative). `getResearchQueueTimes` became `getQueueTimes(empire, kind)` in game-core.
- **Checklist in the notes panel:** lines starting with `- [ ]` / `- [x]` appear below the notes as buttons to tick off; ticking rewrites the line and saves right away.
- **Under construction in the “Empire” panel:** facilities and quadrants still being built appear as “+n in progress” behind the current count (new panel setting, on by default; `getBuildingsInProgress` in game-core).
- **Summary of collapsed panels:** a collapsed “In progress”/“Under construction” or queue panel shows a one-line summary behind its title (e.g. “1 in progress · next done in 20 t”, “2 queued · first: 2× Dock”); new optional `summary` on `Panel`, hidden on narrow screens.
- **Icons for the sub-menu:** every tab in the second navigation row has an icon next to its name (new icons for command center, queue, galaxy, calculator, reports, ranking, alliance, chat and news).
- **Alliance info on the tag:** the alliance tag next to a name is a button that opens the alliance's name, founder, rank in the alliance ranking and members with points (from the player view, client only). Shown in galaxy, ranking, the ranking panel, report headers and chat.

### Changed
- **Galaxy: restrictions as labels instead of a “Status” column:** a cooldown (“Cooldown · n t left”) and a right of revenge now appear as labels next to the empire's name, like the attack status since 0.81.1; the “Status” column of the reachable targets is gone. Targets without a label can be attacked right away.
- **Alliance tag everywhere:** empire names in events, reports, fleet movements, notices, copied reports and the spy/attack panel titles carry the alliance tag (`Name [TAG]`, `empireName`; `plainEmpireName` without it).

### Fixed
- **Buttons kept in place drifted by a pixel:** clicking the same “Queue” button several times in a row now keeps its original position as the target, so the scroll correction no longer adds up rounding remainders of rows with fractional height (red E2E run of `4af7fa7`).

### Docs
- **README:** features updated to the current game (ten facilities, Nexium, 68 ships incl. special ships, 23 technologies, alliances, seasons, command center panels, ten themes, PWA; balancing in `src/constants/`).

## [0.97.0] - 2026-12-14

Phase 128: fleets in full recon reports and a prominent “Enemy fleet incoming” warning. Protocol version 51 → 52 (new event `THREAT_SPOTTED`, new optional field `SpyIntel.fleets`, new system notice `allyThreat`); save format stays version 26 (optional fields only).

### Added
- **Fleets in full recon reports (Phase 128):** a recon report at level “full” now lists the target's fleets underway (`SpyIntel.fleets`, type `IntelFleet`: target, ships, outbound or returning, spy mission, arrival tick). The arrival tick is exact: `resolveSpyMission` gets `targetFleetsMoved` from the tick, because fleets move per empire in a fixed order. The report shows them in a “Fleets underway” row; fleets heading for you or an ally are highlighted. Basic and extended reports and older reports have no fleets.
- **Threat spotted (Phase 128):** if a full recon finds a fleet (attack or spies) heading for the spy or a member of the spy's alliance that has not yet arrived, the target gets the event `THREAT_SPOTTED` (attacker, fleet ID, ships, arrival tick, mission, spotter; `allianceId`/`tag` when the target is in an alliance, also when it spotted the fleet itself). Each fleet is reported once per target (`threatSpottedEvents`). It does not depend on the “Share with alliance” checkbox.
- **Alliance channel notice (Phase 128):** for every spotted threat against an alliance member (spotted by an ally or by the member itself), the server posts a system message to the alliance channel (`allyThreat:<target>:<attacker>:<spotter>:<arrival tick>:<mission or empty>`, `formatSystemNotice`/`parseSystemNotice`), translated by the client.
- **“Enemy fleet incoming” warning (Phase 128):** a prominent notice above every tab (red pulsing frame, blinking ⚠, respects `prefers-reduced-motion`) lists each spotted fleet with attacker, type, arrival tick and ticks left, ships and who spotted it, with “Build defenses” (shipyard) and “Hide” (remembered per game in `localStorage`, shared helper `dismissedMarks.ts`). It disappears once the arrival tick is reached. The event also triggers the “attacked” notification with the alert sound.

## [0.96.0] - 2026-12-14

Phase 124: alliance combat notices, targeted shared intelligence and abuse locks. Phase 125: new season button, victory condition and “My seasons”. Phase 126: shared build queue. Phase 127: AI alliances (AI empires only ally with each other). Protocol version 48 → 51 (new event `ALLY_COMBAT`, new player view fields `allianceReports` and `allianceExits`, action `ALLIANCE_SHARE_REPORT` and `SPY.share`, new messages `ADMIN_SEASON_NEW`, `ACCOUNT_SEASONS_QUERY`/`ACCOUNT_SEASONS`, new `SeasonSchedule` fields incl. `nextStartsAt`/`startedAt`, `ADMIN_SEASON_SCHEDULE.nextStartsAt`, `AUTH_OK.seasonStartedAt`, `Empire.queue`/`queueMode`, action `SET_QUEUE_MODE`, `QUEUE_MOVE` with `direction: 'to'` and `index`); save format version 25 → 26 (`Empire.queues` per kind become one list `Empire.queue`, migrated by entry ID; new optional fields `allianceExits`, `allianceIntel`, `queueMode` and `rules`).

### Added
- **Alliance combat notice (Phase 124):** after a battle against an alliance member, the other members get an `ALLY_COMBAT` event with target, attacker and outcome (the victim has its combat report). Cloaked attacks (phase 83) keep the attacker anonymous, as in the victim's report. The server also posts a system message to the alliance channel (sender `CHAT_SYSTEM_EMPIRE`, machine-readable notice `allyCombat:…` translated by the client, `formatSystemNotice`/`parseSystemNotice`), once per battle and not again after a restart. There is no warning before the attack: without defensive help allies could do nothing with it, and it would only let the target dodge.
- **Targeted shared intelligence (Phase 124):** successful recon reports are shared only on request: a “Share with alliance” checkbox when starting espionage (`SPY.share`, carried on the fleet, flag `shared` on the `SPY_REPORT` event; its default is a client setting) and a “Share with alliance” button on own unshared reports (action `ALLIANCE_SHARE_REPORT`, validated: own report in the save, successful recon, member of an alliance). AI empires in alliances always share. Shared reports live in their own store `GameState.allianceIntel` (newest report per alliance and target with sharer and tick, at most `ALLIANCE_SHARED_REPORTS_MAX` = 30 per alliance), so other events no longer push them out. Leaving or being kicked removes the member's entries and hides the store from them; dissolving drops it. The player view (`allianceReports`), the “Alliance” filter in the reports and the AI (`aiFreshIntel`) read from this store.
- **Shared intelligence in the intel overview and attack planning (Phase 124):** per target the newer report counts, own or shared; shared ones name their source (“Source: ally X, tick N”) in the intel overview, the attack and spy forms and the combat calculator (source list and loaded message).
- **Lock after leaving or being kicked (Phase 124):** former allies cannot attack or spy on each other for `ALLIANCE_EXIT_PROTECTION_TICKS` (24, `TARGET_FORMER_ALLY`); rejoining the same alliance only after `ALLIANCE_REJOIN_COOLDOWN_TICKS` (96, `ALLIANCE_REJOIN_BLOCKED`). Stored in `GameState.allianceExits`; the player view shows the player's own running locks (`allianceExits`), the galaxy shows the reason.
- **No joining during an attack (Phase 124):** `ALLIANCE_ACCEPT` is invalid while a fleet (attack or spies) of a member of that alliance is heading for the accepting empire (`ALLIANCE_ATTACK_PENDING`).
- **New season button (Phase 125):** Admin → Seasons has “Start new season” (with confirmation). It ends a running season (archived as on the scheduled date), restarts the room in-process with a fresh seed and the configured AI opponents (`GameRoom.restart`) and closes all connections with `CLOSE_CODE_NEW_SEASON` (4002) so clients reconnect and join again. Accounts, season archive and report archive stay.
- **Victory condition (Phase 125):** if one empire holds at least `seasonVictoryShare` percent of all points for `SEASON_VICTORY_HOLD_TICKS` (48) ticks in a row, not before tick `SEASON_VICTORY_MIN_TICK` (480), the season ends with that winner. Server setting in the admin area, default from `SEASON_VICTORY_SHARE` (0 = off). Streak and winner are part of `SeasonSchedule` and the room snapshot; the season notice shows the running streak and the winner (`packages/game-core/src/victory.ts`).
- **Automatic next season (Phase 125):** when a season ends, on the scheduled date or by the victory condition, it is frozen and archived as before, and then the next season starts automatically through the same path as the button. Admins can set an optional start of the next season next to the end (`nextStartsAt`, must be after the end, rejected with `SEASON_NEXT_START_WITHOUT_END`/`SEASON_NEXT_START_BEFORE_END`). Without one the next season starts right at the end; with one the old galaxy stays visible, frozen, until then (pause). The start is part of the room snapshot and survives a server restart; the server timer checks it like the end. The button still starts a new season at once, also during a pause. Seasons that ended before this version without a start stay frozen until the button is used.
- **Season notice with the next start (Phase 125):** the notice says what follows the end (“the next season starts on …” or “starts right after”); during a pause: “Season ended – the next season starts on … (in …)”.
- **“New season started” notice (Phase 125):** after a season change players see a one-time notice with links to the final ranking (Hall of Fame) and “My seasons”, on the join screen and in the game. The client remembers the start of the last season it saw per server in localStorage (`quadrant-reign.seasonSeen`, from `SeasonSchedule.startedAt` and `AUTH_OK.seasonStartedAt`), so the notice also appears for players who were offline during the change.
- **My seasons (Phase 125):** the account page lists finished seasons in which the account had an empire, with place, points, race and end date (`SeasonStore.accountSeasons`).
- **Shared build queue (Phase 126):** quadrants, facilities, ships and research share one sortable list (`Empire.queue`, at most `QUEUE_MAX_ENTRIES` = 10 per kind). `QUEUE_MOVE` moves within the whole list, to the top (`direction: 'top'`), to a given position (`direction: 'to'` with `index`, one action per drag; reason `INVALID_QUEUE_POSITION` for a non-integer or out-of-range index) or past the next entry of the same kind (`sameKind`, used by the per-kind panels; with `'to'` the index counts only entries of that kind and the others stay where they are). Entries can be dragged by a handle (⠿, at least 40 px, `touch-action: none` only on the handle so the page still scrolls on phones) in the “Queue” tab and the per-kind panels; pointer events for mouse and touch, an insertion line while dragging, the arrow keys on the handle move by one place, and the ⤒ ↑ ↓ ✕ buttons stay (`components/QueueDrag.tsx`, no new library). New tab “Queue” with running orders, the shared list and the switch `SET_QUEUE_MODE`: *strict* (default; an entry waiting for credits or titanium holds back everything below, one waiting for room, capacity or the running research only later entries of its kind) or *first possible* (every entry starts as soon as it can). Rules in `stepQueueEntry`/`planQueue` (`queues.ts`), used by the tick and for the status preview of every entry.
- **AI alliances (Phase 127):** AI empires found alliances, invite and accept other AI empires and leave again (`aiDiplomacy`, every `AI_DIPLOMACY_INTERVAL_TICKS` = 12 ticks from tick 48), always through `validateAction`. Partners of similar size (`AI_ALLIANCE_SIZE_RATIO` 1.5); decay when a member outgrows or falls behind the others (`AI_ALLIANCE_SPLIT_RATIO` 2) or by chance (1 % per check). Balancing guards: at most 3 members by default (`AI_ALLIANCE_MAX_MEMBERS`, adjustable, see below), at most half of all AI empires allied by default (`AI_ALLIANCE_MAX_SHARE_PERCENT` 50, adjustable, see below), the 3 strongest empires stay out (`AI_ALLIANCE_TOP_EXCLUDED`). Per-race profile value `allianceWillingness`. Allied AI empires share their espionage reports (`aiFreshIntel`). Names from `AI_ALLIANCE_NAME_PARTS`. The alliance ranking marks AI alliances.
- **Adjustable AI alliance share (Phase 127):** `GameState.rules.aiAllianceMaxShare` (percent, missing = `AI_ALLIANCE_MAX_SHARE_PERCENT` 50, clamped 0–100, `0` = no AI alliances), read by `aiDiplomacy` via `aiAllianceMaxShare(state)` (fraction). New server setting `aiAllianceMaxShare` (env `AI_ALLIANCE_MAX_SHARE`, range 0–100), written into the game state like the size (`GameRoom.setRules`). Lowering it removes no one; no new pacts or invites until the share is below the limit. `npm run simulate` takes `--ai-alliance-share N`.
- **Adjustable AI alliance size (Phase 127):** new optional save field `GameState.rules` with `aiAllianceMaxMembers`; `aiDiplomacy` and `checkAllianceAction` (for AI actors) use `aiAllianceMaxMembers(state)` (missing = `AI_ALLIANCE_MAX_MEMBERS` 3, clamped to `AI_ALLIANCE_MAX_MEMBERS_MIN` 2 – `AI_ALLIANCE_MAX_MEMBERS_MAX` = `ALLIANCE_MAX_MEMBERS` 5), set with `withRules`. New server setting `aiAllianceMaxMembers` (env `AI_ALLIANCE_MAX_MEMBERS`, range 2–5) in Admin → Server: the server writes it into the game state on start, for a new season and on every admin change. Lowering it removes no one; it only blocks invites and joins above the new limit. Not part of the player view.
- **Simulation (Phase 127):** `npm run simulate -- --alliances 1` runs every seed with and without AI diplomacy and compares points, attacks and alliances (`simulateAlliances.ts`); `runAiTurns` takes `{ diplomacy: false }`; `--ai-alliance-size N` sets the AI alliance size.

### Changed
- **Alliances (Phase 127):** `ALLIANCE_AI_EXCLUDED` now only rejects mixed alliances (players with AI empires); AI empires may found and join alliances of AI empires.
- **Queue (Phase 126):** an invalid queued entry is only dropped once no entry above it is still waiting (an earlier entry may still make it valid). The per-kind queue panels show the status of every entry instead of only the first.

### Fixed
- **News:** each entry showed two expand arrows; the toggle mark now comes only from CSS, like the other collapsible panels.

## [0.95.0] - 2026-12-14

Phase 123: settings for the remaining Command Center panels. Protocol version stays 48 and the layout format stays version 3 (only new keys in `options`; older clients drop unknown keys when reading). The server must know the new options in `validateAction`, hence a minor version.

### Added
- Settings (gear) for every Command Center panel, all declared in `OVERVIEW_PANEL_OPTIONS` (`constants/overview.ts`):
  - **Empire:** sections (resources, territory, facilities), production per tick, facility shares, emblem.
  - **Fleet movements:** filter by order (attacks, spies), return flights, home fleet, sort by launch or arrival (`filterFleets`), ship kinds at home. Enemy fleets stay outside the player view.
  - **History:** the metric switch is stored as option `metric`; period (50/200 ticks, all, `getHistoryWindow`); trend per tick over `OVERVIEW_HISTORY_TREND_TICKS` (10, `getHistoryTrend`).
  - **Protection & threats:** sections (situation, revenge, hostile actions), count detected espionage, number of hostile actions (3/5/10), only show when threatened (`isThreatened`: hostile actions, or no newbie protection and possible attackers).
  - **Resource forecast:** queues, resources, add up the whole queue (`entries`; research level by level), only orders with missing resources.
  - **Ranking:** neighbours (±2/±5), score by points or quadrants, only empires the player may attack now (places of the full ranking), empires or alliances (`getAllianceRankingExcerpt`).
  - **Market:** goods, own orders with expiry tick (`getOrderExpiryTick`), price change over the last tick, 24, 168 ticks or the whole history.
  - **Missions:** only the next mission (no paging), show reward. **Notes:** height (3/6/12 rows).
- `getThreatOverview`, `getQueueForecast`, `getRankingExcerpt` and `getMarketTicker` take the panel options as an optional second argument (defaults unchanged).

### Changed
- `FleetMovements` accepts a prepared fleet list.

## [0.94.0] - 2026-12-14

Phase 121: notes stored on the empire, idle panel visible by default, market panel. Phase 122: Command Center layout and per-panel settings stored on the empire. Protocol version 47 → 48; the save format stays at version 25 (new optional fields).

### Added
- Action `SET_NOTES { empireId, text }`: replaces the empire's notes (new optional field `Empire.notes`, absent while empty; an empty text removes it). `validateAction` rejects non-strings with `INVALID_VALUE` and texts longer than `EMPIRE_NOTES_MAX_LENGTH` (2,000, `constants/limits.ts`) with `NOTES_TOO_LONG`; `parseAction` accepts it with a string `text`. Notes are part of the own player view only (other empires are public, the admin view picks fields).
- Action `SET_OVERVIEW_LAYOUT { empireId, layout }` (Phase 122): stores the Command Center layout on the empire (new optional field `Empire.overviewLayout = { version: 3, panels }`, own player view only; `layout: null` resets to the default). Each entry has `id`, `span`, optional `hidden`, `collapsed` and `options` (only values that differ from the default). Defaults and allowed values per panel live in one place, `OVERVIEW_PANEL_OPTIONS` (`constants/overview.ts`, together with the panel list, spans and `OVERVIEW_LAYOUT_MAX_LENGTH`, 4,000). `validateAction` checks strictly (`OVERVIEW_LAYOUT_INVALID`, `OVERVIEW_LAYOUT_TOO_LONG`); reading is lenient (`normalizeOverviewLayout` also reads the browser formats up to Phase 121). New game-core helpers: `getOverviewPanelOptions`, `setOverviewPanelOption`, `setOverviewCollapsed`, `resetOverviewPanel`, `eventKind`, `getRecentEvents`, `getVisibleIdleWarnings`.
- Command Center **panel settings** (Phase 122): a gear in the panel header opens the settings. Recent events: number (5/10/20/30), filter by kind, highlight events since the last visit, time as tick, “X ticks ago” or (online) clock time. In progress: filter by group, compact (first order per group plus “+N more”), end as clock time (online), progress bars. Idle: each warning can be turned off, hide when empty, shipyard warning only from a free capacity, compact chips. Each panel can be collapsed via its header and reset to its defaults; “Default” in arrange mode resets everything.
- Command Center **Market** panel (`market`, hidden by default): `getMarketTicker(view)` returns per trade good the average price, the change over the price history with a trend (`flat` below `OVERVIEW_MARKET_FLAT_SHARE`, 1 %), the best foreign buy order and sell offer and the own open orders; link to the market.

### Changed
- Command Center **Notes** panel saves via `SET_NOTES` instead of `localStorage`: after 1 s without typing, on blur and when the panel closes, so the server's message limits are not hit; a saved value from elsewhere replaces the draft only while not typing. Notes from 0.93.0 in the browser are moved to the empire once (if it has no notes yet) and the old key is removed.
- **Idle** panel is visible by default, spanning the full width after the missions; its warnings sit side by side in a grid. The saved layout is now `{ version: 2, panels }`; lists from 0.93.0 show the idle panel again once, because 0.93.0 saved it as hidden on the first “Arrange”.
- Command Center layout (Phase 122) is no longer kept in `localStorage` but on the empire, so it is the same on every device; a layout from the browser is moved to the empire once and the old key is removed. Changes apply at once; online they are sent after a short pause (`OVERVIEW_LAYOUT_SAVE_DELAY_MS`), on “Done”/“Close” and when leaving the page. The report filter (`eventCategory`) now builds on `eventKind` from game-core.

### Fixed
- **Copy combat report**: the copied text (`combatReportText`) now contains every row of the report table (cloaked attack, return flight, siege, size factor, sheltered ships, recycling, salvage, recovered and assimilated ships, loot, burned buildings). The optional rows come from one shared function `combatExtraRows`, used by both the table and the text.
- **Combat calculator**: enemy research fields are capped at `RESEARCH[id].maxLevel`, for manual input as well as for pasted codes and report texts (`clampResearch`).

## [0.93.0] - 2026-12-14

Phase 120: optional Command Center panels. All five start hidden (`DEFAULT_HIDDEN` in `overviewLayout.ts`, also appended hidden to older saved layouts) and are shown via “Arrange” → “Show”. Protocol and save format are unchanged; the analyses are pure functions in game-core.

### Added
- **Idle** panel (`idle`): `getIdleWarnings(empire)` (`game-core/src/idle.ts`) lists what lies idle, in a fixed order: ships over capacity (`overCapacity` with the excess, shown in red), no facility under construction or planned with free slots (`buildIdle`) or with all slots taken and no quadrant purchase running or planned (`noFreeSlots`), no research running or planned although one is available (`researchIdle`), no ships under construction or planned with free ship capacity (`shipyardIdle`). Each line has a “Go there” button to quadrants, shipyard or research.
- **Protection & threats** panel (`threats`): `getThreatOverview(view)` returns the remaining newbie protection, own siege status, the quadrant corridor (open-ended when `SIZE_CORRIDOR_MAX` is infinite), the number of empires attackable now (`checkAttackRules`: protection, corridor, revenge, cooldown), the number of unprotected empires whose corridor contains the player, open revenge rights (shortest first) and the last `OVERVIEW_HOSTILE_EVENTS` (3) incoming hostile events with links to their reports. Incoming enemy fleets are not part of the player view and are not shown.
- **Resource forecast** panel (`forecast`): `getQueueForecast(empire)` returns the change per tick and, for the first planned entry of each queue (quadrants, facilities, ships, research), its cost at start (research at the level after the running research, including nexium), the missing amounts and the earliest tick count until stock plus current production covers it (`0` = now, `null` = a missing resource does not grow). Each entry is calculated on its own.
- **Ranking** panel (`ranking`): `getRankingExcerpt(view)` returns the own place with up to `OVERVIEW_RANKING_NEIGHBOURS` (2) neighbours on each side (more on the other side at the edges) and the total number of empires; plain three-column table that also fits narrow screens, with a link to the ranking.
- **Notes** panel (`notes`): free text stored only in the browser (`localStorage` key `quadrant-reign.overview-notes`, at most 2,000 characters, empty notes remove the key), kept across matches like the panel layout.

## [0.92.2] - 2026-12-14

### Added
- Command Center: panels can be hidden and shown again in Arrange mode. Each panel gets a “Show” toggle (`aria-pressed`) next to its order buttons; a hidden panel keeps its place and width and shows a placeholder while arranging, and disappears from the normal view. The layout entries in `overviewLayout.ts` carry an optional `hidden: true` flag (saved layouts without the flag stay visible, invalid values are ignored); `DEFAULT_HIDDEN` lets future optional panels start hidden, also in older saved layouts. “Default” resets visibility too. If every panel is hidden, a hint points to “Arrange”. Stored only in the browser (`localStorage`), client only.

## [0.92.1] - 2026-12-14

### Changed
- Command Center: panel contents follow the width of their slot (container queries), so 1, 2 and 3 columns each get a fitting layout. From a medium slot width the empire shows resources/territory next to the facilities (3 columns stay for the widest slot), the mission puts progress, reward and button next to its text, and “In progress” lists its groups side by side; wider slots show home ships next to fleet movements and recent events in two columns. In a single column the history metric buttons sit in their own rows below the title.

## [0.92.0] - 2026-12-14

Phase 119 (fleet recall, player feedback #28). Protocol version 46 → 47; save format compatible (new optional field).

### Added
- New action `RECALL_FLEET { empireId, fleetId }`: an own fleet on its outbound flight turns back, attack fleets and spy missions (recon, theft, sabotage) alike. The return flight takes as long as the outbound flight so far (`getRecallTicks`, at least `MIN_FLEET_TRAVEL_TICKS`). No battle, no spy mission and no report or hostility entry for the target.
- Effects of the launch stay: the revenge right stays consumed, the per-target attack cooldown (`lastAttackTickByTarget`) and the attack/spy statistics are kept, so launching and recalling cannot reset them.
- Validation reasons `UNKNOWN_FLEET` (no own fleet with this id) and `FLEET_NOT_OUTBOUND` (already returning).
- Event `FLEET_RECALLED { fleetId, targetId, ships, returnTick, mission? }` for the sender's reports (combat or espionage category, opponent filter).
- `Fleet.travelTicks`: outbound flight time stored at launch; fleets from older saves recompute it from the current state.
- Fleet movements (galaxy, overview, shipyard): “Recall” button for outbound fleets with an inline confirmation showing the return time and that revenge right and cooldown stay used. Help (attack) and `docs/gameplay*.md` describe the recall.

## [0.91.6] - 2026-12-14

Client only; protocol version and save format unchanged.

### Fixed
- After 0.91.5 the number column (count input with “Max”) still took a share of the leftover width and showed its input left-aligned, which left a gap before the action buttons (shipyard, facilities, market, galaxy attack form). `table.data td:has(> .count-input)` now also gets `width: 1%` with `white-space: nowrap`, so the input sits right next to the buttons; the mobile card layout resets the width to `auto`.

## [0.91.5] - 2026-12-13

Client only; protocol version and save format unchanged.

### Fixed
- Data tables on desktop now make use of their full width. The tables already spanned 100 %, but the trailing action column (`td.actions`) absorbed all leftover space and showed its buttons left-aligned, leaving a wide empty strip on the right (shipyard, facilities, research, market, galaxy). `table.data td.actions` now gets `width: 1%` (with `white-space: nowrap`, so exactly as wide as its buttons) and `text-align: right`; the remaining width goes to the data columns. The mobile card layout resets the width to `auto`.

## [0.91.4] - 2026-12-13

Client only; protocol version and save format unchanged.

### Fixed
- The shipyard's spy ship table now has the “Away” column as well (ships of that type in `fleets`, i.e. on a spy mission). It was rendered only for combat ships, although spy missions also move their ships into `empire.fleets`. `Shipyard.tsx` now shows the column for every ship kind, including the special ship panel.

## [0.91.3] - 2026-12-13

Client only; protocol version and save format unchanged.

### Fixed
- The race pattern in the game background now also shows behind the status bar and menu rows. On desktop the header is sticky with an opaque background; it now contains its own copy of the viewport-fixed pattern layer (`.app-head-backdrop`, clipped to the header with `clip-path: inset(0)`), so the pattern continues seamlessly while scrolled content stays hidden. Playwright check in `e2e/game/buildings.spec.ts`.

## [0.91.2] - 2026-12-13

Client only; protocol version and save format unchanged.

### Added
- Setting “Pattern of your race in the background” (Settings → Display, on/off, default on): new field `racePattern` in the display settings (`settings.ts`, stored per browser). The game background pattern from 0.91.1 needs both illustrations and this setting. Unit test in `test/settings.test.ts`, Playwright check in `e2e/game/buildings.spec.ts`.

## [0.91.1] - 2026-12-13

Client only; protocol version and save format unchanged. Follow-up to phase 118.

### Added
- Notice for reactions to own chat messages: new notification kind `reactions` (`NOTIFY_KINDS`; default text on, sound and system notification off; configurable in Settings → Notifications like the other kinds). `ownReactions`/`freshReactions` in `game/notifications.ts` compare the reactions of other empires on own messages with the last known state; only messages that were already known count, so loaded older messages and a new chat history (join, reconnect) do not raise notices, and reactions given while offline are not reported. As with direct messages there is no notice while the chat is open. The toast text (`notify.reaction`/`notify.reactions`) names the reactor, the emoji and a preview of the message; "Open chat" opens its channel. Unit test in `test/notifications.test.ts`, Playwright check in `e2e/online/chat.spec.ts`.
- Race patterns: in race selection each race card shows a faint background pattern of its race (grid, scales, veil streaks, circuit traces, riveted plates, constellation, wind swooshes, honeycomb, embers, noise). Pure CSS: an SVG tile per race as `--race-pattern` data URI, used as mask over `--race-color` on `.race::before` and faded towards the bottom with a gradient mask (`mask-composite: intersect`), stronger on the selected card. Shown only with illustrations on (`.races.with-patterns`); cards now carry their `race-<id>` class. Playwright check in `e2e/game/start.spec.ts`.
- Arrangeable command center: an “Arrange” button opens an edit mode in which each panel gets a column width (1–3 columns of the desktop grid) and ▲/▼ to change the order; “Default” restores the standard layout, “Done” leaves the mode. The layout is stored in `localStorage` (`quadrant-reign.overview-layout`, `game/overviewLayout.ts`; unknown or duplicate entries are dropped, new panels appended) and applies across games. Each panel sits in an `.overview-slot.span-<n>`; below 1100 px widths 2 and 3 span the full row. Panels that are currently empty (missions done, no history yet) show a placeholder in edit mode. Without a stored layout the previous default applies (empire first, missions on top on wide screens). Unit test `test/overviewLayout.test.ts`, Playwright checks in `e2e/game/buildings.spec.ts` and `e2e/mobile/start-nav.spec.ts`.
- The game name in the header links to the command center.
- Race pattern in the game background: with illustrations on, the pattern of the player's own race covers the page background behind the panels, very faint (`.race-backdrop` with the race class, fixed, `opacity: 0.14`, same mask technique as the cards). The `--race-pattern`/`--race-pattern-size` variables now sit on the `race-<id>` classes themselves, so cards and backdrop share them. Playwright check in `e2e/game/buildings.spec.ts`.

### Changed
- The three-column empire summary in the command center now follows the width of its panel (container query on `.overview-slot`) instead of the window width, so it stacks when the panel is narrower.
- Start screen screenshots in the guide regenerated (race patterns and white emblem symbol).

## [0.91.0] - 2026-12-13

Phase 118 (`planning/phase-118-chat-reactions.md`). Protocol version 45 → 46; chat database schema 3; account export format 5. Save format unchanged.

### Added
- Chat reactions: players react to any chat message they can see (general chat, rooms, direct messages, alliance channel) with one emoji from a fixed set. The set and the limit are shared rules in `constants/limits.ts`: `CHAT_REACTIONS` (`like`, `love`, `laugh`, `wow`, `sad`, `fire`; protocol and database carry these ids, only the web client maps them to emoji in `REACTION_EMOJI`) and `CHAT_REACTIONS_PER_MESSAGE` (3 different reactions per empire and message). `isChatReaction` and the type `ChatReactionId` live in `game-core/src/chat.ts`.
- Protocol: client message `CHAT_REACT { messageId, emoji, on }` (no reply; errors as `ERROR`), server message `CHAT_REACTIONS { messageId, channel, reactions }` to every connection that can see the message, and the optional field `ChatMessage.reactions` (`ChatReaction[]` = `{ emoji, by: { empireId, name }[] }`, only emoji with at least one reaction, in set order). `CHAT_HISTORY` (join, entering a room, unblocking) and `CHAT_OLDER_PAGE` include the reactions. New error code `REACTION_LIMIT`; unknown or invisible messages answer `NOT_IN_CHANNEL` so message ids cannot be probed. `parseClientMessage` rejects ids outside the set.
- Server: table `chat_reactions (match_id, message_id, empire_id, emoji, created_at)` in `chat.db` (migration 3), `ChatStore` methods to add, remove, count and read reactions, `ChatService.react`/`reactionsOf`. Names come from the game state at read time. Reactions of empires the viewer has blocked are left out of counts and lists, so the update is computed per recipient. Own reactions are part of the account data export (`chatReactions`, format 5).
- Server configuration: separate per-connection rate limit for reactions, `CHAT_REACTIONS_PER_MINUTE` (30) and `CHAT_REACTION_BURST` (10); exceeding it answers `CHAT_RATE_LIMITED`.
- Web: chips below each message with emoji and count (`ChatReactions.tsx`); the own reaction is highlighted (`aria-pressed`) and a tap toggles it; the tooltip and `aria-label` list who reacted, a long press (500 ms) shows the list as a line. A 😊 button opens the picker (visible on hover with a fine pointer, always on touch; 40 px targets on touch). Chat help explains reactions. Playwright tests in `e2e/online/chat.spec.ts` and `e2e/mobile/online.spec.ts`.
- Homeworlds (client only): new `Homeworld` component (`apps/web/src/components/HomeworldArt.tsx`) draws each race's home planet at the left edge of the fleet scene (`RaceFleet`, race selection and help), behind the ships. One motif per race matching its emblem (shipyard ring, volcanic cracks, city lights on the night side, grid net, mining trenches, light rings, cloud bands, honeycomb, lava world next to a red sun, eclipse). Coloured via `--race-color`, `--warn`, `--bad` and `--bg` (`hw-*` classes in `styles.css`); follows the illustrations setting like the fleet. Playwright check in `e2e/game/start.spec.ts`.

### Changed
- Reactions disappear with their message: when an empty room is deleted, when an account is deleted (reactions on its messages and all reactions it gave) and when old messages are pruned (orphaned reactions are removed). Reports keep their message snapshot without reactions.
- Mobile layout check (`e2e/mobile/helpers.ts`): parts of an SVG graphic that its `<svg>` clips no longer count as beyond the screen edge; the `<svg>` itself is still checked.

## [0.90.5] - 2026-12-13

Client only; protocol version and save format unchanged.

### Added
- Race emblems: new `RaceEmblem` component (`apps/web/src/components/RaceEmblem.tsx`), one inline SVG symbol per race on a 48-unit grid in the shape language of the ship hulls, coloured via `--race-color` (`re-*` classes in `styles.css`, bolder strokes at 24 px and below). Shown in race selection (32 px), the race guide in the help (28 px) and, via `RaceLabel`, before the race name in the ranking, galaxy and admin tables. Unlike the optional illustrations the emblem is always shown; it is decorative (`aria-hidden`) because the name stands next to it. Playwright checks in `e2e/game/start.spec.ts`, `e2e/game/stats.spec.ts` and `e2e/mobile/start-nav.spec.ts`.

## [0.90.4] - 2026-12-13

Client only; protocol version and save format unchanged.

### Changed
- Command center on wide screens (`min-width: 1100px`): the overview grid (`.grid.overview`) uses three columns. The active mission panel (`.quest-panel`) moves to the top across the full width via CSS `order` (DOM order and the narrow layout stay unchanged: empire summary first). The empire panel spans the full width and splits into three columns: resources and territory in the first, facilities over the other two. Facilities remain a single table (`.empire-buildings`); its `tbody` becomes a column-flow grid with `--rows` = half the building count and every row uses `subgrid`, so table semantics and the row count stay intact. Below, "In progress", "Fleet movements" and "Recent events" stand side by side; the history chart keeps the full width. New Playwright test in `e2e/game/buildings.spec.ts`.

## [0.90.3] - 2026-12-13

Client only; protocol version and save format unchanged.

### Added
- Research queue: every entry shows its duration and when it is done at the earliest, counted in ticks from now and cumulated in queue order (`getResearchQueueTimes` in `game-core/src/queues.ts`: starts after the remaining ticks of the active research, or at the end of the next tick when none runs; tested against a real tick simulation). Online games also show the estimated wall-clock time (`finishEstimate`). Entries waiting for resources still show the earliest possible end. Building, ship and quadrant queues are unchanged.

## [0.90.2] - 2026-12-13

Client only; protocol version and save format unchanged.

### Changed
- Research tree: every node shows its research illustration as a 48×32 px thumbnail (`ResearchArt`, half the size of the table pictures) alone in a left column over the full tile height (`.research-node.with-art`, CSS grid); on the right the name, below it level and cost in one line (`.research-node-meta`, wraps in narrow columns; also without pictures). On screens ≤ 720 px the thumbnail sits above the text because the three columns are narrow. It follows the same “Graphics” setting as the other illustrations (`useIllustrations`; automatic = wide screens only), the picture of the selected research below the tree stays. The SVG is decorative (`aria-hidden`), so node names for screen readers and tests are unchanged; the connecting lines follow the taller nodes because they are measured from the DOM.
- Browser tests: `game/research.spec.ts` expects 23 thumbnails in the tree (48 px wide) plus the selected picture; `mobile/build.spec.ts` checks the tree with illustrations switched on for layout and overlapping nodes at all four phone widths.

## [0.90.1] - 2026-12-13

Client only; protocol version and save format unchanged.

### Added
- Extra graphics for research: each of the 23 research projects gets its own small illustration (own SVG scenes in `components/ResearchArt.tsx`, 96×64 grid like the building graphics, colors only from theme variables via the shared `ba-*` classes), e.g. a drilling rig reaching glowing ore for Deep Drilling, a half-cloaked ship for Cloaking Fields, a ship mid-jump for Hyperdrive or a blueprint marked with a star for Special Projects. In the table view the picture stands next to the research name in every row; in the tree view it appears in the detail table of the selected research (the tree nodes stay compact). The pictures are decorative (`aria-hidden`) and follow the existing “Display” setting (Automatic / On / Off).
- Help topic “Strategies” (group “Getting started”, after “Races & their ships”): seven play styles (economic growth, early attack, espionage & theft, quantity over quality, defense, trade, technology), each with idea, how it works, weak spot, suitable races and a link to the topic with the details; a counter table (`table.data` with `data-label`, left-aligned card text on small screens) shows what works against each style, and “All details” collects general tips (home defense, size corridor, right of revenge, combat calculator, capacity, hoarding, scouting). All numbers come from `HelpValues`; the suitable races per style are a recommendation in `STRATEGIES` (`views/Help.tsx`) based on the race bonuses, and every race in “Races & their ships” lists its suitable strategies. Searchable like FAQ and glossary.

### Changed
- Research table view on smartphones (≤ 720 px): a tier switch (“Tier 1 / 2 / 3”, `role="group"`, 44 px buttons) shows one tier panel at a time instead of all three stacked, cutting the page from about 8 to 3 screen heights at 412 px. The other tiers are only hidden by CSS (`research-tier-hidden`), so desktop keeps all tiers and the DOM is unchanged; the switch starts on the tier of the running research, otherwise the highest tier with something researchable (requirements met, not maxed), otherwise tier 1. `Panel` takes an optional `className` for this.
- Combat calculator on smartphones (≤ 720 px): a switch “Opponent / Your fleet” (label “Input”) shows one of the two input panels; the result panel always stays visible. `FleetPanel` takes an optional `className`.
- Settings on smartphones (≤ 720 px): a switch “Text / Sound / System” (label “Notification type”) shows only that column of the notification table in each event card (`table.data td.mobile-hidden`); volume, mute and the other panels are unchanged.
- Quadrants on smartphones (≤ 720 px): a switch “Economy / Fleet / Espionage” (label “Group”) shows only the facility rows of that group (`BUILDING_GROUP` in `views/Quadrants.tsx`, display only); annexing, in progress and queues stay visible. Starts on economy, not stored. The facilities stay one table; hidden rows use `table.data tr.mobile-hidden`.
- Shipyard on smartphones (≤ 720 px): a switch “Combat / Spy / Special” (`role="group"`, label “Ship type”) shows one of the three ship panels; fleets, in progress and queue stay visible. Starts on combat, not stored. Research and shipyard now share the classes `mobile-switch` / `mobile-hidden` (replacing `research-tier-switch` / `research-tier-hidden`).
- News tab: only the newest version (and a version opened by link, `#news/<version>`) is expanded; older versions show just their title row, which is a toggle button (`aria-expanded`, same style as collapsible panels). “Expand all” / “Collapse all” works on the current page; the state is not stored. Cuts the page from about 10 to 2 screen heights on smartphones.
- News titles of 14 older versions (0.5.0–0.90.1) reworded so that a collapsed entry names all important changes, e.g. 0.90.0 now mentions size protection by quadrants and 0.89.0 the stronger special ships.
- Browser tests (development only): `online.spec.ts` (720 lines) is split into topic files `e2e/online/{join,season,chat,trade-alliance,accounts}.spec.ts`, its helpers (`stat`, `tickOf`, `joinOnline`) move to `online-helpers.ts`. Playwright runs with `fullyParallel: true`; files whose tests share the admin test server (`admin`, `return-feedback`) or that were serial so far (`emblem`, `gameplay`, `revenge`, `update`) keep `mode: 'default'`. In CI the chromium project runs as three jobs by group (`E2E_GROUP` = `game`, `online`, `rest`; `CHROMIUM_GROUPS` in `playwright.config.ts`, `rest` is everything else so no file is left out) instead of `--shard`, which cut the path-sorted list into contiguous chunks and put all slow online tests into one job; mobile now runs in two shards like iphone. Slowest job 4:31 → 3:55 (total 4:39 → 4:01; runner times vary a lot).
- Server operations: the `server-ops` skill and `planning/learnings.md` state that the attack log (`hostility`) of ended seasons is never deleted by hand; space is freed only with `quadrant-reign-season drop-reports`, which removes the report archive.

### Fixed
- Research tables: the level column (“0 / 10”) no longer wraps onto two lines when the other columns are wide.

## [0.90.0] - 2026-12-13

Phases 116 and 117: size protection counts quadrants instead of points (player feedback #27) and an alliance ranking (client); protocol version and save format unchanged. Also optional extra graphics for buildings and ships (client).

### Added
- Extra graphics for buildings and ships: in the “Quadrants” view each of the 10 buildings shows a small illustration next to its name (own SVG scenes in `components/BuildingArt.tsx`, colors only from theme variables). In the “Shipyard” all 58 regular ships get a picture built from a kit (`components/ShipArt.tsx`): one hull style per race (outline in the race color) combined with a display role that sets size and add-ons (fighters fly in pairs, guard ships carry a shield arc, spy ships a sensor cone or jamming ring, capital ships three engines). The 10 special ships use their race hull plus an add-on showing their ability (salvage arms with a wreck, cargo hold, ghostly courier, assimilating tendrils, drill head, guiding star, jump ring, brood pods, falling ember bombs, interceptor net). The race picker at game start and the races section of the help show each race's whole fleet in formation (`RaceFleet`). New “Display” panel in the settings with Automatic / On / Off, stored in this browser (`illustrations` in the settings, `null` = automatic). Automatic shows the pictures on screens wider than 720 px and hides them on smartphones; the small icons always stay. The same choice is also in the compact settings menu (start page, info pages, in-game menu), so it can be switched on before the first game; on screens up to 720 px the start page, the info pages and the game guide fold language, theme and graphics into a menu button like in the game (`HeaderMenu`), so they no longer take rows above the content; the open settings menu wraps instead of running off the left edge, and the mobile layout check now also tests the left edge.
- Alliance ranking (phase 117): the “Ranking” tab gets an “Alliances” section listing all alliances by points, with members, quadrants and the gap to the next better alliance; your own alliance is highlighted and its rank shown in the header. Points and quadrants are the sums over all members (points as rounded in the empire ranking); equal points share a rank. New pure function `getAllianceRanking(alliances, empires)` in `game-core/src/ranking.ts` working on the public player view, so no server or protocol change. The section is hidden in single-player games without alliances and shows a hint online while none exists.
- Light theme “Biosphere Green” (`biosphere`): pale mint with forest green accent; `good` is blue there so it stays distinct from the accent.

### Changed
- Short form “Q” for quadrants (`common.quadrantsShort`, next to `Cr`/`Ti`/`Nx`): the quadrant column in the galaxy, empire and alliance ranking and Hall of Fame shows “Q” via the new `QuadrantHeader` (`<abbr>` with the full name as tooltip and accessible name; card view on small screens keeps the full `data-label`). The help lists it under the quadrants topic. “Raumquadranten” / “space quadrants” in the size corridor texts unified to “Quadranten” / “quadrants”.
- Theme picker grouped into “Dark” and “Light” via `<optgroup>`, derived from each theme's `scheme`. The light themes were renamed in the style of the dark ones: “Light” → “Lab Grey”, “Light Sand” → “Desert Sand”, “Light Arctic” → “Polar Violet” (IDs unchanged, saved settings keep working). “Lab Grey” (`light`) is now neutral grey with a petrol accent, so it no longer looks almost like the icy blue “Polar Violet”.
- Size protection (`getSizeProtectionFactor`, phase 46) now compares the quadrants of attacker and defender instead of their points, like the attack corridor since 0.76.0. The defender still loses only (defender ÷ attacker)^`SIZE_PROTECTION_EXPONENT` (unchanged 2) of the usual ship losses and conquest. Before, an attacker with a large fleet or much research conquered far less than its quadrant lead suggested: live, a won attack with about 340 against 260 quadrants took 9 instead of 26 quadrants; it now takes 15. Fleet and research no longer reduce the attacker's own conquest.
- Combat calculator: `simulateCombat` takes `attackerQuadrants`/`defenderQuadrants` for size protection (the defender's quadrants from the galaxy when a target is chosen, otherwise from the input); `attackerScore`/`defenderScore` remain only for the ember bomber minimum. The size protection row shows both quadrant counts instead of the own points. Help texts updated (de/en).
- News pager: below “Page x of y” it now shows which versions are on the page (“v0.81.0 to v0.90.0”, oldest to newest; new `pager.range` text).
- Help reorganized (client): the 16 topics are grouped into “Getting started”, “Building up”, “Fleet & war” and “Trade & more” in a contents list (a sticky sidebar on desktop, above the topic on smartphones). Without a search only the chosen topic is shown (`#help/<topic>`, `basics` by default) with links to the previous and next topic; a search still lists all matching topics. The races section shows one race at a time with a race picker (your own race first); a search shows all matching races.
- Help links in the views (client): `Panel` takes an optional `help` topic and shows a small “?” next to the heading that opens `#help/<topic>`; used in 15 panels (buildings, annexing, refinery, ship, spy and special ship lists, queues, research, market, attack and spy forms, reachable targets, combat calculator, quests, ranking). The tap area is 40 px on touch screens.
- Help topics in three layers (client): each topic starts with an “In short” box (`summary`, 1–2 sentences) and a “Key values” list (`facts`, label/value pairs from `helpValues`; your own durations only with a game), followed by the full text folded into “All details” (`<details>`, stays open across topics, always open while searching; search covers all three layers). New topic “Controls & settings” (`interface`) takes the addresses, “While you were away”, notifications, app install and feedback paragraphs out of “Basics” and explains the “?” links and display settings.
- Help “See also” (client): each topic ends with links to two or three related topics (`RELATED` in `Help.tsx`).
- Value tooltips for production and score (client): credits, titanium and nexium in the status bar are one button each that shows where the change per tick comes from — producing facilities × output, race and research bonus, drilling ships and refinery consumption — plus the exact amount when abbreviated. New pure function `getProductionBreakdown(empire)` in `game-core/src/explain.ts` (its `total` equals `getResourceDeltaPerTick`, unit-tested for every race). Your own score in the ranking shows its split into quadrants, facilities, ships and research (`getEmpireScoreParts`). Status bar values no longer toggle between short and exact form on tap; the exact number is in the tooltip.
- Conquest preview (client): the galaxy target list gets an “If won” column with “≈ n” quadrants, and the attack form shows the same number. Its tooltip lists base share (incl. invasion doctrine), race bonus, the target's attack status, size protection, the cap of 100 % of your own quadrants or the target's minimum size, and the factor on the target's ship losses, with a note that it is a snapshot until arrival. New pure function `getConquestPreview(attacker, { quadrants, siege })` in `game-core/src/explain.ts` using only public data; unit-tested to match `getConquestCount` with the battle factors for every race, size and attack status.
- Annex and research cost tooltips (client): the price in “Annex quadrants” explains the next quadrant (base price + surcharge × quadrants incl. purchases in progress, race modifier, Colonial Administration), the total for the chosen amount and the duration (race, Settlement Logistics, minimum). Each research cost shows the tier's base cost, the increase per reached level, the race modifier, the nexium cost (or from which level it starts in tier 3) and the duration. New pure functions `getAnnexBreakdown(empire, count)` and `getResearchCostBreakdown(empire, id)` in `game-core/src/explain.ts`, unit-tested against `getAnnexCost`/`getAnnexTicks` and `getResearchCost`/`getResearchNexiumCost`/`getResearchDuration` for every race. Costs inside a tooltip button are plain text (`Cost`/`Amount` with `textOnly`), so the button holds no nested short/exact toggle; the shipyard cost tooltip uses the same.
- Help topic “FAQ” (`faq`, client) in the “Getting started” group: 11 questions taken from player feedback (noticing attacks, defending, few quadrants after a clear win, repelled missions without own spies, whether theft pays, race bonuses vs. race ships, fleet movements, dismissing ships, the shared market, queue order, late-joiner compensation). Numbers come from `helpValues`; each answer links to its topic (`FAQ_TOPICS` in `Help.tsx`, a `Record` so every question needs one). Questions and answers are searchable; the topic has no “All details” block.
- Help topic “First steps” (`firstSteps`, client), first in “Getting started”: a checklist of six steps (found the empire, spaceports and titanium mines, annex quadrants, docks and combat ships, first research, use newbie protection), each linking to its topic, plus links to the tutorial missions, the command center, the start screen (without a game) and the gameplay guide. In a game the steps are ticked off by the new pure function `getFirstSteps(empire)` in game-core (`FIRST_STEPS` in `constants/missions.ts`): a step is done when its tutorial missions are completed or their goals are currently met; unit tests in `missions.test.ts`.
- Help topic “Glossary” (`glossary`, client) after the FAQ: 20 game terms (tick, quadrant, ship capacity, size corridor, size protection, attack status, right of revenge, spy attack/defense, power, newbie protection, late joiner, Nexium, queue, cooldown, spy action, report level, special ship, home sector, score) with the wording of the views, sorted alphabetically per language, each linking to its topic (`GLOSSARY_TOPICS`, a `Record`), searchable.
- News entries can compare changed game values (client): `NewsItem` takes optional `values` (`label`, `before`, `after`, helper `value()` in `i18n/newsItems.ts`), shown below the text as a compact list “label · ~~before~~ → after” (screen readers hear “before …, now …”); on narrow screens the value wraps below its label. Meant for two or more values per item; `news.test.ts` checks both languages have the same values, at least two per item, unique labels and a real difference. Converted the entries with several old/new values: special ships (0.89.0), AI quadrant buying, Settlement Logistics, both construction hall changes, Hyperdrive/Colonial Administration, the 0.65.0 mission rewards and in 0.72.0 the rescaled bulwark/mission values and the dock cost example.
- Measured with `npm run simulate` (6 seeds × 600 ticks, compared with points², points¹ and quadrants¹): among AI empires the quadrant and point ratios are nearly equal (≈ 1.4), so conquest per win (8.8 → 9.0), final AI sizes and attacks on players stay within noise; exponent 1 was rejected because it would halve small empires' ship protection.
- Faster start (client): all views except the start screen, the command center and the account view are loaded as separate chunks on first open (`lazyView` in `App.tsx`, `Suspense` around the active view and the info pages). The entry chunk shrinks from 481 kB to 146 kB; with the shared chunk the JavaScript loaded at start drops from about 699 kB to 524 kB (≈ 200 → 160 kB gzip). Analysis of the old entry chunk: about 40 % game-core, 28 % views (admin and combat calculator alone ≈ 8 %). The service worker still precaches every chunk, so the app keeps working offline. If a chunk of an older version is missing after a deploy (no service worker), `vite:preloadError` reloads the page, at most once per minute.

### Fixed
- Service worker build plugin: an absolute `build.outDir` (e.g. `vite build --outDir C:/…`) is resolved instead of being appended to the project root, which made `closeBundle` fail.
- Value tooltips (`ValueTip`): a pinned tooltip now also closes on a tap or click outside; Safari does not focus tapped buttons, so on iPhone it stayed open and the next one stacked on top. The popup is rendered into `document.body`, so it no longer inherits the reduced opacity of locked table rows (research tier 3 looked transparent).
- News tab: the “New”, “Changed” and “Fixed” labels have their own theme colors (`news-added`, `news-changed`, `news-fixed`) instead of reusing good/accent/warn, which looked almost the same in Terminal Green (New/Changed) and in Imperial, Amber, High Contrast and Sand (Changed/Fixed). A unit test checks that the three hues differ clearly and meet contrast in every theme.

## [0.89.0] - 2026-12-12

Phases 103 to 115: combat calculator with special ship abilities (client), final ranking with hall of fame (server and protocol 45), small gaps in calculator, right of revenge and season race summary, clickable ranking map, security headers with a Content-Security-Policy (deployment and client build), loading older chat messages (server and protocol 45), fixed WebKit taps on the ranking map, combat reports that reveal less, cancelling running orders, password reset in the admin area and deleting an account without an empire, a limit for before-restore backups, AI refineries planned by Nexium demand, and higher caps for four special ships; save format unchanged. 0.88.2 was not tagged, so phase 103 is part of this version.

### Security
- Content-Security-Policy for the web client (phase 107). GitHub Pages cannot send headers, so the build puts it into `index.html` as a `<meta>` tag right after `<meta charset>`: scripts, styles, fonts, the service worker and the manifest only from the own origin, images also as `data:` and `blob:`, connections only to the own origin and the game server origin from `VITE_GAME_SERVER_URL` (any `ws:`/`wss:` only with `VITE_SERVER_SELECTION`, which the tests use), no plugins, no `<base>`, no form targets; plus `<meta name="referrer" content="no-referrer">`. Injected script from an XSS could no longer send the login token to a foreign server. Not in the dev server (Vite needs inline scripts there).
- Caddy (`deploy/setup-server.sh`) sends security headers for the game server: HSTS, `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy: no-referrer`, `Cross-Origin-Resource-Policy: same-origin`, a restrictive `Permissions-Policy` and `Content-Security-Policy: default-src 'none'; frame-ancestors 'none'` (it serves no page, only the WebSocket and `/health`); the `Server` header is removed. Server deployments do not touch the Caddyfile: run `setup-server.sh` again as root once.

### Added
- `npm run simulate -- --special 1` (phase 115, `apps/server/src/simulateSpecial.ts`): runs every seed twice, with working special ship abilities and with abilities that do nothing at the same cost, and forces Special Projects early for all races. Prints quadrants and score per race for both variants, how many special ships join attacks, and what each ability achieved (ships recovered or assimilated, loot, facilities burned, command bonus, travel time, drilled resources, brood, intercepted spy missions). Worth it from about `--ticks 1500`.
- Cancel running orders (phase 111): every running facility, ship order, quadrant purchase and research has a "Cancel" button with a confirmation in "Under construction" (quadrants, shipyard, research). Ships refund like dismissing (`SHIP_DISMISS_REFUND_SHARE` of the base price, never a profit); facilities, quadrant purchases and research refund nothing, like demolishing. New action `CANCEL_RUNNING { order, index }` (the order must still match exactly at that index, else `RUNNING_ORDER_NOT_FOUND`), event `RUNNING_CANCELLED`; game-core `running.ts`. Running research could not be cancelled before.
- Admin area → Server: "Reset password" (phase 112). The server sets a random temporary password, ends all sessions of the account and disconnects its open connections (the command line could not reach the running server). Only the requesting admin sees the password; the server log names account and admin. Protocol (still 45): `ADMIN_RESET_PASSWORD { requestId, username }` → `ADMIN_PASSWORD_RESET { requestId, username, password }` (both `null` for an unknown account).
- An account without an empire can delete itself on the "Found empire" screen (phase 112); the server already allowed it.
- `BACKUP_KEEP_BEFORE_RESTORE` (default 5, phase 113): after each restore only the newest `…-before-restore` sets are kept; the set just restored is never deleted. Before, these sets were never removed.
- Hall of fame: for every ended season the winner (rank 1 of the final ranking, AI empires included; several on a tie) and the complete final ranking (rank, empire with emblem and AI tag, race, quadrants, points), collapsed in a `<details>` element. Shown on the start page below the season overview and in the game in the ranking tab (online only, `OnlineHallOfFame`, fetched over a short own connection like the start page).
- Ranking tab: after the season has ended the frozen ranking is titled "Final season ranking" with a note.
- Protocol 45: `PublicSeason.standings: PublicStanding[]` in `SEASONS_INFO` (empty while a season runs). `PublicStanding` carries only rank, points, name, race, emblem, AI flag and quadrants, no empire or account ids. The server fills it from the archive for past seasons and from the game state for the current season once it has ended.
- game-core: `getSeasonWinners()` and `SEASON_WINNER_RANK` in `ranking.ts`.
- Combat calculator: the expected outcome lists what the special ships of the winning side do after the battle, with the same formulas as the real battle: ships recovered by salvage carriers (own or the enemy's), ships assimilated by assimilators (limited by free ship capacity), loot of hoard raiders from the enemy's unprotected stockpile in the loaded report ("unknown" without a report), and facilities burned down by cinder bombers (largest stock first, "none" if the target has less than `EMBER_BOMBER_MIN_SCORE_RATIO` of your points).
- game-core: `getBattleAftermath()` (shared by `resolveBattle` and `simulateCombat`), `CombatSimulation.aftermath`, `getCalculatorShipTypes()`; `simulateCombat` options `attackerFreeCapacity` and `defenderResources`.
- Notice when a right of revenge is about to expire (phase 105): above the open tab, as soon as a right of revenge has at most `REVENGE_WARNING_TICKS` (12) ticks left, with remaining time, an "Attack" button that opens the attack form and "Hide" (remembered per right of revenge in `localStorage`). game-core: `getExpiringRevenge()` in `protection.ts`. Client only, no new event in the save.
- Season race summary (phase 105): average research points per race (`SeasonRaceSummary.avgResearchPoints`, new field, still protocol 45 since 0.89.0 is unreleased), in `season races` and in the admin area "Seasons".
- Ranking map clickable (phase 106): every tile of another empire is a link to `#galaxy/empire-<id>`, which highlights the empire's row in the galaxy (reachable or blocked targets) and scrolls it into view; from there spy or attack as usual. The own tile stays a plain tile. On touch devices the first tap shows the tooltip with a hint, a second tap on the same tile opens the galaxy; keyboard (Tab, Enter) opens right away. The map is now `role="group"` instead of `img`, so the tile links are reachable for screen readers. Client only.
- Chat: "Load older messages" above the log of every conversation (general, alliance, room, direct messages) loads the previous `CHAT_OLDER_PAGE_SIZE` (50) messages from the server, keeping the reading position; at the beginning it shows "Beginning of the conversation" (phase 108). Protocol (still 45, 0.89.0 is unreleased): `CHAT_OLDER { requestId, channel, beforeId }` → `CHAT_OLDER_PAGE { requestId, channel, messages, nextBeforeId }`. The server checks that the player sees the channel and leaves out blocked empires; `nextBeforeId` is the smallest id read (also when that message is blocked) or `null`, so paging works across blocked messages. Loaded messages stay when new ones arrive, up to `CHAT_CLIENT_MAX` (1,000) per conversation.

### Changed
- Higher caps for four special ships (phase 115, `constants/ships.ts`), after a simulation showed they hit their caps with only a few ships: salvage carrier recovers at most 30 % of the own losses (was 15 %, still only after a victory), assimilator at most 20 % of the destroyed enemy ships (was 5 %, full from 8 assimilators), cinder bomber at most 20 facilities per battle (was 6), interceptor net at most 30 % (was 20 %).
- Combat reports reveal less (phase 110): after a cloaked attack the defender sees the attacker's losses only as a total (`attackerLossesTotal`), without ship types, and no longer the attacker's recycling, salvage, recovery or assimilation. The attacker no longer sees how many ships underground hangars saved (`defenderSheltered` only in the defender's report). Applies to stored reports too (`toViewEvent`); the admin log stays complete.
- The message after deleting an account no longer assumes an empire.
- Combat calculator: the own fleet also offers the salvage carrier (no attack of its own, but its ability works after a won battle).
- Combat calculator (phase 105): ships or research that a report did not reveal are marked as unknown (note at the input, defense marked as a lower bound) instead of silently counting as 0. Entering a value yourself removes the mark.

### Fixed
- `npm run docs` failed since phase 99 (texts are loaded on demand); `build/updateDocs.ts` registers both languages first, like the test setup.
- AI (phase 114): AI empires built refineries at a fixed share of their quadrants (4–6 %), regardless of Nexium demand. Each refinery uses 50 titanium and 200 credits per tick, so after Nexium synthesis the AI lacked titanium for its fleet and stopped growing (simulation over 1,500 ticks: Korund 4,500 → 1,300 quadrants; Lumen ended with 589). New refineries are now only planned below `AI_REFINERY_BUILD_BELOW` × the Nexium target and only enough to cover the shortfall within `AI_REFINERY_DEFICIT_TICKS`; the AI also pauses its refineries (as players can since 0.85.0) while its Nexium stock covers the target and restarts them below half of it. In the same simulation all races grow larger (e.g. Lumen 589 → 7,417, Nyxari 981 → 3,650, Umbrite 1,938 → 3,883 quadrants); the first 600 ticks are almost unchanged.
- Combat calculator (phase 105): pasted text of a basic recon report with "not revealed" was read as "no ships"; `parseReportText` now recognises it (`unrevealed`).
- `getShipCapacity`/`getDockShipCapacity` accept a combat profile (only race, quadrants, research and facilities are needed).

## [0.88.1] - 2026-12-12

Client only (phase 102): the abilities of the special ships are shown outside the shipyard as well. Protocol and save format unchanged.

### Added
- Race selection (local and online): every race card lists its special ship with its ability ("Special ship Guiding Star: …", `li.special-ship`).
- Game guide, "Races and their ships": a line with the special ship and its ability above each race's ship table (`.race-special`), included in the help search. The help text on special ships already promised this.

### Changed
- Research table: the effect of Special Projects names the special ship of the player's own race with its ability instead of the generic text.
- New helper `raceSpecialShip(i18n, race)` in `game/text.ts` (name and ability via `abilityText`), used by the three views; texts `raceGuide.specialShipLine` and `raceGuide.unlocksSpecialShip` in German and English.

## [0.88.0] - 2026-12-12

Open points of phase 92, the split of large views (phase 94), test stability (phase 95), compressed backups (phase 96), deleting the report archive at season end (phase 97), WebP screenshots (phase 98) loading only the active language (phase 99), server settings in the admin area (phase 100) and the split of large source and test files (phase 101). First prepared as the client patch 0.87.1 (never tagged); phase 96 changes the server, so the open version becomes a minor version. Protocol version 44 (phase 100); save format unchanged (25, the new optional field `tickChanged` is read by older code as absent).

### Added
- Admin area "Server" (`#admin/server`, phase 100): admins change the tick length, maximum players, minimum AI empires per race, chat limits (history, rooms per player, reports per hour), retention of chat and attack log, backup interval and kept backups and the season archive sample interval while the server runs. The environment variable stays the default; changes are stored as overrides in `SETTINGS_FILE` (default `settings.json` next to `DATA_FILE`), survive restarts, can be reset to the default and are listed with admin, old and new value in a history (last 100) and in the server log. Ranges are `SETTING_RANGES` in `config.ts`, the same as at startup. Port, host, TLS, files, seed, security limits, allowed origins and `ADMIN_ACCOUNTS` stay environment-only.
- Protocol: `ADMIN_SETTINGS_QUERY`, `ADMIN_SETTING_SET` (answer `ADMIN_RESULT`, then `ADMIN_SETTINGS` to all admins) and `TICK_TIMING` (new tick length and time to the next tick for all clients). A new tick length applies at once: the next tick comes the new length after the last one.
- Season archive: `tick_changed` (seasons.db schema 5) marks seasons whose tick length was changed while running; admin season views and the public season overview show the last tick length as "(changed)". `npm run season` and `npm run backup` read the stored overrides (read-only).
- Backups include `settings.json` (server and `npm run backup`). `npm run backup -- restore` keeps the current settings unless `--with-settings` is given, so an old set does not silently undo them; the file in the set is checked before anything is replaced.
- Command center: line "of which Deep Drillers" under the resources with the titanium and Nexium the Deep Drillers at home produce per tick (`getShipProduction`, `overview.shipProduction`).

### Changed
- Server backups are stored gzip-compressed, one file per database or save (`game.json.gz`, `accounts.db.gz` …), about a seventh of the previous size (on the live server roughly 1.8 GB → 250 MB for 48 sets). Files are compressed in 16 MiB parts (`gzipFile` in `backup.ts`), each a gzip member, so memory stays bounded; `gunzip`/`zcat` read them as one file. The log and `npm run backup` show the packed and the raw size (phase 96).
- `npm run season -- end` deletes the players' report archive of the ended season from `HOSTILITY_FILE` (table `reports`) and compacts the database; the attack log for admins, chat and the season archive stay (phase 97). Until now reports of ended seasons were kept forever, although no view can open them. `--keep-reports` keeps them; `npm run season -- drop-reports [matchId]` deletes them later for seasons that are already ended (default: all ended), only while the server is stopped.
- `npm run backup -- restore` unpacks every file next to its target and checks it before anything is replaced; sets from before 0.88.0 (uncompressed) can still be listed and restored, `list` marks them `[ungepackt]`.
- Documentation screenshots (`docs/screenshots/de|en`, README, game guide) are stored as WebP instead of PNG: 8.2 MB → 2.7 MB for the 26 images, so the repository grows more slowly with every new set (phase 98). `npm run screenshots` writes WebP directly (Playwright takes a PNG, the browser re-encodes it via canvas at quality 0.85, no new dependency); the in-game guide serves `.webp` (`SCREENSHOT_EXT` in `build/gameplayDocs.ts`), and a unit test rejects other image formats in `docs/screenshots`. Git history is unchanged.
- Web client loads only the active language (phase 99): `de` and `en` are separate bundles loaded on demand (`loadMessages`, `loadMessagesWithFallback` in `i18n/i18n.ts`); `main.tsx` loads the chosen language before the first render and falls back to the other language if that fails. Switching the language loads the new one and keeps showing the old one until it is there (`useLanguageI18n`). The news entries moved from `news.entries` to their own files `i18n/de|en/newsEntries.ts` (type `NewsEntries`) and load only when the News tab opens, with a loading hint and a retry button on errors. The combat calculator loads all languages before it parses pasted report text. The fixed `i18n` chunk group is gone; the first load drops from about 226 kB to 155 kB gzip for scripts besides `vendor` (main 119 kB + German 37 kB, before: main 117 kB + both languages 108 kB). Unit tests register both languages in `test/setup.ts`.
- Code: the Reports, Admin, Chat and Combat Calculator views and the admin season area are split into smaller components under `views/reports/`, `views/admin/` (`views/admin/seasons/`), `views/chat/` and `views/calculator/` (phase 94); behavior is unchanged.
- Tests (phase 95): the mobile admin "Attacks & Espionage" E2E test triggers the spies' arrival itself and checks the log entry instead of the fleet in flight, because the parallel admin seasons test ticks the shared admin test server (the test was flaky). The AI long-run market simulation in `aiMarket.test.ts` runs 800 ticks locally and the full 3,000 only in CI (`longSimulations`), so a local `npm test` takes about 19 instead of 24 seconds.
- Code (phase 101, no behaviour change): `packages/game-core/src/constants.ts` re-exports topic files under `constants/` (general, races, buildings, ships, research, ids, combat-spy, missions, market, rules, ai, ai-profiles, limits); `game.spec.ts`, `mobile.spec.ts` and the server's `server.test.ts` are split by view or topic into `apps/web/e2e/game/`, `apps/web/e2e/mobile/` and `apps/server/test/server/`. Imports, exports, test titles and counts are unchanged; Playwright matches the `e2e/mobile/` folder for the phone projects.

### Fixed
- Shipyard: the dismiss prompt names the Nexium refund (`shipyard.dismissConfirm` gains an optional Nexium value), and the cost tooltip shows Nexium; `getShipStatsBreakdown` now reports `cost.base.nexium` from `costNexium` instead of 0.
- Status bar and command center show the Nexium row also when only Deep Drillers produce Nexium.

## [0.87.0] - 2026-12-12

Phase 93: special ships, part 2 (the remaining five races, part 3 of the concept in `planning/concept-new-resource-special-ships.md` with adjusted values). Protocol version 43; save format unchanged (25).

### Added
- Five more special ships (2,000 credits + 500 titanium + 300 Nexium, 40 ticks, capacity 5, limit as before): `terranSalvageCarrier` (0/30), `drakonidHoardRaider` (20/20), `collectiveAssimilator` (20/20), `pyrarchEmberBomber` (30/10), `umbriteInterceptorNet` (spy 0/20).
- New `ShipAbility` kinds and constants: `salvage` (`SALVAGE_CARRIER_*`), `plunder` (`HOARD_RAIDER_*`), `assimilate` (`ASSIMILATOR_*`), `scorch` (`EMBER_BOMBER_*`), `interceptSpy` (`INTERCEPTOR_NET_*`); helpers `getRecoveredShips`, `getAssimilatedShips`, `getPlunder`, `getScorchCount`, `burnBuildings`, `getInterceptChance`.
- Salvage Carrier: after a won battle the surviving carriers of the winner bring back up to 5 destroyed own combat ships each, at most 15 % of the losses; attackers get them with the returning fleet, defenders at home immediately (`CombatReport.attackerRecovered`/`defenderRecovered`).
- Hoard Raider: a won attack loots 15 % of the defender's unprotected stock; credits and titanium within 10,000 credit value cargo per surviving raider (titanium at `MARKET_BASE_PRICE`), Nexium uncapped (`CombatReport.plundered`).
- Assimilator: after a won battle 2.5 % per surviving Assimilator (at most 5 %) of the destroyed regular enemy ships become Blast Drones, up to free capacity (`attackerAssimilated`/`defenderAssimilated`).
- Cinder Bomber: a won attack destroys 2 facilities per surviving bomber (largest stock first), at most 6 per battle, no effect on targets below 50 % of the attacker's ranking score (`CombatReport.buildingsBurned`).
- Interceptor Net: each net at home gives a 3 % chance (at most 20 %) to intercept an enemy spy mission before it is carried out; it counts as failed (losses, stats and reports as usual) and both sides learn it (`SpyReport.intercepted`, `SPY_INCIDENT.intercepted`). The extra roll only happens when the target has nets.
- AI sends all special ships with a fleet ability (also the Salvage Carrier without attack) on attacks; the Interceptor Net stays home.
- Web: battle report rows for recovered, assimilated, plundered and burned, spy report rows for interceptions; shipyard, race guide, help and `docs/gameplay*.md` cover all ten ships.

### Changed
- Special Projects is open to every race; the shipyard no longer shows planned special ships (`raceGuide.plannedSpecial` removed).
- `PROTOCOL_VERSION` 43.

### Fixed
- Server: the season ends only once the announced time has really passed; `setTimeout` could fire about 1 ms early, so `endedAt` could lie before `endsAt` (flaky server test in the v0.86.0 deploy).

## [0.86.0] - 2026-12-12

Phase 92: special ships, part 1 (part 2 of the concept in `planning/concept-new-resource-special-ships.md`). Protocol version 42, save format version 25.

### Added
- Research **Special Projects** (`specialProjects`): tier 3, single level, requires Nexium Synthesis 2, takes a tier 3 slot. Races without a special ship yet (terran, drakonid, collective, pyrarch, umbrite) cannot start it (`RESEARCH_NOT_FOR_RACE`, `isResearchForRace`).
- Five **special ships**, one per race: `nyxariShadowCourier` (spy 20/0), `korundDeepDriller` (0/30), `lumenGuidingStar` (20/20), `sylphJumpCorvette` (20/20), `chitariNestShip` (0/30). Cost 2,000 credits + 500 titanium + 300 Nexium (race cost modifiers apply), 40 ticks base build time, 5 capacity each.
- `ShipDef` gains `costNexium`, `capacity` and an optional `ability` (`ShipAbility`: `bunkerBypass`, `homeProduction`, `fleetCommand`, `jumpDrive`, `nest`); all values in `constants.ts` (`SPECIAL_SHIP_*`, `SHADOW_COURIER_*`, `DEEP_DRILLER_*`, `GUIDING_STAR_*`, `JUMP_CORVETTE_*`, `NEST_SHIP_*`).
- New module `specialShips.ts`: `isSpecialShip`, `getSpecialShipType`, `getCapacityUse`, `getSpecialShipLimit`, `countSpecialShips`, `getCommandBonus`, `getJumpTravelFactor`, `getShipProduction`, `getNestBrood`, `getBunkerBypass`.
- Abilities: Shadow Courier among the spies of a theft lets it ignore 50 % of the resource bunker protection (`getExposedResources(empire, bunkerBypass)`, `SpyReport.bunkerBypass`); Deep Driller produces 20 titanium and 1 Nexium per tick at home; Guiding Star adds +2 % attack and defense per star, at most one per started 100 ships (`PowerBreakdown.parts.command`); Jump Corvette halves fleet travel time if there is at least one per started 250 ships (outbound, recall and return); Nest Ship breeds 1 Chitari Carapace Drone every 10 ticks (`tick % 10`) up to free capacity.
- `BUILD_SHIPS` checks the research (`SHIP_LOCKED`) and the limit of one special ship per full 50 quadrants, at least one, counting home, fleets and queue (`SPECIAL_SHIP_LIMIT`). Above the limit after losing quadrants, existing ships stay. Capacity checks weigh ships by `capacity`.
- AI: Special Projects inserted before the first tier 3 step of every race profile that has a special ship, Nexium target includes the ship's cost, `aiBuildSpecialShips` builds one per turn within the limit, Guiding Stars and Jump Corvettes join attack fleets, Shadow Couriers join thefts.
- Web: "Special ship" panel in the shipyard (ability, limit, lock note, or the planned ship of the race), Nexium column and special ship line in the race guide and `docs/gameplay*.md`, Guiding Star share in the battle power breakdown, bunker bypass row in the spy report, help topic "Special ships".

### Changed
- Save format version 25: migration 24 → 25 adds `research.specialProjects` (0).
- `PROTOCOL_VERSION` 42.
- Ship brood of the Tech Collective never produces special ships, and the weak-ship swap and spy ship choice of the AI skip them.

### Fixed
- The spy report and the defender's theft notice now show stolen Nexium.

## [0.85.0] - 2026-12-12

Phase 89 (new resource Nexium), phase 90 (seasons with an announced end, backlog A "Seasons", minimal form) and phase 91 (alliances, minimal scope with an alliance chat channel). Protocol version 41 covers all three.

### Added
- New resource **Nexium** (phase 89, part 1 of the concept in `planning/concept-new-resource-special-ships.md`): `Resources.nexium`, start stock 0.
- Facility `refinery` (6,000 credits, standard build time) with the new `BuildingDef.requiresResearch`; it can only be built after the new tier-2 research `nexiumSynthesis` (max level 10, requires Deep Drilling 3, +5 % Nexium yield per level). `BUILD` fails with `BUILDING_LOCKED` before that (`isBuildingUnlocked`).
- Each refinery converts 50 titanium + 200 credits into 6 Nexium per tick, after production (`getRefineryRun`, `getRefineryCapacity`). If an input runs short, the conversion runs partially by the scarcer input (inputs rounded up, yield rounded down).
- Race factor `nexiumProduction` in `RaceModifiers`: Lumen +50 %, Korund +25 %, Drakonid and Pyrarch −25 % (shown as drawbacks in the race selection).
- New action `SET_REFINERIES_PAUSED { paused }` (`Empire.refineriesPaused`, invalid values fail with `INVALID_FLAG`). Refinery panel in "Quadrants" with the next tick's conversion and a pause switch.
- Tier-3 research from level 6 also costs Nexium: 500 × (target level − 5), with the race research cost factor (`getResearchNexiumCost`, `INSUFFICIENT_NEXIUM`).
- Second market for Nexium: `GameState.markets` and `PlayerView.markets` are now `Record<TradeGood, …>` with `TradeGood = 'titanium' | 'nexium'`. The Nexium market starts at 100 credits (`MARKET_START_PRICE`), minimum order 4 (`MARKET_MIN_ORDER` per good), same fee, band and lifetime. `PLACE_ORDER`, `CANCEL_ORDER` and `SYSTEM_TRADE` carry `good` (`UNKNOWN_TRADE_GOOD`). The market view has a good selector.
- Resource bunker protects 60 Nexium each; theft takes Nexium too, at most 10 per spy; recon from level "extended" shows the Nexium stock (`IntelResources.nexium` optional, calculator code field `nx=`).
- AI: researches Nexium Synthesis before its first Nexium-costing tier-3 step, builds refineries by race mix, buys missing research Nexium from the book or the system trader and sells surplus (`aiTradeNexium`).
- `getResourcesAfterProduction` and `getResourceDeltaPerTick`: status bar and command centre show the net change per tick (with sign) and a Nexium entry once the empire has Nexium or a refinery.
- Admin: Nexium field (`ADMIN_SET_EMPIRE`). Help topic "Nexium".
- Admin view "Seasons": new panel "End of the season" to announce, move or cancel the end of the current season (local date and time). The server accepts only times in the future and at most `SEASON_END_MAX_DAYS` (366) days ahead, logs every change and tells all connected players.
- In the online game, a notice above the open tab shows the announced end with the remaining time and a link to the ranking; after the end it says that the world is frozen. The status bar shows "Season over" instead of the next tick.
- At the announced time the server stops the ticks (the timer fires at the end, not at the next tick), marks the season as ended, saves and archives it as ended (ranking, history, raw save) and sends `SEASON_UPDATE` to everyone. Afterwards player actions, admin changes and new empires are refused with `SEASON_ENDED`; players can still log in and see ranking, reports and chat. The next season is started by the operator as before (`npm run season -- end`, then restart); `season end` keeps the server's end time as the archived end. After a restart an ended world stays frozen (no AI added).
- Protocol version 40 → 41: `ADMIN_SEASON_SCHEDULE { requestId, endsAt | null }` (admin, answer `ADMIN_RESULT`), `SEASON_UPDATE { season }`, `season: SeasonSchedule` (`endsAt`, `endedAt`) in `WELCOME`, error code `SEASON_ENDED`. `parseServerMessage` now checks against a typed record of all server message types.
- Save format: optional `endsAt` and `endedAt` in the room snapshot.
- Alliances of human players (`packages/game-core/src/alliances.ts`): found (name 3–30 characters, tag 2–5 letters or digits, both unique ignoring case), invite and withdraw an invitation, accept or decline, leave, remove a member. Roles: founder (invites, withdraws, removes) and member. Up to `ALLIANCE_MAX_MEMBERS` (5) members; open invitations count towards the limit. When the founder leaves, the longest-standing member takes over; when the last member leaves, the alliance is dissolved. AI empires are never in an alliance; an empire taken over by the AI (account deleted) leaves its alliance and all invitations.
- Protection rule: attacks, espionage and sabotage against members of the own alliance are invalid (`TARGET_ALLIED`, checked in `protection.ts` for the full state and the player view). A fleet or spy mission that was launched before the two empires became allies turns back on arrival without combat.
- New actions `ALLIANCE_FOUND`, `ALLIANCE_INVITE`, `ALLIANCE_CANCEL_INVITE`, `ALLIANCE_ACCEPT`, `ALLIANCE_DECLINE`, `ALLIANCE_LEAVE`, `ALLIANCE_KICK` with their rejection reasons, and the event `ALLIANCE` (founded, invited, joined, declined, left, kicked, dissolved, new founder) for the empires concerned.
- Player view: `alliances` (all alliances; invitations only in full for the own alliance, otherwise only the one addressed to the viewer) and `allianceId` on public empires.
- Chat: alliance channel `alliance:<id>`, visible to the members according to the game state. Joining an alliance sends its history; a member who leaves no longer sees it (the client hides messages of former alliances). Reports include the alliance channel as context.
- Web: new tab "Alliance" in the "Community" group (online only): invitations with accept/decline, founding form, member table with roles and removal (founder), invite form and open invitations, leave with confirmation, link to the alliance chat, and a list of all alliances with member count and summed score. Alliance tags next to empire names in the ranking and the galaxy; allies are listed as unreachable with the reason "in your alliance". Alliance tab in the chat directly after "General".

### Changed
- Market amount fields renamed from `titanium` to `amount` (`MarketHistory`, `current`, `pendingFills`, `OrderPlan`, `MarketBookLevel`); the events `MARKET_TRADE`, `SYSTEM_TRADE` and `MARKET_FILL` carry `good` and `amount`, `MARKET_EXPIRED`/`MARKET_CANCELLED` carry `good`.
- Save format: `STATE_VERSION` 24. The migration from 23 moves `market` to `markets.titanium`, adds an empty Nexium market, Nexium 0, refineries 0, Nexium Synthesis 0 and migrates the market events. Protocol version 41.
- AI building mixes include the refinery (shares rebalanced to sum to 1). Price chart minimum span scales with the price.
- `SEASON_END_AT` is now only a preset: it applies at start if the game has no announced end yet, is not ended and the time is in the future (so it does not carry over to the next season once it has passed).
- The public season overview takes the planned end from the game and shows "ended on …" for a current season that has ended.
- `/health` stays "ok" after the season end although no ticks run.
- Save format: `alliances` and `nextAllianceId` are optional in the game state, so older saves load unchanged (no migration needed for them).

## [0.84.1] - 2026-12-12

### Changed
- Galaxy (reachable and unreachable targets) and ranking: the empire name of an empire with a yellow or red siege status uses the same colour as its shield badge (classes `siege-yellow`/`siege-red` via the new helper `siegeNameClass` in `SiegeBadge.tsx`); white stays uncoloured.

## [0.84.0] - 2026-12-12

Phase 88: public season overview on the start page.

### Added
- Start page, "Online": section "Season overview" (`SeasonOverview`) with the server's current season (players, empires incl. AI, tick, tick length, start, planned end) and up to `PUBLIC_PAST_SEASONS` (10) finished seasons from the archive (start, end, players, empires, tick length), newest first. Shown before logging in; single player makes no request. Tables use `data-label` for the card view on narrow screens.
- Protocol version 39 → 40: `SEASONS_INFO_QUERY { requestId }` → `SEASONS_INFO { requestId, current, past }` with the new type `PublicSeason` (`startedAt`, `endedAt`, `plannedEndAt`, `tick`, `tickSeconds`, `humans`, `empires`; no match id, no names). Allowed without authentication or joining (dispatch table entry without `needs`); origin check, connection and message limits apply as for every connection. The web client asks over a short connection of its own (`fetchSeasonsInfo`, like `sendFeedbackOnce`) and closes it after the answer.
- Server configuration `SEASON_END_AT` (ISO time such as `2027-03-01T18:00:00+01:00`; empty = none): planned end of the current season, display only – the season does not end automatically.
- Save format: `startedAt` in the room snapshot (start of the match). Save files without it get an estimate on first load (now − tick × `TICK_SECONDS`), which is saved right away. Season archive: schema migration 4 adds `seasons.started_at`; archives without it estimate the start from end (or archive time) − tick × tick length.

## [0.83.0] - 2026-12-12

Phase 87: server code simplified without changing behaviour (backlog E, items 2 and 3).

### Changed
- Server: new base class `SqliteStore` (`apps/server/src/sqlite.ts`) for the five SQLite stores (`AccountStore`, `ChatStore`, `FeedbackStore`, `HostilityStore`, `SeasonStore`). `openDatabase(file, { foreignKeys })` creates the folder and enables WAL (not for `:memory:`); the constructor runs the schema migrations from a `MIGRATIONS` list (entry `i` lifts `user_version` from `i` to `i + 1`, each in its own transaction) and rejects newer databases with the same messages as before; `transaction()` and `close()` are shared. `HostilityStore` no longer writes `BEGIN`/`COMMIT`/`ROLLBACK` by hand. Schema versions are unchanged (accounts 1, chat 2, feedback 1, hostility 2, seasons 3).
- Server: client messages are dispatched through a table (`apps/server/src/handlers/index.ts`) instead of an `if/else` chain. Each entry declares `needs: 'joined' | 'admin'`; the dispatcher answers `NOT_JOINED` / `NOT_ADMIN` in one place (previously 22 copies). The type `HandlerTable<ClientMessage['type']>` enforces one handler per protocol message type. A rejected admin request is now logged for every admin message type (`Admin-Anfrage abgelehnt (kein Admin): <type> von <empire> (<ip>)`), not only for `ADMIN_ACTION`.
- Server: `startGameServer` shrinks from ~960 to ~370 lines (HTTP, upgrade checks, tick timer, connection lifecycle). The handlers live in `handlers/{account,game,chat,feedback,admin,seasons,reports}.ts` and share a `ServerContext` (`handlers/context.ts`, built by `handlers/createContext.ts`) with the room, stores, limits and the send/broadcast helpers; new `broadcastState(except?)` replaces the repeated "state update + admin overview" pair.
- Web: `useOnlineGame` sends every request through one `sendRequest(make, needs)` (`joined` or `session`) instead of eight copies that counted the request id by hand (`sendChatRequest`, `sendAccount`, `sendAdminRequest`, `queryHostile`, `queryReports`, `queryEmpire`, `sendAdmin`, `dispatch`, feedback).
- Web: new hook `useRequest(send, last, onResult?)` (`game/useRequest.ts`) matches answers to the own latest request (`run`, `pending`, `result`, `current`, `reset`); used by the account view, the admin empire editor and details, and the admin season overview and detail. The report archive keeps its own paging state.
- Protocol version (39) and save format are unchanged; the admin label from 0.82.0 (`adminEmpires`) moved into the shared context (`ServerContext.adminEmpires`, used by `broadcastState`, the tick and `WELCOME`).

## [0.82.0] - 2026-12-12

Phase 86: admin label next to the empire name.

### Added
- Empires whose account is an admin (`ADMIN_ACCOUNTS`, or every account with `allAdmins`) carry an "Admin" label (`.tag.admin-tag`, tooltip) next to their name in the ranking, the galaxy (reachable and unreachable targets) and the chat. New component `AdminTag`, texts `common.adminTag`/`adminTagTitle`. Empires without an account (AI, token-only) never get the label; single player has none.

### Changed
- Protocol version 38 → 39: `WELCOME`, `TICK_UPDATE` and `STATE_UPDATE` carry `adminEmpires: EmpireId[]`. The server computes it from the room's account → empire mapping (new `GameRoom.accountEmpires()`) and the account names; it is server configuration, not part of `GameState`/`PlayerView`. All `STATE_UPDATE` broadcasts go through the new `broadcastState()`, so other players learn about a joining admin right away. The web client keeps the list in the online state and exposes it as `OnlineInfo.adminEmpires`.

## [0.81.1] - 2026-12-12

### Changed
- Galaxy (reachable and unreachable targets) and ranking: the "Quadrants" column now comes before "Score" (ranking: rank, empire, race, quadrants, score, behind, status).
- Siege status: the separate "Siege status" column (ranking since 0.80.1) is gone. `SiegeBadge` now shows the `defense` shield icon and the share of quadrants and ships still lost in a further defeat (`SIEGE_LOSS_FACTOR`: 50 % yellow, 25 % red) instead of the words white/yellow/red; the colour stays as a hint, the tooltip is unchanged. In the galaxy and the ranking it sits next to the empire name and only for yellow and red (new prop `labelled`: invisible name "Siege status" for screen readers). The own status reads e.g. "Your siege status: [shield] 50 % back to 100 % from tick N" (`ownSiegeUntil` takes the full percentage). Siege note and ranking note explain the shield. Battle reports, combat calculator and admin details keep the colour names.
- E2E: ranking score cells are located by `data-label` instead of the column index.

## [0.81.0] - 2026-12-12

Phase 85: research counts towards the score; ship brood shown in the shipyard (phase 84 follow-up).

### Added
- Shipyard (Tech Collective only): column "Brood/tick" in the combat and spy ship tables with the expected ships per tick for each type, and a note below the combat ships with the total per tick (quadrants × 3 %), plus "the brood pauses" when the ship capacity is full. New `getShipBroodRate` in game-core (rate before the capacity cap and free slots); `getShipBrood` uses it. E2E on desktop and on phones (Pixel 7, iPhone 13).

### Changed
- Score: every researched level now adds its base cost (without race discount) / `SCORE_RESEARCH_CREDITS_PER_POINT` (2,500) points, e.g. 24 for the first level of a tier 1 research, 510 for a complete tier 1 research, 2,550 for a complete tier 3 research. New part `research` in `getEmpireScoreParts`, new `getResearchScore`. Affects ranking, size protection and the AI's points-per-quadrant heuristic; the size corridor depends on quadrants and is unchanged. Simulation (10 seeds × 1,200 ticks): AI average score at the end 86,607 → 93,937, attacks per AI 5.12 → 4.95.
- Ship estimate from the public score (`guessShipsFromScore`) subtracts research points when the report contains research; otherwise the estimate is slightly higher.
- Season archive: new column `research_points` (schema version 3; standings archived before are 0), shown in the admin season ranking. Protocol version 37 → 38. `STATE_VERSION` stays 23.
- Help, ranking note, start screen and `docs/gameplay*.md` mention research as a source of points.

## [0.80.2] - 2026-12-12

### Changed
- Galaxy: the “Status” column of reachable targets only shows restrictions (reason, cooldown, right of revenge); “attackable” is no longer written, an empty cell means the target can be attacked right away (note below the table). On narrow screens the empty cell is hidden in the card view. The “Reason” column of unreachable empires stays.

## [0.80.1] - 2026-12-12

Small client-only changes from the user's to-do list.

### Changed
- News: ten versions per page, newest first, with “Previous”/“Next” buttons above and below the list; a link to a version (`#news/<version>`) opens the page that contains it.
- Galaxy: the points column now sits directly next to the quadrants column in both target tables.
- Ranking: new column with the attack status (white/yellow/red), the same badge and tooltip as in the galaxy (`SiegeBadge` moved to its own component).
- Shipyard & Fleet: fleet movements are now the first panel, above the ships under construction.

## [0.80.0] - 2026-12-12

Phase 84 follow-up: ship brood per tick.

### Changed
- Ship brood (Tech Collective, `shipBrood` 0.03) now adds quadrants × 3 % ships **every tick** instead of quadrants × 3 % per 120 ticks (user decision). `SHIP_BROOD_PERIOD_TICKS` was removed; distribution by ship type share, fraction accumulation in `Empire.broodProgress`, the capacity cap and the Blast Drone fallback stay as in 0.79.0. Race bonus text and `docs/gameplay*.md` updated. Protocol version stays 37, `STATE_VERSION` stays 23.

## [0.79.0] - 2026-12-12

Phase 84: ship brood every tick, split by ship types.

### Changed
- Ship brood (Tech Collective, race modifier `shipBrood` 0.03): instead of quadrants × 3 % Blast Drones every 120 ticks, `getShipBrood` now runs every tick and adds quadrants × 3 % / `SHIP_BROOD_PERIOD_TICKS` (120) ships, split by each ship type's share of all own ships (home sector and fleets underway). Fractions accumulate per ship type in the new optional field `Empire.broodProgress` (no state migration, `STATE_VERSION` stays 23). Whole ships appear in the home sector up to the free ship capacity; whole ships beyond it are dropped, the fraction stays. Without any ships the brood yields `SHIP_BROOD_FALLBACK_SHIP` (Blast Drone). `SHIP_BROOD_INTERVAL_TICKS` and `SHIP_BROOD_SHIP` were removed.
- The brood no longer emits a `SHIPS_COMPLETED` event (one per tick would trigger construction notifications and fill the event log); `brood?: boolean` stays in the event type for old logs. Protocol version stays 37.
- Race bonus text, help and `docs/gameplay*.md` describe the new rule; unit tests in `shipBrood.test.ts`.

## [0.78.1] - 2026-12-12

Small client patch.

### Changed
- Shipyard & Fleet: new panel "Fleet movements" below the ship tables, using the shared `FleetMovements` component (own fleets underway with target, outbound or returning, ticks left and ships by kind, including spy missions). Before, they were only listed in the command center and the galaxy (player feedback live #26). E2E with an attack and a spy fleet underway on desktop and on phones (Pixel 7, iPhone 13).

## [0.78.0] - 2026-12-12

Phase 83: missing race bonuses.

### Added
- Race bonus `shipBrood` (Collective 3 %): every `SHIP_BROOD_INTERVAL_TICKS` (120) ticks free ships of `SHIP_BROOD_SHIP` (Collective: Blast Drone), count = quadrants × bonus (floored), capped at free ship capacity. New `getShipBrood(empire, tick)`; event `SHIPS_COMPLETED` with `brood: true`.
- Race bonus `enemySpyActionsDestroyed` (Umbrites 50 %): a won attack destroys that share of the defender's saved whole spy actions (rounded half up, fractions kept). New `destroySpyActions`; combat report field `defenderSpyActionsDestroyed`.
- Race bonus `cloakedAttacks` (Umbrites 80 %): per attack a PRNG roll (only for races with the bonus, so other races' randomness is unchanged). A cloaked attack sets `cloaked: true` in the report, the defender's copy has `attackerId: null` and no `revengeUntil`, no revenge right is granted, and a cloaked win costs the attacker no ships (`settleBattle` takes an optional `cloaked` flag; the combat calculator ignores it). `CombatReport.attackerId` is now `EmpireId | null`.
- Race selection, help and gameplay guide list the new bonuses; only Lumen keeps planned bonuses. Combat reports show destroyed spy actions, the cloak and an unknown attacker; event and share texts handle cloaked attacks. E2E for the cloaked defender report on phones.
- Protocol version 37.

## [0.77.0] - 2026-12-12

Phase 82: AI expansion rush.

### Changed
- AI expands faster while the empires that may attack it look weak by score per quadrant. New `aiExpansionRush(state, id)`: true while no empire that passes `checkCanAttack` against the AI has more than `AI_RUSH_MAX_RIVAL_SCORE_RATIO` (1.25) times the AI's own score per quadrant (only public values; no attacker at all also counts). During the rush `aiAnnex` buys once fewer than `AI_RUSH_ANNEX_FREE_SHARE` (40 %, normally 20 %) of its quadrants are free, grows by up to `AI_RUSH_ANNEX_MAX_GROWTH_PER_TURN` (20 %, normally 10 %) per turn and only needs `AI_RUSH_ANNEX_MIN_FLEET_SHARE` (25 %, normally 50 %) of its fleet target. New, unbuilt quadrants lower the AI's own score per quadrant, so the rush tapers off by itself. `aiAnnex` takes an optional `rush` flag, `aiFleetReadyForAnnex` an optional minimum share.
- Simulation (5 seeds × 600 ticks): AI averages 834 instead of 620 quadrants and 14,827 instead of 11,751 points; attacks on AI empires are unchanged. Protocol version unchanged.

## [0.76.1] - 2026-12-12

Small client patch.

### Changed
- Galaxy: panel order is now fleet movements, the chosen target (espionage or attack form), reachable targets, unreachable empires. Before, the form and the fleet movements sat between the reachable and the unreachable targets. Clicking "Espionage" or "Attack" still jumps to the form. E2E checks the order with and without a chosen target; phone layouts checked on Pixel 7 and iPhone 13.

## [0.76.0] - 2026-12-11

Phase 81 (trial): the size corridor uses space quadrants instead of score. Affects game rules, the player view and the protocol (version 35 → 36).

### Changed
- Size corridor for attacks and espionage compares space quadrants instead of score: a target needs at least `SIZE_CORRIDOR_MIN` (50 %) of your quadrants (limit included), still no upper limit; facilities and ships no longer count. Same function for server, client and AI (`getQuadrantCorridor`, `checkQuadrantCorridor`, `checkSizeCorridor` in `protection.ts`, replacing the score versions). Right of revenge still lifts the corridor. The size protection on losses (phase 46) stays score-based.
- Quadrant counts are public: `PublicEmpire.quadrants` in the player view; galaxy and ranking show the exact number for every empire instead of the recon estimate (`knownQuadrants` removed). Galaxy shows "Your quadrants: N · reachable: from M quadrants"; corridor note, info, help and gameplay guide (de/en) explain the quadrant basis.
- AI simulation (5 seeds × 1200 ticks, 20 AI, 10 passive and 10 active players): AI almost unchanged (4.63 instead of 4.66 attacks per AI and 100 ticks, 3,213 instead of 3,242 quadrants at the end). New: passive players with 50 quadrants and few buildings or ships are now reachable early (18 attacks, 58 recons, 30 thefts instead of none; first attack at tick 184).

## [0.75.0] - 2026-12-11

Balancing change in game-core (affects the server), plus the client changes first prepared as 0.74.4 (never tagged, merged into this version).

### Added
- Reports: combat reports get "Copy report" and, where the browser offers the Web Share API, "Share", as plain text in the chosen language: event line with tick, attacker, defender, combat power (or the attacker's own power plus the force tier, as in the attacker's report), losses on both sides and conquered quadrants. It contains only what the report already shows. Recon and combat reports share one component (`ShareActions` in `Reports.tsx`); the manual copy field is a text area for multi-line text. Text built by `combatReportText` in `game/text.ts` (unit test); E2E checks the shared title and text, the copy fallback and the layout on Pixel 7 and iPhone 13.
- Start page: a decorative space scene above the logo (own SVG, `components/StartHero.tsx`): star field, planet with ring, moon and two ship silhouettes. Hidden from screen readers, no animation, fixed star positions; all colors from theme variables via CSS classes. E2E checks that stars and planet use the colors of every theme (screenshot per theme) and the start screen layout on phones.

### Changed
- Settlement Logistics now shortens annexation by a flat 1 tick per level instead of 5 % (minimum 1 tick, `MIN_BUILD_TICKS`): `effectPerLevel` 0.05 → 1, `getAnnexTicks` = max(MIN_BUILD_TICKS, base − level). At level 10 standard races 20 → 10, Terrans 15 → 5, Sylphs 10 → 1 (the 1-tick annexation of the Sylphs is an intended race bonus). Applies to new annex orders; running ones keep their remaining time. Research view and help show the effect in ticks. Note: this change shipped in commit a74b833, whose message only names the client changes (it came from a parallel session and was committed together with them).

## [0.74.3] - 2026-12-11

Small client patch.

### Added
- Reports: recon reports get a "Share" button next to "Copy report" where the browser offers the Web Share API (mostly phones), sending the report in the exchange format `[QR-INTEL v1 …]` to the device share menu. Cancelling the share menu does nothing; other errors show the text field for manual copying. Combat reports have no text format yet and get no button. E2E: button hidden without the API, shared title and text checked with a stub; layout checked on Pixel 7 and iPhone 13.

### Changed
- Command center: the empire summary (resources, territory, facilities) is always the first panel; the missions panel follows it (before, missions came first). E2E checks the order; documentation screenshots regenerated.
- Shipyard: an info button next to "Capacity x / y" (in both panels) explains that every ship takes one slot regardless of its size, on purpose: fill up cheaply with small ships, later dismiss them and build big ones. The help section "Ships & shipyard" says the same. Asked for by two players in the chat; E2E checks the button on desktop, Pixel 7 and iPhone 13.

### Internal
- E2E: `settings.spec.ts` starts its local games with the shared `startLocalGame` helper instead of its own copy.

## [0.74.2] - 2026-12-11

Small client patch.

### Changed
- Command center, panel "In progress": orders are grouped by kind with a subheading each (quadrants, facilities, ships, research; same style as the grouped empire table), each group a labelled list; empty groups are left out. The research entry shows just the research name under its heading (the admin empire view keeps the "Research:" prefix). Player feedback #25; E2E checks the groups on desktop and on Pixel 7 / iPhone 13.

## [0.74.1] - 2026-12-11

Small client patch.

### Changed
- Language files split by area (internal, no visible change): `apps/web/src/i18n/de.ts` and `en.ts` (about 2,600 lines each) now only assemble the sections from nine area files per language in `i18n/de/` and `i18n/en/` (`game`, `app`, `start`, `help`, `views`, `chat`, `admin`, `reports`, `news`). Every key, text and the key order are unchanged; `de.ts` still defines the `Messages` type, and the English sections are typed as `Messages['<section>']`, so missing keys still fail the type check. CLAUDE.md and the skills `add-ui-text`, `release`, `new-view` and `new-phase` point to the new files. (PR #9)
- Chat: opening the chat or switching the channel puts the cursor into the message field, so you can type right away. Only with a fine pointer (mouse/touchpad, `(pointer: fine)`), so the on-screen keyboard does not pop up uninvited on touch devices. E2E: focus checked on desktop, no focus checked on Pixel 7 and iPhone 13.

### Fixed
- E2E: the chat blocking test no longer depends on messages left in "General" by earlier tests (it failed when run on its own, because an empty channel renders no message log).

## [0.74.0] - 2026-12-11

Phase 80: the Terran AI outlier. Measured first (10 seeds × 1200 ticks, `--players 10`): the Terran AI had 162,668 points, 1.88× the second-strongest AI race (Lumen 86,417), mainly because other AIs almost never scouted it and therefore never attacked it. Protocol version unchanged.

### Changed
- AI reconnaissance target choice (`chooseSpyTarget` with mission `recon`): among allowed targets without a usable own report, the AI now scouts the target it has never scouted first, then the one with the oldest own report (ties: smaller empire ID). Before, it picked the smallest public score first, so the leading empire was practically never scouted (3 % of AI attackers had a usable report on the Terran AI, 9–60 % on other races) and thus practically never attacked (2 attacks suffered per empire, others 12–181).
- Effect in the simulation: all races are scouted about equally (14–19 % of attackers with a usable report); the Terran AI is attacked about 5× as often and ends at 150,788 points (1.84× Lumen 81,930). The field evens out: Drakonid AI 19k → 46k, Chitari 38k → 70k, Pyrarch 25k → 52k; average AI score 59.6k → 65.5k. Players are unaffected (attacks on active players 87 vs 84 before).

### Added
- `npm run simulate -- --diagnose N`: per AI race as target, sampled every N ticks: defense per quadrant, share of AI attackers with a usable report, attack power ÷ estimated and ÷ real defense (median), share ≥ 1.15, and recon missions per empire with success rate.

### Fixed
- Chat: empire emblems are drawn at 20 px instead of 16 px, so they show their pattern like everywhere else (the `Emblem` component hides the pattern at 16 px and below; e.g. a horizontally split emblem appeared as one colour). Feedback #24; the online E2E test now compares the chat emblem with the chosen one.

### Notes
- Not changed: the Terran research plan (no effect, 168k with the default plan) and `annexBudgetShare` of the Terran AI (0.5 → 1.79×, 0.2 → 1.92×: money not spent on annexation goes into ships, which also count as points). The 1.3× target is not reached; further levers are in the backlog.

## [0.73.0] - 2026-12-11

Small server release after the 0.72.0 season reset. Protocol version unchanged.

### Fixed
- Server log: the line "Neue Partie angelegt" (new match created) now reports all AI empires of the new match, i.e. the starting AIs from `AI_OPPONENTS` plus those added per race by `AI_PER_RACE` (e.g. "50 KI-Imperien: 3 zum Start, 47 je Rasse ergänzt"). Before, it only showed `AI_OPPONENTS` (3), although the per-race top-up runs right after creation. The line is now written after the top-up; the list of added AI empires follows it as before.
- New `GameRoom.aiEmpireCount()` (all AI empires of the match), with a unit test.

## [0.72.0] - 2026-12-11

Combined release of phases 72–77 and 79 (developed under the unpublished interim numbers 0.72.0–0.77.0 and 0.79.0; phase 78, a cost increase for the Terran patrol fighter, was discarded after the phase 79 measurements). From this version on, versions are numbered without gaps instead of by phase number.

### Added
- **Ship decay above capacity** (phase 77): closes the trick of building docks, filling them with ships and demolishing the docks again. When the used capacity (`getUsedCapacity`: home ships, fleets underway and the ship queue) exceeds `getShipCapacity`, `advanceTick` removes `SHIP_OVERCAPACITY_DECAY_RATE` (10 %) of the excess per tick, rounded up, at least 1 ship, at most the ships at home. Applies to any cause of excess, including quadrants lost to conquest.
- Only home ships decay; fleets and queued orders count toward the excess but are untouched. Losses are split proportionally across combat and spy ship types; the fixed total is distributed by floor shares plus seeded-PRNG picks weighted by the remaining fractions (`distributeLosses`), so results are deterministic per seed. The PRNG is only advanced when there is something to distribute.
- New module `overcapacity.ts` (`getDecayCount`, `distributeLosses`, `decayOverCapacity`) and `getShipExcess` in `modifiers.ts`. Decay runs after economy, fleets and missions of the tick and before the queues, so docks completed in the same tick prevent it.
- New event `SHIPS_DECAYED` (`ships`, `excess`), shown as a message with a ship icon and "bad" tone.
- Web: warning in the shipyard (excess, ships lost next tick, how to fix it), "n too many" under the capacity in the status bar, red capacity meter when overfull; help and `docs/gameplay*.md` describe the rule.
- `npm run simulate` reports decay ticks and lost ships per group (5 seeds × 600 ticks: AI 7 ticks / 25 ships, players none).
- **Facility share tooltip**: the share of each facility in the command center and the facilities view is now a value tip (`BuildingShare`) with the exact share (`fmtPctExact`, up to two decimals) and, for percent facilities, the share and building count for the full effect and how many are still missing (`getBuildingEffectCapInfo` in `modifiers.ts`, unit-tested).
- Shared `ConfirmAction` component in `ui.tsx` for the four two-step confirmations (clear queue, end protection, abandon research, dismiss ships); `Panel` has a `forceOpen` prop.
- CSS cleanup (no visual change): race classes only set `--race-color`, shared `.race-name`/`.race-fill` replace the per-race color and fill rules; panels, value tips, toasts and the update banner share background/text colors and the new `--float-shadow`.
- **Command center grouped**: the empire table is split into resources, territory (now with free quadrants) and facilities, each its own table, so the wide "per tick" column no longer squeezes the facility names on small screens.

### Changed
- **AI splits mines and spaceports by planned demand** (phase 79): instead of the fixed `buildingMix` shares, the AI estimates its planned spending per resource (`aiPlannedDemand`): ships up to the fleet target for its quadrants plus the next growth step (missing spy ships, the attack gap with its strongest attack ship, the remaining defense gap with its strongest defense ship), the next research of its plan (`chooseResearch`, the one after a running research), facilities for free, pending and planned quadrants at the average cost of the profile mix, and the annexation of the next growth step (`getAnnexCost`). All amounts come from the cost functions with race, construction hall and nanite discounts, in credits and titanium. `aiUpdateDemand` runs first in `runAiTurn` and smooths the demand in the new optional field `Empire.aiDemand` (moving average over `AI_DEMAND_SMOOTHING_TICKS` = 50 turns).
- The mine share of the mine/spaceport pair follows the titanium share of that demand, valued at the empire's own break-even price (`getTitaniumBreakEvenPrice`, so race and research production bonuses count), then the phase 41 price factor (`aiMineFactor`) applies, clamped to `AI_MINE_SHARE_MIN`/`AI_MINE_SHARE_MAX` (10 %/60 %); the combined share of both stays as in the profile. Without `aiDemand` (players, older saves) the fixed profile mix applies as before.
- **AI demolishes surplus mines or spaceports** (`aiDemolish`): if the mine share (including the build queue) is more than `AI_DEMOLISH_DEVIATION` (20 points) off target in the same direction for `AI_DEMOLISH_AFTER_TICKS` (50) turns in a row (counter in the new optional field `Empire.aiImbalanceTicks`) and no quadrant is free, it demolishes up to `AI_DEMOLISH_MAX_SHARE_PER_TURN` (2 %, at least 1) of the pair per turn, only down to the target and only if it can pay for the replacement at once, and queues the other type in the same turn. Docks and all other facilities are never demolished.
- **AI swaps weak ships for strong ones** (`aiSwapShips`): with less than `AI_SWAP_FREE_CAPACITY_SHARE` (2 %, at least 1 slot) free capacity and attack or defense below the fleet target, it dismisses its weakest home ships (40 % refund) for the strongest ship it can pay without the refund, if that ship is at least `AI_SWAP_MIN_GAIN` (2×) as strong in the missing stat; only as many as the replacement needs slots and the fleet target needs, without the other stat dropping below the fleet target.
- Simulation (`npm run simulate`, 10 seeds × 1,200 ticks, 20 AI, 10 passive and 10 active players; active players use the same planning): AI average 44,620 → 59,582 points; AI races now 19–86k points except the Terran AI (183,851 → 162,668); active players by race 31–109k → 75–125k points; Terran AI attacks on players per empire 18.3 → 4.9; ships lost to decay above capacity (AI) 3,701 → 103. Over all seeds the AI demolished 70 facilities and dismissed 60 ships.
- **Faster simulation**: `npm run simulate` runs seeds in worker threads (`--jobs N`, default one per seed, at most CPU cores − 1; output identical to the sequential run), and `getEmpireScoreParts` caches its result per empire object (a hit requires the same quadrants, buildings, ships and fleets); AI target checks used to recompute scores thousands of times per tick. 10 seeds × 1,200 ticks: about 3 min → 28 s. The cache also speeds up AI turns on the server.
- **Ship values ×10 with the race combat and espionage bonuses included** (phase 75): `attack`, `defense`, `spyAttack` and `spyDefense` of every ship in `SHIPS` are now old value × 10 × (1 + former race bonus), rounded half up (integer arithmetic; only the Terran escort frigate rounds, 34.5 → 35). Affected races: Terrans (defense +15 %), Drakonids (attack +35 %, defense +10 %), Korund (attack +50 %), Pyrarchs (attack +20 %), Umbrites (spy defense +50 %); all other ships are simply ×10. A fixture test (`shipValuesPhase75.test.ts`) checks every ship against its pre-0.75 values.
- **Race modifiers `attack`, `defense`, `spyAttack`, `spyDefense` removed** from `RaceModifiers`/`NO_MODIFIERS`. `PowerBonusParts`, `SpyBonusParts`, `StatBreakdown` and the report field `PowerBreakdown.parts` no longer have a `race` part; the multipliers are research × buildings only. `getRaceShipStats` returns the ship values unchanged. Race selection, help, shipyard value tips and combat reports no longer show a race share for these values; the help formulas were updated.
- **Everything measured in combat or espionage power scaled ×10** so balancing stays the same: `fleetPowerPerQuadrant` of the AI profiles (6–18 → 60–180), planetary bulwarks `effectPerLevel` 0.1 → 1, missions `defendEmpire` 500 → 5,000 and `spyDefense` 250 → 2,500, `SCORE_PER_SHIP_POINT` 0.25 → 0.025. Ratios (force tiers, loss rates, recon levels, defense floor) are unchanged.
- Score: ships of races with a former combat/espionage bonus now give more points (their stronger values count); measured effect +2 to +6 % of total points for those races, none for the others.
- Simulation (`npm run simulate`, 20 AI, 3 seeds): totals within noise (AI quadrants at tick 600 594 → 591, at tick 2,000 5,057 → 5,182; attack and espionage success rates ±1 point).
- `npm run docs` regenerated the race tables in `docs/gameplay*.md`.
- **Combat losses are rounded randomly** (phase 74): `applyCombatLosses` no longer rounds the loser's losses up per ship type (`'ceil'`) and the winner's to the nearest integer. In a real battle, the integer part of count × rate is lost and the fraction is the probability of losing one more ship of that type, drawn from the seeded PRNG in `GameState` (both sides). On average the losses now equal the loss rate exactly: tiny fleets still pay the full rate on average, but small stacks are no longer wiped out for sure (2 cruisers at 30 % used to lose both). `settleBattle` takes an optional `rng` and returns the advanced one, `resolveBattle` passes the PRNG after the luck rolls; integer losses draw no random number. Without a PRNG (combat calculator) losses are rounded to the nearest integer as the expected value. `LossRounding` was removed. The combat help explains the rule.
- Simulation (`npm run simulate`, 20 AI, 3 seeds): average quadrants per AI at tick 2,000 5,591 → 5,057.
- **Dismissing ships refunds 40 % of the base price** (phase 73): `DISMISS_SHIPS` now credits `SHIP_DISMISS_REFUND_SHARE` (0.4) of the ship's base price, including the race's combat/spy ship cost modifier but without the construction hall discount, in credits and titanium (rounded down, `getShipDismissRefund`). Since a ship always costs at least `1 − CONSTRUCTION_HALL_DISCOUNT_MAX` (40 %) of its base price, building and dismissing never makes a profit, even after demolishing halls; a unit test checks this for every race and ship. The `SHIPS_DISMISSED` event has a new optional field `refund` (missing in older events). The shipyard confirmation, the event text, the shipyard note and the help show the refund.
- **Facilities cost credits only** (phase 73): the titanium part of every facility's price moved into its credit price at the base market price (4 credits per titanium), e.g. dock 1,500 Cr + 300 Ti → 2,700 Cr, spaceport 2,000 Cr + 100 Ti → 2,400 Cr, construction hall and nanite factory 3,000 Cr + 500 Ti → 5,000 Cr. `costTitanium` stays in `BuildingDef` and is 0 everywhere. Titanium is now only needed for ships. Help, mission hint and `docs/gameplay*.md` updated.
- Simulation (`npm run simulate`, 20 AI, 3 seeds): average quadrants per AI at tick 2,000 5,970 → 5,591, still within the target of phase 72. The AI growth unit test (4 AI, 300 ticks) now expects 2.5× the starting quadrants instead of 3.5×.
- **AI expansion tied to its fleet** (phase 72): the AI only annexes quadrants when the attack and defense power of its ships (including ships under construction) reach at least `AI_ANNEX_MIN_FLEET_SHARE` (0.5) of its fleet target (`fleetPowerPerQuadrant` × quadrants), checked by the new `aiFleetReadyForAnnex`. Before, it annexed whenever less than `AI_ANNEX_FREE_SHARE` of its quadrants were free and grew exponentially regardless of its fleet. Simulation (`npm run simulate`, 20 AI, 3 seeds), average quadrants per AI: tick 600 1,278 → 569, tick 2,000 11,595 → 5,970, tick 3,000 20,829 → 14,697. The target comes from the live round: the active human players had 13,800–26,400 quadrants at tick ~2,200. Game rules for players, protocol and save format are unchanged (protocol version unchanged).
- **Random AI empire names** (phase 76): the fixed list `AI_EMPIRE_NAMES` (5 names per race, so every round with `AI_PER_RACE=5` had the same 50 names) is replaced by `AI_NAME_PARTS` with 12 prefixes, 12 suffixes and 8 epithets per race. A name is prefix + suffix, with an epithet in `AI_NAME_EPITHET_CHANCE` (30 %) of the cases; names are at most 16 characters in practice.
- New module `aiNames.ts`: `randomAiEmpireName`, `pickAiEmpireName` (up to `AI_NAME_MAX_ATTEMPTS` draws, then numbering like "Vyrnath 2"), `aiEmpireNames(seed, races, taken)` for new games and `aiNameRngFrom`. All draws use the seeded PRNG: the same seed gives the same names, every game a different set.
- `freeAiEmpireName` (late AI via `AI_PER_RACE`, AI takeover on account deletion) derives its own generator from `state.rng` and the race without advancing the game PRNG, so the simulation is unchanged.
- Server: `aiPlayers(seed, count)` names the initial AI from the match seed. Single player: `buildPlayers` uses the same function and avoids the player's name; the Roman numbering ("Sylvaris II") is gone.
- Running games keep their names.

**Protocol version 33 → 35** (phase 75: report breakdown shape and ship value scale; phase 77: new event type `SHIPS_DECAYED`; phase 73 adds the optional field `refund` to `SHIPS_DISMISSED`). Outdated clients must reload. Save format: new optional AI-only fields `aiDemand` and `aiImbalanceTicks` on `Empire` (missing in older saves, then the fixed mix applies); no migration, the rules arrive with the season reset.

### Fixed
- Clearing a collapsed queue showed its confirmation inside the collapsed panel, out of sight; the panel now opens for the confirmation and collapses again on cancel.
- Percentages no longer wrap between number and `%`: the German `fmtPct` uses a non-breaking space (also in the nanite factory help text and `docs/gameplay.de.md`).

## [0.71.1] - 2026-12-11

### Added
- **Command center**: the empire table shows each facility's share of the empire's quadrants (`getBuildingPercent`, same value as the "Share" column in the quadrants view) in the third column, with the tooltip "Share of your quadrants".

### Changed
- **Missions panel after the last mission**: the "All missions completed" panel only shows while the `MISSION_COMPLETED` event is among the recent events (last 10) of the command center, then the panel is hidden instead of staying forever.

## [0.71.0] - 2026-12-11

### Added
- **Emblems in the season archive** (phase 71). The final ranking (`standings` in the season database) now stores each empire's emblem as JSON in a new column `emblem`. Season database schema version 1 → 2 (`ALTER TABLE standings ADD COLUMN emblem`); rows archived before stay without an emblem (`null`); archiving the running game again (`npm run season -- archive` or the admin button) rewrites its ranking with emblems. Stored values are checked with `parseEmblem`/`isValidEmblem` when read, invalid ones become `null`.
- **Protocol**: `SeasonStanding` gains `emblem: Emblem | null`. `PROTOCOL_VERSION` unchanged (additional field in an admin-only reply).
- **Admin view "Seasons"**: the ranking shows the emblem in front of the empire name.

### Changed
- **Server monitor** (`.github/workflows/monitor.yml`): runs at minutes 7, 22, 37 and 52 instead of every full quarter hour. GitHub schedules are best effort and runs at busy times were mostly dropped (only one scheduled run in the first 13 hours).

## [0.70.0] - 2026-12-11

### Added
- **Seasons in the admin view** (phase 70). New admin sub-tab "Seasons" (`#admin/seasons`, details at `#admin/seasons/<matchId>`) on top of the season archive from 0.69.0:
  - **Current game**: match ID, tick, tick length, version, empires (humans), number of samples and the tick of the latest one, time of the last snapshot, and an **Archive snapshot** button (same as `npm run season -- archive`, but from the in-memory game state: replaces the standings of this match, adds missing samples from `history`, writes the raw save to `seasons/<matchId>.json`; an earlier end stays). Ending a season stays on the command line.
  - **Archive**: every archived season (ended or snapshot, tick, empires, version, archived at), the running one marked.
  - **Season details**: ranking (rank, name, race, AI/human, points split into quadrants, buildings and ships, quadrants, research levels), race summary (as `season -- races`) and a points/rank chart of the top 10 empires. For the current game, ranking and race summary come from the live game state, also without a snapshot.
- **Protocol**: `ADMIN_SEASONS_QUERY` → `ADMIN_SEASONS` (`available`, `current: CurrentSeason`, `seasons: SeasonSummary[]`), `ADMIN_SEASON_QUERY { matchId }` (at most `MAX_MATCH_ID_LENGTH` = 64 characters) → `ADMIN_SEASON` (`live`, `season`, `standings: SeasonStanding[]`, `races: SeasonRaceSummary[]`, `series: SeasonSeries[]`), `ADMIN_SEASON_ARCHIVE` → `ADMIN_SEASON_ARCHIVED` (`season` or null on failure / without archive). Admins only (`NOT_ADMIN` otherwise); summaries carry no server file paths. `PROTOCOL_VERSION` 32 → 33.
- **Server**: new module `seasonAdmin.ts` (`currentSeason`, `seasonDetail`, `archiveCurrent`; limits `SEASON_SERIES_TOP` = 10 empires and `SEASON_SERIES_MAX_POINTS` = 200 samples per empire). `SeasonStore` gains `lastSampleTick` and `series` (thinned evenly with `thinSamples`, latest kept); the race summary is the pure function `summarizeRaces`; `rawDirFor` moved to `seasons.ts`. `GameServerOptions.seasons` wires the store; archiving is logged with the admin's account.
- **Web**: `LineChart` accepts `sampleTicks` for values at irregular ticks (x position, tooltip, table and axis labels follow the tick of each sample).

## [0.69.1] - 2026-12-11

### Changed
- **Admin view of an empire split into sub-tabs.** The empire page in the admin view (`#admin/<id>`) used to show the editor, all details, the attack and espionage log and the change log on one long page. A header with name, summary and "All empires" now stays on top, followed by the sub-tabs Overview, Edit, Building & research, Fleet, Attacks & espionage, Chat and Changes, each with its own address (`#admin/<id>/<section>`, e.g. `/edit`, `/build`, `/fleet`, `/hostility`, `/chat`, `/log`; Overview without a suffix, unknown sections show the overview). An unsaved draft in the editor is kept when switching sub-tabs and marked on the "Edit" tab. `AdminEmpireDetails` renders one part at a time (`part` prop); the overview panel is now titled "Overview: <name>".
- `routeHash` encodes every segment of a sub-target separately, so `/` stays readable in addresses (`#admin/empire-01/fleet` instead of `%2F`); `parseRoute` reads both forms.

## [0.69.0] - 2026-12-11

### Added
- **Season archive (preparation for the reset of the live round).** New SQLite database `SEASONS_FILE` (default `seasons.db` next to `DATA_FILE`) with the tables `seasons` (match id, tick, ended/archived time, tick length, server version, number of empires and humans, path of the raw game file), `standings` (final standings per empire: rank, ranking points, name, race, AI/human, account id, quadrants, points split into quadrants/buildings/ships, sum of research levels, research and `stats` as JSON) and `samples` (progress per empire and tick: points, rank, quadrants, credits, titanium). Store in `apps/server/src/seasons.ts` (`SeasonStore`).
- `npm run season -- archive | end | races [matchId] | list` (`seasonCli.ts`): `archive` stores the current round (repeatable, also while the server runs), adds missing progress samples from the empire history in the save and copies the raw `game.json` to `seasons/<matchId>.json`; `end` (server must be stopped, takes the lock file with the new role `season`) archives the round as ended and sets `game.json` aside, so the next start creates a new game while accounts, chat, attack log and feedback stay; `races` prints the results per race, AI and humans separately (average and best rank, average points and their split, attacks and defenses won/lost). On the VPS as `quadrant-reign-season` (`deploy/setup-server.sh`, which also writes `SEASONS_FILE` into new configurations).
- The server writes a progress sample per empire every `SEASON_SAMPLE_TICKS` ticks (default 100, `0` = off) into the season archive, so the whole course of a round is kept (the history in the save covers only `EMPIRE_HISTORY_TICKS`).
- game-core: `getEmpireScoreParts` (points from quadrants, buildings and ships); `getEmpireScore` is their sum.

### Changed
- Chat and attack/espionage log of ended seasons are no longer deleted after `CHAT_KEEP_DAYS`/`HOSTILITY_KEEP_DAYS` (`prune` takes the match ids to keep).
- Backups (automatic and `npm run backup`) include `seasons.db`; a full restore puts it back, `--game-only` leaves it unchanged.
- `serverVersion()` moved to `apps/server/src/version.ts`.

## [0.68.0] - 2026-12-11

### Changed
- **AI resource reserve (live feedback #23).** The AI used to spend almost all its resources every tick; its only reserve was a fixed `reserveCredits` of 5,000 credits and it kept no titanium at all, so stealing from an AI empire yielded next to nothing (median 0.05 ticks of the thief's income). New `aiReserve(empire, profile)` in `ai.ts`: the AI keeps `reserveTicks` (new `AiProfile` field, `10` in `BASE_AI_PROFILE`) ticks of its own income, `getCreditsPerTick` and `getTitaniumPerTick`, with `reserveCredits` as the lower bound for credits. The reserve applies to all AI spending: buildings (`affordableCount` now checks a credits and a titanium budget), ships (`buyShips`/`aiBuildShips` only use titanium above the reserve), research, quadrants and the market (buy budget; sell orders never go below the titanium reserve). No emergency access after lost battles. Game rules, protocol and save format are unchanged.
- Measured with 3 seeds × 2,000 ticks, 20 AI (candidates 3/5/10 ticks, details in `planning/phase-068-ai-reserve.md`): unprotected AI stock 1.3 → 10.2 ticks of income (median), loot per theft at an AI 0.05 → 0.50 ticks of the thief's income (90th percentile 0.43 → 1.20), share of AI stock in resource bunkers 58 % → 10 %. AI development does not suffer: quadrants per AI 6,296 → 11,595, score 218k → 267k. AI-on-AI thefts rise from 350 to 6,721 because AI targets now pass `AI_SPY_THEFT_MIN_VALUE_PER_QUADRANT`; reconnaissance and sabotage drop accordingly; thefts on active players stay at the previous level.

### Added
- `npm run simulate -- --theft N`: theft analysis sampled every N ticks: unprotected stock in ticks of the target's own income, loot of a theft by each AI thief (all its spy ships) in ticks of the thief's income, and the bunkered share of stock, each per target group (median and 90th percentile).

## [0.67.1] - 2026-12-11


### Fixed
- **Old chat messages notified as new after rejoining.** The server sends `WELCOME` (with the view) and then `CHAT_HISTORY`. When the history arrived in a later render than the view (common over real network latency), `useNotifications` had already set its chat baseline from the still-empty message list and reported the whole history as new direct messages ("12 new messages …"). `OnlineState.chatHistorySeq` (exposed as `ChatApi.historySeq`) now counts every received `CHAT_HISTORY`. When it changes, the hook takes its chat baseline from a new per-match marker in `localStorage` (`quadrant-reign.chatNotified`, key as `awayGameKey`, see `chatNotified.ts`) holding the highest message ID already handled, so only messages that arrived since the last visit are notified (e.g. a direct message received while offline). Without a stored marker, or with one beyond the history (new match on the server), the whole history counts as known. Live `CHAT_MESSAGE`s still notify as before. Covered by unit tests (reducer, marker storage, `chatBaselineAfterHistory`) and an e2e test that delays `CHAT_HISTORY` via `routeWebSocket` and checks reload without toast, live DM toast, and DM-while-offline toast.
- **"Open chat" in a message notice only opened the chat view**, not the conversation. The notice target now carries the message channel (`#chat/<channel>`, also used by system notifications); the chat view takes it as `sub`, selects that channel and opens the tab of a direct conversation even before its history is loaded. A changed `sub` while the chat is open selects the new channel. Only the local tab selection uses the address: rooms the player is not a member of and other players' conversations have no tab and fall back to the general chat (the server never sends their messages anyway), and a direct-conversation tab from the address is only opened for an existing human empire, so a crafted link cannot fake a tab name like `@GameMaster`.

## [0.67.0] - 2026-12-11

### Added
- **Empire emblems** (phase 67). New `Empire.emblem = { shape, pattern, symbol, colors: [field, pattern, symbol] }` with indices only; counts in `constants.ts` (`EMBLEM_SHAPE_COUNT` 5, `EMBLEM_PATTERN_COUNT` 7 with 0 = plain, `EMBLEM_SYMBOL_COUNT` 12, `EMBLEM_COLOR_COUNT` 12). `emblem.ts` provides `isValidEmblem` (indices in range, symbol color ≠ field color, with a pattern also pattern color ≠ field color), `parseEmblem`, `rollEmblem` and `emblemFromKey`, which derives a random emblem from an FNV hash of a key with its own PRNG state, so `state.rng` and all existing sequences stay unchanged. `PlayerSetup.emblem` (optional) is used by `createInitialState`; AI empires and joins without a choice get a random emblem (`seed:id` at game start, `rng:id` in `addEmpire`). Emblems are public (`PublicEmpire.emblem`) and fixed for the whole match: there is no action to change them.
- **Save format** 22 → 23: existing valid emblems are kept, otherwise one is derived from the empire ID.
- **Protocol**: `JOIN` takes an optional `emblem`; `parseClientMessage` checks its structure with `parseEmblem`. `Room.createEmpire`/`join`/`joinAccount` validate it with `isValidEmblem` (error code `INVALID_EMBLEM`) and pass it to `addEmpire`; an emblem sent on reconnect is ignored. `PROTOCOL_VERSION` 31 → 32.
- **Web**: SVG component `Emblem` (5 shapes, 7 patterns clipped to the shape, 12 own symbols; the palette is player data in `components/Emblem.tsx`, the outline uses the theme color; at 16 px without pattern) and `EmblemEditor` on the start screen (single player and online join) with preview, tiles for shape, pattern and symbol, color swatches (colors that would clash with the field are disabled) and "🎲 Random", prefilled with a random emblem.
- Emblems are shown in the ranking, galaxy target tables, intelligence panel, chat (16 px before the name), the empire panel in the command center (40 px), and in combat and espionage reports (attacker, defender, new "Target" row in spy reports, traced sender).
- Help ("Basics") and gameplay guide explain emblems.

## [0.66.0] - 2026-12-10

### Added
- **Report archive on the server** (phase 66). `hostility.db` schema 1 → 2 with a new table `reports` (`match_id`, `event_id`, `empire_id` = recipient, `opponent_id` from `getReportOpponent`: target of own espionage, other side in combat, sender of a noticed incident if known; `created_at`, `tick`, `type`, `event` as JSON) and its own progress table `reports_progress`. Every `COMBAT` (both roles), `SPY_REPORT` and `SPY_INCIDENT` event (`isArchivedReport`) is stored after each tick and action in the recipient's view (`toViewEvent`, the redaction of `getPlayerView`, now exported), so reports survive `MAX_EVENTS_PER_EMPIRE`. On upgrade the reports still in the save are archived; `reconcile` drops reports of lost ticks, `prune` follows `HOSTILITY_KEEP_DAYS`. The startup log shows the number of archived reports.
- **Protocol**: `REPORTS_QUERY` (`beforeEventId`, `limit` ≤ `REPORT_QUERY_MAX_LIMIT` = 50, optional filters `opponentId` and `reportType` ∈ `ARCHIVED_REPORT_TYPES`) → `REPORTS_PAGE` (`events` newest first, `hasMore`, `available` = false without a database). The server only returns rows of the player's own empire. `PROTOCOL_VERSION` 30 → 31.
- **Reports view**: "Load older reports" below the list (online, not in the economy filter) loads archive pages below the oldest known event and merges them; archived reports open like the others (copy works, the calculator link is hidden for reports no longer in the save).
- **Account data export** format 3 → 4 with `reports`: all archived reports of the account's empire in this match, oldest first.
- **Intelligence panel** in Reports: latest `knownIntel` per empire (also single player), newest first, with report tick and age, quadrants, credits, titanium, estimated defense and spy defense ("at least" when ships or research are missing) and links to the galaxy. New galaxy sub-route `#galaxy/spy-<id>` opens the spy form.
- **Intel history per target**: "History" in the intelligence panel lists all successful recon reports on that empire (from the events and, online, from the archive filtered by `opponentId` + `SPY_REPORT`), newest first, with the change in quadrants, credits, titanium and estimated defense since the previous report. "All reports" in the same row opens `#reports/with-<id>`: the report list filtered to that empire (`getReportOpponent`, plus own fleet launches against it), with archive loading filtered by `opponentId`; the filter stays while reports are opened and is cleared with "Show all reports" or when a linked report belongs to another empire. Archived recon reports can be opened in the combat calculator again: the reports view hands them over in memory (`reportStash`, last 20). The client keeps the last `REPORT_PAGES_KEPT` (8) archive pages and matches them by `requestId`, so list and history can load at the same time.

### Changed
- `knownQuadrants` (quadrant column in galaxy and ranking) also uses `knownIntel`, so the count stays after the recon report has dropped out of the events.

## [0.65.0] - 2026-12-10

### Added
- **AI learns from lost attacks** (phase 65). New optional field `Empire.aiDefenseFloors` (AI empires only, no migration): after a lost attack the AI stores a minimum defense of the target derived from its own report — own attack power ÷ upper ratio bound of the force tier ÷ (1 + `COMBAT_RANDOM_VARIANCE`) — with the tick (`aiDefenseFloor.ts`, recorded in `advanceTick` right after the battle). `aiEstimatedDefense` takes `max(estimate from recon report, floor)`; a floor alone is enough as an estimate. A won attack deletes the floor; floors expire after `AI_DEFENSE_FLOOR_MAX_AGE_TICKS` (= `AI_INTEL_MAX_AGE_TICKS`, 60) and are pruned on the next record. Recon target choice now checks `aiFreshIntel` directly, so a floor does not stop the AI from scouting.
- **Force tiers** `CombatForceTier` (`farInferior` … `farSuperior`) with bounds in `COMBAT_FORCE_TIERS` (attack ÷ defense ≥ 2, ≥ 1.25, > 1 for wins; ≥ 0.8, ≥ 0.5, below for losses). `getCombatForceTier` always matches the battle outcome, also when the rounded powers in the report are equal.

### Changed
- **No base defense of quadrants**: `QUADRANT_BASE_DEFENSE` 1 → 0 and `SPY_BASE_DEFENSE_PER_QUADRANT` 0.5 → 0. Combat defense comes only from combat ships at home and Planetary Bulwarks, spy defense only from ships. Without spy defense a mission succeeds with `SPY_MAX_SUCCESS_CHANCE` and recon reports are full.
- **Planetary Bulwarks** `effectPerLevel` 0.5 → 0.1 defense per quadrant and level.
- **Attacker's combat report without the defense**: `CombatReport.defensePower` is now optional and missing in the attacker's event, which carries `forceTier` instead (`combatReportFor`); `CombatBreakdown.defense` is optional and missing for the attacker (`combatBreakdownFor`; the full breakdown of `resolveBattle` is the new `FullCombatBreakdown`). `getPlayerView` applies the same filter to older saved reports, so the server never sends the defense to the attacker. The defender still sees the exact attack power with ships, combined bonus and chance. The web report shows the tier as “balance of forces”.
- Mission rewards: `defendEmpire` 150,000 → 170,000 credits, `spyDefense` 200,000 → 230,000 credits (without base defense they need more ships; `missionRewards.test.ts`).
- Help, formula help, research text, calculator and `docs/gameplay*.md`: base defense removed, report description updated.
- Simulation (20 AI, 3 seeds, 600 ticks) before → after: attacks on AI 724 (77 % won) → 2,438 (68 %); recon success 34 % → 76 %, sabotage 30 % → 74 %; quadrants per AI at the end 681 → 531.

## [0.64.0] - 2026-12-10

### Changed
- **Construction halls weakened** (phase 64). `CONSTRUCTION_HALL_DISCOUNT_PER_PERCENT` 0.05 → 0.04 and `CONSTRUCTION_HALL_DISCOUNT_MAX` 0.75 → 0.6; the maximum is still reached at 15 % hall share (full building bonuses stay at multiples of 5 % of the area). A simulation (20 AI, 5 seeds, 600 ticks, no players) compared to AI without halls: 5 %/75 % +47 % score and +47 % attack power, **4 %/60 % +6 % score and +27 % attack power** (AI still builds halls to 11.5 % share), 6 %/60 % at 10 % +26 %/+58 %. Help, ship tooltips, costs and `aiHallsWorthIt` read the constants.
- **Salvage teams weakened**: `RESEARCH.salvageTeams.effectPerLevel` 0.05 → 0.015 (level 10: 15 % instead of 50 % of the base titanium cost of own destroyed combat ships).
- **AI theft threshold** `AI_SPY_THEFT_MIN_VALUE_PER_QUADRANT` 2,000 → 1,000. Empires typically hold 300–600 credits + titanium × base price per quadrant; with the weaker halls no empire reached 2,000 any more and the AI stopped stealing (simulation: 0 thefts). Before, the 63 thefts in 5 seeds × 600 ticks came almost only from a few hoarding empires between ticks 100 and 300; with 1,000 there are 87, spread over the whole game, with 4–14 % of the empires above the threshold (750: 300 thefts, 500: 1,052). The bumped salvage values played no role: the AI does not research salvage teams within 600 ticks.

- **Admin rights only via `ADMIN_ACCOUNTS`.** The server setting `ADMIN_EMPIRES` (empire ids) is removed; a player is admin only when logged in with an account listed in `ADMIN_ACCOUNTS`. A leftover `ADMIN_EMPIRES` is ignored and logged as a warning at startup. The browser tests' admin server uses the new test-only switch `TEST_ALL_ADMINS` (every account is admin; never set in production).


### Fixed
- **Titanium gain from losing ships on purpose.** Salvage pays a share of the base titanium cost, but with the old maximum hall discount a ship cost only 25 % of it; at salvage level 10 every lost ship returned +25 % of its base titanium (seen live: 24,276,000 titanium attacker salvage in one battle). With a ship price of at least 40 % (collective 34 %) and 15 % salvage, losses are always a net loss, including terran recycling (15 % of the base value of all destroyed ships). New unit test: salvage + recycling of own losses stay below the paid value (credits + titanium × `MARKET_BASE_PRICE`) for every combat ship of every race at maximum hall discount and maximum salvage level. Save format and protocol are unchanged.

## [0.63.5] - 2026-12-10

### Added
- **Collapsible panels**: `Panel` takes an optional `collapseId`; the heading then becomes a toggle button (`aria-expanded`, ▾/▸ marker, title “Collapse”/“Expand”) and the panel body is hidden while collapsed, the `aside` (e.g. queue fill and “Clear”) stays visible. The state is stored per ID in `localStorage` (`quadrant-reign.collapsed-panels`, `game/collapsed.ts`) and applies across reloads and games. Used for all queue panels (`queue-<kind>`) and the in-progress panels of quadrants, shipyard and research.
- Unit test for the stored collapse state; browser tests that “Queue”/“Build” buttons keep their screen position (six ship entries, a build growing “Ships in progress”, the first building entry making the hidden queue appear; also on 360–412 px phones), plus collapse/expand and reload.

### Changed
- **Buttons stay in place after a click**: `ActionButton` now holds its screen position for 2 s after a click (`useHoldPosition` in `components/ui.tsx`). When content above grows or shrinks (queue, in-progress list, a hidden queue appearing), the page scrolls by the same distance, so quick repeated clicks hit the same button instead of the row that moved in from above. Only the last clicked button holds; wheel, touch scrolling, keys or the next pointer press release it. The queue's own ↑/↓/✕ buttons opt out (`holdPosition={false}`). The queue header reserves the height of the “Clear” button so the first entry doesn't change it.

## [0.63.4] - 2026-12-10

### Changed
- **Icons instead of text, step 2: event kinds** (backlog priority 2, item 1): every event in “Recent events”, the reports list and the return summary starts with a kind icon (combat, espionage, ship, building, research, quadrants, mission, market, admin, protection; queue events by order kind). Mapping in `components/EventIcon.tsx` (display only). Combat and espionage events add ✓/✗ for the outcome from your point of view, with the accessible name “Successful for you”/“Lost for you” (`events.outcome`). Seven new icons (build, ship, research, mission, admin, success, failure).
- Report filters Combat/Espionage/Economy get icons; on screens up to 720 px only the icons are shown (“All” stays text).
- **Building icons** (backlog priority 2, item 3): nine own icons (spaceport: landing pad, titanium mine: ore cart, dock: anchor, scout station: radar dish, construction hall: sawtooth-roof workshop, nanite factory: hexagons, resource bunker: vault, underground hangar: bunker in a mountain, intelligence center: agent with hat), keyed by `BuildingId` (the type check enforces one per building). Shown before the names in the command centre's empire table and in the quadrants facilities table; the empire table keeps values on one line so the name column takes the rest.
- New browser tests for event icons and filters (desktop and 360/412 px) and for the building icons.

## [0.63.3] - 2026-12-10

### Changed
- **Icons instead of text, step 1** (backlog “Icons und Grafiken statt Textwüste”, priority 1 of the inventory): own stroke icons as inline SVG (`components/Icon.tsx`, 24 px grid, `currentColor`, so every theme colours them). Icons with a name keep it as visually hidden text (screen readers, tests) plus a `title` hint; names come from `de.ts`/`en.ts`.
  - Status bar: icon next to each value instead of the label line above it. On a 360 px phone the header (status bar and navigation) shrinks from 348 to 257 px.
  - Costs (`Cost`) and quest rewards show the number with a credits/titanium icon instead of “Cr”/“Ti” (new `Amount`); the command centre's resource rows get icons too.
  - Navigation: menu groups, Feedback and Menu get icons; on screens up to 720 px they are icon-only buttons (44 px) in one row, badges sit as a small tag in the button corner.
  - Column headers for attack, defense, spy attack, spy defense and build time in shipyard, galaxy and combat calculator are icons; `data-label` in the mobile card view stays text.
- New browser tests for the icons (desktop) and the single-row navigation (360/412 px).

## [0.63.2] - 2026-12-09

### Added
- **Chat day separators** (backlog S): before the first message and between messages on different days the chat shows a separator with the date, or “Today”/“Yesterday” (`role="separator"`, theme colours). Days are computed in the player's time zone (`localDayKey`, `chatDayBreaks` in `game/chat.ts`, unit-tested including midnight in Berlin vs. UTC).
- **Selectable tone per notification type** (backlog S): six new Web Audio tone patterns (chime, ping, radar, fanfare, siren, bubbles) next to warning/success/notice. `NotifyChannel.tone` is `'auto'` (previous behaviour, by outcome) or a fixed sound; `parseNotificationSettings` treats unknown values as `'auto'`. Settings get a select and a preview button per type. If several types arrive in one tick, only the tone of the most urgent one plays (`soundFor`, `soundOf`).
- **Five new colour themes** (backlog S, for everyone): light *Sand* and *Arctic*, dark *Nebula* and *Amber*, and *High Contrast*. A new unit test checks WCAG contrast for every theme (text ≥ 7:1, dim/accent/states ≥ 4.5:1 on all backgrounds, primary buttons ≥ 4.5:1, race colours ≥ 3:1).

### Changed
- Light theme: `good` is slightly darker (`#157a3a`) to reach 4.5:1 on the background.

## [0.63.1] - 2026-12-09

### Added
- **Help and news outside the game** (backlog S): without a running game, `#help` (also `#help/<topic>`) and `#news` (also `#news/<version>`) are standalone pages like the guide (`InfoPage`: back to the start screen, language and theme menu) instead of waiting on the start screen until a game starts. The start screen links to the guide, help and news; the news link shows “New” for unread versions, and opening the standalone news marks them as read. In a game, help and news stay tabs as before. Without a game the help has no own values: `helpValues` leaves the `my…` fields empty and the “Your durations right now” paragraph is omitted.

## [0.63.0] - 2026-12-09

### Added
- **Intelligence center** (phase 63, new building `intelligenceCenter`, 3,000 Cr / 400 Ti): +2 % spy attack and spy defense per percent of quadrants with intelligence centers, up to +40 % (`INTELLIGENCE_CENTER_BONUS_PER_PERCENT`, `INTELLIGENCE_CENTER_BONUS_MAX`; effect cap at 20 % via `getBuildingEffectCap`). New `getIntelligenceCenterBonus()`; `getSpyAttackBonusParts`/`getSpyDefenseBonusParts` return a third part `building` (`SpyBonusParts`, `getSpyBonusFactor`), shown in the shipyard breakdown. AI profiles get `buildingMix.intelligenceCenter` 0.03 (construction hall share −0.03, unused since 0.62.0).
- **Known intel per empire**: `Empire.knownIntel` stores the latest successful own recon report per target with its tick; written in `resolveSpyMission`. Only visible in the own `PlayerView.self`. The web client reads it first and falls back to the event log for older games.
- New module `intel.ts`: `empireFromIntel`, `estimateDefenseFromIntel`, `estimateSpyDefenseFromIntel` (used by the client instead of its own copies) and `guessShipsFromScore` (ship estimate from the public score minus quadrants and buildings of a report).

### Changed
- **Tiered recon reports**: the content of a successful recon depends on spy attack / spy defense of the target (same values as the success chance, `getReconLevel`): below `RECON_EXTENDED_RATIO` (1.25) quadrants, buildings and resources (basic), from 1.25 also ships at home (extended), from `RECON_FULL_RATIO` (1.5) also research (full); without spy defense always full. `SpyIntel.ships` and `SpyIntel.research` are optional; `getIntelLevel` derives the level from what is present, so older reports count as full. The exchange code `[QR-INTEL v1 …]` omits `s=`/`r=` when not revealed (an empty field still means “none”). Reports show the level and “not revealed”, estimates of defense and spy defense are marked as lower bounds; the spy form shows the expected report level; the calculator notes when ships or research were not revealed.
- **The AI only knows other empires from its own recon** (replaces E13 from phase 2, where the AI used the real defense values). Attack, theft and sabotage use `knownIntel` no older than `AI_INTEL_MAX_AGE_TICKS` (60). Missing research is assumed equal to the AI's own; missing ships are estimated from the public score (`guessShipsFromScore` × `AI_GUESS_HOME_COMBAT_SHARE` 0.4). Recon targets are empires without a current report, lowest public score first (`AI_SPY_RECON_MARGIN_SHARE` removed); if a rolled theft or sabotage finds no target, the AI scouts instead. The shared spy cooldown `AI_SPY_TARGET_COOLDOWN_TICKS` still applies to human targets across all AI, but AI targets are only locked by the AI's own mission (`isSpiedRecentlyByAi(state, target, spyingId)`). Drakonid AI `spiesPerQuadrant` 0.05 → 0.15.
- `npm run simulate` (5 seeds, 600 ticks, 20 AI): AI-on-AI attacks 4,228 (59 % success) → 1,180 (80 %), AI-on-AI recon 1,145 → about 8,900, attacks on passive players 7 → 0, on active players 2 → 4; average AI quadrants at the end 705 → 1,031.

Save format 21 → 22 (`intelligenceCenter: 0`, `knownIntel: {}`). Protocol version 29 → 30.

## [0.62.0] - 2026-12-09

### Changed
- **Construction halls rebalanced** (phase 62, backlog M). `CONSTRUCTION_HALL_DISCOUNT_PER_PERCENT` 0.025 → 0.05 and `CONSTRUCTION_HALL_DISCOUNT_MAX` 0.5 → 0.75, so the maximum is reached at 15 % hall share instead of 20 % (`getBuildingEffectCap` follows). Before, a hall only matched a spaceport at ship spending of 80 credits per tick and quadrant, which no economy reaches; a simulation (20 AI, 5 seeds, 600 ticks) showed AI empires with halls at −28 % score compared to AI without halls. Nine variants were simulated (maximum at 10, 15 and 20 % share); 5 %/75 % gives +7 % score and +19 % attack power compared to no halls without making halls mandatory. Help, ship tooltips and costs read the constants.
- **AI builds construction halls by calculation** instead of a fixed share of its building mix. New `aiHallsWorthIt()`: a hall saves `CONSTRUCTION_HALL_DISCOUNT_PER_PERCENT` × 100 / quadrants of the ship spending (`shipBudgetShare` × (credits + titanium × reference price) per tick); if that is at least the credits of one spaceport × `AI_HALL_WORTH_FACTOR` (1), `aiBuildingTargets` plans halls up to the effect cap, otherwise no further ones (existing halls are kept). `buildingMix.constructionHall` is no longer used. Simulation: score 17,783 and attack 3,623 at tick 600 (fixed share 17,101 / 3,452, no halls 15,994 / 2,900). `npm run simulate`: AI-on-AI attacks per target and 100 ticks 5.41 → 7.05 (success 68 % → 59 %), attacks on passive players 13 → 7, first attack at tick 107 (was 108).

Protocol version and save format unchanged. Existing empires with more than 15 % halls have halls above the effect cap after the update.

## [0.61.2] - 2026-12-09

### Added
- **Opponent races in single player** (backlog P). `NewGameOptions` gets `raceMode` (`'cycle' | 'random' | 'custom'`, default `cycle`) and `opponentRaces`. `random` draws the races with the core PRNG (`createRng`/`nextInt`) from the game seed on a separate stream, so the same seed gives the same opponents; `custom` takes one race per opponent and fills missing or unknown entries in turn. The start screen gets a select "Opponent races" and, for "Choose yourself", a grid with one select per opponent. When a race appears more often than it has AI names, names repeat with Roman numerals ("Sylvaris II").

### Changed
- **Up to 15 AI opponents** instead of 3–5. The limits moved from `apps/web/src/game/setup.ts` to `SINGLE_PLAYER_MIN_OPPONENTS` (3) and `SINGLE_PLAYER_MAX_OPPONENTS` (15) in `constants.ts`. Measured: with 15 AI empires a tick (`runAiTurns` + `advanceTick`) takes about 3 ms on average and the save is about 1 MB after 600 ticks.

## [0.61.1] - 2026-12-09

### Changed
- **Large numbers abbreviated** (backlog I). New `I18n.fmtShort()` abbreviates integers from `SHORT_NUMBER_FROM` (100,000, display setting in `apps/web/src/i18n/i18n.ts`, not balancing) with one decimal and the suffixes k/M/B/T/Q from `common.numberSuffixes` (same in German and English), separated by a non-breaking space; rounding across a step boundary moves to the next suffix (999,960 → "1 M"). New component `<Num>` in `components/ui.tsx` shows the short form with the exact number as tooltip (`common.exactNumber`) and `aria-label`; click, tap, Enter or Space toggle between short and exact form. Used in the status bar (resources and income), the command center resources, ranking points and gap, galaxy points, market amounts, `<Cost>` and the treemap labels; the history chart axis uses `fmtShort`. Inputs, help texts, calculators and report texts stay exact.

## [0.61.0] - 2026-12-09

### Added
- **Fleet return in the attacker's combat report** (phase 61). The `COMBAT` event for `role: 'attacker'` carries two new optional fields: `survivors` (surviving ships on their way home, `{}` on total loss) and `returnTick` (tick on which they are back, omitted on total loss; same counting as `SpyReport.returnTick`). The defender's event and `CombatReport` itself (also used by the hostility log) are unchanged. The reports view shows a "Return" row with the ships and the tick, or "None of your ships survived."; older reports without `survivors` show no row. Background: a player believed a lost attack had destroyed the whole fleet, although the loser loses at most about 60 % (`LOSER_BASE_LOSS_RATE` × ratio, capped by `LOSER_LOSS_RATIO_CAP`) and the survivors fly home. Protocol version and save format unchanged (additive optional fields).

## [0.60.4] - 2026-12-09

### Changed
- **Shipyard: per-value tooltips** instead of the ⓘ button next to each ship name. Every value cell (attack, defense, spy attack/defense, cost, build time) is a text-like button (`ValueTip` in `components/ui.tsx`) that opens a tooltip on mouse hover, tap/click or Enter (Escape or blur closes it). The tooltip shows that value's line from `getShipStatsBreakdown` (base → final, bonuses), stat tooltips add the formula. Values with a bonus get a dotted underline. The tooltip is `position: fixed` (panels scroll horizontally and would clip it) and kept inside the viewport (`tipPosition`).
- Attack, defense and spy values in the shipyard show the final value with all bonuses instead of the base value from `SHIPS`.

## [0.60.3] - 2026-12-09

### Added
- **System notifications** while the window is hidden: new channel `system` per notification kind (defaults: attacks, own battles, direct messages), a "System" column and a permission block in Settings (permission is only requested by a button). `useNotifications` passes every batch to `useBackgroundAlerts`, which shows the kinds with `system` via `registration.showNotification` (or `new Notification` without a service worker), one per kind (`tag`). Toast and system notification share their text (`game/notificationText.ts`).
- Clicking a notification: the service worker focuses an open window and sends `NAVIGATE` with the hash (report or chat), or opens a new window at that address (`notificationclick` in `build/serviceWorker.ts`).
- **App badge** (`navigator.setAppBadge`): unread chat messages plus notifications missed while hidden; the missed part resets when the window becomes visible again.

### Changed
- Command Center: with several open missions the panel shows one at a time with ‹ / › buttons and "Mission n of m" (wraps around; the selection is clamped when a mission is completed).


### Fixed
- Range inputs no longer inherit the padding, border and background of text inputs, so the volume slider reaches the end at 100 %; they use the theme accent colour.

## [0.60.2] - 2026-12-09

### Added
- **Install panel** in Settings ("App", `components/InstallPanel.tsx`): an "Install app" button when Chromium fires `beforeinstallprompt` (captured early in `main.tsx`, `listenForInstall` in `src/pwa.ts`), Add-to-Home-Screen steps on iOS/iPadOS, a hint to the browser menu elsewhere, and a confirmation once installed or running standalone.
- **Manifest shortcuts** to Command Center, Shipyard & Fleet, Galaxy and Reports. The web app manifest is now generated at build time from the language files (`build/manifest.ts`): `manifest.webmanifest` (German, like `<html lang>`) plus `manifest.<lang>.webmanifest`; the client points `<link rel="manifest">` to the current language. The static `public/manifest.webmanifest` is gone; the dev server serves the same files.
- **Persistent storage**: `navigator.storage.persist()` is requested automatically when running as an installed app or right after installing; the App panel shows the status and offers a button otherwise.

### Changed
- `de.ts`/`en.ts` import `./newsItems.ts` with extension, because the Vite config now loads the language files (avoids the native config loader warning).

## [0.60.1] - 2026-12-09


### Fixed
- **Service worker update flow** (PWA): a new service worker no longer calls `skipWaiting` on install while an older one is active. It used to take over at once and delete the old cache under pages still running the old build, so lazily loaded chunks (the gameplay guide) could fail. Now only the first install takes over immediately; an update waits until the client sends `SKIP_WAITING` (`src/swMessages.ts`) or all windows are closed.
- "Reload now" in the update notice activates the waiting worker (`activateUpdate` in `src/pwa.ts`, waiting for a still-installing worker up to 15 s and for the takeover up to 5 s) and then loads the new build. When `version.json` reports a new build, the client calls `registration.update()` right away. Other open windows reload when the controller changes, because their old files are gone from the cache.

### Changed
- News: the publish times of 0.57.1–0.60.0 now match their commits (they were later than the actual time).

## [0.60.0] - 2026-12-09

### Added
- **Test tick endpoint** (phase 60): new server option `TEST_TICK_ENDPOINT` (default off). When on, `POST /test/tick` from a loopback address runs a tick at once and reschedules the next one (like `GameServer.tickNow`) and answers `{ "tick": n }`; other addresses get 403, other methods and paths 426 as before. The server logs a warning on start. Not set in `deploy/`; never enable it in production.

### Changed
- E2E: the admin test server enables the endpoint, and the admin hostility test triggers the two spy travel ticks instead of waiting for them (about 3 s instead of 13–22 s). Its tick is back at 10 s, which keeps the editor tests calm.
- E2E: screenshots are skipped in CI (`e2e/test.ts`, `E2E_SCREENSHOTS=1` turns them back on), the notification test starts one tick before the fleet lands (`fleetArrivingSession`), and the gameplay guide test loads all images at once. CI jobs: chromium 3:39 → 3:03, mobile 2:05 → 1:32, iPhone shards 2:30 → 2:08.
- E2E: status and event text checks look inside `<main>`, because the notification toasts repeat event texts in a second `role="status"` region.

## [0.59.0] - 2026-12-09

### Added
- **Research slots** (phase 59): `RESEARCH_TIER_SLOTS = { 3: 4 }` – an empire can have at most four of the ten tier-3 research projects. A research takes a slot from level 1 on or while it is in progress (`getStartedResearchLevels`, `getUsedResearchSlots`, `hasFreeResearchSlot`). New rejection reason `RESEARCH_SLOTS_FULL` for `START_RESEARCH` of an unstarted research and for `QUEUE_ADD` (planned queue entries count). Started research can always be raised; empires already above the limit keep everything and cannot start a new tier-3 research until they are below it. No save format change.
- **New action `ABANDON_RESEARCH`** (`empireId`, `research`): sets a slot-limited research to level 0 without refund and removes its queue entries; reasons `RESEARCH_NOT_ABANDONABLE` (tier without slots), `RESEARCH_NOT_STARTED`, `RESEARCH_IN_PROGRESS`. New event `RESEARCH_ABANDONED` (`research`, previous `level`). Protocol version 29.
- Research view: slots taken per tier in the table and the tree (tree nodes of a full tier get the state `full`), "Abandon" button with confirmation, help text.

### Changed
- `isResearchAvailable` respects the slots. AI research plans name two more tier-3 research projects per race (e.g. invasion doctrine and salvage teams for Drakonids, Chitari and Pyrarchs, bulwarks and carrier docks for Terrans), so each AI fills its four slots with fitting research. Simulation (20 AI, 3,000 ticks, 3 seeds): AI average 12,337 vs 12,352 quadrants.

## [0.58.0] - 2026-12-09

### Added
- **Four new tier-3 research projects** (phase 58), max level 10 each, so every tier-2 research now leads to tier 3:
  - `planetaryBulwarks` (requires reinforced shields 3, extended capacity 2): +0.5 base defense per quadrant and level on top of `QUADRANT_BASE_DEFENSE` (new `getQuadrantBaseDefense`, used by `getDefensePower`, the combat breakdown and the calculator).
  - `salvageTeams` (requires reinforced shields 3, weapon technology 3): 5 % per level of the base titanium cost of one's own destroyed combat ships is returned after a battle, for attacker and defender (`getSalvagedTitanium`, rounded down; ships saved by underground hangars do not count). New optional report fields `attackerSalvaged` / `defenderSalvaged`, shown in the battle report; the combat calculator shows the expected own salvage.
  - `carrierDocks` (requires dock extension 3, extended capacity 3): +3 % total ship capacity per level, applied after the race bonus (`getCarrierDocksBonus`).
  - `invasionDoctrine` (requires weapon technology 3, reinforced shields 2): conquest rate `CONQUEST_RATE` + 0.5 percentage points per level (`getConquestRate`); race, attack status, size protection and the cap of own quadrants apply as before.
- Help (combat, facilities, formulas) names the new values.

### Changed
- AI research plans get the new research at the end (via `researchPlan`); simulation (20 AI, 1,500 ticks, 3 seeds) unchanged, as the AI does not reach them in that time.
- Save format 21 (migration 20 → 21 adds the new research at level 0), protocol version 28.

## [0.57.2] - 2026-12-09

### Added
- **Installable app (PWA)**: web app manifest (`public/manifest.webmanifest`, relative `start_url`/`scope` for any sub path), own app icon (SVG plus 192/512/180 px PNGs rendered with `npm run icons -w apps/web`), favicon and `theme-color`, which follows the selected theme.
- **Service worker** generated at build time (`build/serviceWorker.ts`, `sw.js` with the list of built files and the build id in the cache name): pages network first with the cached app as offline fallback, other files cache first (`ignoreVary`, because `Vary: Origin` would otherwise miss module scripts), `version.json` always from the network so the update notice keeps working, old caches removed on activation. Registered only in production builds. The single-player game now loads and runs offline once it has been opened. Client only.

## [0.57.1] - 2026-12-09

### Added
- **Text and sound notifications**: a short notification (toast, `aria-live`) for new events – attacks on you and noticed espionage, own battle results, spy reports, completed construction/research, missions, market fills and expiries, direct messages (online; not while the chat is open). Several events of one kind per tick are combined into one notification with a count and the latest event; "Report" opens the report, "Open chat" the chat. Classification and grouping in `apps/web/src/game/notifications.ts` (unit tests), sounds generated with Web Audio (`sound.ts`), no audio files. On loading a game everything present counts as seen.
- **Settings view** in the menu: text and sound on/off per kind, volume, mute all, test sound. Stored with language and theme in `localStorage`. Defaults: text for everything except completions, sound for attacks and direct messages. Client only.

## [0.57.0] - 2026-12-09

### Added
- **Effective ship values explained** (phase 57): an ⓘ next to every ship name in the shipyard lists attack, defense, spy attack, spy defense, cost and build time as base value → effective value with the race, research and building parts. New `getShipStatsBreakdown` in `game-core/src/explain.ts`; a unit test checks it against the rule functions for every race and ship.
- **Help topic "Formulas & durations"**: your current durations (facility, quadrant purchase, ships, research per tier, fleet and spy travel; new `getDurationOverview`) and the formulas for points, attack and defense power, losses, size protection, conquest and espionage, with numbers from `constants.ts`.

### Changed
- The web build splits libraries (`vendor`) and language files (`i18n`) into their own chunks (`build.rolldownOptions.output.codeSplitting`): no more chunk size warning (one 702 kB bundle before, at most 278 kB per file now), and libraries stay cached across versions.
- Spy attack and spy defense bonuses are available as `getSpyAttackBonusParts` / `getSpyDefenseBonusParts`; `getSpyAttackPower` and `getSpyDefensePower` use them (same results).

## [0.56.1] - 2026-12-09

### Added
- **Research tree shows prices**: every node shows the cost of its next level below the level (red when the credits are short, like in the table), "Max level" once maxed. Locked research shows its price too. Client only.

## [0.56.0] - 2026-12-09

### Added
- **Missions with requirements, several at once** (phase 56): a mission definition gets optional `requires: { missions?, conditions? }` – completed missions and/or conditions in the game, expressed with the existing goal types (e.g. `research economicDevelopment ≥ 2`). Each mission appears once its requirements are met and stays active until completed, even if a condition no longer holds. The tutorial (first 11) stays a chain of one mission at a time; every later mission requires its end, after which several can be open at once (5 right after the tutorial).
- `Empire.missionsDone` and `Empire.missionsActive` (in unlock order) replace `missionIndex`. `completeMissions` unlocks and credits repeatedly until nothing changes; new event `MISSION_UNLOCKED` for each newly unlocked mission that is still open at the end of the tick. New helpers `getActiveMissions`, `isMissionUnlocked`, `getNewlyUnlockedMissions`, `withUnlockedMissions`.
- **Five new missions** (22 in total): 3 nanite factories (20,000 Cr), spy defense 250 (after 100 quadrants, 200,000 Cr), repel an attack (50,000 Cr), one research at level 10 (after tier 2 and once a research is at level 5, 1,300,000 Cr) and 500 quadrants (after 200, 2,600,000 Cr). New goal types `spyDefensePower`, `researchMaxLevel`, `defensesWon`; the reward rule test models them.
- **Attack and espionage statistics** in the reports tab: own attacks (won/lost), attacks on you (repelled/lost), own spy missions (succeeded/failed) and noticed espionage against you (repelled/suffered). New counters in `EmpireStats`: `attacksWon`, `attacksLost`, `defensesWon`, `defensesLost`, `spySucceeded`, `spyFailed`, `spyRepelled`, `spySuffered`; counted on arrival. Espionage against an empire counts only when it is noticed (everything except an unnoticed successful recon, or when traced).

### Changed
- The command center lists all active missions, each with progress, reward and "Go there"; the heading shows how many are complete. Help text and the admin empire details follow.
- **Save format version 20**: `missionIndex` becomes `missionsDone` (all missions before it in the phase 55 chain) and `missionsActive` (whatever the new requirements unlock); already fulfilled missions are credited on the next tick. New counters start at 0. **Protocol version 27**: server and web interface must both be 0.56.0.

## [0.55.0] - 2026-12-09

### Added
- **New missions** (phase 55), now 17 in total, the tutorial covers the first 11:
  - `queueOrder` after the mines: add an order to a queue (new goal type `queued`, counter `stats.queued` per `QUEUE_ADD`), 5,000 Cr.
  - `firstTrade` before the combat ships: place a market offer or trade with the system trader (goal type `trades`, counter `stats.trades` per `PLACE_ORDER`/`SYSTEM_TRADE`), 5,000 Cr.
  - `defendEmpire` before the first attack: defense power 500 at home (goal type `defensePower`, `getDefensePower` rounded down; about the attack power of an AI of the same size), 150,000 Cr.
  - `researchSettlementLogistics` before 200 quadrants (goal type `research`), 250,000 Cr.
- **Reward rule** `MISSION_REWARD_COST_FACTOR` (1.1): a mission that requires building, buying or researching pays back at least 110 % of what it costs the most expensive race on the cheapest path (titanium at `MARKET_BASE_PRICE`). A new unit test plays the chain through a cost model for every race and enforces it.

### Changed
- Rewards raised accordingly and rounded up (to 5,000 / 10,000 / 50,000 by size): spaceports 15,000 (was 10,000), 10 quadrants 30,000 (15,000), first research 70,000 (20,000), 100 quadrants 100,000 Cr + 4,000 Ti (40,000 + 4,000), tier 2 300,000 + 5,000 Ti (50,000 + 5,000), scout stations 40,000 + 5,000 Ti (30,000 + 5,000), 200 quadrants 450,000 + 8,000 Ti (80,000 + 8,000), tier 3 500,000 + 10,000 Ti (100,000 + 10,000).
- **Save format version 19**: `missionIndex` is mapped by mission id, so every player stays on the same mission; inserted missions before it count as skipped. New counters start at 0. **Protocol version 26** (new `MissionId`s and counters): server and web interface must both be 0.55.0.

## [0.54.1] - 2026-12-09

### Added
- **Clear a whole queue**: every queue panel (facilities, quadrants, ships, research) gets a "Clear" button while it has entries. After a confirmation ("Remove all n entries … nothing has been paid yet") the client sends one `QUEUE_REMOVE` per entry; at most `QUEUE_MAX_ENTRIES` (10) actions, well below the server's message burst. Client only, no protocol change. Backlog block S.

### Changed
- The hint of the mission "Reach 200 quadrants" mentions settlement logistics (phase 54) as the way to colonial administration.

## [0.54.0] - 2026-12-09

### Added
- **Settlement logistics** (phase 54): new research `settlementLogistics` (tier 2, requires economic development 2, max level 10). Each level shortens annexation by `effectPerLevel` 0.05 of the race's annex duration: `getAnnexTicks` = max(`MIN_BUILD_TICKS`, ceil((ANNEX_TICKS + race buildingTicks) × (1 − 0.05 × level))), at level 10 20 → 10 ticks (Terrans 15 → 8, Sylphs 10 → 5). Applies to new annex orders (direct and queued); running ones keep their remaining time.
- The help explains the annexation time and the new research.

### Changed
- **Prerequisites**: colonial administration now requires settlement logistics 2 (was economic development 3), the pioneer program settlement logistics 3 (was economic development 5). This gives economic development a tier-2 branch; existing levels are kept, the new prerequisites only lock further levels.
- AI: `researchPlan()` puts missing prerequisites in front of each plan step (`withPrerequisites`), so plans never stall on a locked step. Simulation (20 AI, 1,500 ticks, 3 seeds): AI average 3,426 instead of 3,439 quadrants, 89,130 instead of 87,312 points, attacks on players unchanged.
- **Save format version 18**: existing empires get the new research at level 0. **Protocol version 25** (new `ResearchId`): server and web interface must both be 0.54.0.

## [0.53.1] - 2026-12-09

### Added
- **Research tree view**: the research tab can switch between the existing tables and a tree (choice stored per browser under `quadrant-reign.research-view`). The tree shows one column per tier and draws an SVG line from every prerequisite to the research that requires it; the line is solid in the accent color when the requirement is met (`getMissingRequirements`) and dashed while it is not. Nodes show level and state (running, maxed, locked, available); selecting one shows its row (effect, cost, prerequisites, research/queue buttons) below the tree. Columns are ordered by the barycenter of their prerequisites to reduce crossings (`apps/web/src/views/researchTree.ts`, client only); lines are measured from the rendered nodes and follow resizes.

## [0.53.0] - 2026-12-09

### Added
- **Pioneer program** (phase 53), the colonization research from the reference list: `pioneerProgram` (tier 3, requires economic development 5, max level 10). Pioneers open up `level × 0.1 / (1 + quadrants / PIONEER_HALF_EFFECT_QUADRANTS)` quadrants per tick (500: at 500 quadrants half as many, at 1,500 a quarter). Fractions accumulate in the new `Empire.pioneerProgress`; whole quadrants are added empty right after annexed quadrants arrive, using the research level and quadrant count from the start of the tick. They send `QUADRANTS_ARRIVED` with the new optional `pioneers: true` ("Pioneers opened up n new quadrant(s)"). New `getPioneerQuadrantsPerTick` and `getTicksToNextPioneerQuadrant` in `modifiers.ts`, `tidyFraction` in `math.ts` (also used by the spy action pool).
- The quadrant view shows the pioneer rate and when the next quadrant arrives; the help explains the formula.

### Changed
- AI: every research plan ends with the pioneer program. Moving it up for Terrans, Nyxari and Lumen cost the Lumen about 15 % of their quadrants in the simulation (at AI sizes of thousands of quadrants it adds little but takes ten tier-3 research slots).
- **Save format version 17**: existing empires get `pioneerProgress: 0` and the new research at level 0. **Protocol version 24** (new `ResearchId`): server and web interface must both be 0.53.0.

## [0.52.0] - 2026-12-09

### Added
- **Spy action pool** (phase 52): `Empire.spyActionsUsed` is replaced by `spyActions`, a reserve of spy actions (fractions allowed). Every tick refills it by the rate, up to the capacity; each `SPY` uses one whole action (`NO_SPY_ACTIONS_LEFT` below 1). Rate = 1 + race bonus + 0.1 × rapid deployment; capacity = rate rounded up + 5 × operations reserve. Without research this is exactly the old behaviour. New module `spyActions.ts` with `getSpyActionsPerTick` (moved from `espionage.ts`), `getSpyActionCapacity`, `getAvailableSpyActions`, `refillSpyActions`, `spendSpyAction`. The refill at the end of the tick uses the research levels after the tick; new empires start with a full reserve.
- **Two research items from the reference list**: `rapidDeployment` (tier 3, requires cloaking fields 2): +0.1 spy actions per tick and level. `operationsReserve` (tier 3, requires cloaking fields 3 and defense grid 2): +5 stored spy actions per level; failed enemy spies lose `OPERATIONS_RESERVE_ENEMY_SPY_LOSSES` (2 %) more per level (multiplied with the race bonus in `getSpyLosses`).
- Galaxy spy form shows "Spy actions: x of y ready, +r per tick"; the admin details show the reserve; the help explains it.

### Changed
- The AI still sends at most one spy mission per turn; the pool does not change how often it spies.
- **Save format version 16**: `spyActions` = capacity − actions already used this tick; the new research starts at level 0. **Protocol version 23**: server and web interface must both be 0.52.0.

## [0.51.0] - 2026-12-09

### Added
- **Two research items from the reference list** (phase 51): `dockExtension` (tier 2, requires deep drilling 2): +1 ship capacity per dock and level (new `getDockShipCapacity`, used by `getShipCapacity` and the quadrant view). `traceAnalysis` (tier 3, requires defense grid 2): 10 % chance per level that a successful spy mission against you reveals its sender. The roll uses the state PRNG only when the target has the research, so existing random sequences are unchanged. A traced mission sends `SPY_INCIDENT` with `attackerId` and the new optional `traced: true`, also for successful recon, which otherwise goes unnoticed. Reports name the sender ("Sender (trace analysis)").
- AI: the Collective moves dock extension and the Umbrites trace analysis up in their research plans; all other plans pick both up at the end.

### Changed
- **All research goes up to level 10** (before: reinforced shields, extended capacity, cloaking fields and defense grid 8, modular shipyards and colonial administration 5, hyperdrive 2).
- **Hyperdrive** now gives −1 tick travel time per level instead of −2 (level 10 = −10 ticks; Drakonids reach the 1-tick minimum at level 9). **Colonial administration** gives −2.5 % annexation cost per level instead of −5 % (level 10 = −25 %, as level 5 before). Existing levels keep their number and lose half their effect; players can research further.
- Modular shipyards stay at −1 tick per level with a minimum ship build time of 1 tick (Sylphs reach it at level 9).
- `intelToProfile` fills research levels missing in older recon reports with 0.
- **Save format version 15**: existing games get the new research with level 0. **Protocol version 22** (new `ResearchId` values): server and web interface must both be 0.51.0.

## [0.50.0] - 2026-12-09

### Added
- **Research plans for the AI** (phase 50): `AiProfile.researchPriority` is replaced by `researchPlan`, a list of `ResearchStep`s (`[research, level]`). `chooseResearch` takes the first step that is unlocked and not reached yet; research without a step is never chosen. Every race has its own plan derived from its bonuses (e.g. Drakonids weapon technology, reinforced shields and hyperdrive first, Nyxari cloaking fields, Umbrites defense grid, Korund and Sylphs deep drilling). Plans are built with `researchPlan(steps, finish)` in `constants.ts` and always end with the whole tree at max level, so the plan sets the order and long games still research everything.
- **Payback for economic research**: economic development and deep drilling come before the plan when the next level pays for itself within `researchPaybackTicks` (80, Lumen 120): research duration + cost / extra yield per tick (spaceports or mines × base yield × bonus per level; titanium valued at the market reference price). Capped at the highest level the plan has for that research. New `aiResearchPaybackTicks`, `aiResearchTarget`, `AI_PAYBACK_RESEARCH`.
- `npm run simulate` prints, per AI race, quadrants, points, credits and titanium per tick and the research levels at the end.

### Changed
- **AI researches first**: `runAiTurn` now starts research before building, trading and ships. While the AI is saving for its next research, building, ships and annexation leave its cost untouched (`spendableAfterResearch`; before, only annexation did). Research is limited by its duration, so a tick without running research is lost. In the simulation (20 AI, 1500 ticks) AI empires reach about twice as many quadrants (1787 → 3524) and research levels; attacks and espionage on players stay about the same.
- The saving threshold is per profile (`researchSavingTicks`, 10; Lumen 20, Korund and Sylphs 6) instead of the global `AI_RESEARCH_SAVING_TICKS`, which is removed. Protocol and save game format unchanged.

## [0.49.0] - 2026-12-09

### Added
- **Admin: all details of an empire** (phase 49): new client message `ADMIN_EMPIRE_QUERY { requestId, empireId }` (admins only, otherwise `NOT_ADMIN`) with the answer `ADMIN_EMPIRE_DETAIL { requestId, tick, empire, chat }`: the complete `Empire` from the game state (`null` for unknown IDs) and its latest `ADMIN_CHAT_MESSAGES` (20) messages in the **general** chat (`ChatService.recentGeneral`). Rooms and direct messages are never included.
- **Combat report explained** (backlog R): the `COMBAT` event gains an optional `breakdown` (`CombatBreakdown` with a `PowerBreakdown` for attack and defense: ship power, quadrant base defense, combined bonus, chance factor). Each side sees its own bonuses one by one (race, research, scout stations) and its own loss rate; of the other side only the combined bonus. New `getAttackBonusParts`, `getDefenseBonusParts`, `combatBreakdownFor`, `getForceRatio`; `settleBattle` also returns the loss rates. The report shows both powers broken down, the balance of forces, your loss rate and a short explanation.
- Spy reports: `SpyReport.returnTick` (tick when the surviving spies are home again). Recon reports show the estimated defense power and espionage defense of the target (same formulas as the attack form and the combat calculator); the spy form says "success chance of the mission" and explains losses and return in an info button (backlog R).
- Admin editor (`#admin/<id>`): new panels with points, production per tick, newbie protection, attack status, right of revenge, current mission, launched attacks/spy missions, spy actions this tick; research levels and running research; orders in progress and queues; all fleets (outbound and returning) and ships at home; latest general chat messages. The client asks again on every tick.

### Changed
- **Spy missions take time** (backlog R): spies travel `SPY_TRAVEL_TICKS` (2) ticks to the target and as long back. `SPY` now launches a `Fleet` with the new optional `mission` (`FLEET_LAUNCHED`/`FLEET_RETURNED` carry `mission` too); the mission is resolved on arrival in `advanceTick`, which is when report, loot and incident happen. Spies away do not count towards espionage defense. `resolveSpyMission` returns `{ state, survivors, events }`. Fleet movements, reports (espionage filter), the admin's incoming fleets and the help show spy missions.
- **Protocol version 21**: server and web interface must both be 0.49.0. Save game format unchanged (new fields are optional).

## [0.48.1] - 2026-12-09

### Changed
- **"While you were away"**: `AwaySummary.completed` gains `buildingsByType` (finished facilities per type). The panel shows "New facilities: 300× Spaceport, 109× Titanium Mine" in its own line instead of only the total in "Completed".

## [0.48.0] - 2026-12-09

### Added
- **System trader** (phase 48, player feedback #17): new action `SYSTEM_TRADE { side, count }`. The system buys titanium at the lower and sells at the upper edge of the price band (`getPriceBand`, ±`MARKET_PRICE_BAND` around the reference price), immediately, without an order, without a fee and without a minimum amount. Rounded in the system's favour (buying rounds credits up, selling rounds down). New `getSystemTradeQuote`, `checkSystemTrade`, `applySystemTrade` in `market.ts`; reasons `UNKNOWN_TRADE_SIDE`, `INVALID_COUNT`, `INSUFFICIENT_CREDITS`/`INSUFFICIENT_TITANIUM`.
- New event `SYSTEM_TRADE { side, titanium, credits, priceCents }`, shown under "Economy" in the reports.
- Market view: panel "Trade with the system right away" with both prices, amount (with Max), preview and button. Help and `docs/gameplay*.md` describe it.

### Changed
- System trades do not count towards `market.current`, the price history or the reference price, so emergency sales at −50% do not move the band.
- **Protocol version 20** (new action and event): server and web interface must both be 0.48.0. Save game format unchanged.

### Notes
- The AI does not use the system trader yet; whether it should (as an emergency outlet) is a backlog item to be checked by simulation.

## [0.47.1] - 2026-12-09

### Added
- **Combat calculator: minimum fleet** (player feedback #15): new `getMinimumFleetForSureWin(attacker, defender, available)` in `calculator.ts` fills a fleet from the available ships, weakest attack ships first, and takes only the smallest count of the last type that wins even with the worst random roll. Returns `{ fleet, sufficient }`; when the ships at home are not enough, all attack ships are included and the calculator says so. New "Minimum fleet" button.

### Changed
- Combat calculator starts with an empty fleet (was: every combat ship at home) and lists only own ships with attack > 0; "All ships at home" also only takes those.
- **"While you were away"** (player feedback #16): `AwaySummary.completed` gains `shipsByType` (finished ships per type) and `research` (per research the level before the first and after the last completed level, in order of first completion). The panel shows "New ships: 5× …" and "Research: Weapon Technology 0 → 2" instead of totals.


### Fixed
- **Screenshots in "How to play"** (player feedback #18) were last generated with 0.37.0. The screenshot script (`apps/web/screenshots`) failed since the tab groups and the longer newbie protection: it now opens tab groups first, and the demo game lets the AI play `NEWBIE_PROTECTION_TICKS + 10` ticks so an attack (and a combat report) is possible again. All pictures in `docs/screenshots/de|en` regenerated.

## [0.47.0] - 2026-12-08

### Changed
- **Score corridor open upwards** (phase 47, backlog N/Q): `SIZE_CORRIDOR_MAX` 2 → `Infinity`. Attacks and espionage are allowed against any larger empire; the lower limit `SIZE_CORRIDOR_MIN` (50%) stays. Nobody can reach safety by score alone. `getScoreCorridor` returns `max: Infinity`; `TARGET_TOO_LARGE` stays as a reason but is no longer produced while the constant is infinite. A finite value brings the upper limit back, including the UI.
- **Right of revenge** now only lifts the lower limit (the attacker may be too small for the victim's corridor); unchanged in code (`checkTarget`).
- Galaxy: "reachable: from …" instead of a range, corridor note and info text explain the open corridor and the conquest limit. Help (protection rules, combat) and `docs/gameplay*.md` updated.

### Added
- **Conquest limit** (phase 47): a victory conquers at most `CONQUEST_MAX_SHARE_OF_OWN` (1 = 100%) of the attacker's own quadrants (`getConquestCount` now takes `Pick<Empire, 'race' | 'quadrants'>`). Without a race bonus it only applies against targets more than ten times as large; it prevents an empire from multiplying its size with a single win. Applies to combat and combat calculator alike.

### Notes
- Checked by simulation (20 AI, 2 passive and 2 peaceful players, 5 seeds × 3,000 ticks; details in `planning/phase-047-open-corridor-upward.md`): practically neutral in an AI-only world (about 20 more upward attacks out of ~26,700, the AI only attacks weakly defended larger empires). Protocol version unchanged.

## [0.46.0] - 2026-12-08

### Changed
- **Base defense** (phase 46): `QUADRANT_BASE_DEFENSE` 5 → 1 per quadrant. In large empires it made up about 40% of the defense and made them hard to attack.
- **Newbie protection** 48 → 96 ticks (`NEWBIE_PROTECTION_TICKS`); the extra protection for late joiners still comes on top.

### Added
- **Size protection** (phase 46): if the attacker has more points than the defender (r = attacker / defender score), the defender's ship losses and conquered quadrants are multiplied by (1/r)^`SIZE_PROTECTION_EXPONENT` (2), i.e. 25% against an attacker twice its size. It stacks with the siege status. `getSizeProtectionFactor` in game-core, applied in `settleBattle`, so combat and combat calculator share it; the combat report has the optional field `defenderSizeFactor`.
- Combat calculator: shows the opponent's points (from the galaxy, or estimated from the input) and the size protection; `simulateCombat` takes an options object (`siege`, `attackerScore`, `defenderScore`).
- Help: base defense value and size protection.

### Notes
- Checked by simulation (20 AI, 2 passive and 2 peaceful players, 5 seeds × 3,000 ticks; details in `planning/phase-046-base-defense-size-protection.md`): about 2.9× as many attacks as before, much smaller gaps between empires (Gini of AI quadrants 0.25 instead of 0.41), passive newcomers keep 49 of 50 quadrants (37 before).

## [0.45.2] - 2026-12-08

### Added
- **Arrival times** (backlog P, client-only): the annexation form shows when bought quadrants arrive ("in 20 tick(s), at tick 145"), the attack form when the fleet reaches its target and when survivors return (twice the travel time). Online, the expected clock time is added. New component `TickEta` (duration from game-core, target tick from the player view, clock time via `finishEstimate`).
- **Info buttons (ⓘ)**: new component `InfoButton` that toggles a short explanation on click or tap (`aria-expanded`, `role="note"`, 40 px target). Used for the size corridor in the galaxy (why it exists, revenge exception), the market (shared by the whole match) and the shipyard (what attack and defense count for).
- Queues: every entry below the first one is marked "starts after the entry above"; the first entry is emphasized. The queue note explains that a waiting first entry holds back all entries below it.


### Fixed
- Annexation note and progress bar used the base `ANNEX_TICKS` instead of the empire's duration with race modifier (`getAnnexTicks`).
- Attack form note used the base `FLEET_TRAVEL_TICKS` instead of the empire's travel time with race modifier and hyperdrive research (`getFleetTravelTicks`).

## [0.45.1] - 2026-12-08

### Added
- **Quadrant counts in the galaxy and the ranking** (player feedback live #9, client-only): the own count is shown exactly; other empires show the count from the player's latest successful recon report as "~42" with its age ("120 ticks ago", tooltip with the report tick), or "?" if they have never been spied on. The data comes from the player's own `SPY_REPORT` events (`knownQuadrants` in `game/intel.ts`); `PublicEmpire` and the protocol are unchanged, so espionage keeps its value.

### Changed
- Galaxy: the "Last recon" column is replaced by the "Quadrants" column, which includes the age of the latest report.

## [0.45.0] - 2026-12-08

### Added
- **Dismiss ships** (phase 45, player feedback live #8): new action `DISMISS_SHIPS { shipType, count }` removes finished ships from the home sector at once, without a refund, and logs an event `SHIPS_DISMISSED`. `validateAction` rejects unknown ship types (`UNKNOWN_SHIP_TYPE`), invalid counts (`INVALID_COUNT`) and more ships than are at home (`NOT_ENOUGH_SHIPS`); ships in fleets or under construction cannot be dismissed. The AI never uses it.
- Shipyard: a "Dismiss" button per ship type with a confirmation step in the row ("Yes, dismiss" / "Cancel"); help text under "Ships & shipyard".

### Changed
- Protocol version 19 (new action and event): server and web interface must both be 0.45.0. The save format is unchanged.
## [0.44.4] - 2026-12-08

### Changed
- **Admin view with sub-tabs**: empires (overview and editor), attacks & espionage, chat reports, feedback and change log, each with its own address (`#admin`, `#admin/hostility`, `#admin/chat-reports`, `#admin/feedback`, `#admin/log`). Badges for open chat reports and unread feedback sit on their sub-tab. The entry panel for attacks & espionage and the back link on its page are gone; empire editor links (`#admin/<empire>`) are unchanged.

## [0.44.3] - 2026-12-08

### Added
- **Notice on hostile actions** (part of player feedback live #5): attacks on the home sector and noticed espionage since the player last looked appear in a notice above the open tab (up to three with links to the reports, tips for the defense, "Go to reports" and "Seen"). Badges on the "Military" group and the "Reports" tab count them. Opening the reports, "Seen" or closing the return summary marks them as seen. The read marker is stored per game in localStorage (`quadrant-reign.hostile-seen`); without a marker everything earlier counts as seen. game-core gets `isIncomingHostile`, also used by `countAlertsSince`.

### Changed
- **Navigation in two levels** (player feedback live #10): the 14 tabs are grouped into Empire (command center, quadrants, shipyard, research), Military (galaxy, combat calculator, reports), Trade (market), Community (ranking, chat) and Info (help, news). The second row shows the tabs of the open group; a group opens the tab last used in it. Badges for news, chat and hostile actions also appear on the closed group. Hash routes are unchanged.
- **Menu on the right**: language, theme, account, admin and leave game / log out / new game move into a drop-down "Menu" (closes on Escape or a click outside); the admin badge is shown on the menu button. "Feedback" stays next to it.
- E2E tests use a shared navigation helper (`e2e/nav.ts`).

## [0.44.2] - 2026-12-08

### Changed
- Quadrants view: the "Annex quadrants" panel moves above the facilities table (order: under construction, queues, annex quadrants, facilities).

## [0.44.1] - 2026-12-08

### Added
- Galaxy: panel "Fleet movements" with the own fleets underway (target, outbound or returning, ticks left, ships by kind), player feedback live #11. The list is a shared component `FleetMovements`, also used in the command center; online it adds the estimated time of arrival or return.

### Changed
- Quadrants view (player feedback live #13): facilities under construction and quadrant purchases share one "Under construction" list (sorted by ticks left) at the top, followed directly by the building and quadrant queues. `QueuePanel` gets `hideEmpty`; on this page empty queues are hidden. The separate panel for quadrant purchases in progress is gone.

## [0.44.0] - 2026-12-08

### Added
- **Repelled espionage in detail** (phase 44, player feedback): when a spy mission fails, the target's `SPY_INCIDENT` now carries `spiesSent`, `spiesLost` and the ships `sent`/`lost` per type (missing in older events). The event text reads e.g. "Recon by X repelled: 20 spies, 6 killed", and the report shows enemy spies sent and killed per ship type. Successful theft and sabotage stay anonymous without numbers; successful recon stays unnoticed.

## [0.43.0] - 2026-12-08

### Added
- Espionage form: number of selected spies and their combined spy attack; spy reports list ships sent and lost per type.

### Changed
- **Espionage with several ship types** (phase 43, player feedback): a spy mission can use every own spy ship type with spy attack, several types at once, instead of only the one with the highest spy attack.
  - Action `SPY` takes `spies: ShipCounts` instead of a number; `validateAction` accepts only own spy ships with spy attack (`NOT_A_SPY_AGENT`) and at most the ships at home. Protocol version 18.
  - Spy attack is the sum over all types sent. Losses are computed from the total number of spies as before and spread over the types proportionally (largest remainder first). Theft and sabotage caps count all ships sent.
  - `SpyReport` gets `sent` and `lost` per ship type (missing in older reports); the report view shows them.
  - Galaxy espionage form: a table of all spy ships with spy attack (count and "All" per type), the number of selected spies and the combined spy attack.
  - AI opponents keep building and sending only their strongest spy ship.

## [0.42.0] - 2026-12-08

### Added
- **Combat calculator** (phase 42): new tab `#calculator` that predicts an attack on an opponent's home sector.
  - Opponent input: race, quadrants, attack status, ships, defense belt, reinforced shields, scout stations and underground hangars. Own race bonuses, weapon technology and scout stations come from your empire.
  - Shows the defense power with its range from the random variance and a breakdown (ships, base defense of the quadrants, factor), the attack power, the exact chance to win, losses and conquered quadrants for average luck, and per own ship type how many more make the victory certain (button "+n").
  - `simulateCombat`, `getWinChance` and `settleBattle` in game-core: the combat formulas now take a narrow `CombatProfile` (race, quadrants, ships, research, buildings), and `resolveBattle` uses `settleBattle` for losses, conquest and recycling, so the real combat and the calculator share one code path. The win chance is computed in closed form for the two uniform random factors (±`COMBAT_RANDOM_VARIANCE`).
  - **Use in attack form:** with a target chosen (filled in from a report or picked in the "Target" field, which also sets race and attack status), the fleet goes to the galaxy's attack form for that target (`#galaxy/attack-<empire id>`); the form takes at most the ships at home. Closing the form returns to `#galaxy`.
  - Opponent from a report: pick one of your successful recon reports, open a report via `#calculator/<event id>`, or paste a report. Pasting accepts the exchange format `[QR-INTEL v1 …]` (`formatIntel`/`parseIntel`, language-independent, also inside chat text) and the selected report text in German or English (`parseReportText`; the race comes from the ship names or a known empire name).
- **Recon reports:** show the target's research levels and have the buttons "Copy report" (exchange format; a text field to copy by hand if the clipboard is unavailable) and "Open in combat calculator". The attack form in the galaxy links to the calculator when a recon report on the target exists.

## [0.41.3] - 2026-12-08

### Changed
- **Ships grouped by kind:** the fleet movements panel (fleets and home sector) and recon reports list combat ships and spy ships separately (`shipList` with an optional kind, `shipListByKind`). The unused `reports.ships` text was removed.

## [0.41.2] - 2026-12-08

### Changed
- **Sticky header on desktop:** the status bar and the tab menu stay at the top while scrolling (screens at least 721 px wide and 500 px high); on phones they scroll away as before. The header sits below the update banner if one is shown, and jump targets (help topics, forms) stay below it (`scroll-padding-top` from the measured header height via `useHeightVar`).

## [0.41.1] - 2026-12-08

### Changed
- **Wider number fields:** the ship counts in the attack form, the number of spies and the titanium amount in the market form use a wider input (`NumberInput`/`CountInput` option `wide`, 10rem), so numbers with 7 (ships, spies) and 9 digits (titanium) fit. A browser test checks the text width against the field.

## [0.41.0] - 2026-12-08

### Changed
- **AI market dynamics** (phase 41): the titanium price now follows supply and demand instead of never dropping below 3.60.
  - Each empire has a **break-even price** (`getTitaniumBreakEvenPrice`): the titanium price at which one of its spaceports and one of its mines yield the same, including race bonuses, economic development and deep drilling (4.00 without bonuses). The production multipliers are shared with the tick (`getCreditsMultiplier`, `getTitaniumMultiplier`).
  - **Building mix:** the AI's mine share is scaled by `1 + 2 × (price / break-even − 1)` (0 … 1.5); spaceports take the rest. Below half its break-even price the AI builds no new mines. Existing buildings are kept.
  - **Titanium target:** scaled by `break-even / price` (0.5 … 2): cheap titanium is stocked up, expensive titanium is sold earlier. Bargain buys go up to 80% of min(price, break-even).
  - **Selling:** the discount on the average price grows with the surplus (margin + 15% per target multiple above the sell threshold, at most 30%), but never below 50% of the AI's own break-even price. Without that floor a long AI-only simulation drove the price towards zero, because AIs mine more than they use.
  - **Buying:** at most 1.25 × the AI's own break-even price (was 1.25 × base price).
  - In a 20,000-tick AI-only simulation the price settles around 2.0 and mine construction stops; human trades move it from there.

## [0.40.1] - 2026-12-08

### Added
- **Max button for spy missions:** the spy form in the galaxy has a "Max" button next to the number of spies, like the build and ship forms. It selects all spies that are at home; its tooltip names the number, and it is disabled without spies.

## [0.40.0] - 2026-12-08

### Added
- **Three new facilities** (phase 40):
  - **Nanite factory:** −1% facility cost per percent of quadrants with nanite factories (up to −20%) and −1 tick facility build time per full 5% (up to −4 ticks). Stacks with the race bonuses; quadrant purchases are not affected.
  - **Resource bunker:** each bunker protects 5,000 credits and 1,500 titanium. Probes do not see the protected stock (recon reports show only the unprotected part) and theft only takes from the unprotected part.
  - **Underground hangar:** each hangar saves 4 combat ships of the defender's losses at home, the most valuable first, after all other factors (race, shields, attack status). Attacking fleets are not protected. The combat report shows how many ships the hangars saved.
  - Costs: nanite factory 3,000 Cr / 500 kt, resource bunker 2,000 Cr / 400 kt, underground hangar 2,500 Cr / 600 kt; standard build time.
  - The AI builds them too: every profile has shares for the three facilities, nanite factories only up to their effect cap. AI theft targets only count unprotected stock.

### Changed
- Save format version 14: existing games get the new facilities with 0 each. Protocol version 17.


### Fixed
- The quadrants view showed the base build time of facilities; it now shows the real one including race bonus and nanite factories (also used for the progress bar of running orders).

## [0.39.0] - 2026-12-08

### Added
- **Game server on Hetzner Cloud:** the multiplayer server runs around the clock at `wss://5-222-85-223.sslip.io` (CPX02 in Helsinki, Ubuntu 26.04) behind Caddy, which provides TLS with a Let's Encrypt certificate and forwards WebSocket connections to the game server on `127.0.0.1:8787`.
  - `deploy/setup-server.sh` sets up a fresh Ubuntu server once and can run again: Node.js 24 from the official binaries (checksum verified), Caddy, a hardened systemd service `quadrant-reign`, 1 GB swap, automatic security updates, SSH with keys only. The service user `quadrant` owns only the data (`/var/lib/quadrant-reign`); the SSH user `deploy` owns the releases (`/opt/quadrant-reign`) and may only restart the service and start a backup. The configuration is `/etc/quadrant-reign/env`.
  - `deploy/deploy.sh` installs a release next to the running one (`npm ci --omit=dev`), checks that the server loads, backs up the game, switches the `current` symlink and restarts. If `/health` does not report the new version within 60 seconds, it switches back to the previous release. The newest 3 releases stay.
- **Automatic server deployment:** `.github/workflows/deploy-server.yml` runs typecheck and tests and deploys the server over SSH on minor version tags (`v0.39.0`, …) and on manual runs. Patch tags only publish the web interface and leave the server running. The server's host key is pinned in a secret.

### Changed
- **The web interface always connects to the game server:** the server address field on the online start screen is gone. The client uses `VITE_GAME_SERVER_URL` from the build (on GitHub Pages the game server on Hetzner, `wss://5-222-85-223.sslip.io`), otherwise `ws://<host>:8787`. A saved login for a different server (e.g. an old tunnel address) is discarded on load, so the client no longer reconnects there; the start screen no longer shows the server of a saved login. Builds with `VITE_SERVER_SELECTION=true` keep the field (only the browser tests, which run their own servers).

## [0.38.2] - 2026-12-07

### Added
- **Emoji in the chat:** text smileys such as `:)`, `:(`, `;)`, `:D`, `:P`, `xD`, `<3` are shown as the matching emoji (🙂 🙁 😉 😀 😛 😆 ❤️). Only free-standing smileys count (start or space before, end, space or punctuation after), so links and times like `10:30` stay as they are; longer ones win (`>:)` is 😈). The message itself is unchanged: server, history and reports keep the typed text, the conversion happens on display, so older messages show emoji too.
  - A 🙂 button next to the input opens a picker with the smiley emoji and a few game ones; it inserts at the cursor. The tooltip of each smiley names its text shortcut. The chat help (`/help`) explains both.
  - Unicode emoji already passed the server's text cleaning; nothing changed on the server.

## [0.38.1] - 2026-12-07

### Changed
- **The galaxy's "Spy" and "Attack" buttons jump to their form:** both forms appear below the long target table. Now the number of spies, or the first ship type you have, is scrolled into view; on devices with a mouse it is also focused and selected (not on touch devices, where the keyboard would cover the form).


### Fixed
- **Refused chat messages were reported only in the status bar** (player feedback): when a direct message was refused (recipient blocked you) or any other message was rejected (rate limit, unknown target, not in the channel), the reason appeared as a notice in the header, far from the chat, and the text was gone. The chat now shows the reason right above its input field and puts the unsent text back into the field if it is still empty. Client-only: the server still answers with `ERROR`, the web interface routes the chat send codes to the chat (`chatSendError`).

## [0.38.0] - 2026-12-07

### Added
- **Siege status against pile-on attacks:** every empire is white, yellow or red by the defenses it lost in the last 48 ticks (`SIEGE_WINDOW_TICKS`): none, one, or more. In a further lost battle a yellow defender loses only 50% and a red one only 25% of the usual quadrants and ships (`SIEGE_LOSS_FACTOR`); the status before the battle counts, so the first attack hits fully, and a victory still conquers at least one quadrant. Repelled attacks do not count, so a fake attack from a second account cannot turn an empire red. The rule applies to all empires, players and AI.
  - The galaxy shows the status of every empire in a new column (with tooltip), your own status with the tick it turns white again, and a legend. The combat report names the defender's status when it reduced the losses. The help explains it under "Protection rules".
- **`npm run simulate`:** plays games offline with AI empires, passive players and peaceful active players and reports attacks and spy missions by target group, over time and by race, plus the final size of each group. Used to measure the AI's aggressiveness (player feedback "bots are very aggressive").

### Changed
- **AI spies with a purpose:** recon only on possible attack targets (the best ratio of own attack fleet to their defense, at least 70% of its attack margin), theft only on targets with at least 2,000 credits of stock per quadrant (titanium at the base price, the richest first), sabotage only on targets whose home fleet is stronger than its own defense (the strongest first). A target that any AI spied on in the last 24 ticks is left alone by all AIs; without a fitting target there is no mission. Measured: players with a fleet are spied on 3.5 instead of 18 times per 100 ticks, AI empires 2.6 instead of 16 times.
- **Save version 13:** saves of versions 11 and 12 are upgraded step by step; every empire starts without lost defenses and remembered spy targets.
- **Protocol 16:** the player view contains the siege status of every empire. Server and web interface must both be 0.38.0.


### Fixed
- **Tutorial missions counted the starting stock** (player feedback): "Build 15 spaceports" was done after 5 because of the 10 at the start. The first three missions now count beyond the starting stock: build 5 more spaceports, 3 more titanium mines, annex 10 more quadrants. The end states are the same, so running games need no migration.
- **AI builds docks only when needed:** it used to build docks by its fixed building mix even with plenty of free ship capacity. Now it builds them only once less than 20% of its capacity is free (`AI_DOCK_FREE_CAPACITY_SHARE`, docks under construction count), only as many as needed and at most up to its mix share; missing docks come before other facilities. The unused dock share goes to the other facilities.
- **AI no longer builds useless scout stations or construction halls:** it plans them at most up to the share where their bonus is full (40% and 20% of the quadrants, `getBuildingEffectCap`). The rest goes to the other facilities.

### Technical
- Mission goals `buildings` and `quadrants` take an optional `beyondStart`.
- New empire fields `lostDefenseTicks` and `lastSpyTickByTarget`; `toPublicEmpire` and the empire history take the tick of the view.
- The siege status uses the existing theme colors (`dim`, `warn`, `bad`).

## [0.37.0] - 2026-12-07

### Changed
- **The market is an order book of the empires** instead of a shared price against the system. The old mechanism (price moved by every trade, drifting back to the base price every tick) is gone.
  - Players place buy or sell offers for titanium at their own price (credits per titanium with two decimals) and accept offers completely or in part.
  - One form for both: side, amount and price limit. It trades at once with the cheapest sellers or the highest bidders (older offer first at equal prices), always at the waiting offer's price; the rest optionally becomes an own offer at the limit.
  - The offer lists group equal prices and show the number of offers without names; "Take" fills the form with a row's side, price and amount. "My offers" shows remaining amount, reservation and expiry and can withdraw offers.
  - Offers are covered: titanium (sell) or credits (buy) are reserved when placing and returned on withdrawal or expiry.
  - Prices only within ±50% (`MARKET_PRICE_BAND`) of the average price, the amount-weighted average of all trades in the last 2,880 ticks (`MARKET_REFERENCE_TICKS`); 4 credits per titanium before the first trade.
  - 2% fee (`MARKET_FEE`) only for whoever accepts a waiting offer. At most 10 open offers per empire, at least 100 titanium, offers expire after 20,160 ticks (about 7 days at 30-second ticks).
  - Reports: own market action right away, fills of an offer summed up once per tick, withdrawal and expiry with the returned goods.
  - The price chart shows the average trade price per tick (last price when nothing was traded) with the average price as reference line.
- **AI:** trades through offers (at most one per side, near the average price with a margin per race, withdraws offers after 120 ticks, buys bargains). It offers titanium from twice its target instead of five times, and every AI profile builds 10 percentage points more titanium mines (fewer spaceports): without titanium from the system the AI hardly attacked anymore.
- **Save version 12:** saves of version 11 are upgraded, the market starts empty; everything else stays.
- **Protocol 15:** actions `PLACE_ORDER` and `CANCEL_ORDER` replace `TRADE`; the player view contains other empires' offers without owner. Server and web interface must both be 0.37.0.

### Technical
- Integer prices in hundredths; credits of a partial fill are the difference of two reservations, so all fills add up exactly to the reservation and only the fee removes credits.
- `getMaxCount` takes a minimum amount; display helpers `getBookLevels`, `getMarketPriceSeries` and `getOrderExpiryTick` in `game-core`.

## [0.36.0] - 2026-12-07

### Added
- **Slash commands in the chat:** `/create`, `/join`, `/leave`, `/msg`, `/block`, `/unblock`, `/report` and `/help`. Players are named in quotes or by a unique start of their name; `//` sends a message that starts with a slash.
- **Chat rooms**, open but hidden: anyone who knows the name can join, there is no list. A room's tab appears only after joining. Empty rooms are deleted with their messages. `CHAT_ROOMS_PER_PLAYER` (default 10) limits how many rooms a player is in.
- **Direct messages** between two human players, each conversation in its own tab. Clicking a name in the chat opens a menu with direct message, block and report.
- **Reports to the game masters** with a reason and the reported player's latest messages that the reporter could see. Admins see them in the admin view (with a counter on the tab) and mark them as done. `CHAT_REPORTS_PER_HOUR` (default 5) limits reports per player.
- Unread counters per channel; read markers per channel stay in the browser.

### Changed
- **Blocking is stored on the server** and works on every device: the blocked player's messages are hidden everywhere, and they cannot send you direct messages. They only see a neutral message. The old browser-only block list is dropped without migration.
- The server sends every player only what they may see: general chat, their rooms, their own direct messages, without messages from blocked players. `CHAT_HISTORY` now counts per channel.
- Sending chat messages no longer writes the save file.
- **Protocol 14:** chat messages have a channel (`general`, `room:<key>`, `dm:<a>:<b>`); new messages `CHAT_ROOM`, `CHAT_BLOCK`, `CHAT_REPORT`, `CHAT_RESULT`, `CHAT_STATE`, `ADMIN_CHAT_REPORTS`, `ADMIN_CHAT_REPORT_DONE`. Server and web interface must both be 0.36.0.
- **Data download format 3** adds rooms, block list and own reports. Deleting an account removes its messages, room memberships and blocks in both directions; reports stay for the game masters without the reporter's name.

### Technical
- `chat.db` schema 2 (column `channel`, tables for rooms, members, blocks and reports); existing messages become general chat. Handled reports are pruned with old messages after `CHAT_KEEP_DAYS`.
- `ChatService` (server) decides visibility and checks rooms, direct messages, blocks and report limits; channel names and room names live in `game-core/src/chat.ts`.
- Browser test servers allow 50 connections per address and 32 players, since several tests run multi-player chats in parallel.

## [0.35.0] - 2026-12-07

### Changed
- **Chat in its own SQLite database** (`CHAT_FILE`, default `data/chat.db`) instead of the save file. Every message belongs to its match (`matchId`), so a new game starts with an empty chat.
  - Messages are kept for `CHAT_KEEP_DAYS` (default 90, `0` = forever) and pruned on start and every hour. Before, only the last 100 messages were kept.
  - `CHAT_HISTORY` (default 100) is now only the number of newest messages sent to a player on joining.
  - Deleting an account removes all its messages in the database, also when the server hands empires of deleted accounts to the AI on start. The data download contains all of the account's messages.
- **The old chat is not taken over:** saves no longer contain `chat`; in older saves and backups the field is ignored when loading (the save format stays 2). The running match had no chat messages, so a one-time migration was left out.
- **Backups:** `chat.db` is part of every backup set and of a full `npm run backup -- restore`. `--game-only` leaves the chat as it is, like accounts and feedback.
- Protocol stays at version 13: server and web interface of 0.34.0 and 0.35.0 work together.

### Technical
- `ChatStore` (node:sqlite) replaces the in-memory `ChatLog`; `GameRoom` gets it via `RoomOptions.chat` (an in-memory database in tests).
- Browser test servers and backup tests use a temporary `CHAT_FILE`.

## [0.34.0] - 2026-12-07

### Added
- **Restore a backup set from the command line:** `npm run backup -- restore <name|latest>` puts a backup set from `BACKUP_DIR` back in place of `DATA_FILE`, `ACCOUNTS_FILE`, `FEEDBACK_FILE` and `HOSTILITY_FILE`.
  - Every file of the set is checked first (the game must load, databases must pass `PRAGMA integrity_check`). A broken or unknown set changes nothing.
  - The current state is backed up right before, as `<time>-tick<N>-before-restore`. These sets are not rotated and are skipped by `latest`; `npm run backup -- list` marks them. The output names the command to undo the restore.
  - Files are copied next to their targets first and only then renamed. Old `-wal`/`-shm` files of the databases are removed.
  - Files missing from the set stay as they are and are listed.
- **`--game-only`:** restores only the game and the attack and espionage log; accounts and feedback stay current. On start, the server hands empires of accounts deleted since the backup to the AI, as when an account is deleted. Account ids that were never issued (an empty or older accounts database) never count as deleted.
- **Lock file:** the server creates `<DATA_FILE>.lock` (PID, port, start time) and removes it when it stops. A second server on the same files and a restore refuse to run while it exists. A lock left behind by a crashed server is detected (the process no longer exists) and replaced.

### Changed
- README: restoring a backup with the new command instead of copying files by hand.
- Protocol stays at version 13: server and web interface of 0.33.0 and 0.34.0 work together.

### Technical
- "Abbreviating big numbers" and Premium are ideas in the backlog without a phase number.

## [0.33.0] - 2026-12-06

### Added
- **Attack and espionage log for admins:** the server records every attack and spy mission of the game, including AI empires, in its own SQLite database (`HOSTILITY_FILE`, default `data/hostility.db`). Each entry has attacker, target, kind, result, tick and time. Unlike the players' reports, it also names the attacker of successful espionage.
  - It is fed from the attacker's events (`getHostileActions` in game-core), so every action is recorded exactly once and the 100-events-per-empire limit no longer loses anything.
  - Spy reports are stored without the full intel. Only empire ids and names are kept, no accounts or IP addresses.
- **Admin view "Attacks & espionage"** (`#admin/hostility`):
  - filters by target, attacker and kind
  - the fleets currently on their way to a target
  - the log, updated every tick, with "load older"
- The admin editor shows the latest entries of an empire as attacker or target and links to the filtered page (`#admin/hostility/<id>`). The overview has an entry box with the number of incoming fleets.
- `AdminView.incomingFleets`: outbound fleets with owner, target, ships and remaining ticks.

### Changed
- **Retention:** entries are kept for `HOSTILITY_KEEP_DAYS` (default 90, `0` = forever) and pruned on start and every hour. `hostility.db` is part of the automatic backups and `npm run backup`.
- **Match id:** the save file gets a `matchId` that separates the log of different matches. Saves from before 0.33.0 get one when loaded and are saved right away.
- **On start the log is matched to the loaded game:** entries from ticks lost in a crash before saving are removed, and missing ones are added from the game's events.
- **Protocol version 13** (`ADMIN_HOSTILE_QUERY`, `ADMIN_HOSTILE_LOG`): server and web interface must both be 0.33.0.


### Fixed
- Filter selects in the new view are labelled via `htmlFor`. A wrapping label would have put all options into the field's accessible name.
- README: ten races, one or two spy ships per race, ending newbie protection early, the admin log, current tag example.
- Documentation screenshots regenerated for ten races. The screenshot script skips disabled "All" buttons, and the demo game launches its attack early enough for the 20-tick flight time.
- The backup test no longer reads a local `data/hostility.db` (it now uses a temporary `HOSTILITY_FILE`).

### Technical
- Phases renumbered: this was planned as Phase 35 and moved up. Abbreviating big numbers is now Phase 34, Premium Phase 35.
- Browser tests use a temporary `HOSTILITY_FILE`. The admin test server has 32 slots.

## [0.32.0] - 2026-12-06

### Added
- **Ten races:** four new races – Sylphs, Chitari, Pyrarchs and Umbrites – join Terrans, Drakonids, Nyxari (formerly Elonids), Tech Collective, Korund Clans and Lumen Order. Each has a colour in every theme, AI empire names and an AI profile.
- **New ships:** every race has four combat ships and one or two spy ships (58 ships in total), with new names. Some combat ships have no attack and only defend. Missions always use the race's spy ship with the highest spy attack (the agent); all spy ships add to spy defense.
- **New bonus types:** shorter build time of facilities and quadrant purchases (`buildingTicks`), shorter ship build time (`shipTicks`), shorter flight time (`travelTicks`), recycling of destroyed ships into credits (`recycling`), higher enemy combat losses (`enemyLosses`), more loot from theft (`theftAmount`) and higher losses of enemy spies (`enemySpyLosses`). Tick bonuses are absolute; at least 1 tick remains.
- Combat reports show recycled credits for each side.
- **Planned bonuses:** reference bonuses without a mechanic yet (Tech Collective: spawning combat ships; Lumen Order: cheaper facility upgrades, easier fleet commander promotions; Umbrites: destroying saved spy actions, cloaked attacks) are listed as “planned” in the race selection, the help and the gameplay guide.

### Changed
- **Ship values, costs and race bonuses** follow a new reference table; bonuses without a matching mechanic are left out for now.
- **Flight time** is 20 ticks each way (was 3); Hyperdrive shortens it by 2 ticks per level.
- AI builds attack ships first, then defense ships up to its fleet target, and now buys ships that cost titanium only. AI empires buy quadrants earlier (`AI_ANNEX_FREE_SHARE` 0.15 → 0.2); the Drakonid AI spends a little less on its fleet.
- Race selection shows the ten races in at most two columns; the spy form names the agent ship.
- Help and gameplay guide describe the new races, ships and bonuses.
- **New game required:** race and ship IDs changed. Save game version 11 and protocol version 12; older saves are no longer upgraded. The server sets an old save aside and starts a new game, the web interface reports an old local game as incompatible.

## [0.31.0] - 2026-12-06

### Changed
- **Uniform build times:** every facility, every ship and every quadrant purchase now takes 20 ticks (`STANDARD_BUILD_TICKS`). Before, facilities took 4–8 ticks and ships 4–16. Modular Shipyards still shorten ships by 1 tick per level.
- **Quadrant purchases take time:** annexing is paid right away, and the quadrants arrive after `ANNEX_TICKS` (20). Purchases in progress count towards the price as if already owned. Until they arrive they are not free for building, do not add capacity or points and cannot be conquered. New report entry `QUADRANTS_ARRIVED`; arrivals also show up in the away summary. Conquered quadrants still arrive immediately.
- Quadrants view and command center list purchases in progress with their remaining ticks; help and gameplay guide explain the new times.
- AI empires buy quadrants earlier (`AI_ANNEX_FREE_SHARE` 0.05 → 0.15) and count purchases in progress as free, so they keep growing with the waiting time.
- Save game version 10 (empires get an empty list of quadrant purchases), protocol version 11: server and web interface must both be 0.31.0.

### Technical
- Reworking races, ships and bonuses is Phase 32; abbreviating big numbers is now Phase 33, Premium Phase 34.

## [0.30.0] - 2026-12-06

### Added
- **End newbie protection early:** in the galaxy, a protected player can end their own newbie protection with a confirmation step. From that tick on they can attack and spy and can be attacked and spied on; the protection cannot be switched back on. New action `END_PROTECTION`, rejected with `NOT_PROTECTED` when no protection is active, and a report entry `PROTECTION_ENDED`. AI empires never use it.

### Changed
- Protocol version 10 (new action): server and web interface must both be 0.30.0.

### Technical
- Abbreviating big numbers is now Phase 31, Premium Phase 32.

## [0.29.0] - 2026-12-06

### Added
- **Automatic backups:** the server backs up on start and every `BACKUP_INTERVAL_MINUTES` (default 60; `0` = off). Each backup set is a folder `<time UTC>-tick<N>` in `BACKUP_DIR` (default `backups` next to `DATA_FILE`). It holds:
  - `game.json` from memory
  - consistent copies of `accounts.db` and `feedback.db` (SQLite `VACUUM INTO`, safe while the server is running)

  Sets are written to a temporary folder first, so a crash leaves no half set. The newest `BACKUP_KEEP` sets (default 48) are kept; rotation only deletes folders with this naming scheme. A failed backup is logged and reported in `/health` but never stops the server.
- **`npm run backup`** creates a backup set from the files on disk (also while the server is running; the game file is checked first). `npm run backup -- list` lists the sets.
- **Status check `GET /health`** (also `HEAD`): JSON with status, version, protocol, tick, seconds since the last successful tick, players, connections, uptime, last save (duration, size) and last backup. No names or IP addresses. Answers HTTP 503 with `"status": "stalled"` when no tick succeeded for `HEALTH_STALL_TICKS` tick intervals (default 3); a tick that only throws errors does not count.
- **Save timing:** every save is measured; saves slower than `SAVE_WARN_MS` (default 250) are logged as a warning. Measured before this change: 15 empires at tick 1,100 make a 1.3 MB snapshot that saves in about 5 ms.
- README: restoring a backup set step by step.

### Changed
- The server start log shows the version.
- Protocol stays at version 9: server and web interface of 0.28.0 and 0.29.0 work together.

### Technical
- Browser test servers run with `BACKUP_INTERVAL_MINUTES=0`.
- Premium is now Phase 31.

## [0.28.0] - 2026-12-06

### Added
- **"While you were away" summary:** when a player returns after at least 3 ticks (page load, joining the online game, or switching back to the tab), a panel above the current tab sums up the time since the last visit:
  - attacks suffered and repelled, ships and quadrants lost, new revenge rights
  - own attacks, won battles, conquered quadrants, ships lost
  - detected espionage (stolen resources, sabotaged ships) and own spy reports
  - finished facilities, ships, research levels and missions; dropped queue entries
  - rank and points before and after; links to the five newest reports
  - a hint with a button when construction or research has stalled
  The last-seen marker is stored per game in the browser (`quadrant-reign.seen`). The summary notes when older events were already dropped from the event log.
- **Tab title alert:** while the page is hidden, the title shows the number of new attacks on the player and detected spy incidents, e.g. "(2) Quadrant Reign".
- **In-game feedback:** a "Feedback" button in the top bar and on the start screen opens a dialog with kind (bug, idea, balance, other), up to 2,000 characters, and the context sent along (version, mode, language, tick, race, tab, narrow or wide screen). Online games send it over their connection; single-player and the start screen open a short connection to the default game server.
- **Server feedback storage:** feedback goes into its own SQLite database (`FEEDBACK_FILE`, default `data/feedback.db`) with username and empire for online players. Limits: `FEEDBACK_PER_IP_PER_HOUR` (5) and `FEEDBACK_PER_HOUR` (30) in total.
- **Admin view:** new "Feedback" panel with the newest 100 entries, live updates, unread highlighting and "Mark all as read"; the Admin tab shows the unread count.
- **`npm run feedback`:** lists unread feedback; `-- all [n]` lists the newest entries; `-- read <id|all>` marks them as read. Works while the server is running.

### Changed
- **History length:** the empire history and the market price history keep up to 1,000 ticks (was 100). The value table below each chart is only rendered when opened.
- **Account deletion** keeps the account's feedback without name, account or empire. The data download (format 2) includes the account's feedback.
- **Protocol version 9:** new client messages `FEEDBACK` (also before joining) and `ADMIN_FEEDBACK_READ`, server messages `FEEDBACK_RESULT` and `ADMIN_FEEDBACK`, error codes `INVALID_FEEDBACK` and `FEEDBACK_RATE_LIMITED`. Server and web interface must be updated together.


### Fixed
- Admins configured only via `ADMIN_ACCOUNTS` (without `ADMIN_EMPIRES`) now receive the live admin view after each tick.

### Technical
- game-core: `summarizeSince(view, since)`, `seenMarker(view)`, `countAlertsSince(view, since)` and `hasAwayNews(summary)` in `summary.ts`; feedback types and `normalizeFeedbackText` in `protocol.ts`.
- Web: new theme color `backdrop` for modal dialogs.
- Premium is now Phase 29.

## [0.27.0] - 2026-12-06

### Added
- **Korund Clans** (miners and fortress builders): +30% titanium production, −20% facility cost (credits and titanium), +15% defense; drawback −15% attack. Ships: Drill Cutter, Bastion Frigate, Crystal Cruiser, Mountain Fortress, spy ship Tremor Probe (strong spy defense).
- **Lumen Order** (scholars): −25% research cost, −20% research time (rounded up, at least 1 tick: tiers 1/2/3 take 13/20/29 ticks), +10% spy defense; drawback −10% ship capacity. Ships: Light Seeker, Archivist Frigate, Refractor Cruiser, Light Cathedral, spy ship Glimmer Probe.
- AI profiles and AI empire names for both races. With `AI_PER_RACE`, the server adds AI empires of the new races on its next start.

### Changed
- **Drawbacks** are marked as such in the race selection (highlighted), in the help and in the gameplay guide, and listed after the bonuses.
- The race selection shows at most three races per row.
- The research view shows the duration per tier including the race modifier.
- Five AI empire names per race (three more each), so `AI_PER_RACE` up to 5 needs no numbered names.
- **Protocol version 8:** player views can contain the new races and ships. Server and web interface must be updated together.

### Technical
- game-core: new race modifiers `titaniumProduction`, `buildingCost`, `researchCost`, `researchDuration`. `getBuildingCost(empire, building, count)` and `getResearchDuration(empire, research)` now take the empire.
- Web: `raceBonuses()` returns each modifier with a `drawback` flag.
- Premium is now Phase 28.

## [0.26.0] - 2026-12-06

### Added
- **Account tab** in online games (accounts only):
  - **Change password** with the current password. All other devices are signed out.
  - **Download my data:** a JSON file with everything the server stores about the account (account, sign-ins, your empire as you see it, your chat messages, game master changes to your empire). No password or session hashes.
  - **Delete account** with password and a second confirmation. The account and all sessions are deleted and the username becomes free again. The AI takes over the empire under an AI name, the player's chat messages are removed, and the admin change log shows the new name. Other devices of the account are signed out and return to the start screen.
- **Operator password reset:** `npm run accounts -- reset-password <username>` prints a random temporary password and ends all sessions of the account. It uses the same `ACCOUNTS_FILE` as the server and works while the server is running.
- **Server: `AI_PER_RACE`** (0–5, default 0 = off): on start, the server adds AI empires until every race has at least that many, also to a running game. They join like late players (catch-up quadrants, capital, longer newbie protection), take free AI names and don't count towards `MAX_PLAYERS`.

### Changed
- **Protocol version 7:** new client messages `CHANGE_PASSWORD`, `EXPORT_DATA` and `DELETE_ACCOUNT`, answered by `ACCOUNT_RESULT` (with `export` for the data export); new error code `NOT_AUTHENTICATED`; close code `4001` when the account was deleted on another device. Server and web interface must be updated together.
- Wrong passwords when changing the password or deleting the account count as failed logins (`LOGIN_ATTEMPTS_PER_IP_PER_HOUR`).

### Technical
- game-core: `abandonEmpire()` and `freeAiEmpireName()` hand an empire to the AI under the first free AI name of its race.
- Server: `AuthService.changePassword`, `resetPassword`, `deleteAccount`, `exportAccount`; `GameRoom.releaseAccount` and `exportEmpire`; command line in `accountsCli.ts`.
- Premium is now Phase 27.

## [0.25.0] - 2026-12-06

### Added
- **Queues:** facilities, ships, quadrants and research each have a queue with up to 10 entries (`QUEUE_MAX_ENTRIES`). Available to every player, online and in single-player.
  - “Queue” next to Build, Annex and Start adds an order at the end. Nothing is paid when queuing.
  - At the end of each tick the first entry of each queue starts as soon as resources, free quadrants and ship capacity allow, and is paid then at the usual cost and build time. Entries start strictly in order; several can start in the same tick.
  - Quadrants are processed first, then facilities, ships and research, so new quadrants are available to queued facilities in the same tick. Queued research starts in the tick the running one finishes.
  - Entries can be moved up or down and removed. The first entry shows what it is waiting for.
  - A queued research that can never start (maximum level or missing prerequisite, e.g. after removing an earlier entry) is dropped with an event.
- Help topic “Queues”; events for started and dropped entries.

### Changed
- **Save format version 9:** empires get empty queues when an older save is loaded.
- **Protocol version 6:** new actions `QUEUE_ADD`, `QUEUE_REMOVE` and `QUEUE_MOVE`. Server and web interface must be updated together.

### Technical
- game-core: `queues.ts` (rules for adding, removing, moving, planned research levels); queue processing at the end of `advanceTick`, reusing `validateAction`/`applyAction`. Entries have ids so online removals and moves cannot hit the wrong entry after a tick.
- Premium (now Phase 26) can restrict queues on the server later; game-core stays the same.

## [0.24.0] - 2026-12-06

### Added
- **Accounts for online games:** players register with a username and password and log in on any device. No e-mail address or other contact data is stored.
  - Usernames have 3–20 letters, digits, `_` or `-` and are unique regardless of case. Passwords have 8–200 characters.
  - The start screen has a login and a register form. After logging in, an account without an empire in this game founds one (name and race).
  - The browser keeps a session instead of the password. Reloading resumes the session; “Log out” ends it on the server too.
  - Logging in on a second device opens the same empire; the first window is signed out as before.
- **Taking over an empire without an account:** an empire saved in the browser with its old token can be moved into the account once (“Move into my account”). After that it is played with the account only. Saved token empires can still be resumed without an account.
- **Server:** accounts and sessions live in SQLite (`node:sqlite`, file `ACCOUNTS_FILE`, default `data/accounts.db`). Passwords are hashed with scrypt and a per-account salt; sessions are stored only as hashes and expire after `SESSION_DAYS` (default 30) without use.
  - `ADMIN_ACCOUNTS` names admin accounts by username, in addition to `ADMIN_EMPIRES`.
  - New limits: `ACCOUNTS_PER_IP_PER_HOUR` (default 5) and `LOGIN_ATTEMPTS_PER_IP_PER_HOUR` (failed logins, default 20). Unknown usernames take as long as wrong passwords.

### Changed
- **Protocol version 5:** a connection starts with `AUTH` (`login`, `register` or `session`), answered by `AUTH_OK`; `LOGOUT` ends the session. A `JOIN` without account is only accepted with the token of an existing empire. `WELCOME` carries `username` and sends a token only for empires without an account. Server and web interface must be updated together.

### Technical
- Server: `AccountStore` and `AuthService` in `accounts.ts`, scrypt hashing in `passwords.ts`; `GameRoom.joinAccount` links players to accounts through `accountId` in the save file (`tokenHash` becomes `null` once an empire is linked).
- game-core: username and password rules in `protocol.ts` (`normalizeUsername`, `usernameKey`, `isValidPassword`).
- Browser tests register accounts on their own temporary account databases.

## [0.23.0] - 2026-12-06

### Added
- **Admin change log:** every admin change is recorded with time, tick, admin, target empire and the old and new value of each changed field.
  - The admin overview lists the whole log, newest first, with links to the empires. An empire’s editor lists only its own changes.
  - The server keeps the log in the save file (`adminLog`, limit `ADMIN_LOG_SIZE`, default 200) and sends it to admins only. Its console log now shows old and new values too.
- **Adding instead of setting:** fields in the admin editor accept `1597` (set), `+1000` or `-50` (change by). The server resolves the change against the value at the moment it applies it, so a tick in between cannot distort it. A preview under the field shows the result; invalid input is marked.

### Changed
- **Protocol version 4:** `ADMIN_SET_EMPIRE` takes optional `deltas` next to `changes` (a field may only be in one of them), and `ADMIN_STATE` carries `log`. Server and web interface must be updated together.

### Technical
- game-core: `resolveAdminChanges` and `adminFieldChanges` in `admin.ts`; types `AdminField`, `AdminFieldChange`, `AdminLogEntry`. The `ADMIN_ADJUSTED` event carries the resolved absolute values.
- Server: `AdminLog` in `adminLog.ts`; `GameRoom.adminAct` takes the admin and the time and returns the log entry.

## [0.22.0] - 2026-12-06

### Added
- **Admin view for online games:** a new tab “Admin” (`#admin`) for admin connections only.
  - A table of every empire with race, AI or player, points, credits, titanium, quadrants (with free ones) and ships (home and away).
  - Each empire opens an editor at `#admin/<empire id>`. It is prefilled with the current values; only changed fields are sent, as absolute values.
  - Credits, titanium, quadrants, facilities and ships in the home sector can be set. Values are whole numbers from 0 to 10¹² (quadrants from 1). Quadrants must cover built and queued facilities; ship capacity may be exceeded.
  - The changed empire gets an event “The game admin has adjusted your empire”.
- **Server:** `ADMIN_EMPIRES` (comma-separated empire ids, e.g. `empire-04`; default none) names the admin empires. The server checks every admin message, logs each change with admin, target and values, saves, and sends the new view to everyone.

### Changed
- **Protocol version 3:** `WELCOME` carries `admin`; new messages `ADMIN_ACTION`, `ADMIN_RESULT`, `ADMIN_STATE` and the error `NOT_ADMIN`. Server and web interface must be updated together.

### Technical
- game-core: `AdminAction` is separate from `PlayerAction`, with `validateAdminAction`, `applyAdminAction` and `getAdminView` in `admin.ts`; the limit is `ADMIN_MAX_VALUE` in `constants.ts`.
- The browser tests start a second game server (port 8789) on which every joining empire is admin.

## [0.21.0] - 2026-12-06

### Added
- **Report addresses:** each report has its own hash `#reports/<event id>`. Expanding a report sets it (a new history entry, so the back button collapses it again), collapsing returns to `#reports`, and reloading keeps it open.
  - Opened by address, the report is expanded, marked and scrolled into view; if the current filter hides it, the filter switches to “All”. Choosing a filter that hides the open report collapses it.
  - A report that no longer exists (the event log is limited) shows a notice.
- **Command center:** battles and espionage under “Recent events” link to their report.
- **News addresses:** each version has its own hash `#news/<version>`, and its version label links there. “Reload now” after an update opens the news of the new version (`?v=<build>#news/<version>`).


### Fixed
- On phones the game now starts at the top after starting, joining or resuming, instead of at the height of the start button (unless the address names a help topic, report or version).
- On narrow phones with wide system fonts (Linux, many Android devices) the server field on the online start screen no longer makes the page a few pixels too wide.

### Technical
- `Navigate` takes an optional target: `navigate(tab, sub?)`. `hasReportDetails` moved to `game/text.ts`.
- The mobile layout check names the elements that reach beyond the screen edge.

## [0.20.0] - 2026-12-05

### Added
- **Addresses for every view:** each tab has its own hash (`#overview`, `#quadrants`, `#shipyard`, `#research`, `#market`, `#galaxy`, `#ranking`, `#reports`, `#chat`, `#help`, `#news`).
  - Bookmarks and external links open the tab directly, reloading stays in the same tab, and the browser back and forward buttons move between tabs.
  - Help topics have their own address, e.g. `#help/combat`. The old anchors `#help-<topic>` still work.
  - Opened without a game, a tab address waits on the start screen and opens once the game starts or the player joins. An empty or unknown hash shows the command center.
  - On narrow screens the tab bar scrolls to the open tab, also after a direct link or the back button.

### Changed
- “Back to the game” in the guide returns to the tab that was open before, instead of the command center.
- Starting a new game or leaving an online game removes the tab from the address, so the next game starts in the command center.

### Technical
- `route.ts`: `parseRoute` and `routeHash` (pure, unit-tested) and the `useRoute` hook. The hash is the only source of the current tab; `App.tsx` no longer keeps its own tab state.
- New workflow `.github/workflows/e2e.yml` runs the Playwright browser tests (desktop and smartphones) on pushes to `master` that change the app. In CI a failing test is retried once and reported as flaky, and `test.only` fails the run.

## [0.19.0] - 2026-12-05

### Added
- **Chat (online):** a global chat per online game in a new “Chat” tab, shown only in online games.
  - Messages carry the empire's name (taken from the game state by the server), its race colour and the time. Players see the latest messages when they join or reconnect.
  - A counter on the tab shows unread messages from other players.
- **Work in progress:** the Quadrants, Shipyard & Fleet and Research views list what is currently being built or researched, with the remaining ticks and a progress bar. Orders that finish first come first; in online games the expected finishing time is shown as well.
  - “Block” hides an empire's messages in this browser only (stored per server); a list lets you unblock it again.
  - Alliance and direct messages, reporting and moderation will follow with accounts.

### Technical
- Protocol version 2: `CHAT_SEND` from the client, `CHAT_HISTORY` (after `WELCOME`) and `CHAT_MESSAGE` from the server, new error codes `CHAT_RATE_LIMITED` and `INVALID_CHAT`. Older clients get `PROTOCOL_MISMATCH`.
- `normalizeChatText` in game-core removes control and bidirectional override characters, keeps one line and allows up to 300 characters. The web shows messages as text only.
- The server keeps the last `CHAT_HISTORY` messages (default 100) in the save file (`chat`, optional for older files) and limits chat per connection (`CHAT_MESSAGES_PER_MINUTE` 12, `CHAT_BURST` 4) on top of the general message limit.

## [0.18.0] - 2026-12-05

### Added
- **Type of change in the news:** every point in the in-game “News” tab carries a label: Added, Changed or Fixed (German: Neu, Geändert, Behoben), like the sections of this changelog. All earlier versions were labelled too.
- **Release time in the news:** each version shows the date and time of the commit that completed it, in the player's time zone.
- **Races and their ships:** a new Help topic and a new section in the gameplay guide list each race's bonuses and all five of its ships with attack, defense, cost and build time.
  - Values include the race bonus, with the base value in brackets where it differs; research, scout stations and construction halls are not included.
  - The Help search finds ship names and bonuses; the tables line up across races and become cards on narrow screens.

### Technical
- `getRaceShipTypes` and `getRaceShipStats` in game-core give the values with race bonuses by the same formulas as combat, espionage and the shipyard (unit-tested against them).
- News items are `{ kind, text }`, written with `added()`, `changed()` and `fixed()` from `apps/web/src/i18n/newsItems.ts`. `news.test.ts` checks that German and English have the same kinds in the order Added, Changed, Fixed, and that no text repeats its label.
- `NEWS` stores `published` (commit time with offset, from `git log --format=%cI`) instead of `date`; the changelog date is its date part.
- The tables in `docs/gameplay*.md` are generated between `<!-- races:start -->` and `<!-- races:end -->` by `npm run docs`; a unit test fails if they are out of date.

## [0.17.0] - 2026-12-05

### Added
- **How to play page:** the game shows the gameplay guide (`docs/gameplay.md`) as a page of its own, with all screenshots.
  - Linked from the start screen (under the tagline) and from the top of the Help tab; address `#gameplay`, so the browser's back button works.
  - German players get the new German guide `docs/gameplay.de.md` with German screenshots; English players get the English one.
  - The game keeps running behind the page: state, online connection and auto-tick stay as they are, and “Back to the game” returns to the same tab.

### Changed
- `npm run screenshots` now writes both languages, to `docs/screenshots/en/` and `docs/screenshots/de/`.

### Technical
- A Vite plugin (`apps/web/build/gameplayDocs.ts`) converts the Markdown with `marked` at build time into the virtual module `virtual:gameplay-docs`, rewrites image paths and adds `loading="lazy"`. Sections between `<!-- app:skip -->` and `<!-- /app:skip -->` appear only on GitHub.
- The build copies the screenshots to `gameplay/screenshots/<lang>/`; the dev server serves them straight from `docs/screenshots`. The page is a separate chunk that loads when opened.

## [0.16.0] - 2026-12-05

### Added
- **Update notice:** if a new version is published while the game is open, a bar at the top of the page says so and offers a “Reload now” link. The game is kept.
  - The bar stays visible while scrolling and appears on the start screen and in the game.
  - “Later” hides it until the next new version.
  - The client checks on start, every 5 minutes, when the tab becomes visible again and when the browser comes back online.

### Technical
- The build writes `version.json` (`version` from `package.json`, `build` = commit in CI, timestamp locally) and embeds the same values as `__APP_VERSION__` / `__APP_BUILD__`. The Vite dev server serves the file too.
- The client fetches it with `cache: 'no-store'` and a unique query. The reload link points to `?v=<build>`, which bypasses a cached `index.html` (GitHub Pages caches HTML for up to 10 minutes).

## [0.15.0] - 2026-12-05

### Added
- **Right of revenge:** an empire that was attacked may attack and spy on its attacker for 48 ticks (`REVENGE_TICKS`), even outside the score corridor.
  - It starts with every battle at the defender, whether the attack succeeded or was repelled. A new attack by the same empire extends it.
  - The first counter-attack uses it up; espionage does not. Newbie protection and the attack cooldown still apply.
  - The defender's combat report says until which tick it lasts, and the galaxy marks the target with the ticks left.
  - The AI prefers targets it may take revenge on when its fleet is strong enough.
- The help topic “Protection rules” and `docs/gameplay.md` explain the rule.

### Technical
- `Empire.revengeUntilByTarget` is granted in the tick in which a fleet arrives; the defender's `COMBAT` event carries `revengeUntil`.
- `STATE_VERSION` 8. Older saves start without any right of revenge.

## [0.14.0] - 2026-12-05

### Added
- **Empire history** in the command center: a line chart of your own empire over the last 100 ticks.
  - Metrics: points, rank, quadrants, credits and titanium, chosen with toggle buttons.
  - For the rank, rank 1 is at the top.
  - Crosshair with tooltip, an accessible summary (range, first and last value, low, high) and a table view.

- **Documentation:** [docs/gameplay.md](docs/gameplay.md) explains the game view by view with screenshots; the README shows three of them.
  - `npm run screenshots` regenerates the screenshots from a simulated game at tick 100 (English interface, desktop and smartphone).

### Changed
- The price chart and the history share one line chart component. The axis scale adapts to small prices and large credit amounts.

### Technical
- `Empire.history` holds one `EmpireSample` per tick (`EMPIRE_HISTORY_TICKS`), recorded at the end of every tick by `recordEmpireHistory`. It belongs to the empire and reaches only its owner through the player view.
- `STATE_VERSION` 7. Older saves start the history with the current state.

## [0.13.0] - 2026-12-05

### Added
- **Empire treemap** above the ranking table: a cushion treemap with one tile per empire.
  - The area is proportional to the score and the colour shows the race. Cushion shading separates the tiles.
  - Your own empire is outlined and labelled.
  - Pointing at or tapping a tile shows a tooltip with rank, race and share of points.
  - A legend lists the races, and an accessible summary names the largest empire and your share. The ranking table below serves as the table view.

### Technical
- Squarified layout as a pure function (`apps/web/src/components/treemap.ts`). It uses public player view data only, so quadrant counts of other empires stay hidden.
- New theme variables `--cushion-light` and `--cushion-shadow`. Width measurement for SVG charts is shared via `useElementWidth`.

## [0.12.0] - 2026-12-05

### Added
- **Price chart** on the market tab: closing price per tick for the last 100 ticks, with the base price as a dashed reference line.
- Crosshair with tooltip on hover or tap, an accessible summary (range, low, high, last price) and a table view of all values.

### Technical
- `MarketState.history` holds the closing prices (`MARKET_HISTORY_TICKS`). It is filled at the end of every tick by `closeMarketTick` and is part of the player view.
- `STATE_VERSION` 6. Older saves start their history with the stored price.

## [0.11.0] - 2026-12-05

### Added
- `README.md` and this changelog.
- In-game “News” tab listing the versions in short form, in German and English. While there are unread entries, the tab shows a “new” badge.
- Package versions follow the changelog; a test keeps them in sync.

## [0.10.0] - 2026-12-05

### Added
- **Market:** buy and sell titanium for credits at one price shared by all empires.
  - Buying raises the price and selling lowers it.
  - The price stays between 1 and 16 credits and moves back towards the base price a little every tick.
  - Every trade carries a 5% fee.
- Quote preview with the price afterwards, “Max”, trade events in the reports, help topic “Market”.
- The AI buys when it is short of titanium and sells large surpluses.

### Technical
- `TRADE` action, `MarketState` in the game state, `STATE_VERSION` 5 with migration of older saves.

## [0.9.0] - 2026-12-05

### Added
- **Missions:** a fixed chain of 13 missions with rewards. The first eight form the tutorial.
  - The command center shows the current mission with progress and a link to the matching view.
  - Missions apply to players only, not to the AI.
- **Help:** its own tab with ten topics and full-text search. All numbers come from the game constants.
- **Late joiners:** players joining a running game get extra quadrants, capital to build on them and longer newbie protection.

### Technical
- `STATE_VERSION` 4. Saves of versions 2 and 3 are migrated on load.

## [0.8.0] - 2026-12-05

### Added
- **Research tree** with three tiers, each with its own base cost and duration, plus prerequisites and maximum levels.
  - Each level reached only raises the cost of the next level of the same research.
- Four new technologies: cloaking fields, defense grid, hyperdrive, colonial administration.
- Race names in the galaxy and ranking views use a faction colour.

### Technical
- `STATE_VERSION` 3. Older saves are migrated in the browser and on the server.

## [0.7.0] - 2026-12-05

### Changed
- **AI:** It annexes before all quadrants are built on, builds in larger orders and saves up for research.
- Building, ship and research times doubled.
- The shipyard shows combat and spy ships in separate tables.

## [0.6.0] - 2026-12-05

### Added
- **Server hardening:**
  - origin check
  - connection limits in total and per IP
  - message rate limit per connection
  - limit on new empires per IP and hour
  - join timeout and heartbeat
  - optional TLS and support for running behind a reverse proxy
- Tokens are stored only as SHA-256 hashes (snapshot format 2). Old files are converted on load.
- The web client uses `wss://` on HTTPS pages.
- **“Max” button** for facilities, ships and quadrants. It picks the largest allowed amount.
- **Ranking** of all empires by score, with your own empire highlighted.
- **Smartphone layout:**
  - tables turn into cards on narrow screens, and the tabs can be swiped
  - larger controls
  - no zoom into input fields on the iPhone

### Changed
- The galaxy lists reachable targets first and shows the others separately with the reason.
- The ranking uses rounded scores, as they are displayed.

### Technical
- Browser tests also on Android (Chromium) and iPhone (WebKit).

## [0.5.0] - 2026-12-05

### Added
- German and English, with browser language detection.
- Four colour themes: Retro Sci-Fi Blue, Terminal Green, Imperial Red/Gold, Light.

### Changed
- The project is now called **Quadrant Reign**. Saves under the old storage keys are carried over.
- The game core no longer contains display texts. AI empires have language-neutral names.

## [0.4.0] - 2026-12-05

### Added
- **Online multiplayer:** a game server (Node.js, WebSocket) running the same game core.
  - join and rejoin by token
  - ticks on the server
  - saved game state
- Each player receives only their own view of the game.
- Online mode in the web client:
  - automatic resume after reload
  - reconnect
  - countdown to the next tick

## [0.3.0] - 2026-12-05

### Added
- **Playable web interface:**
  - start screen with race selection
  - command center, quadrants, shipyard & fleet, research
  - galaxy with espionage and attacks
  - reports with filters
- Auto-tick and saving in the browser. Disabled buttons show the reason.

### Changed
- Several orders of the same kind that finish in the same tick appear as one row.
- The event log is capped per empire, so AI messages no longer push out the player's own reports.

## [0.2.0] - 2026-12-05

### Added
- **Combat:** fleets travel out and back, battles on arrival with bonuses and random variance, losses and conquered quadrants.
- **Espionage:** recon, theft and sabotage, with a limited number of actions per tick.
- **Protection rules:** newbie protection, score corridor, cooldown between attacks.
- **AI opponents** with a profile per race, fully deterministic.

## [0.1.0] - 2026-12-05

### Added
- Monorepo with a pure, deterministic game core (`packages/game-core`) and a first web interface.
- Four races, five facilities, 20 race-specific ships and seven research topics.
- Annex quadrants, build and demolish; build queues and production every tick.
