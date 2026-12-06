# How Quadrant Reign plays

<!-- app:skip -->
*Deutsche Fassung: [gameplay.de.md](gameplay.de.md). The same guide is available in the game: “How to play” on the start screen and in the Help tab.*
<!-- /app:skip -->

Quadrant Reign is a tick-based space strategy game. Time moves in **ticks**. In single-player you press *Next tick* or turn on auto-tick; on a server a tick passes every few seconds. In every tick your empire produces resources, and construction, research and fleets move one step forward. Between ticks you give orders.

The screenshots show a single-player game at tick 100, as the Terran empire *Nova Dominion* against four AI empires.

## Starting a game

![Start screen with race selection](screenshots/en/01-start.png)

Name your empire and pick one of six races. Each race has its own bonuses and its own ships:

- **Terrans:** balanced, with a strong economy
- **Drakonids:** strong in attack
- **Elonids:** masters of espionage
- **Tech Collective:** cheap mass production
- **Korund Clans:** plenty of titanium, cheap facilities and strong defense, but weaker in attack
- **Lumen Order:** fast and cheap research, but less ship capacity

All bonuses and ships are listed further down, in the section “Races and their ships”.

In single-player you also choose the number of AI opponents and, if you like, a seed for a reproducible game. *Online* joins a shared game server instead. There you log in with an account (username and password, no e-mail address), so you can play your empire on any device; a *Chat* tab lets you write to every player in the game. In the *Account* tab you change your password, download everything the server stores about you, or delete your account. The AI then takes over your empire under an AI name, and your chat messages are removed.

## Command center

![Command center with mission, empire overview, orders, events and history](screenshots/en/02-command-center.png)

The command center is your home screen:

- **Status bar** (top): tick, credits and titanium with income per tick, quadrants, ship capacity and newbie protection
- **Mission:** the current task of a 13-step mission chain. The first eight steps are the tutorial. Every mission pays a reward, and *Go there* opens the matching view.
- **Empire overview, orders in progress and fleet movements**
- **Recent events:** finished buildings and ships, trades, battles, espionage
- **History:** a line chart of your empire over up to 1,000 ticks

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

## Races and their ships

Each race has fixed bonuses, four combat ships of its own and one spy ship. What the bonuses do:

- **Attack** and **defense** apply to all combat ships and add to research and scout stations. Lower **combat losses** mean you lose fewer of your own ships in every battle; more **conquered quadrants** mean a successful attack wins more land.
- **Espionage attack** strengthens your missions, **espionage defense** protects you from those of others. Lower **espionage losses** cost you fewer spies per mission, and an extra **espionage action** allows one more mission per tick.
- **Cost bonuses** lower the price of ships and new quadrants, on top of the construction hall discount. Lower **facility cost** applies to the credits and titanium of every facility.
- More **titanium production** adds to the deep drilling bonus. Lower **research cost** and shorter **research time** apply to every level of every research.
- **Drawbacks** are marked as such. So far only the Korund Clans and the Lumen Order have any.

The tables show the values with the race bonus, and the base value in brackets where it differs. Research, scout stations and construction halls add to them in the game. For the spy ship, attack and defense are its espionage attack and espionage defense. The in-game Help has the same details under “Races & their ships”.

<!-- races:start -->
<!-- Generated by `npm run docs` from the game constants. Do not edit by hand. -->

### Terrans

*Balanced, with a strong economy.*

**Bonuses:** +25% defense, +20% credit production, −25% quadrant cost, +10% ship capacity

<table class="data race-ships">
<thead><tr><th>Ship</th><th>Type</th><th class="num">Attack</th><th class="num">Defense</th><th class="num">Credits</th><th class="num">Titanium</th><th class="num">Build time</th></tr></thead>
<tbody>
<tr><td>Patrol Fighter</td><td data-label="Type">Combat</td><td class="num" data-label="Attack">4</td><td class="num" data-label="Defense">5 (4)</td><td class="num" data-label="Credits">1,500</td><td class="num" data-label="Titanium">100</td><td class="num" data-label="Build time">4 ticks</td></tr>
<tr><td>Escort Frigate</td><td data-label="Type">Combat</td><td class="num" data-label="Attack">9</td><td class="num" data-label="Defense">12.5 (10)</td><td class="num" data-label="Credits">4,000</td><td class="num" data-label="Titanium">400</td><td class="num" data-label="Build time">8 ticks</td></tr>
<tr><td>Destroyer</td><td data-label="Type">Combat</td><td class="num" data-label="Attack">20</td><td class="num" data-label="Defense">25 (20)</td><td class="num" data-label="Credits">9,000</td><td class="num" data-label="Titanium">1,000</td><td class="num" data-label="Build time">12 ticks</td></tr>
<tr><td>Battlecruiser</td><td data-label="Type">Combat</td><td class="num" data-label="Attack">45</td><td class="num" data-label="Defense">56.25 (45)</td><td class="num" data-label="Credits">20,000</td><td class="num" data-label="Titanium">2,500</td><td class="num" data-label="Build time">16 ticks</td></tr>
<tr><td>Shadow Runner</td><td data-label="Type">Espionage</td><td class="num" data-label="Attack">5</td><td class="num" data-label="Defense">5</td><td class="num" data-label="Credits">2,500</td><td class="num" data-label="Titanium">200</td><td class="num" data-label="Build time">6 ticks</td></tr>
</tbody>
</table>

### Drakonids

*An offensive warrior race.*

**Bonuses:** +40% attack, +20% defense, −30% combat losses, +20% conquered quadrants

<table class="data race-ships">
<thead><tr><th>Ship</th><th>Type</th><th class="num">Attack</th><th class="num">Defense</th><th class="num">Credits</th><th class="num">Titanium</th><th class="num">Build time</th></tr></thead>
<tbody>
<tr><td>Claw Fighter</td><td data-label="Type">Combat</td><td class="num" data-label="Attack">8.4 (6)</td><td class="num" data-label="Defense">3.6 (3)</td><td class="num" data-label="Credits">1,600</td><td class="num" data-label="Titanium">120</td><td class="num" data-label="Build time">4 ticks</td></tr>
<tr><td>Scale Frigate</td><td data-label="Type">Combat</td><td class="num" data-label="Attack">16.8 (12)</td><td class="num" data-label="Defense">9.6 (8)</td><td class="num" data-label="Credits">4,200</td><td class="num" data-label="Titanium">450</td><td class="num" data-label="Build time">8 ticks</td></tr>
<tr><td>Flame Cruiser</td><td data-label="Type">Combat</td><td class="num" data-label="Attack">36.4 (26)</td><td class="num" data-label="Defense">19.2 (16)</td><td class="num" data-label="Credits">9,500</td><td class="num" data-label="Titanium">1,100</td><td class="num" data-label="Build time">12 ticks</td></tr>
<tr><td>Wyrm Dreadnought</td><td data-label="Type">Combat</td><td class="num" data-label="Attack">81.2 (58)</td><td class="num" data-label="Defense">43.2 (36)</td><td class="num" data-label="Credits">21,000</td><td class="num" data-label="Titanium">2,700</td><td class="num" data-label="Build time">16 ticks</td></tr>
<tr><td>Mist Stalker</td><td data-label="Type">Espionage</td><td class="num" data-label="Attack">4</td><td class="num" data-label="Defense">4</td><td class="num" data-label="Credits">2,500</td><td class="num" data-label="Titanium">200</td><td class="num" data-label="Build time">6 ticks</td></tr>
</tbody>
</table>

### Elonids

*Masters of espionage.*

**Bonuses:** −20% spy ship cost, +25% spy attack, +15% spy defense, −50% spy losses, +1 spy action/tick

<table class="data race-ships">
<thead><tr><th>Ship</th><th>Type</th><th class="num">Attack</th><th class="num">Defense</th><th class="num">Credits</th><th class="num">Titanium</th><th class="num">Build time</th></tr></thead>
<tbody>
<tr><td>Light Glider</td><td data-label="Type">Combat</td><td class="num" data-label="Attack">3</td><td class="num" data-label="Defense">4</td><td class="num" data-label="Credits">1,400</td><td class="num" data-label="Titanium">90</td><td class="num" data-label="Build time">4 ticks</td></tr>
<tr><td>Prism Frigate</td><td data-label="Type">Combat</td><td class="num" data-label="Attack">8</td><td class="num" data-label="Defense">9</td><td class="num" data-label="Credits">3,800</td><td class="num" data-label="Titanium">380</td><td class="num" data-label="Build time">8 ticks</td></tr>
<tr><td>Spectral Cruiser</td><td data-label="Type">Combat</td><td class="num" data-label="Attack">18</td><td class="num" data-label="Defense">19</td><td class="num" data-label="Credits">8,600</td><td class="num" data-label="Titanium">950</td><td class="num" data-label="Build time">12 ticks</td></tr>
<tr><td>Star Ark</td><td data-label="Type">Combat</td><td class="num" data-label="Attack">40</td><td class="num" data-label="Defense">42</td><td class="num" data-label="Credits">19,000</td><td class="num" data-label="Titanium">2,400</td><td class="num" data-label="Build time">16 ticks</td></tr>
<tr><td>Whisper Scout</td><td data-label="Type">Espionage</td><td class="num" data-label="Attack">8.75 (7)</td><td class="num" data-label="Defense">6.9 (6)</td><td class="num" data-label="Credits">2,000 (2,500)</td><td class="num" data-label="Titanium">160 (200)</td><td class="num" data-label="Build time">6 ticks</td></tr>
</tbody>
</table>

### Tech Collective

*Mass production and cheap construction.*

**Bonuses:** −40% quadrant cost, −35% combat ship cost, −40% spy ship cost

<table class="data race-ships">
<thead><tr><th>Ship</th><th>Type</th><th class="num">Attack</th><th class="num">Defense</th><th class="num">Credits</th><th class="num">Titanium</th><th class="num">Build time</th></tr></thead>
<tbody>
<tr><td>Worker Drone</td><td data-label="Type">Combat</td><td class="num" data-label="Attack">3</td><td class="num" data-label="Defense">3</td><td class="num" data-label="Credits">975 (1,500)</td><td class="num" data-label="Titanium">65 (100)</td><td class="num" data-label="Build time">4 ticks</td></tr>
<tr><td>Swarm Fighter</td><td data-label="Type">Combat</td><td class="num" data-label="Attack">7</td><td class="num" data-label="Defense">7</td><td class="num" data-label="Credits">2,600 (4,000)</td><td class="num" data-label="Titanium">260 (400)</td><td class="num" data-label="Build time">8 ticks</td></tr>
<tr><td>Monolith</td><td data-label="Type">Combat</td><td class="num" data-label="Attack">15</td><td class="num" data-label="Defense">17</td><td class="num" data-label="Credits">5,850 (9,000)</td><td class="num" data-label="Titanium">650 (1,000)</td><td class="num" data-label="Build time">12 ticks</td></tr>
<tr><td>Construct Colossus</td><td data-label="Type">Combat</td><td class="num" data-label="Attack">34</td><td class="num" data-label="Defense">38</td><td class="num" data-label="Credits">13,000 (20,000)</td><td class="num" data-label="Titanium">1,625 (2,500)</td><td class="num" data-label="Build time">16 ticks</td></tr>
<tr><td>Probe Node</td><td data-label="Type">Espionage</td><td class="num" data-label="Attack">4</td><td class="num" data-label="Defense">5</td><td class="num" data-label="Credits">1,500 (2,500)</td><td class="num" data-label="Titanium">120 (200)</td><td class="num" data-label="Build time">6 ticks</td></tr>
</tbody>
</table>

### Korund Clans

*Miners and fortress builders.*

**Bonuses:** +15% defense, +30% titanium production, −20% facility cost, −15% attack (drawback)

<table class="data race-ships">
<thead><tr><th>Ship</th><th>Type</th><th class="num">Attack</th><th class="num">Defense</th><th class="num">Credits</th><th class="num">Titanium</th><th class="num">Build time</th></tr></thead>
<tbody>
<tr><td>Drill Cutter</td><td data-label="Type">Combat</td><td class="num" data-label="Attack">2.55 (3)</td><td class="num" data-label="Defense">5.75 (5)</td><td class="num" data-label="Credits">1,400</td><td class="num" data-label="Titanium">160</td><td class="num" data-label="Build time">4 ticks</td></tr>
<tr><td>Bastion Frigate</td><td data-label="Type">Combat</td><td class="num" data-label="Attack">5.95 (7)</td><td class="num" data-label="Defense">13.8 (12)</td><td class="num" data-label="Credits">3,700</td><td class="num" data-label="Titanium">550</td><td class="num" data-label="Build time">8 ticks</td></tr>
<tr><td>Crystal Cruiser</td><td data-label="Type">Combat</td><td class="num" data-label="Attack">13.6 (16)</td><td class="num" data-label="Defense">29.9 (26)</td><td class="num" data-label="Credits">8,400</td><td class="num" data-label="Titanium">1,400</td><td class="num" data-label="Build time">12 ticks</td></tr>
<tr><td>Mountain Fortress</td><td data-label="Type">Combat</td><td class="num" data-label="Attack">30.6 (36)</td><td class="num" data-label="Defense">64.4 (56)</td><td class="num" data-label="Credits">19,000</td><td class="num" data-label="Titanium">3,400</td><td class="num" data-label="Build time">16 ticks</td></tr>
<tr><td>Tremor Probe</td><td data-label="Type">Espionage</td><td class="num" data-label="Attack">3</td><td class="num" data-label="Defense">7</td><td class="num" data-label="Credits">2,400</td><td class="num" data-label="Titanium">260</td><td class="num" data-label="Build time">6 ticks</td></tr>
</tbody>
</table>

### Lumen Order

*Scholars with fast research.*

**Bonuses:** +10% spy defense, −25% research cost, −20% research time, −10% ship capacity (drawback)

<table class="data race-ships">
<thead><tr><th>Ship</th><th>Type</th><th class="num">Attack</th><th class="num">Defense</th><th class="num">Credits</th><th class="num">Titanium</th><th class="num">Build time</th></tr></thead>
<tbody>
<tr><td>Light Seeker</td><td data-label="Type">Combat</td><td class="num" data-label="Attack">4</td><td class="num" data-label="Defense">3</td><td class="num" data-label="Credits">1,400</td><td class="num" data-label="Titanium">100</td><td class="num" data-label="Build time">4 ticks</td></tr>
<tr><td>Archivist Frigate</td><td data-label="Type">Combat</td><td class="num" data-label="Attack">9</td><td class="num" data-label="Defense">9</td><td class="num" data-label="Credits">3,900</td><td class="num" data-label="Titanium">400</td><td class="num" data-label="Build time">8 ticks</td></tr>
<tr><td>Refractor Cruiser</td><td data-label="Type">Combat</td><td class="num" data-label="Attack">21</td><td class="num" data-label="Defense">18</td><td class="num" data-label="Credits">9,000</td><td class="num" data-label="Titanium">1,000</td><td class="num" data-label="Build time">12 ticks</td></tr>
<tr><td>Light Cathedral</td><td data-label="Type">Combat</td><td class="num" data-label="Attack">46</td><td class="num" data-label="Defense">42</td><td class="num" data-label="Credits">20,000</td><td class="num" data-label="Titanium">2,500</td><td class="num" data-label="Build time">16 ticks</td></tr>
<tr><td>Glimmer Probe</td><td data-label="Type">Espionage</td><td class="num" data-label="Attack">5</td><td class="num" data-label="Defense">6.6 (6)</td><td class="num" data-label="Credits">2,500</td><td class="num" data-label="Titanium">200</td><td class="num" data-label="Build time">6 ticks</td></tr>
</tbody>
</table>

<!-- races:end -->

## Research

![Research tree with three tiers](screenshots/en/06-research.png)

The research tree has three tiers. Higher tiers cost more, take longer and need earlier research as a prerequisite. Only one research runs at a time. Each level makes only the next level of the same research more expensive.

## Queues

Facilities, ships, quadrants and research each have a queue with up to 10 entries. *Queue* next to *Build*, *Annex* or *Start* adds an order at the end instead of starting it now. At the end of each tick the first entry starts as soon as resources, free quadrants and ship capacity allow; only then is it paid, at the usual cost and build time. Entries start strictly in order, and the arrows and ✕ reorder or remove them. A queued research starts as soon as the running one is done.

## Market

![Market with price chart, buy and sell panels](screenshots/en/07-market.png)

On the market you trade titanium for credits at one price shared by all empires. Buying raises the price and selling lowers it. Every tick the price drifts back towards the base price. The chart shows the closing price of up to the last 1,000 ticks, and the quote tells you what a trade costs before you make it.

## Galaxy: espionage and attacks

![Galaxy with reachable targets and an open attack form](screenshots/en/08-galaxy.png)

The galaxy lists the other empires. You may only spy on or attack empires inside your **score corridor**, from half to twice your own score. Newly started empires are protected for a while (you can end your own protection early in the galaxy, but not switch it back on), and after an attack the same target is on cooldown. If someone attacks you, you get a **right of revenge**: for a while you may attack and spy on the attacker even outside the corridor. The galaxy marks such targets, and your first counter-attack uses the right up.

- **Espionage:** recon reveals a target's strength; theft and sabotage hurt it. Success depends on your spy attack against the target's spy defense; a failed mission costs spies and reveals who sent them.
- **Attack:** choose ships and launch a fleet. It travels to the target, fights on arrival and the survivors return home. A won battle conquers quadrants.

## Ranking

![Ranking with the empire treemap and the table](screenshots/en/09-ranking.png)

The ranking orders all empires by score: quadrants, facilities and ships. The treemap above the table shows each empire as a tile; its area is the score and its colour the race. Your own empire is outlined.

## Reports

![Reports filtered to combat, with an opened combat report](screenshots/en/10-reports.png)

Reports collect everything that happened to your empire. Filter by combat, espionage or economy, and open a combat or spy report for the details.

## While you were away

When you come back after at least three ticks – after reloading, when opening the online game or when switching back to the tab – a summary appears above the tab: how often you were attacked and how many attacks you repelled, a new revenge right, your own attacks, espionage against you and your spy reports, finished facilities, ships and research levels, rank and points before and after, and the latest reports as links. If construction or research has stalled, a button leads straight there. *Got it* closes the summary.

While the game runs in a background tab, the tab title counts new attacks on you and detected espionage, for example "(2) Quadrant Reign".

## Feedback

*Feedback* in the top bar (also on the start screen) opens a dialog for bugs, ideas, balance and other notes. The dialog shows what is sent along: version, single-player or online, language, tick, race, the open tab and whether the screen is narrow. Online, the server also knows your username and your empire; in single-player the feedback goes to the default game server without logging in.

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
