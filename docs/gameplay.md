# How Quadrant Reign plays

<!-- app:skip -->
*Deutsche Fassung: [gameplay.de.md](gameplay.de.md). The same guide is available in the game: “How to play” on the start screen and in the Help tab.*
<!-- /app:skip -->

Quadrant Reign is a tick-based space strategy game. Time moves in **ticks**. In single-player you press *Next tick* (on smartphones the button shows the current tick) or turn on auto-tick; on a server a tick passes every few seconds. In every tick your empire produces resources, and construction, research and fleets move one step forward. Between ticks you give orders.

The screenshots show a single-player game after about 130 ticks, as the Terran empire *Nova Dominion* against four AI empires.

## Starting a game

![Start screen with a short introduction](screenshots/en/01-start.webp)

Name your empire and pick one of ten races. Each race has its own bonuses and its own ships:

- **Terrans:** balanced, build fast and salvage wrecks
- **Drakonids:** offensive warriors with fast fleets
- **Nyxari:** masters of espionage and theft
- **Tech Collective:** huge fleets of cheap ships
- **Korund Clans:** tough fighters with ships of pure titanium
- **Lumen Order:** cheap facilities and fast research
- **Sylphs:** fast at everything – building, flying and spying
- **Chitari:** few losses and large land gains
- **Pyrarchs:** inflict heavy enemy losses
- **Umbrites:** fast fleets and a strong espionage defense

All bonuses and ships are listed further down, in the section “Races and their ships”.

![Emblem editor with shapes, patterns, symbols and colors](screenshots/en/15-emblem.webp)

You also design your empire’s **emblem** from a shape, a pattern, a symbol and three colors, or roll a random one. It appears next to your name in the ranking, galaxy, reports and chat and stays the same for the whole game.

In single-player you also choose the number of AI opponents and, if you like, a seed for a reproducible game. *Online* joins a shared game server instead. There you log in with an account (username and password, no e-mail address), so you can play your empire on any device; a *Chat* tab lets you write to every player in the game, in your own rooms (`/create`, `/join`) or by direct message (`/msg` or a click on a name) and react to messages with emojis; `/help` lists all commands. You no longer see messages from players you block, and they cannot message you directly; abuse can be reported to the game masters. In the *Account* tab you change your password, download everything the server stores about you, or delete your account. The AI then takes over your empire under an AI name, and your chat messages are removed.

## Command center

![Command center with mission, empire overview, orders, events and history](screenshots/en/02-command-center.webp)

The command center is your home screen:

- **Status bar** (top): tick, credits, titanium and (once you have some) nexium with the change per tick, quadrants, ship capacity and newbie protection. Tap a resource to see where the change comes from. On a smartphone, resources and quadrants stay at the top while you scroll, and in single-player the tick is shown on the button for the next tick.
- **Missions:** the first missions guide you through the game one after another as a tutorial; after that several can be open at once. Every mission pays a reward, and *Go there* opens the matching view.
- **Empire overview, orders in progress and fleet movements**
- **Recent events:** finished buildings and ships, trades, battles, espionage
- **History:** a line chart of your empire over up to 1,000 ticks

*Arrange* changes the order, width and (on wide screens) height of the panels and turns on more of them (Idle, Protection & threats, Forecast, Ranking, Market, Notes). Click a panel title to collapse it. The gear opens settings for single panels, for example which events are shown. Layout and settings belong to your empire and are the same on every device.

*Settings* in the menu lets you choose theme, contrast, display size, sounds and notices, the chat and the style of your race. With a keyboard, the digits 1 to 9 and 0 open the first ten tabs. With an account you can also turn on **push notifications** there, which warn you of attacks, for example, while the game is closed.

The history switches between points, rank, quadrants, credits and titanium. For the rank, rank 1 is at the top:

![History chart showing the rank over 100 ticks](screenshots/en/03-history-rank.webp)

Point at or tap the chart for the value of a single tick. *Values as a table* lists all values.

## Economy: quadrants and facilities

![Quadrants view with facilities, costs and build orders](screenshots/en/04-quadrants.webp)

Your empire consists of **quadrants** (Q for short). Each quadrant holds at most one facility:

| Facility | Effect |
|---|---|
| Spaceport | produces credits |
| Titanium mine | produces titanium |
| Dock | adds ship capacity |
| Scout station | raises attack and defense |
| Construction hall | makes ships cheaper |
| Nanite factory | makes facilities cheaper and faster |
| Resource bunker | protects part of your stock from theft |
| Underground hangar | saves combat ships when defending |
| Intelligence center | strengthens spy attack and spy defense |
| Refinery | turns titanium and credits into nexium (after the Nexium Synthesis research) |

Every facility takes 20 ticks to build. When all quadrants are built on, annex new ones. Every annexed quadrant costs a little more than the last. You pay right away and the quadrants arrive after 20 ticks, so plan ahead. *Max* fills in the largest amount you can afford. Disabled buttons always tell you why.

**Upgrade levels:** Once you have researched Nexium Synthesis, you can upgrade scout stations, intelligence centers, construction halls, nanite factories and docks to level 2 and 3, per type (the *Upgrade levels* panel below the facilities). Bonus facilities then give 1.5 or 2 times the bonus per % of your quadrants – the cap stays the same, but you reach it with fewer quadrants and can turn the rest into spaceports or mines. Docks hold 24 or 28 slots instead of 20. An upgrade takes 24 ticks and costs nexium for every facility of that type you own (bonus facilities 100 or 200, docks 30 or 60). Only one upgrade runs at a time; you can queue more, they start one after another. Every facility of an upgraded type you build later costs these amounts on top, in nexium. This applies as soon as the upgrade is running: new facilities of that type already pay the surcharge for the new level. The bigger your empire, the more nexium upgrades tie up.

## Shipyard and fleet

![Shipyard with combat ships and spy ships](screenshots/en/05-shipyard.webp)

Every race has four combat ships and one or two spy ships. Ships cost credits and titanium, take 20 ticks to build (fewer for some races) and use up **capacity**, which comes from quadrants and docks. Dismissing ships in the home sector refunds 40 % of their base price (without the construction hall discount). If your fleet is over capacity (after demolishing docks or losing quadrants), 10 % of the excess (at least one ship) is lost from the home sector every tick, proportionally by ship type; fleets and ships under construction count toward the excess but are not lost.

On top of that each race has a **special ship** with its own ability (see the races below). The research Special Projects unlocks it; it also costs Nexium, uses 5 capacity slots, and one is allowed per full 50 quadrants (at least one).

## Races and their ships

![Race selection with the ships and bonuses of all ten races](screenshots/en/14-races.webp)

Each race has fixed bonuses, four combat ships of its own and one or two spy ships. What the bonuses do:

- A race's **attack** and **defense** are already part of its ships' values; research and scout stations add to them. Lower **combat losses** mean you lose fewer of your own ships in every battle; more **conquered quadrants** mean a successful attack wins more land. Higher **enemy combat losses** cost your opponent more ships in every battle. With **recycling** you receive a share of the value of all ships destroyed in a battle – yours and theirs – as credits, also as the defender.
- **Espionage attack** and **espionage defense** are likewise part of the spy ships' values. Lower **espionage losses** cost you fewer spies per mission, and an extra **espionage action** allows one more mission per tick. More **loot from theft** raises what a theft takes, and higher **losses of enemy spies** make failed missions against you more costly.
- **Cost bonuses** lower the price of ships and new quadrants, on top of the construction hall discount. Lower **facility cost** applies to the price of every facility (facilities cost credits only).
- More **titanium production** adds to the deep drilling bonus. Lower **research cost** and shorter **research time** apply to every level of every research.
- Bonuses marked as **planned** are not in the game yet; they will come with a later version.
- Bonuses in **ticks** are fixed: **build time of facilities and quadrants** shortens every build order and quadrant purchase, **ship build time** every ship order, **flight time** every outbound and return flight. At least 1 tick always remains.

The tables show the values with the race bonus, and the base value in brackets where it differs (cost and build time; a race’s attack, defense and espionage are part of its ship values). Research, scout stations and construction halls add to them in the game. For spy ships, attack and defense are their espionage attack and espionage defense. Missions can use every spy ship with espionage attack, several types together; all spy ships add to your espionage defense. The in-game Help has the same details under “Races & their ships”.

<!-- races:start -->
<!-- Generated by `npm run docs` from the game constants. Do not edit by hand. -->

### Terrans

*Balanced, builds fast and salvages wrecks.*

**Bonuses:** −15% quadrant cost, +15% ship capacity, −5 ticks build time of facilities and quadrants, +15% recycling of destroyed ships

**Special ship:** Salvage Carrier: After a won battle each carrier brings back up to 5 of your destroyed combat ships, at most 30% of the losses (in an attack with the returning fleet, at home immediately)

<table class="data race-ships">
<thead><tr><th>Ship</th><th>Type</th><th class="num">Attack</th><th class="num">Defense</th><th class="num">Credits</th><th class="num">Titanium</th><th class="num">Nexium</th><th class="num">Build time</th></tr></thead>
<tbody>
<tr><td>Patrol Fighter</td><td data-label="Type">Combat</td><td class="num" data-label="Attack">20</td><td class="num" data-label="Defense">23</td><td class="num" data-label="Credits">600</td><td class="num" data-label="Titanium">0</td><td class="num" data-label="Nexium">–</td><td class="num" data-label="Build time">20 ticks</td></tr>
<tr><td>Escort Frigate</td><td data-label="Type">Combat</td><td class="num" data-label="Attack">0</td><td class="num" data-label="Defense">35</td><td class="num" data-label="Credits">40</td><td class="num" data-label="Titanium">140</td><td class="num" data-label="Nexium">–</td><td class="num" data-label="Build time">20 ticks</td></tr>
<tr><td>Line Cruiser</td><td data-label="Type">Combat</td><td class="num" data-label="Attack">50</td><td class="num" data-label="Defense">69</td><td class="num" data-label="Credits">3,485</td><td class="num" data-label="Titanium">272</td><td class="num" data-label="Nexium">–</td><td class="num" data-label="Build time">20 ticks</td></tr>
<tr><td>Battlecruiser</td><td data-label="Type">Combat</td><td class="num" data-label="Attack">100</td><td class="num" data-label="Defense">115</td><td class="num" data-label="Credits">7,480</td><td class="num" data-label="Titanium">1,062</td><td class="num" data-label="Nexium">–</td><td class="num" data-label="Build time">20 ticks</td></tr>
<tr><td>Nightjar</td><td data-label="Type">Espionage</td><td class="num" data-label="Attack">20</td><td class="num" data-label="Defense">10</td><td class="num" data-label="Credits">400</td><td class="num" data-label="Titanium">125</td><td class="num" data-label="Nexium">–</td><td class="num" data-label="Build time">20 ticks</td></tr>
<tr><td>Signal Warden</td><td data-label="Type">Espionage</td><td class="num" data-label="Attack">10</td><td class="num" data-label="Defense">20</td><td class="num" data-label="Credits">600</td><td class="num" data-label="Titanium">75</td><td class="num" data-label="Nexium">–</td><td class="num" data-label="Build time">20 ticks</td></tr>
<tr><td>Salvage Carrier</td><td data-label="Type">Special ship</td><td class="num" data-label="Attack">0</td><td class="num" data-label="Defense">30</td><td class="num" data-label="Credits">2,000</td><td class="num" data-label="Titanium">500</td><td class="num" data-label="Nexium">300</td><td class="num" data-label="Build time">40 ticks</td></tr>
</tbody>
</table>

### Drakonids

*An offensive warrior race with fast fleets.*

**Bonuses:** −30% combat losses, +20% conquered quadrants, −10 ticks flight time, −25% nexium yield of refineries (drawback)

**Special ship:** Hoard Raider: A won attack loots 15% of the unprotected stock; credits and titanium up to 10,000 credit value per ship, Nexium without limit

<table class="data race-ships">
<thead><tr><th>Ship</th><th>Type</th><th class="num">Attack</th><th class="num">Defense</th><th class="num">Credits</th><th class="num">Titanium</th><th class="num">Nexium</th><th class="num">Build time</th></tr></thead>
<tbody>
<tr><td>Claw Fighter</td><td data-label="Type">Combat</td><td class="num" data-label="Attack">54</td><td class="num" data-label="Defense">0</td><td class="num" data-label="Credits">600</td><td class="num" data-label="Titanium">270</td><td class="num" data-label="Nexium">–</td><td class="num" data-label="Build time">20 ticks</td></tr>
<tr><td>Scale Frigate</td><td data-label="Type">Combat</td><td class="num" data-label="Attack">0</td><td class="num" data-label="Defense">33</td><td class="num" data-label="Credits">200</td><td class="num" data-label="Titanium">150</td><td class="num" data-label="Nexium">–</td><td class="num" data-label="Build time">20 ticks</td></tr>
<tr><td>Flame Cruiser</td><td data-label="Type">Combat</td><td class="num" data-label="Attack">81</td><td class="num" data-label="Defense">44</td><td class="num" data-label="Credits">2,000</td><td class="num" data-label="Titanium">560</td><td class="num" data-label="Nexium">–</td><td class="num" data-label="Build time">20 ticks</td></tr>
<tr><td>Wyrm Dreadnought</td><td data-label="Type">Combat</td><td class="num" data-label="Attack">135</td><td class="num" data-label="Defense">88</td><td class="num" data-label="Credits">4,720</td><td class="num" data-label="Titanium">1,344</td><td class="num" data-label="Nexium">–</td><td class="num" data-label="Build time">20 ticks</td></tr>
<tr><td>Mist Stalker</td><td data-label="Type">Espionage</td><td class="num" data-label="Attack">20</td><td class="num" data-label="Defense">0</td><td class="num" data-label="Credits">500</td><td class="num" data-label="Titanium">25</td><td class="num" data-label="Nexium">–</td><td class="num" data-label="Build time">20 ticks</td></tr>
<tr><td>Hoard Ward</td><td data-label="Type">Espionage</td><td class="num" data-label="Attack">10</td><td class="num" data-label="Defense">20</td><td class="num" data-label="Credits">0</td><td class="num" data-label="Titanium">225</td><td class="num" data-label="Nexium">–</td><td class="num" data-label="Build time">20 ticks</td></tr>
<tr><td>Hoard Raider</td><td data-label="Type">Special ship</td><td class="num" data-label="Attack">20</td><td class="num" data-label="Defense">20</td><td class="num" data-label="Credits">2,000</td><td class="num" data-label="Titanium">500</td><td class="num" data-label="Nexium">300</td><td class="num" data-label="Build time">40 ticks</td></tr>
</tbody>
</table>

### Nyxari

*Masters of espionage and theft.*

**Bonuses:** −20% quadrant cost, −50% spy losses, +1 spy action/tick, +50% loot from theft

**Special ship:** Shadow Courier: Theft loots 20% more per courier flying along, at most 200% more; couriers are not lost on successful missions

<table class="data race-ships">
<thead><tr><th>Ship</th><th>Type</th><th class="num">Attack</th><th class="num">Defense</th><th class="num">Credits</th><th class="num">Titanium</th><th class="num">Nexium</th><th class="num">Build time</th></tr></thead>
<tbody>
<tr><td>Light Glider</td><td data-label="Type">Combat</td><td class="num" data-label="Attack">20</td><td class="num" data-label="Defense">20</td><td class="num" data-label="Credits">600</td><td class="num" data-label="Titanium">40</td><td class="num" data-label="Nexium">–</td><td class="num" data-label="Build time">20 ticks</td></tr>
<tr><td>Prism Frigate</td><td data-label="Type">Combat</td><td class="num" data-label="Attack">0</td><td class="num" data-label="Defense">30</td><td class="num" data-label="Credits">280</td><td class="num" data-label="Titanium">80</td><td class="num" data-label="Nexium">–</td><td class="num" data-label="Build time">20 ticks</td></tr>
<tr><td>Spectral Cruiser</td><td data-label="Type">Combat</td><td class="num" data-label="Attack">40</td><td class="num" data-label="Defense">60</td><td class="num" data-label="Credits">2,080</td><td class="num" data-label="Titanium">560</td><td class="num" data-label="Nexium">–</td><td class="num" data-label="Build time">20 ticks</td></tr>
<tr><td>Star Ark</td><td data-label="Type">Combat</td><td class="num" data-label="Attack">70</td><td class="num" data-label="Defense">70</td><td class="num" data-label="Credits">3,360</td><td class="num" data-label="Titanium">1,320</td><td class="num" data-label="Nexium">–</td><td class="num" data-label="Build time">20 ticks</td></tr>
<tr><td>Whisper Scout</td><td data-label="Type">Espionage</td><td class="num" data-label="Attack">40</td><td class="num" data-label="Defense">0</td><td class="num" data-label="Credits">400</td><td class="num" data-label="Titanium">200</td><td class="num" data-label="Nexium">–</td><td class="num" data-label="Build time">20 ticks</td></tr>
<tr><td>Veil Keeper</td><td data-label="Type">Espionage</td><td class="num" data-label="Attack">20</td><td class="num" data-label="Defense">20</td><td class="num" data-label="Credits">1,000</td><td class="num" data-label="Titanium">0</td><td class="num" data-label="Nexium">–</td><td class="num" data-label="Build time">20 ticks</td></tr>
<tr><td>Shadow Courier</td><td data-label="Type">Special ship</td><td class="num" data-label="Attack">20</td><td class="num" data-label="Defense">0</td><td class="num" data-label="Credits">2,000</td><td class="num" data-label="Titanium">500</td><td class="num" data-label="Nexium">300</td><td class="num" data-label="Build time">40 ticks</td></tr>
</tbody>
</table>

### Tech Collective

*Mass: huge fleets of cheap ships.*

**Bonuses:** −10% quadrant cost, +70% ship capacity, −15% combat ship cost, −15% facility cost, Ship brood: free ships every tick, 3% of your quadrants, split by the share of your ship types

**Special ship:** Assimilator: After a won battle, 2.5% of the destroyed enemy ships per Assimilator become your own ships (Blast Drone), at most 20%, up to the free capacity

<table class="data race-ships">
<thead><tr><th>Ship</th><th>Type</th><th class="num">Attack</th><th class="num">Defense</th><th class="num">Credits</th><th class="num">Titanium</th><th class="num">Nexium</th><th class="num">Build time</th></tr></thead>
<tbody>
<tr><td>Blast Drone</td><td data-label="Type">Combat</td><td class="num" data-label="Attack">30</td><td class="num" data-label="Defense">0</td><td class="num" data-label="Credits">850 (1,000)</td><td class="num" data-label="Titanium">26 (30)</td><td class="num" data-label="Nexium">–</td><td class="num" data-label="Build time">20 ticks</td></tr>
<tr><td>Guard Drone</td><td data-label="Type">Combat</td><td class="num" data-label="Attack">0</td><td class="num" data-label="Defense">10</td><td class="num" data-label="Credits">0</td><td class="num" data-label="Titanium">26 (30)</td><td class="num" data-label="Nexium">–</td><td class="num" data-label="Build time">20 ticks</td></tr>
<tr><td>Monolith</td><td data-label="Type">Combat</td><td class="num" data-label="Attack">40</td><td class="num" data-label="Defense">30</td><td class="num" data-label="Credits">319 (375)</td><td class="num" data-label="Titanium">383 (450)</td><td class="num" data-label="Nexium">–</td><td class="num" data-label="Build time">20 ticks</td></tr>
<tr><td>Construct Colossus</td><td data-label="Type">Combat</td><td class="num" data-label="Attack">60</td><td class="num" data-label="Defense">50</td><td class="num" data-label="Credits">2,295 (2,700)</td><td class="num" data-label="Titanium">765 (900)</td><td class="num" data-label="Nexium">–</td><td class="num" data-label="Build time">20 ticks</td></tr>
<tr><td>Probe Node</td><td data-label="Type">Espionage</td><td class="num" data-label="Attack">20</td><td class="num" data-label="Defense">10</td><td class="num" data-label="Credits">0</td><td class="num" data-label="Titanium">200</td><td class="num" data-label="Nexium">–</td><td class="num" data-label="Build time">20 ticks</td></tr>
<tr><td>Cloak Node</td><td data-label="Type">Espionage</td><td class="num" data-label="Attack">10</td><td class="num" data-label="Defense">20</td><td class="num" data-label="Credits">800</td><td class="num" data-label="Titanium">0</td><td class="num" data-label="Nexium">–</td><td class="num" data-label="Build time">20 ticks</td></tr>
<tr><td>Assimilator</td><td data-label="Type">Special ship</td><td class="num" data-label="Attack">20</td><td class="num" data-label="Defense">20</td><td class="num" data-label="Credits">1,700 (2,000)</td><td class="num" data-label="Titanium">425 (500)</td><td class="num" data-label="Nexium">255 (300)</td><td class="num" data-label="Build time">40 ticks</td></tr>
</tbody>
</table>

### Korund Clans

*Tough fighters with ships of pure titanium.*

**Bonuses:** −40% combat losses, +25% nexium yield of refineries, −25% research time, −5 ticks ship build time

**Special ship:** Deep Driller: Produces 20 titanium and 1 Nexium per tick at home

<table class="data race-ships">
<thead><tr><th>Ship</th><th>Type</th><th class="num">Attack</th><th class="num">Defense</th><th class="num">Credits</th><th class="num">Titanium</th><th class="num">Nexium</th><th class="num">Build time</th></tr></thead>
<tbody>
<tr><td>Drill Cutter</td><td data-label="Type">Combat</td><td class="num" data-label="Attack">30</td><td class="num" data-label="Defense">20</td><td class="num" data-label="Credits">0</td><td class="num" data-label="Titanium">200</td><td class="num" data-label="Nexium">–</td><td class="num" data-label="Build time">15 ticks</td></tr>
<tr><td>Bastion Frigate</td><td data-label="Type">Combat</td><td class="num" data-label="Attack">0</td><td class="num" data-label="Defense">40</td><td class="num" data-label="Credits">0</td><td class="num" data-label="Titanium">270</td><td class="num" data-label="Nexium">–</td><td class="num" data-label="Build time">15 ticks</td></tr>
<tr><td>Crystal Cruiser</td><td data-label="Type">Combat</td><td class="num" data-label="Attack">60</td><td class="num" data-label="Defense">60</td><td class="num" data-label="Credits">0</td><td class="num" data-label="Titanium">960</td><td class="num" data-label="Nexium">–</td><td class="num" data-label="Build time">15 ticks</td></tr>
<tr><td>Mountain Fortress</td><td data-label="Type">Combat</td><td class="num" data-label="Attack">120</td><td class="num" data-label="Defense">100</td><td class="num" data-label="Credits">0</td><td class="num" data-label="Titanium">2,560</td><td class="num" data-label="Nexium">–</td><td class="num" data-label="Build time">15 ticks</td></tr>
<tr><td>Tremor Probe</td><td data-label="Type">Espionage</td><td class="num" data-label="Attack">10</td><td class="num" data-label="Defense">30</td><td class="num" data-label="Credits">0</td><td class="num" data-label="Titanium">450</td><td class="num" data-label="Nexium">–</td><td class="num" data-label="Build time">15 ticks</td></tr>
<tr><td>Deep Driller</td><td data-label="Type">Special ship</td><td class="num" data-label="Attack">0</td><td class="num" data-label="Defense">30</td><td class="num" data-label="Credits">2,000</td><td class="num" data-label="Titanium">500</td><td class="num" data-label="Nexium">300</td><td class="num" data-label="Build time">35 ticks</td></tr>
</tbody>
</table>

### Lumen Order

*Scholars with cheap facilities and fast research.*

**Bonuses:** +50% nexium yield of refineries, −50% facility cost, −25% research cost, −25% research time

**Special ship:** Guiding Star: +2% attack and defense of the fleet it flies in (at home for the defense); at most 1 Guiding Star counts per started 100 ships

<table class="data race-ships">
<thead><tr><th>Ship</th><th>Type</th><th class="num">Attack</th><th class="num">Defense</th><th class="num">Credits</th><th class="num">Titanium</th><th class="num">Nexium</th><th class="num">Build time</th></tr></thead>
<tbody>
<tr><td>Light Seeker</td><td data-label="Type">Combat</td><td class="num" data-label="Attack">40</td><td class="num" data-label="Defense">0</td><td class="num" data-label="Credits">900</td><td class="num" data-label="Titanium">0</td><td class="num" data-label="Nexium">–</td><td class="num" data-label="Build time">20 ticks</td></tr>
<tr><td>Archivist Frigate</td><td data-label="Type">Combat</td><td class="num" data-label="Attack">0</td><td class="num" data-label="Defense">30</td><td class="num" data-label="Credits">0</td><td class="num" data-label="Titanium">140</td><td class="num" data-label="Nexium">–</td><td class="num" data-label="Build time">20 ticks</td></tr>
<tr><td>Refractor Cruiser</td><td data-label="Type">Combat</td><td class="num" data-label="Attack">60</td><td class="num" data-label="Defense">50</td><td class="num" data-label="Credits">0</td><td class="num" data-label="Titanium">850</td><td class="num" data-label="Nexium">–</td><td class="num" data-label="Build time">20 ticks</td></tr>
<tr><td>Light Cathedral</td><td data-label="Type">Combat</td><td class="num" data-label="Attack">80</td><td class="num" data-label="Defense">100</td><td class="num" data-label="Credits">3,876</td><td class="num" data-label="Titanium">1,751</td><td class="num" data-label="Nexium">–</td><td class="num" data-label="Build time">20 ticks</td></tr>
<tr><td>Glimmer Probe</td><td data-label="Type">Espionage</td><td class="num" data-label="Attack">20</td><td class="num" data-label="Defense">20</td><td class="num" data-label="Credits">1,200</td><td class="num" data-label="Titanium">100</td><td class="num" data-label="Nexium">–</td><td class="num" data-label="Build time">20 ticks</td></tr>
<tr><td>Guiding Star</td><td data-label="Type">Special ship</td><td class="num" data-label="Attack">20</td><td class="num" data-label="Defense">20</td><td class="num" data-label="Credits">2,000</td><td class="num" data-label="Titanium">500</td><td class="num" data-label="Nexium">300</td><td class="num" data-label="Build time">40 ticks</td></tr>
</tbody>
</table>

### Sylphs

*Fast at everything: building, flying and spying.*

**Bonuses:** +1 spy action/tick, −10 ticks build time of facilities and quadrants, −9 ticks ship build time, −5 ticks flight time

**Special ship:** Jump Corvette: Fleet flight time −50% if at least 1 corvette per started 250 ships flies along

<table class="data race-ships">
<thead><tr><th>Ship</th><th>Type</th><th class="num">Attack</th><th class="num">Defense</th><th class="num">Credits</th><th class="num">Titanium</th><th class="num">Nexium</th><th class="num">Build time</th></tr></thead>
<tbody>
<tr><td>Gust Fighter</td><td data-label="Type">Combat</td><td class="num" data-label="Attack">30</td><td class="num" data-label="Defense">0</td><td class="num" data-label="Credits">0</td><td class="num" data-label="Titanium">120</td><td class="num" data-label="Nexium">–</td><td class="num" data-label="Build time">11 ticks</td></tr>
<tr><td>Wind Shield</td><td data-label="Type">Combat</td><td class="num" data-label="Attack">0</td><td class="num" data-label="Defense">30</td><td class="num" data-label="Credits">0</td><td class="num" data-label="Titanium">150</td><td class="num" data-label="Nexium">–</td><td class="num" data-label="Build time">11 ticks</td></tr>
<tr><td>Cyclone Frigate</td><td data-label="Type">Combat</td><td class="num" data-label="Attack">50</td><td class="num" data-label="Defense">50</td><td class="num" data-label="Credits">0</td><td class="num" data-label="Titanium">935</td><td class="num" data-label="Nexium">–</td><td class="num" data-label="Build time">11 ticks</td></tr>
<tr><td>Hurricane Dreadnought</td><td data-label="Type">Combat</td><td class="num" data-label="Attack">90</td><td class="num" data-label="Defense">90</td><td class="num" data-label="Credits">0</td><td class="num" data-label="Titanium">2,465</td><td class="num" data-label="Nexium">–</td><td class="num" data-label="Build time">11 ticks</td></tr>
<tr><td>Whisperwing</td><td data-label="Type">Espionage</td><td class="num" data-label="Attack">30</td><td class="num" data-label="Defense">10</td><td class="num" data-label="Credits">800</td><td class="num" data-label="Titanium">150</td><td class="num" data-label="Nexium">–</td><td class="num" data-label="Build time">11 ticks</td></tr>
<tr><td>Calm Warden</td><td data-label="Type">Espionage</td><td class="num" data-label="Attack">0</td><td class="num" data-label="Defense">30</td><td class="num" data-label="Credits">150</td><td class="num" data-label="Titanium">300</td><td class="num" data-label="Nexium">–</td><td class="num" data-label="Build time">11 ticks</td></tr>
<tr><td>Jump Corvette</td><td data-label="Type">Special ship</td><td class="num" data-label="Attack">20</td><td class="num" data-label="Defense">20</td><td class="num" data-label="Credits">2,000</td><td class="num" data-label="Titanium">500</td><td class="num" data-label="Nexium">300</td><td class="num" data-label="Build time">31 ticks</td></tr>
</tbody>
</table>

### Chitari

*Swarm warriors with few losses and large land gains.*

**Bonuses:** −60% combat losses, +40% conquered quadrants, +10% ship capacity

**Special ship:** Nest Ship: Every 10 ticks 1 Carapace Drone per Nest Ship at home, up to the free capacity

<table class="data race-ships">
<thead><tr><th>Ship</th><th>Type</th><th class="num">Attack</th><th class="num">Defense</th><th class="num">Credits</th><th class="num">Titanium</th><th class="num">Nexium</th><th class="num">Build time</th></tr></thead>
<tbody>
<tr><td>Carapace Drone</td><td data-label="Type">Combat</td><td class="num" data-label="Attack">10</td><td class="num" data-label="Defense">30</td><td class="num" data-label="Credits">100</td><td class="num" data-label="Titanium">200</td><td class="num" data-label="Nexium">–</td><td class="num" data-label="Build time">20 ticks</td></tr>
<tr><td>Bladewing</td><td data-label="Type">Combat</td><td class="num" data-label="Attack">40</td><td class="num" data-label="Defense">0</td><td class="num" data-label="Credits">400</td><td class="num" data-label="Titanium">160</td><td class="num" data-label="Nexium">–</td><td class="num" data-label="Build time">20 ticks</td></tr>
<tr><td>Brood Cruiser</td><td data-label="Type">Combat</td><td class="num" data-label="Attack">60</td><td class="num" data-label="Defense">50</td><td class="num" data-label="Credits">4,880</td><td class="num" data-label="Titanium">0</td><td class="num" data-label="Nexium">–</td><td class="num" data-label="Build time">20 ticks</td></tr>
<tr><td>Hive Queen</td><td data-label="Type">Combat</td><td class="num" data-label="Attack">100</td><td class="num" data-label="Defense">90</td><td class="num" data-label="Credits">4,920</td><td class="num" data-label="Titanium">1,728</td><td class="num" data-label="Nexium">–</td><td class="num" data-label="Build time">20 ticks</td></tr>
<tr><td>Feeler</td><td data-label="Type">Espionage</td><td class="num" data-label="Attack">20</td><td class="num" data-label="Defense">0</td><td class="num" data-label="Credits">300</td><td class="num" data-label="Titanium">50</td><td class="num" data-label="Nexium">–</td><td class="num" data-label="Build time">20 ticks</td></tr>
<tr><td>Nest Guard</td><td data-label="Type">Espionage</td><td class="num" data-label="Attack">0</td><td class="num" data-label="Defense">20</td><td class="num" data-label="Credits">200</td><td class="num" data-label="Titanium">100</td><td class="num" data-label="Nexium">–</td><td class="num" data-label="Build time">20 ticks</td></tr>
<tr><td>Nest Ship</td><td data-label="Type">Special ship</td><td class="num" data-label="Attack">0</td><td class="num" data-label="Defense">30</td><td class="num" data-label="Credits">2,000</td><td class="num" data-label="Titanium">500</td><td class="num" data-label="Nexium">300</td><td class="num" data-label="Build time">40 ticks</td></tr>
</tbody>
</table>

### Pyrarchs

*Fire warriors who inflict heavy enemy losses.*

**Bonuses:** +10% ship capacity, −5 ticks flight time, +30% enemy combat losses, −25% nexium yield of refineries (drawback)

**Special ship:** Cinder Bomber: A won attack also destroys 2 facilities per bomber, at most 20 per battle; no effect on targets below 50% of your points

<table class="data race-ships">
<thead><tr><th>Ship</th><th>Type</th><th class="num">Attack</th><th class="num">Defense</th><th class="num">Credits</th><th class="num">Titanium</th><th class="num">Nexium</th><th class="num">Build time</th></tr></thead>
<tbody>
<tr><td>Heat Shield</td><td data-label="Type">Combat</td><td class="num" data-label="Attack">0</td><td class="num" data-label="Defense">20</td><td class="num" data-label="Credits">300</td><td class="num" data-label="Titanium">0</td><td class="num" data-label="Nexium">–</td><td class="num" data-label="Build time">20 ticks</td></tr>
<tr><td>Spark Fighter</td><td data-label="Type">Combat</td><td class="num" data-label="Attack">48</td><td class="num" data-label="Defense">0</td><td class="num" data-label="Credits">400</td><td class="num" data-label="Titanium">150</td><td class="num" data-label="Nexium">–</td><td class="num" data-label="Build time">20 ticks</td></tr>
<tr><td>Ember Breaker</td><td data-label="Type">Combat</td><td class="num" data-label="Attack">36</td><td class="num" data-label="Defense">70</td><td class="num" data-label="Credits">1,575</td><td class="num" data-label="Titanium">825</td><td class="num" data-label="Nexium">–</td><td class="num" data-label="Build time">20 ticks</td></tr>
<tr><td>Fire Colossus</td><td data-label="Type">Combat</td><td class="num" data-label="Attack">144</td><td class="num" data-label="Defense">60</td><td class="num" data-label="Credits">4,640</td><td class="num" data-label="Titanium">1,000</td><td class="num" data-label="Nexium">–</td><td class="num" data-label="Build time">20 ticks</td></tr>
<tr><td>Smoketongue</td><td data-label="Type">Espionage</td><td class="num" data-label="Attack">20</td><td class="num" data-label="Defense">0</td><td class="num" data-label="Credits">660</td><td class="num" data-label="Titanium">0</td><td class="num" data-label="Nexium">–</td><td class="num" data-label="Build time">20 ticks</td></tr>
<tr><td>Ash Watch</td><td data-label="Type">Espionage</td><td class="num" data-label="Attack">0</td><td class="num" data-label="Defense">30</td><td class="num" data-label="Credits">0</td><td class="num" data-label="Titanium">330</td><td class="num" data-label="Nexium">–</td><td class="num" data-label="Build time">20 ticks</td></tr>
<tr><td>Cinder Bomber</td><td data-label="Type">Special ship</td><td class="num" data-label="Attack">30</td><td class="num" data-label="Defense">10</td><td class="num" data-label="Credits">2,000</td><td class="num" data-label="Titanium">500</td><td class="num" data-label="Nexium">300</td><td class="num" data-label="Build time">40 ticks</td></tr>
</tbody>
</table>

### Umbrites

*Fast fleets and an espionage defense that is hard to break.*

**Bonuses:** −8 ticks flight time, +50% losses of enemy spies, 50% of the target's saved spy actions destroyed by a won attack, 80% cloaked attacks: attacker unknown, no own losses on a victory

**Special ship:** Interceptor Net: Each net at home gives a 3% chance to intercept an enemy spy mission before it is carried out, at most 30%

<table class="data race-ships">
<thead><tr><th>Ship</th><th>Type</th><th class="num">Attack</th><th class="num">Defense</th><th class="num">Credits</th><th class="num">Titanium</th><th class="num">Nexium</th><th class="num">Build time</th></tr></thead>
<tbody>
<tr><td>Dusk Blade</td><td data-label="Type">Combat</td><td class="num" data-label="Attack">30</td><td class="num" data-label="Defense">10</td><td class="num" data-label="Credits">650</td><td class="num" data-label="Titanium">80</td><td class="num" data-label="Nexium">–</td><td class="num" data-label="Build time">20 ticks</td></tr>
<tr><td>Twilight Screen</td><td data-label="Type">Combat</td><td class="num" data-label="Attack">0</td><td class="num" data-label="Defense">30</td><td class="num" data-label="Credits">500</td><td class="num" data-label="Titanium">50</td><td class="num" data-label="Nexium">–</td><td class="num" data-label="Build time">20 ticks</td></tr>
<tr><td>Night Reaver</td><td data-label="Type">Combat</td><td class="num" data-label="Attack">70</td><td class="num" data-label="Defense">30</td><td class="num" data-label="Credits">1,050</td><td class="num" data-label="Titanium">412</td><td class="num" data-label="Nexium">–</td><td class="num" data-label="Build time">20 ticks</td></tr>
<tr><td>Dark Throne</td><td data-label="Type">Combat</td><td class="num" data-label="Attack">100</td><td class="num" data-label="Defense">80</td><td class="num" data-label="Credits">0</td><td class="num" data-label="Titanium">1,955</td><td class="num" data-label="Nexium">–</td><td class="num" data-label="Build time">20 ticks</td></tr>
<tr><td>Listener</td><td data-label="Type">Espionage</td><td class="num" data-label="Attack">20</td><td class="num" data-label="Defense">0</td><td class="num" data-label="Credits">800</td><td class="num" data-label="Titanium">40</td><td class="num" data-label="Nexium">–</td><td class="num" data-label="Build time">20 ticks</td></tr>
<tr><td>Mirage</td><td data-label="Type">Espionage</td><td class="num" data-label="Attack">0</td><td class="num" data-label="Defense">45</td><td class="num" data-label="Credits">150</td><td class="num" data-label="Titanium">500</td><td class="num" data-label="Nexium">–</td><td class="num" data-label="Build time">20 ticks</td></tr>
<tr><td>Interceptor Net</td><td data-label="Type">Special ship</td><td class="num" data-label="Attack">0</td><td class="num" data-label="Defense">20</td><td class="num" data-label="Credits">2,000</td><td class="num" data-label="Titanium">500</td><td class="num" data-label="Nexium">300</td><td class="num" data-label="Build time">40 ticks</td></tr>
</tbody>
</table>

<!-- races:end -->

## Research

![Research tree with three tiers](screenshots/en/06-research.webp)

The research tree has three tiers. Higher tiers cost more, take longer and need earlier research as a prerequisite. Only one research runs at a time. Each level makes only the next level of the same research more expensive. High levels of the third tier also cost **nexium**, a rare resource from refineries; the Special Projects research unlocks your race's special ship. Once a tier-3 research is at level 10, you can continue it with **master levels** (M1, M2 …): nexium only, no upper limit, about a third of the effect of a normal level each, and every master level costs 1.4 times the previous one (M1: 10,000 nexium). Trace Analysis, Hyperdrive and Special Projects have no master levels. In the tree view, the tooltip of each research shows its effect; if the selected research is locked, its missing requirements and their lines are highlighted.

## Queues

![Queue with orders in progress and three planned orders](screenshots/en/17-queue.webp)

Facilities, ships, quadrants and research share one queue (tab *Queue*), with up to 10 entries per kind. *Queue* next to *Build*, *Annex* or *Start* adds an order at the end instead of starting it now. At the end of each tick the game goes through the list from top to bottom and starts every entry for which resources, free quadrants and ship capacity allow; only then is it paid, at the usual cost and build time. In *strict* mode (default) an entry that lacks credits, titanium or nexium holds back everything below it, an entry waiting for room, capacity, the running research or a running upgrade only holds back later entries of its kind. In *first possible* mode every entry starts as soon as it can. Drag an entry by its handle ⠿ to a new place (with mouse or finger) or use the arrows (⤒ to the top, ⤓ to the bottom) to reorder; ✕ removes an entry. A queued research starts as soon as the running one is done.

## Market

![Market with price chart, form and offer lists](screenshots/en/07-market.webp)

At the market, empires trade titanium for credits with each other, including the AI. In the form you choose buy or sell, the amount and your maximum or minimum price. You trade at once with the cheapest sellers or the highest bidders, at the price of their offer; whatever is left can become your own offer. The lists group equal prices and show how many offers there are, without names; *Take* fills the form with a row. Whoever accepts a waiting offer pays a 2% fee. The goods of an offer are reserved right away and come back when you withdraw it or it expires. Prices are only allowed within ±50% of the average price of recent trades; the chart shows its history. The average price stays between half and twice the starting price and changes by at most 1% per tick. **Nexium** has its own market with the same rules; pick the goods at the top.

For emergencies, *Trade with the system right away* at the bottom of the page: the system buys titanium and nexium at any time at the lowest allowed price (−50%) and sells it at the highest (+50%), right away and without a fee. It never pays more than 2 credits per titanium and 50 per nexium. These trades do not count towards the average price.

## Galaxy: espionage and attacks

![Galaxy with reachable targets and an open attack form](screenshots/en/08-galaxy.webp)

The galaxy lists the other empires. You may only spy on or attack empires inside your **size corridor**: they need at least half as many quadrants as you, with no upper limit. Score, facilities and ships do not count for it; the galaxy and the ranking show the quadrant count of every empire. So you can always attack larger empires, and nobody can grow into safety. Newly started empires are protected for a while (you can end your own protection early in the galaxy, but not switch it back on), and after an attack the same target is on cooldown. If someone attacks you, you get a **right of revenge**: for a while you may attack and spy on the attacker even if they are too small for your corridor. Cooldown and right of revenge are shown as a label next to the name, and your first counter-attack uses the right up. The **attack status** (shield next to the name) shows whether an empire recently lost defenses and therefore loses less in further attacks; the *If won* column estimates how many quadrants a victory brings.

- **Espionage:** recon reveals a target's strength; theft and sabotage hurt it. Success depends on your spy attack against the target's spy defense; a failed mission costs spies and shows the target who sent them and how many spies were sent and killed. The weaker the target’s spy defense compared with your attack, the fewer spies you lose; only theft and sabotage always cost a small share. Missions use your spy ships with spy attack, several types together. Spies take two ticks to reach the target and as long to return; you get the report on arrival, and while they are away they do not count towards your espionage defense. A full report also shows the target's fleets currently underway; if one is heading for you or your alliance, a warning appears.
- **Attack:** choose ships and launch a fleet. It travels to the target, fights on arrival and the survivors return home. While outbound it can be recalled (spies too); the way back takes as long as the flight so far, and the revenge right and attack cooldown stay used. A won battle conquers quadrants, at most as many as you own yourself.

![Combat calculator with the opponent from a recon report, the minimum fleet and the chance to win](screenshots/en/16-calculator.webp)

Before an attack, the **combat calculator** helps: take the opponent from a recon report or enter them yourself. It shows the chance to win, the expected losses and how many ships are missing for a certain victory, counts in enemy fleets returning home and hands the fleet to the attack form. Switch to *Espionage* at the top to see success chance, report level, losses and loot of a mission.

## Ranking

![Ranking with the empire treemap and the table](screenshots/en/09-ranking.webp)

The ranking orders all empires by score: quadrants, facilities, ships and research. The treemap above the table shows each empire as a tile; its area is the score and its colour the race. Your own empire is outlined; members of your alliance have a tinted row in the table and the tag *Ally*. The same tab has the **alliance ranking** and, online, the **Hall of Fame** with the winner and final standings of every finished season.

The *Achievements* tab next to it collects badges for special feats: score, quadrants, research and facility levels, strong fleets, big conquests, thefts and sabotage, won and repelled attacks, alliances and a place among the top three of a season. Most come in bronze, silver, gold and platinum. Online they stay with your account forever, across all worlds and seasons; in single player they are kept in your browser. They give no advantage in the game.

## Reports

![Reports filtered to combat, with an opened combat report](screenshots/en/10-reports.webp)

Reports collect everything that happened to your empire. Filter by combat, espionage, economy or (online) alliance, and open a combat or spy report for the details. A combat report breaks your own power down into ships, planetary bulwarks, bonuses and chance, and shows your loss rate. As the attacker you see the target’s defense only as a rough estimate (such as “slightly weaker”); exact values come from a recon report. As the defender you see the attack power and the exact balance of forces.

## Online: alliances and seasons

![Alliance with three members, profile and the list of all alliances](screenshots/en/20-alliance.webp)

In the *Alliance* tab you found an alliance with a name and tag for up to five players or join one: open alliances directly, others by application or invitation. Members do not attack or spy on each other, have their own chat channel, learn about attacks on members and share recon reports. The member list shows race, quadrants and who was active last; a founder inactive for a long time is replaced. AI empires form alliances among themselves.

![Alliance chat with messages from three members](screenshots/en/21-chat.webp)

An online game is a **season**. The game masters announce its end; then the ranking becomes the final standings, and a new season with a new galaxy begins. If a victory condition is switched on, the season ends early once an empire holds a large share of all points long enough. Your ranks are in the *Account* tab under *My seasons*.

![World choice with three worlds and the season overview of the selected one](screenshots/en/19-online-worlds.webp)

The server offers several **worlds** with their own pace, such as one hour or 30 minutes per tick. Each world has its own galaxy, seasons, chat and Hall of Fame. You choose the world on the start page; your account works in all worlds, and in each one you found a separate empire. In the game, the *World: …* field next to the tick display (in the menu on phones) switches straight to another world or to single player without a new login; *To the world selection* takes you back to the start page. When you open the game again later, you land in the world you played last. A new world can open at a set time; until then the start page shows *opens …* or *date to be announced*, and at the opening everyone starts at the same time.

## While you were away

When you come back after at least three ticks – after reloading, when opening the online game or when switching back to the tab – a summary appears above the tab: how often you were attacked and how many attacks you repelled, a new revenge right, your own attacks, espionage against you and your spy reports, finished facilities, ships and research levels, rank and points before and after, and the latest reports as links. If construction or research has stalled, a button leads straight there. *Got it* closes the summary.

While the game runs in a background tab, the tab title counts new attacks on you and detected espionage, for example "(2) Quadrant Reign".

## Feedback

*Feedback* in the top bar (also on the start screen) opens a dialog for bugs, ideas, balance and other notes. The dialog shows what is sent along: version, single-player or online, language, tick, race, the open tab and whether the screen is narrow. Online, the server also knows your username and your empire; in single-player the feedback goes to the default game server without logging in.

## Help and news

![Help with topics and search](screenshots/en/11-help.webp)

The *Help* tab explains every rule with the game's current numbers and has a full-text search. The small “?” next to many headings opens the matching help topic directly. *News* lists what changed in each version. The privacy policy, the imprint and the licenses are linked at the bottom of the start screen and below every view, next to the version of the game. If a new version is published while the game is open, a notice at the top of the page offers a link to reload; your game is kept.

## On a smartphone

<p>
  <img src="screenshots/en/12-mobile-command-center.webp" alt="Command center on a smartphone" width="300">
  <img src="screenshots/en/13-mobile-market.webp" alt="Market with price chart on a smartphone" width="300">
</p>

The interface adapts to narrow screens: tables become cards, the tabs scroll sideways and all controls are large enough to tap.

<!-- app:skip -->
## About the screenshots

The screenshots are generated, not hand-made. `npm run screenshots` simulates a game with the game core: the AI runs the player's empire for about 130 ticks; a script launches an attack that wins, and places build, ship, research and queue orders shortly before the end. The script then opens every view in a browser and saves the images to `docs/screenshots/en/` and `docs/screenshots/de/`, once per interface language. For the online images a separate game server starts with three accounts that found an alliance and write in its chat; the world choice is simulated, because the local server runs only one world. Run it again after changing the interface to keep the images current. Stop `npm run dev` first: the run starts its own web server.
<!-- /app:skip -->
