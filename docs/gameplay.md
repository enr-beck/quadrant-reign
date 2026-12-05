# How Quadrant Reign plays

<!-- app:skip -->
*Deutsche Fassung: [gameplay.de.md](gameplay.de.md). The same guide is available in the game: “How to play” on the start screen and in the Help tab.*
<!-- /app:skip -->

Quadrant Reign is a tick-based space strategy game. Time moves in **ticks**. In single-player you press *Next tick* or turn on auto-tick; on a server a tick passes every few seconds. In every tick your empire produces resources, and construction, research and fleets move one step forward. Between ticks you give orders.

The screenshots show a single-player game at tick 100, as the Terran empire *Nova Dominion* against four AI empires.

## Starting a game

![Start screen with race selection](screenshots/en/01-start.png)

Name your empire and pick one of four races. Each race has its own bonuses and its own ships:

- **Terrans:** balanced, with a strong economy
- **Drakonids:** strong in attack
- **Elonids:** masters of espionage
- **Tech Collective:** cheap mass production

In single-player you also choose the number of AI opponents and, if you like, a seed for a reproducible game. *Online* joins a shared game server instead.

## Command center

![Command center with mission, empire overview, orders, events and history](screenshots/en/02-command-center.png)

The command center is your home screen:

- **Status bar** (top): tick, credits and titanium with income per tick, quadrants, ship capacity and newbie protection
- **Mission:** the current task of a 13-step mission chain. The first eight steps are the tutorial. Every mission pays a reward, and *Go there* opens the matching view.
- **Empire overview, orders in progress and fleet movements**
- **Recent events:** finished buildings and ships, trades, battles, espionage
- **History:** a line chart of your empire over the last 100 ticks

The history switches between points, rank, quadrants, credits and titanium. For the rank, rank 1 is at the top:

![History chart showing the rank over 100 ticks](screenshots/en/03-history-rank.png)

Point at or tap the chart for the value of a single tick. *Values as a table* lists all values.

## Economy: quadrants and facilities

![Quadrants view with facilities, costs and build orders](screenshots/en/04-quadrants.png)

Your empire consists of space **quadrants**. Each quadrant holds one facility:

| Facility | Effect |
|---|---|
| Spaceport | produces credits |
| Titanium mine | produces titanium |
| Dock | adds ship capacity |
| Scout station | raises attack and defense |
| Construction hall | makes ships cheaper |

When all quadrants are built on, annex new ones. Every annexed quadrant costs a little more than the last. *Max* fills in the largest amount you can afford. Disabled buttons always tell you why.

## Shipyard and fleet

![Shipyard with combat ships and spy ships](screenshots/en/05-shipyard.png)

Every race has four combat ships and one spy ship. Ships cost credits and titanium, take several ticks to build and use up **capacity**, which comes from quadrants and docks.

## Research

![Research tree with three tiers](screenshots/en/06-research.png)

The research tree has three tiers. Higher tiers cost more, take longer and need earlier research as a prerequisite. Only one research runs at a time. Each level makes only the next level of the same research more expensive.

## Market

![Market with price chart, buy and sell panels](screenshots/en/07-market.png)

On the market you trade titanium for credits at one price shared by all empires. Buying raises the price and selling lowers it. Every tick the price drifts back towards the base price. The chart shows the closing price of the last 100 ticks, and the quote tells you what a trade costs before you make it.

## Galaxy: espionage and attacks

![Galaxy with reachable targets and an open attack form](screenshots/en/08-galaxy.png)

The galaxy lists the other empires. You may only spy on or attack empires inside your **score corridor**, from half to twice your own score. Newly started empires are protected for a while, and after an attack the same target is on cooldown. If someone attacks you, you get a **right of revenge**: for a while you may attack and spy on the attacker even outside the corridor. The galaxy marks such targets, and your first counter-attack uses the right up.

- **Espionage:** recon reveals a target's strength; theft and sabotage hurt it. Success depends on your spy attack against the target's spy defense; a failed mission costs spies and reveals who sent them.
- **Attack:** choose ships and launch a fleet. It travels to the target, fights on arrival and the survivors return home. A won battle conquers quadrants.

## Ranking

![Ranking with the empire treemap and the table](screenshots/en/09-ranking.png)

The ranking orders all empires by score: quadrants, facilities and ships. The treemap above the table shows each empire as a tile; its area is the score and its colour the race. Your own empire is outlined.

## Reports

![Reports filtered to combat, with an opened combat report](screenshots/en/10-reports.png)

Reports collect everything that happened to your empire. Filter by combat, espionage or economy, and open a combat or spy report for the details.

## Help and news

![Help with topics and search](screenshots/en/11-help.png)

The *Help* tab explains every rule with the game's current numbers and has a full-text search. *News* lists what changed in each version. If a new version is published while the game is open, a notice at the top of the page offers a link to reload; your game is kept.

## On a smartphone

<p>
  <img src="screenshots/en/12-mobile-command-center.png" alt="Command center on a smartphone" width="300">
  <img src="screenshots/en/13-mobile-market.png" alt="Market with price chart on a smartphone" width="300">
</p>

The interface adapts to narrow screens: tables become cards, the tabs scroll sideways and all controls are large enough to tap.

<!-- app:skip -->
## About the screenshots

The screenshots are generated, not hand-made. `npm run screenshots` simulates a game with the game core: the player's empire is run by the AI for 90 ticks and then by a scripted player for 10 more. The script then opens every view in a browser and saves the images to `docs/screenshots/en/` and `docs/screenshots/de/`, once per interface language. Run it again after changing the interface to keep the images current. Stop `npm run dev` first: the run starts its own web server.
<!-- /app:skip -->
