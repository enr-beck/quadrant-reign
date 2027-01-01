# Command line reference

All commands run from the repository root. Options of the server tools go after `--` (`npm run simulate -- --ticks 1000`). The server tools read their files from the same environment variables as the server (`DATA_FILE`, `ACCOUNTS_FILE`, `FEEDBACK_FILE`, `HOSTILITY_FILE`, `CHAT_FILE`, `SEASONS_FILE`, `SETTINGS_FILE`, `BACKUP_DIR`, …; see `apps/server/src/config.ts`). On the VPS the operator commands are installed as `quadrant-reign-<command>` (for example `quadrant-reign-backup list`, see [README](../README.md#game-server-on-a-vps-hetzner)).

A wrong call prints the usage line of the command and exits with code 2.

| Command | Purpose | Server may run? |
|---|---|---|
| [`npm run dev`](#development) | web interface with hot reload | – |
| [`npm run server`](#development) | online game server | – |
| [`npm run typecheck`, `npm test`, `npm run e2e`](#development) | checks | – |
| [`npm run docs`, `npm run screenshots`](#generated-documentation) | regenerate tables and screenshots of the guide | – |
| [`npm run website`](#generated-documentation) | texts and pictures for the page on softcapgames.com | – |
| [`npm run simulate`](#simulate) | offline AI simulation for balancing | – |
| [`npm run simulate:reference`, `npm run simulate:compare`](#simulation-archive) | reference run and comparison of archived runs | – |
| [`npm run accounts`](#accounts) | reset a password | yes |
| [`npm run feedback`](#feedback) | read player feedback, mark it read | yes |
| [`npm run backup`](#backup) | back up, list and restore | backup and list yes, restore no |
| [`npm run season`](#season) | archive and end a season | archive, races and list yes, end and drop-reports no |
| [`changelog`](#changelog) | release text of a version (used by the release workflow) | – |

## Development

```sh
npm run dev          # web interface at http://localhost:5173
npm run server       # WebSocket server on port 8787 (configuration via environment variables)
npm run typecheck    # TypeScript in all packages
npm test             # unit tests (Vitest) of all packages
npm run e2e          # browser tests (Playwright): desktop, Android (Chromium) and iPhone (WebKit)
npm run build -w apps/web   # production build into apps/web/dist
```

Targeted browser tests run inside `apps/web`: `npx playwright test e2e/game/app.spec.ts -g "<test name>" --project=chromium` (projects `chromium`, `mobile`, `iphone`). Stop `npm run dev` first, the tests start their own servers.

## Generated documentation

```sh
npm run docs         # race and ship tables in docs/gameplay*.md from the constants (after balancing changes)
npm run screenshots  # screenshots in docs/screenshots/{en,de} from a simulated game, pictures for softcapgames.com in docs/website
npm run website      # texts, screenshots and news for the page on softcapgames.com, into apps/web/dist/website (after the web build)
npm run icons -w apps/web   # app icons from the SVG source
```

A unit test fails when the tables in `docs/gameplay*.md` are out of date.

## simulate

Runs games offline with AI empires and two kinds of players: **passive** players do nothing, **active** players build and expand like the AI but never attack or spy. It counts attacks and spy missions by target group, over time and by race, and reports points and stocks of each group. No server or data files needed. Results do not depend on `--jobs`.

```sh
npm run simulate                                   # 5 seeds × 600 ticks, 20 AI, 2 passive and 2 active players
npm run simulate -- --ticks 1000 --seeds 3 --ai 30 --players 4 --bucket 100
npm run simulate -- --set ai.collective.annexBudgetShare=0.5 --ab 1   # what-if with comparison on the same seeds
npm run simulate -- --strategies 1 --save          # all AI strategies, result saved in the archive
```

Numbers are whole numbers ≥ 0; switches take `1` (on) or `0` (off).

| Option | Default | Meaning |
|---|---|---|
| `--ticks N` | 600 | length of each game |
| `--seeds N` | 5 | number of games (seeds 1…N) |
| `--ai N` | 20 | AI empires |
| `--players N` | 2 | players per behaviour (passive and active, so 2N in total) |
| `--bucket N` | 100 | width of the time slices in the report |
| `--jobs N` | 0 | worker threads for the seeds: 0 = automatic (one per seed, at most CPU cores − 1), 1 = one after another |
| `--theft N` | 0 (off) | theft analysis, sample every N ticks: unprotected stock and loot per theft in ticks of income |
| `--diagnose N` | 0 (off) | diagnosis per AI race as target, sample every N ticks: defence per quadrant, attackers with usable intel, attack ÷ estimated and real defence |
| `--special 1` | off | special ship comparison: every seed twice, with working and with ineffective abilities at the same cost; worth it from `--ticks 1500` |
| `--alliances 1` | off | AI alliances: every seed twice, with and without AI diplomacy |
| `--ai-alliance-size N` | constants | maximum size of AI alliances (with `--alliances 1`) |
| `--ai-alliance-share N` | constants | maximum share of allied AI in percent, 0–100 |
| `--detail 1` | off | points and stocks over time also per AI race and for the top 10 in each time slice (the JSON always has everything) |
| `--ai-races R[:N],…` | all races in turn | races of the AI: with `:N` exactly N empires, the rest of `--ai` in turn on the races without a number; only numbers and no `--ai` → their sum |
| `--passive-races R,…` | in turn per seed | races of the passive players, in turn |
| `--active-races R,…` | in turn per seed | races of the active players, in turn |
| `--late T` | 0 (none) | late joiners join at tick T like live (bonus quadrants, starting capital, longer protection); groups "late passive" and "late active" |
| `--late-players N` | 1 | late joiners per behaviour |
| `--set path=value,…` | – | change values of the balancing objects for this run only; several separated by commas or repeated `--set` |
| `--ab 1` | off | with `--set`: also run the same seeds without the change and print the comparison |
| `--strategies 1` | off | the AI empires of each race play all strategies in turn; report per race × strategy |
| `--strategy R:S,…` | – | fixed strategy per race (takes precedence over `--strategies`) |
| `--active-strategy S` | race profile | strategy of the active players and late active players |
| `--counter 1` | off | counter-strike window: for every attack on an AI, hypothetical counter-strikes of the victim with pure attack ships (launched at the battle (a), after `THREAT_SPOTTED` (b); case (c) = another attacker fleet away), window before the attacker's fleet returns and chance against its real home defence; an upper bound, changes nothing |
| `--save` | – | save the result in the [archive](#simulation-archive) |

**Races** (`R`): `terran`, `drakonid`, `nyxari`, `collective`, `korund`, `lumen`, `sylph`, `chitari`, `pyrarch`, `umbrite`.
**Strategies** (`S`): `standard`, `economy`, `defense`, `attack`, `espionage`, `rush`.

**Paths for `--set`** start with a short name for a balancing object from `packages/game-core/src/constants/`; the rest is the path inside it, for example `ai.collective.annexBudgetShare=0.5`, `ships.terranPatrolFighter.attack=25` or `strategies.attack.factors.attackChancePerTick=1.5`. An unknown path is rejected with up to three suggestions. Plain number constants (`export const X = 3`) cannot be set this way.

| Short name | Object | Short name | Object |
|---|---|---|---|
| `ai` | `AI_PROFILES` | `research` | `RESEARCH` |
| `aiSpy` | `AI_SPY_MISSION_THRESHOLDS` | `researchTiers` | `RESEARCH_TIERS` |
| `strategies` | `AI_STRATEGIES` | `researchSlots` | `RESEARCH_TIER_SLOTS` |
| `ships` | `SHIPS` | `spyFactors` | `SPY_MISSION_FACTORS` |
| `buildings` | `BUILDINGS` | `siegeLoss` | `SIEGE_LOSS_FACTOR` |
| `startBuildings` | `STARTING_BUILDINGS` | `combatTiers` | `COMBAT_FORCE_TIERS` |
| `races` | `RACES` | `marketStart` | `MARKET_START_PRICE` |
| `aiRequote` | `AI_MARKET_REQUOTE` | `aiRebuild` | `AI_REBUILD` |
| `aiRecon` | `AI_RECON` | `aiUpgrade` | `AI_UPGRADE` |
| `upgradeNexium` | `BUILDING_UPGRADE_NEXIUM` | `aiPursuit` | `AI_PURSUIT` |
| `spyLossMin` | `SPY_LOSS_MIN_FACTOR` | | |

## Simulation archive

Saved runs (`--save`) land in `simulations/v<version>/` as JSON and text, named after date, commit and parameters. Runs with uncommitted changes in game-core or the server go to `simulations/wip/` (not checked in).

```sh
npm run simulate:reference                  # reference run (--ticks 1500 --seeds 3 --special 1) and save it
npm run simulate:compare -- v0.97.1 wip     # compare two runs
npm run simulate:compare -- latest v0.97.1 --min 10
npm run simulate:compare -- <a> <b> --all   # every value, not only the differences
```

| Argument | Meaning |
|---|---|
| `<a>`, `<b>` | a file (absolute, relative to the current folder or to `simulations/`), `v<version>` (the reference run of that version), `latest` (newest run) or `wip` (newest run in `wip/`) |
| `--min N` | show only values that differ by at least N percent (default 5) |
| `--all` | show all values |

## accounts

```sh
npm run accounts -- reset-password <username>   # prints a temporary password and ends all sessions of the account
```

## feedback

```sh
npm run feedback                   # unread feedback, newest first
npm run feedback -- all [n]        # the newest n entries (default 50)
npm run feedback -- read <id|all>  # mark as read up to and including this id, or everything
```

A running server picks up `read` after the next tick: the unread count for admins updates on its own.

## backup

```sh
npm run backup                                      # back up now, then rotate old sets
npm run backup -- list                              # backup sets, newest first
npm run backup -- restore latest                    # restore the newest set (server stopped)
npm run backup -- restore <name>                    # restore a set from the list
npm run backup -- restore <name> --game-only        # only game and attack log; accounts, feedback, chat and season archive stay
npm run backup -- restore <name> --with-settings    # also the server settings from the admin area
```

Before a restore the current state is saved as a set ending in `-before-restore`. Details on contents and rotation: [README → Backups](../README.md#backups).

## season

```sh
npm run season -- archive                  # snapshot of the running round
npm run season -- races [matchId]          # results per race, AI and humans separately (default: last archived season)
npm run season -- list                     # archived seasons
npm run season -- end                      # end the round (server stopped): archive, set game.json aside, delete the report archive
npm run season -- end --keep-reports       # the same, but keep the report archive
npm run season -- drop-reports [matchId]   # delete report archives of ended seasons later (default: all ended), server stopped
```

The next server start after `end` creates a new game. Details: [README → Seasons](../README.md#seasons-ending-a-round).

## changelog

```sh
npm run --silent changelog -w apps/server -- 0.99.0                            # CHANGELOG section of a version
npm run --silent changelog -w apps/server -- 0.99.0 --tagged "v0.97.1 v0.98.0"  # existing tags: older versions without a tag of their own are added
npm run --silent changelog -w apps/server -- 0.99.0 --base https://github.com/<owner>/<repo>/blob/v0.99.0/
```

`--base` turns relative links into absolute ones. Without a section for the version the command exits with code 1; the release workflow uses this text for the GitHub release.
