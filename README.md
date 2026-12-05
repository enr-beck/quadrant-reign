# Quadrant Reign

A tick-based space strategy game for the browser. You grow an empire of space quadrants, build facilities, assemble fleets, research technologies, spy, trade on the market and attack other empires. Play alone against AI opponents or online with others on a shared server.

The idea comes from classic browser games of the early 2000s. Names, texts and graphics are original.

## Features

- **Four races**, each with its own bonuses and its own ships (four combat ships, one spy ship)
- **Economy:**
  - annex quadrants and build five kinds of facilities
  - produce credits and titanium, and trade them on a market with a fluctuating price
- **Research tree:** three tiers with prerequisites and maximum levels
- **Combat and espionage:** fleets travel out and back; recon, theft and sabotage
- **Protection rules:** newbie protection, score corridor, cooldown between attacks
- **AI opponents** with a profile per race
- **Onboarding:**
  - mission chain with a tutorial
  - help with search
  - catch-up bonus for late joiners
- **Interface:**
  - German and English, four colour themes
  - desktop and smartphone layouts
  - game saved in the browser

All changes per version are listed in [CHANGELOG.md](CHANGELOG.md). Players see the same versions in short form in the in-game “News” tab.

## Project structure

An npm workspaces monorepo in TypeScript (`strict`):

| Package | Contents |
|---|---|
| [`packages/game-core`](packages/game-core) | Pure, deterministic game core:<br>• state, actions with validation, tick, combat, espionage, AI, market<br>• no DOM, Node or network dependencies<br>• randomness only through a seeded PRNG<br>• all balancing values in `src/constants.ts` |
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

Single-player runs entirely in the browser.

### Online server

```sh
npm run server       # WebSocket server on port 8787
```

Then choose “Online” on the start screen. The server address is prefilled (`ws://<host>:8787`). You can change it when building the web interface with `VITE_GAME_SERVER_URL`.

The server is configured through environment variables. The full list is in [`apps/server/src/config.ts`](apps/server/src/config.ts).

| Variable | Default | Meaning |
|---|---|---|
| `PORT` / `HOST` | `8787` / all interfaces | server address |
| `TICK_SECONDS` | `30` | seconds per tick |
| `DATA_FILE` | `data/game.json` | save file |
| `AI_OPPONENTS` / `MAX_PLAYERS` | `3` / `8` | AI opponents and player limit |
| `SEED` | random | seed for a reproducible game |
| `ALLOWED_ORIGINS` | localhost only | allowed origins of the web page |
| `TLS_CERT_FILE` / `TLS_KEY_FILE` | – | TLS in the server itself (`wss://`) |
| `TRUST_PROXY` | `false` | take the client IP from `X-Forwarded-For` behind a reverse proxy |

Connection and message limits can also be set. They are described in `config.ts` and `security.ts`.

### Production build

```sh
npm run build -w apps/web   # output in apps/web/dist
```

## Tests

```sh
npm run typecheck    # TypeScript in all packages
npm test             # unit tests (Vitest) in all packages
npm run e2e          # browser tests (Playwright): desktop, Android (Chromium) and iPhone (WebKit)
```

Playwright needs its browsers once: `npx playwright install chromium webkit`. The browser tests start their own web and game servers, so stop `npm run dev` before running them.

## Versions

Every completed phase is a version `0.<phase>.0`. The version appears in four places, which a test keeps in sync:
- all `package.json` files
- `CHANGELOG.md`
- the in-game news list (`apps/web/src/news.ts`)
- the news texts in both language files
