/** News entries per version, newest first (English). Separate bundle, loaded when the news tab opens. */
import type { NewsEntries } from '../de/newsEntries.ts';
import { added, changed, fixed, value } from '../newsItems.ts';

export const newsEntries: NewsEntries = {
  '0.116.1': {
    title: 'A new page on softcapgames.com',
    items: [changed('Quadrant Reign gets a brighter page on softcapgames.com, with the start scene, every race and its bonuses, and a look at the game. Nothing changes in the game itself.')],
  },
  '0.116.0': {
    title: 'A brighter look and a new start screen',
    items: [
      changed('The start screen is brighter: the space scene with ringed planet, moon and fleet now spans the whole window, with its own sky in every theme.'),
      changed('When you choose a race, every card glows in the color of its race, and the fleets fly in front of a colored sky.'),
      changed('The game itself is brighter too: panels have colored heads, the open menu item and “Next tick” light up, and ships, facilities and research are drawn on a colored sky. This applies to every theme; “High contrast” stays nearly black.'),
      changed('The help now also describes the achievements and the “Licenses” page.'),
    ],
  },
  '0.115.0': {
    title: 'Worlds without a set opening date',
    items: [added('If a new world has no opening date yet, the start page shows “date to be announced”. The world rests until it opens, then everyone starts at the same time.')],
  },
  '0.114.2': {
    title: 'Logo on the start page',
    items: [changed('The start page now ends with the logo of Soft Cap Games, the studio behind the game.')],
  },
  '0.114.1': {
    title: 'An address of its own',
    items: [
      changed('The game now has an address of its own: quadrant-reign.softcapgames.com. The previous one takes your single-player game, settings and read markers along. For online play, sign in once more; your empire stays as it is.'),
      changed('Turn notifications on once more at the new address. If you installed the game as an app, install it again there.'),
      changed('Privacy, imprint and licenses open in a tab of their own, so your game stays open.'),
    ],
  },
  '0.114.0': {
    title: 'Achievements and a licenses page',
    items: [
      added('The new “Achievements” tab collects badges for special feats, from your first 10,000 points to winning a season. Most come in bronze, silver, gold and platinum. They are purely a matter of honor and give no advantages.'),
      added('Online, achievements stay with your account forever, across all worlds and seasons. Your results from finished seasons count retroactively. In single player your browser remembers them.'),
      added('When you reach something new, the game shows you a notice, at the latest on your next visit.'),
      added('Next to the privacy policy and the imprint there is now a “Licenses” page with the open source libraries used in the game.'),
      changed('The privacy policy now also mentions the achievements stored with your account.'),
    ],
  },
  '0.113.1': {
    title: 'Secrets, an album and queues with the day',
    items: [
      added('A few things are now hidden in the game. Try clicking your emblem in the command center, the Santa hat, or the pictures for Christmas and New Year. It is all just for fun and does not change your empire.'),
      added('Whatever you find goes into the album “Discoveries” under Settings → Game. It does not tell you where the rest is hidden.'),
      changed('Online, the queues now also show the day when an entry will not be done today, for example “Fri, Dec 25, around 8:57 PM”. “At the earliest” appears only once per line.'),
      changed('The privacy policy now also covers the encrypted copies of the backups that the operator keeps on a computer of their own for 14 days.'),
    ],
  },
  '0.113.0': {
    title: 'All worlds at a glance, steady market',
    items: [
      added('A new start page shows all worlds and the single player game. On your next visit you land right where you played last; “To the world selection” takes you back.'),
      added('The “World: …” field switches straight to another world or to single player without a new login. A chat message you started stays there.'),
      added('If your browser storage is full, single player keeps running and shows you a notice. If a view cannot be displayed, you can reload it with a button.'),
      changed('Every world now runs its own version of the game: new features reach Vega and Altair only after they have proven themselves on Prisma.'),
      changed('The average price on the market no longer swings as much: it stays between half and twice the starting price and changes by at most 1 % per tick. The system buys titanium for at most 2 and nexium for at most 50 credits.'),
      changed('The server keeps running when errors occur and protects the game and the season archive better. If something goes wrong with a command, you get a notice.'),
      changed('The guide now also covers settings, push notifications and number keys.'),
      changed('When you delete your account, the AI takes over your empires in all worlds, and your chat messages from earlier seasons disappear too. After a password change, sign-ins on other devices end in all worlds. The privacy policy describes this.'),
      changed('Actions in online games are faster. You see what other players do at most one second later.'),
      changed('Alliances: only your own orders, including queueing, now count when an inactive founder is replaced. What the queue starts by itself later no longer counts.'),
      changed('Locked research is easier to read in every theme. Screen readers find a heading in every view and read out the value of key figures.'),
      fixed('Forms no longer stay locked after an error on the server.'),
    ],
  },
  '0.112.5': {
    title: 'Gifts and more comfort',
    items: [
      added('Click Santa or his sack when the sleigh flies past, and presents drop down and lie there for a while. Unwrap them! They are decoration only and change nothing in your empire.'),
      added('With a keyboard, the digits 1 to 9 and 0 now open the first ten tabs. Settings → Game shows which digit leads where; you can turn it off there too.'),
      added('More contrast in every theme: under Settings → Display you make text stand out more, and borders and lines too if you like.'),
      added('Set up the chat under Settings → Game: show or hide alliance tags and times, and choose the text size of messages.'),
      added('There is now a Santa hat in the game on phones too, on the planet in the menu.'),
      changed('The sleigh now flies past more often, up to every five minutes.'),
    ],
  },
  '0.112.4': {
    title: 'Seasonal effects',
    items: [
      changed('In the settings, the winter effects are now called “Seasonal effects”: the switch will also cover decorations for other times of year. If you turned the effects off, they stay off.'),
    ],
  },
  '0.112.3': {
    title: 'Tidier settings',
    items: [
      changed('The settings are now split into four pages: Display, Notifications, Game and App. You also find language and theme under “Display”; “Share intelligence with the alliance” is now under “Game”.'),
    ],
  },
  '0.112.2': {
    title: 'Winter and holidays in space',
    items: [
      added('It is snowing: until the end of February flakes fall behind the panels and snow lies on their edges. Until January 6 there are also fairy lights, Santa hats and a sleigh that flies past now and then. You can turn this off under Settings → Display.'),
      added('At Christmas and New Year a greeting card welcomes you in the command center; you can close it.'),
    ],
  },
  '0.112.1': {
    title: 'An interface in the style of your race',
    items: [
      added('Menu, panels and buttons now carry the style of your race, such as claw marks for the Drakonids or honeycombs for the Chitari. Under Settings → Display you choose “Off”, “Subtle” (the default) or “Full”; “Full” also changes the shape of panels and buttons.'),
    ],
  },
  '0.112.0': {
    title: 'Push notifications while the game is closed',
    items: [
      added('Push notifications: with an account, the game now tells you about attacks, your own battles and direct messages even while it is closed, from every world where you have an empire. Turn them on under “Settings”, where the new “Push” column lets you pick more events. On iPhone and iPad this works in the installed app.'),
      added('The world choice shows which version of the game every world runs. The worlds do not always get new versions at the same time.'),
      changed('The guide now also shows the online game: choosing a world, an alliance with its profile and the alliance chat.'),
    ],
  },
  '0.111.0': {
    title: 'More reliable server monitoring',
    items: [
      fixed('Server monitoring no longer mistakes worlds that have not opened yet for an outage, so real problems are noticed sooner. Nothing changes in the game itself.'),
    ],
  },
  '0.110.2': {
    title: 'Slimmer header on desktop',
    items: [
      changed('On desktop the header in the game is much slimmer: all values are in one line and the menu below takes less space. That leaves more room for your empire.'),
      fixed('For upgraded facilities, the share now shows how much of your quadrants is really built on, so it matches the share needed for the full effect. The bonus itself is unchanged.'),
    ],
  },
  '0.110.1': {
    title: 'Faster queues, clearer world choice',
    items: [
      added('In every queue you can now move an entry to the top (⤒) or to the bottom (⤓) with one click, also in Quadrants, Shipyard and Research.'),
      changed('The start page now preselects a world that is already open.'),
      changed('The world choice marks Prisma as the dev (test) world: its tick time can change at short notice.'),
      changed('Each world has its own color and motif in the world choice.'),
    ],
  },
  '0.110.0': {
    title: 'Several worlds and tall panels',
    items: [
      added('There are now several worlds with their own pace: Vega with one hour per tick, Altair with 30 minutes and Prisma, the existing world. Each world has its own galaxy, seasons, chat and Hall of Fame.'),
      added('On the start page you choose the world and see the pace, number of players and end of the season for each. Your account works in all worlds; in each one you found a separate empire.'),
      added('In the game, the “World” field next to the tick display switches between the worlds where you have an empire, without logging in again.'),
      added('A new world can open at a set time. Until then the start page shows when it begins; at the opening everyone starts at the same time.'),
      added('Command Center panels can now be up to three rows high. On wide screens you set this under “Arrange”, for example one tall panel on the left with several small ones next to it.'),
      changed('Help and gameplay guide are up to date.'),
      fixed('“Idle” and “Protection & threats” can be brought back after you let their settings hide them automatically: under “Arrange” they now always appear with their settings.'),
    ],
  },
  '0.109.1': {
    title: 'More room on smartphones',
    items: [
      changed('The header takes up little more than half the space it used to on smartphones. The button for the next tick also shows the current tick there.'),
      changed('Resources and quadrants stay visible at the top while you scroll on smartphones.'),
    ],
  },
  '0.109.0': {
    title: 'Tampering attempts get noticed',
    items: [
      added('The game server records suspicious requests, for example commands the game itself never sends. They never had any effect, but now the game masters can see them too.'),
      changed('The privacy policy describes what the server stores in this case: type and number of the requests, never their content.'),
      fixed('A single message in the idle panel of the command center now uses the full width instead of wrapping early.'),
    ],
  },
  '0.108.1': {
    title: 'Help icon back in its place',
    items: [
      fixed('The help icon in the missions panel of the command center is right next to the heading again.'),
    ],
  },
  '0.108.0': {
    title: 'Fewer spy losses when superior, more alert AI',
    items: [
      added('When an empire pulls away in quadrants, AI empires react: they expand faster and prefer it as a target for espionage and attacks.'),
      added('Members of your alliance are now highlighted in the ranking and tagged “Ally”, also in the ranking panel of the command center.'),
      changed('Spy losses now depend on the balance of power: the weaker the target’s spy defense compared with your attack, the fewer spies you lose. Theft and sabotage always cost a small share, and a failed mission costs at least one spy.'),
      changed('Only one facility upgrade now runs at a time, whatever the type. You can queue more, they start one after another. Upgrades already running finish normally.'),
    ],
  },
  '0.107.0': {
    title: 'Alliance reports channel and score details',
    items: [
      added('The ranking breaks down your score: “Your score in detail” shows how many points each facility, ship type and research is worth.'),
      added('Your alliance’s member list now shows the race of every member, and founders see it on applications.'),
      added('Your alliance has its own “Reports” channel in the chat: the system announces there when a member shares a recon report, with a link to it. Attacks on members and spotted fleets now appear there too instead of in the alliance chat.'),
      added('If you join a running season late, the command center shows a hint while much of your starting capital lies idle, with direct links to building, research and the shipyard.'),
      added('Game masters can see in the admin area which account an empire belongs to, search for it, sort the list and reset the password from there.'),
      changed('In tables, the race name now lines up with the text next to it, and so do the buttons in the alliance forms.'),
      changed('Help and gameplay guide reviewed: the strict queue now also mentions that entries wait for missing nexium.'),
    ],
  },
  '0.106.1': {
    title: 'Note on Nexium Synthesis',
    items: [changed('The Nexium Synthesis research now also mentions that it unlocks facility upgrade levels.')],
  },
  '0.106.0': {
    title: 'Upgrade levels for facilities',
    items: [
      added('Upgrade levels: with Nexium Synthesis you can upgrade scout stations, intelligence centers, construction halls, nanite factories and docks to level 2 and 3, per type (the Upgrade levels panel under Quadrants). Bonus facilities then count ×1.5 or ×2 towards their share – the same maximum effect with fewer quadrants, so you can turn the rest into spaceports or mines. Docks hold 24 or 28 slots instead of 20.'),
      added('An upgrade takes 24 ticks and costs nexium for every facility of that type you own (bonus facilities 100 or 200, docks 30 or 60). Every facility of an upgraded type you build later costs these amounts on top. Upgrades can be queued and run alongside other orders.'),
      added('Recon reports show the target’s upgrade levels, and the battle calculator takes them into account.'),
      changed('The AI upgrades too and then gradually replaces surplus bonus facilities with spaceports and mines.'),
      changed('A queue entry that lacks nexium now waits for it instead of being dropped.'),
      changed('Spy reports show research master levels like the research view, as “level 10 + M2” instead of “level 12”.'),
    ],
  },
  '0.105.0': {
    title: 'Master levels for research',
    items: [
      added('Master levels: once a tier-3 research is at level 10, you can keep raising it with nexium (M1, M2 …), with no upper limit. Each master level has about a third of the effect of a normal level and costs 1.4 times the previous one (M1: 10,000 nexium). Trace Analysis, Hyperdrive and Special Projects are excluded.'),
      added('In the research tree, each research shows its effect when you hover over it. If you select a locked research, its missing requirements and their lines are highlighted, across several steps.'),
      changed('The AI researches master levels once its research plan is complete and it has nexium to spare.'),
      changed('Operations Reserve now stores 3 instead of 5 spy actions per level (level 10: 30 instead of 50). With many saved-up actions, a single tick of thefts or sabotage could almost empty a target. Actions above the new limit are lost at the next tick.'),
      changed('Nexium Synthesis now also requires Economic Development 2.'),
    ],
  },
  '0.104.0': {
    title: 'AI rebuilds after defeats',
    items: [
      added('The version of the game you are using is now shown at the bottom next to the privacy policy and the imprint.'),
      changed('When an AI empire loses a defense, it remembers the strength of the attack and builds up its home defense against it. Until that defense stands, it buys no quadrants, starts no research and does not attack. Whoever attacks the same AI again and again soon meets much stronger resistance.'),
      changed('AI empires now scout their targets shortly before an attack, empires they may take revenge on first. They no longer treat a report from before the target lost a defense as current.'),
    ],
  },
  '0.103.0': {
    title: 'Six new languages',
    items: [
      added('Quadrant Reign is now also available in French, Spanish, Polish, Portuguese (Brazil), Turkish and Russian. Pick the language in the menu; on the first start the game uses your browser language if it knows it.'),
      changed('The gameplay guide and the news stay in German and English; in the new languages they appear in English.'),
      changed('AI empires re-list their market offers when many better offers are ahead of them: they move just ahead of the best one, but never past their own price limit. Their offers sit unused less often, and more is traded on the market.'),
      changed('AI empires use their newbie protection to grow: they do not research yet, build a spaceport on every free quadrant and buy new ones as soon as none is free. Meanwhile they plan their fleet for the end of the protection, put the money for it aside, build construction halls and titanium mines in time, buy any missing titanium and order the ships so that they are ready when the protection ends.'),
    ],
  },
  '0.102.1': {
    title: 'The app feels more like an app',
    items: [
      changed('In the installed app, a right click or long press no longer opens the browser menu. In input fields and on selected text it stays, so you can still copy and paste.'),
      changed('In the installed app, pulling down at the top of the page no longer reloads the game.'),
      changed('A long press on buttons and tabs no longer selects their text. Tables, reports and chat can still be selected and copied.'),
    ],
  },
  '0.102.0': {
    title: 'Shadow Courier: more loot per courier',
    items: [
      changed('The Nyxari Shadow Courier now works per courier: each courier flying along on a theft raises the loot by 20 %, so with 10 couriers up to three times as much. In return it no longer gets past the resource bunkers. Couriers are no longer lost on successful missions. Spy reports and the spy calculator show the bonus.'),
      changed('Nyxari AIs now send their Shadow Couriers only on thefts and so finally build up enough of them.'),
    ],
  },
  '0.101.0': {
    title: 'AI keeps a fleet at home for defence',
    items: [
      changed('AI empires now send only one attack fleet at a time and launch no new attack while they have spotted a hostile fleet heading for them. Much more defence stays at home: an AI whose fleet is away is no longer easy prey. Aggressive AIs may send two fleets at once, defensive AIs send fewer ships per attack.'),
      changed('Help and the gameplay guide now also explain the interface size and where to find the privacy policy and the imprint.'),
    ],
  },
  '0.100.0': {
    title: 'New address, privacy policy and imprint',
    items: [
      added('Privacy policy and imprint: at the bottom of the start screen and below every view in the game you can now read which data the game stores, what for and for how long.'),
      changed('New address: the game now runs at quadrant-reign.5-222-85-223.sslip.io, right next to the game server. The old address takes your single-player game, settings and read markers along at the press of a button. Online you sign in there once more; your empire stays as it is. Best update your bookmarks and the installed app right away.'),
      changed('Chat messages and reports are deleted after 90 days, now also after a season has ended.'),
    ],
  },
  '0.99.0': {
    title: 'Interface size, new emblem colours and short recon code',
    items: [
      added('Interface size: under Settings → Display you can make the whole interface smaller or larger (80 to 150 %, default 100 %). On phones it goes up to 125 % so nothing runs off the side.'),
      added('Four new emblem colours: pink, burgundy, brown and lavender. Similar hues now sit next to each other in the emblem editor.'),
      changed('Emblems: colours that barely stand out from the field (e.g. magenta on red or gold on white) can no longer be used for pattern and symbol, also when rolling. Existing emblems stay as they are.'),
      changed('Recon code: reports now end with a much shorter code. A double click selects all of it, which makes copying from the chat easier. The calculator still reads the old long form.'),
      fixed('Admins: the unread feedback count now also updates when feedback is marked as read outside the game (at the latest with the next tick). Thanks for the report!'),
    ],
  },
  '0.98.0': {
    title: 'Alliance applications, spy calculator and fair recalls',
    items: [
      added('Spy calculator: switch the combat calculator to “Espionage” at the top. With the opponent from a report you see success chance, report level, losses and loot before sending spies, and how many spies a full report needs. One click takes spies and mission over into the spy form.'),
      added('The combat calculator now counts enemy fleets that, according to a full report, return home before you arrive. It no longer shows too little defense when the fleet was away during your recon (can be switched off).'),
      added('Alliances now have a profile with a description and recruiting: open (anyone can join directly), by application or invitation only. In the list of all alliances, now sorted by score, you join open alliances or apply; the founder admits or rejects applications.'),
      added('Your alliance\'s member list shows quadrants, when each member was last active and how long their newbie protection lasts. If the founder is inactive for 432 ticks, the longest-standing active member takes over.'),
      changed('Behind the scenes: the game can now be simulated in much more detail for balancing, such as what points are awarded for, how stockpiles develop, how late joiners fare and how different AI play styles perform. Nothing changes in the game itself yet.'),
      changed('Help and the gameplay guide are up to date again: a new help topic explains alliances, and the online games topic now also covers seasons and the Hall of Fame. The Command Center, the spy calculator, incoming fleets and chat reactions were added as well. The guide was also missing nexium, five facilities and the combat calculator, and it gave the wrong number of tutorial missions.'),
      changed('Reports: “Copy report” and “Share” now give the whole recon report as readable text, including fleets underway, with the code for the combat calculator below it. Combat reports also include how the combat power is made up and your loss rate.'),
      changed('Recalling a fleet now undoes what the launch triggered: the attack cooldown on the target ends, a revenge right used for the launch is valid again until its original expiry, and recalled spies give you the spy action back. Thanks for the feedback!'),
      fixed('The start date of the current season is correct again (it wrongly showed December 3).'),
      fixed('Online, quick clicks now reach the server one after another, each checked against the latest state. Anything that no longer works (such as a full queue) is reported in a notice at the bottom instead of a text at the top next to “online”.'),
    ],
  },
  '0.97.1': {
    title: 'Alliance info, icons and a better overview',
    items: [
      added('The “Protection & threats” panel in the command center lists spotted enemy fleets heading for you with attacker and arrival until they arrive, even if you hid the warning at the top.'),
      added('The facility, ship and quadrant queues now show each entry\'s duration and earliest completion, like the research queue.'),
      added('Command center: the “Empire” panel shows how many facilities and quadrants are under construction behind the current count (can be turned off).'),
      added('The tabs in the sub-menu now have icons.'),
      added('Collapsed “In progress” and queue panels show a short summary next to their title (on larger screens).'),
      added('Notes: lines starting with “- [ ]” appear as a checklist you can tick off.'),
      added('Alliance tags now follow names everywhere, including events, reports and chat; clicking a tag shows the alliance\'s founder, rank and members.'),
      changed('Galaxy: cooldown and right of revenge now appear as a label next to the name; the “Status” column is gone. Targets without a label can be attacked right away.'),
    ],
  },
  '0.97.0': {
    title: 'Spot incoming enemy fleets',
    items: [
      added('Full recon reports now also show the target\'s fleets underway: where they are heading, with which ships and when they arrive.'),
      added('If you spot a fleet heading for you or a member of your alliance, the target sees an unmissable “Enemy fleet incoming!” warning with attacker, arrival and ships. If you are in an alliance, the warning also appears in the alliance chat, whether you spotted the fleet yourself or an ally did.'),
    ],
  },
  '0.96.0': {
    title: 'Stronger alliances, a shared queue and a victory condition',
    items: [
      added('Alliances: when a member is attacked, the others learn after the battle who attacked and how it ended, also in the alliance chat (cloaked attackers stay unknown). You share recon reports on purpose: with a checkbox when starting espionage (default in the settings) or later with “Share with alliance” on the report. Shared reports appear under “Alliance” in the reports and, with their source, in the intelligence overview, the attack form and the combat calculator.'),
      added('Seasons: your account page lists your finished seasons with place and points under “My seasons”. Game admins can switch on a victory condition: whoever holds a large share of all points long enough wins the season early. The season notice shows who is heading for it.'),
      added('Seasons: when a season ends, the next one starts automatically – right away or after a short pause in which the old galaxy stays visible, frozen. The season notice shows when the next season starts. After a change a “New season started” notice points you to the final ranking and “My seasons”, even if you were offline at the time.'),
      added('Queue: everything you queue now shares one list in the new “Queue” tab. Sort it by dragging entries by their handle ⠿ (with mouse or finger, also in the queues of Quadrants, Shipyard and Research) or with the arrows (⤒ to the top) and choose whether it builds strictly in order or the first possible entry starts.'),
      added('AI empires now form small alliances among themselves and share their intelligence. They do not ally with players; AI alliances are marked in the alliance ranking.'),
      changed('Alliances: after leaving or being removed you cannot attack each other for 24 ticks, and you can only rejoin the same alliance after 96 ticks. While a fleet of an alliance is heading for you, you can only join it afterwards.'),
    ],
  },
  '0.95.0': {
    title: 'Settings for every Command Center panel',
    items: [
      added('Every Command Center panel now has a gear with settings. Empire: show or hide sections, production per tick, shares and emblem. Fleet movements: only attacks or spies, without return flights or home fleet, sorted by arrival.'),
      added('History remembers your metric and can show a shorter period and the trend per tick. Protection & threats can be trimmed down and, if you like, only appears when you are under threat.'),
      added('Forecast: choose queues and resources, add up whole queues, show only what is missing. Ranking: more neighbours, by quadrants, only empires you may attack or the alliance ranking. Market: choose goods, expiry of your orders, period of the price change. Plus missions without paging and reward, and the height of your notes.'),
    ],
  },
  '0.94.0': {
    title: 'Command Center your way, notes on your empire and market panel',
    items: [
      added('Command Center panels now have settings: a gear in the header opens them. “Recent events”: number, kinds, highlight events since your last visit, and time as tick, “X ticks ago” or (online) clock time. “In progress”: choose groups, compact view, end as clock time and progress bars. “Idle”: turn off single warnings, hide when there is nothing, shipyard warning only from a free capacity, compact view.'),
      added('Each panel can be collapsed via its title and reset to its defaults on its own.'),
      added('New Command Center panel “Market”: price with trend, the best offers of other empires and your open orders for titanium and nexium. Turn it on under “Arrange”.'),
      changed('The Command Center layout and settings are stored with your empire and are the same on every device. Your current layout from the browser is moved over.'),
      changed('Your Command Center notes are now stored with your empire, so they are there on every device; only you can see them. Notes kept in the browser so far are moved over.'),
      changed('The “Idle” panel is now visible from the start and shows its hints side by side across the full width.'),
      fixed('“Copy” on a combat report now includes everything the report shows, including the return flight, salvage, loot and burned buildings.'),
      fixed('The combat calculator no longer accepts enemy research levels above the maximum, not even from pasted reports.'),
    ],
  },
  '0.93.0': {
    title: 'New Command Center panels',
    items: [
      added('Five new Command Center panels you can turn on under “Arrange” with “Show”: Idle lists what is lying idle (empty build queue, no research, idle shipyard, ships over capacity), each with a jump to the right view.'),
      added('Protection & threats shows your newbie protection, siege status, size corridor, how many empires you can attack and how many could attack you, open rights of revenge and the latest hostile actions.'),
      added('The resource forecast shows the change per tick and when the next planned order of each queue becomes affordable at the earliest; the ranking shows your place with your neighbours; the notes keep your plans, stored in your browser.'),
    ],
  },
  '0.92.2': {
    title: 'Hide Command Center panels',
    items: [
      added('Under “Arrange” you can hide any Command Center panel with “Show” and bring it back later. Your browser remembers the choice; “Default” shows all panels again.'),
    ],
  },
  '0.92.1': {
    title: 'Command Center adapts to column width',
    items: [
      changed('Command Center panels now adapt their content to the chosen width of 1, 2 or 3 columns: wider panels show, for example, resources next to facilities, the groups under “In progress” or fleets next to the home sector side by side, and recent events in two columns.'),
    ],
  },
  '0.92.0': {
    title: 'Recall fleets',
    items: [
      added('You can recall fleets and spies on their way out under fleet movements. They turn back without a battle and take as long to return as they have already been flying. The revenge right and the attack cooldown on the target stay used.'),
    ],
  },
  '0.91.6': {
    title: 'Number right next to the buttons',
    items: [
      fixed('In tables, the number field now sits right next to the buttons, without a gap in between.'),
    ],
  },
  '0.91.5': {
    title: 'Tables at full width',
    items: [
      fixed('On desktop, tables now use the full width: the buttons sit at the right edge and the values spread across the remaining space.'),
    ],
  },
  '0.91.4': {
    title: 'Spy ships away',
    items: [
      fixed('The shipyard now also shows in the “Away” column how many spy ships are currently on a mission.'),
    ],
  },
  '0.91.3': {
    title: 'Pattern behind the header too',
    items: [
      fixed('The pattern of your race now also lies behind the status bar and menu instead of ending there.'),
    ],
  },
  '0.91.2': {
    title: 'Background pattern can be turned off',
    items: [
      added('The pattern of your race in the game background can now be turned off on its own: under Settings → Display, independently of the other illustrations.'),
    ],
  },
  '0.91.1': {
    title: 'Notice for reactions',
    items: [
      added('When someone reacts to your chat message, a notice shows the name, the emoji and your message; “Open chat” opens the conversation. Under Settings → Notifications you can add a sound or a system notification, or turn it off, like the other notices.'),
      added('The race selection cards show a faint pattern of their race in the background, such as scales for the Drakonids or honeycomb for the Chitari. Shown with illustrations turned on.'),
      added('Arrange the command center yourself: “Arrange” lets you choose the order of the panels and, on wide screens, their width from 1 to 3 columns. The layout is kept; “Default” restores the original one.'),
      added('Clicking “QUADRANT REIGN” at the top left takes you back to the command center.'),
      added('In the game, too, the pattern of your race now lies faintly in the background behind the panels. Shown with illustrations turned on.'),
    ],
  },
  '0.91.0': {
    title: 'Reactions in the chat',
    items: [
      added('React to chat messages with 👍 ❤️ 😂 😮 😢 or 🔥 – in the general chat, rooms, direct messages and the alliance channel. Below the message you see each reaction with its count; yours is highlighted and a tap turns it on or off. The tooltip or a long press shows who reacted. You can give up to three different reactions per message.'),
      added('In race selection and the help, every fleet now sets out from its homeworld: from the volcanic world of the Drakonids to the eclipsed world of the Umbrites. Shown with illustrations turned on.'),
    ],
  },
  '0.90.5': {
    title: 'Emblems for every race',
    items: [
      added('Every race now has its own emblem in its colour: in race selection, the help, the ranking and the galaxy. You can see at a glance which race an empire plays.'),
    ],
  },
  '0.90.4': {
    title: 'Command center on large screens',
    items: [
      changed('On large screens the command center makes better use of the width: the current mission sits at the top, your empire in three columns with facilities split over two, and below it "In progress", fleet movements and recent events side by side.'),
    ],
  },
  '0.90.3': {
    title: 'Durations in the research queue',
    items: [
      added('The research queue now shows for every entry how long the research takes and in how many ticks it is done at the earliest – counted in queue order. Online you also see the approximate time of day.'),
    ],
  },
  '0.90.2': {
    title: 'Pictures in the research tree',
    items: [
      changed('In the research tree every tile now shows the picture of the project on the left, with the name next to it and level and cost in one line below – easier to find your way around, and the tree gets more compact. On smartphones the picture sits above the name. Like all pictures you can switch it on or off under Settings → Display.'),
    ],
  },
  '0.90.1': {
    title: 'Research pictures, strategy tips and shorter pages',
    items: [
      added('Every research project now has its own picture, e.g. a drilling rig for Deep Drilling, a half-cloaked ship for Cloaking Fields or a blueprint for Special Projects. In the table it stands next to the name, in the tree next to the selected research. Like the pictures for buildings and ships you can switch it on or off under Settings → Display.'),
      added('Help: the new topic “Strategies” presents seven play styles – economic growth, early attack, espionage & theft, quantity over quality, defense, trade and technology – each with how it works, its weak spot and the races that suit it. A table shows what works against which strategy, and every race lists the strategies that suit it.'),
      changed('Research on smartphones: a switch shows one tier at a time instead of all three stacked, which saves a lot of scrolling. It starts on the tier of your running research, otherwise the highest tier where you can research something. On large screens nothing changes.'),
      changed('Combat calculator on smartphones: a switch toggles between “Opponent” and “Your fleet”; the result always stays below.'),
      changed('Settings on smartphones: for notifications you pick “Text”, “Sound” or “System” at the top and see only that setting for each event.'),
      changed('Quadrants on smartphones: the facilities are split into three groups – economy (spaceport, mine, refinery, nanite factory, bunker), fleet (dock, construction hall, hangar) and espionage (scout station, intelligence center). A switch shows one group at a time.'),
      changed('Shipyard on smartphones: a switch “Combat | Spy | Special” shows only the chosen ship type. Fleets, ships in progress and the queue always stay visible. On large screens nothing changes.'),
      changed('News: older versions are collapsed and show only their title; tap it to expand. “Expand all” opens the whole page. To go with this, the titles of older versions now name all important changes.'),
      fixed('Research: the level (“0 / 10”) no longer wraps onto two lines.'),
    ],
  },
  '0.90.0': {
    title: 'Graphics, alliance ranking, size protection by quadrants and better help',
    items: [
      added('Pictures for buildings and ships: under “Quadrants” every building has its own picture, in the shipyard every ship – each race with its own style, the size shows the role, special ships show their ability. In the race selection and the help you see each race\'s fleet. Under Settings → Display you can switch them on or off; automatically they only appear on large screens.'),
      added('Alliance ranking: the “Ranking” tab now also lists all alliances by points, with members and quadrants. Points and quadrants are the sum of all members; your alliance is highlighted.'),
      added('New light theme “Biosphere Green”. The theme picker is now grouped into “Dark” and “Light”; the former “Light” is now called “Lab Grey” and is neutral grey, “Light Sand” is now “Desert Sand”, “Light Arctic” is now “Polar Violet”.'),
      added('Many headings now have a small “?” next to them. It opens the matching help topic directly, e.g. “Ships & shipyard” in the shipyard or “Attack & combat” when attacking.'),
      added('Tap credits, titanium or nexium in the status bar: a popup shows where the change per tick comes from – buildings, race and research bonus, drilling ships and refineries. In the ranking your score shows how it is made up. Every help topic now also ends with “See also” links to related topics.'),
      added('The galaxy shows for each target about how many quadrants you would conquer if you win – also in the attack form. Tap it to see what lowers the number: attack status, size protection or the cap.'),
      added('The annexing price and the cost of every research can be tapped too: you see the base price and the surcharge per quadrant or the increase per level, race and research discounts, from which level nexium is added and how long it takes.'),
      added('New help topic “FAQ” under “Getting started”: answers to questions you sent us as feedback – for example why a clear win brings only a few quadrants, how to defend yourself or where to see your fleets. Each answer leads to the matching topic.'),
      added('New help topic “First steps” at the top of the help: a checklist for the start, from your first spaceports to newbie protection. In a game you see which steps are already done; each step leads to the matching topic.'),
      added('New help topic “Glossary”: game terms such as size corridor, attack status, right of revenge or ship capacity explained briefly, alphabetical and searchable.'),
      changed('Size protection now counts quadrants instead of points, just like the choice of attack targets. A large fleet or a lot of research no longer lowers your own conquest: with 340 against 260 quadrants you now conquer 15 instead of 9 quadrants. Against an empire twice its size the defender still loses only a quarter.'),
      changed('The combat calculator shows your and your opponent\'s quadrants for size protection.'),
      changed('Quadrants now have the short form “Q”: in the galaxy, ranking and Hall of Fame the column is just “Q”, with the full name in the tooltip. The help now always says “quadrants” instead of sometimes “space quadrants”.'),
      changed('On smartphones, language, theme and graphics on the start page and info pages are now in the menu, like in the game. This leaves more room at the top.'),
      changed('In the news, “Page x of y” is now followed by the versions on that page.'),
      changed('The help is clearer: topics are sorted into groups, and only one topic is shown at a time – with links to the previous and next one. For races you pick one race instead of seeing all ten in a row. The search still shows all matching topics.'),
      changed('Every help topic now starts with “In short” and the key values; the full text can be expanded under “All details”. Controls and settings have a topic of their own.'),
      changed('When several game values change, the news now list old and new values side by side instead of naming them in a sentence – including older entries such as the special ships in 0.89.0.'),
      changed('The game starts faster: each tab is only loaded when you open it for the first time. As an installed app everything still works offline.'),
      fixed('On iPhone a tapped value popup now closes as soon as you tap elsewhere. Before it stayed open, and the next tap stacked two of them.'),
    ],
  },
  '0.89.0': {
    title: 'Hall of fame, stronger special ships and cancelling orders',
    items: [
      added('Hall of fame: for every ended season you see the winner and the complete final ranking, on the start page and in the game under Ranking.'),
      added('The combat calculator shows what special ships do after the battle: ships recovered by salvage carriers, assimilated ships, the loot of hoard raiders and the facilities burned down by cinder bombers.'),
      added('When a right of revenge is about to expire, a notice shows the time left and a button to attack.'),
      added('The map in the ranking is clickable: a tile opens the empire in the galaxy, from where you can spy or attack. On a smartphone, tap twice.'),
      added('In the chat, "Load older messages" brings back earlier messages of a conversation, all the way to its beginning.'),
      added('Running orders can be cancelled: facilities, ships, quadrant purchases and research. Ships give back as much as when dismissing, everything else nothing.'),
      added('An account without an empire can delete itself on the "Found empire" screen.'),
      changed('After a cloaked attack the defender sees the attacker\'s losses only as a total, without ship types.'),
      changed('How many ships underground hangars saved is now only in the defender\'s report; the attacker does not learn it.'),
      changed('If the game master resets your password, you are signed out on all devices at once.'),
      changed('After a season has ended, the ranking is called "Final season ranking".'),
      changed('Four special ships are stronger, each as a maximum:', [
        value('Salvage carrier: own losses recovered', '15 %', '30 %'),
        value('Assimilator: destroyed enemy ships taken over', '5 %', '20 %'),
        value('Cinder bomber: facilities burned down per battle', '6', '20'),
        value('Interceptor net: spy missions caught', '20 %', '30 %'),
      ]),
      changed('You can now add the salvage carrier to your fleet in the combat calculator.'),
      changed('Whatever a report did not reveal (ships or research) is marked as unknown in the combat calculator; the defense is then a lower bound.'),
      fixed('Pasted text of a basic report with "not revealed" was read as "no ships" in the combat calculator.'),
      fixed('AI opponents only build refineries when they need Nexium and pause them when their stock is full. Too many refineries used up their titanium, and some races almost stopped growing in longer rounds. The AI therefore gets stronger later in a season.'),
    ],
  },
  '0.88.1': {
    title: 'Special ships of all races at a glance',
    items: [
      added('The race selection and the game guide (races and their ships) name the special ship of every race with its ability.'),
      changed('The research Special Projects names the special ship of your race and what it does.'),
    ],
  },
  '0.88.0': {
    title: 'Nexium for special ships and a faster start',
    items: [
      added('The command center shows how much your Deep Drillers produce per tick.'),
      changed('The game starts faster: it only loads the texts of your language, and the news only when you open their tab.'),
      changed('The pictures in the game guide are smaller and load faster.'),
      changed('Admins can now change the tick length and other server settings while the game runs; the status bar shows a new tick length at once.'),
      fixed('The dismiss prompt and the cost tooltip in the shipyard now include Nexium for special ships; the Nexium display also appears when only Deep Drillers produce Nexium.'),
    ],
  },
  '0.87.0': {
    title: 'Special ships for every race',
    items: [
      added('Every race now has its special ship: the Salvage Carrier (Terrans) brings back destroyed ships after a win, the Hoard Raider (Drakonids) loots stock including Nexium, the Assimilator (Tech Collective) turns destroyed enemy ships into your own Blast Drones, the Cinder Bomber (Pyrarchs) burns down facilities and the Interceptor Net (Umbrites) intercepts enemy spying.'),
      added('Battle and spy reports show what the special ships achieved.'),
      changed('The research Special Projects is now open to every race. The Cinder Bomber has no effect on targets with less than half your points.'),
      fixed('The announced season end was sometimes recorded a millisecond too early.'),
    ],
  },
  '0.86.0': {
    title: 'Special ships',
    items: [
      added('The research Special Projects (tier 3) unlocks the special ship of your race: Shadow Courier (Nyxari), Deep Driller (Korund Clans), Guiding Star (Lumen Order), Jump Corvette (Sylphs) and Nest Ship (Chitari). Each has its own ability and also costs Nexium.'),
      added('You may have one special ship per full 50 quadrants (at least one); it uses 5 capacity slots. The shipyard shows it in its own section with ability and limit, and the help explains the rules.'),
      added('The other five races get their special ship with a later version; the shipyard and the race guide already describe it as planned.'),
      added('The battle report shows the Guiding Star bonus, the spy report the share of the bunkers that Shadow Couriers got past.'),
      fixed('The spy report now includes stolen Nexium.'),
    ],
  },
  '0.85.0': {
    title: 'Nexium, season end and alliances',
    items: [
      added('Nexium is a rare resource. The research Nexium Synthesis unlocks the refinery, which turns titanium and credits into Nexium every tick. You can pause your refineries under "Quadrants".'),
      added('Tier 3 research from level 6 also costs Nexium.'),
      added('Nexium has its own market: choose the good at the top of the market. The system trader buys and sells Nexium too.'),
      added('Lumen and Korund gain more Nexium, Drakonids and Pyrarchs less.'),
      added('Bunkers protect Nexium, spies can steal it, and extended recon shows the target\'s stock.'),
      added('The game masters can now announce the end of a season. In the game, a notice above every tab then shows when the season ends and how much time is left; the start page shows the planned end too.'),
      added('At the announced time the season ends: there are no more ticks, and the ranking at that moment is the final result. You can still log in and look at the ranking, reports and chat until the next season starts.'),
      added('New “Alliance” tab (Community): found an alliance with a name and tag and invite up to four more players. Members cannot attack or spy on each other. The tag appears next to the name in the ranking and the galaxy.'),
      added('Every alliance has its own chat channel that only its members can see.'),
      added('The founder invites and removes members. If the founder leaves, the longest-standing member takes over. The AI is never in an alliance.'),
      changed('The status bar shows the change per tick after what the refineries use.'),
    ],
  },
  '0.84.1': {
    title: 'Siege status on the name too',
    items: [
      changed('In the galaxy and the ranking, the name of an empire with a yellow or red siege status is now shown in the same colour as its shield, so you can see at a glance who loses less in a further defeat.'),
    ],
  },
  '0.84.0': {
    title: 'Season overview on the start page',
    items: [
      added('Under “Online”, the start page now shows the current season before you log in: players, empires, current tick, tick length, start and planned end. Finished seasons are listed below with start, end and number of players.'),
    ],
  },
  '0.83.0': {
    title: 'Tidied-up game server',
    items: [
      changed('Behind the scenes: the game server and the online connection have been reorganised so that future updates arrive faster and with fewer bugs. Nothing changes in the game for you.'),
    ],
  },
  '0.82.0': {
    title: 'Admin label',
    items: [
      added('Empires of the game staff now carry an “Admin” label next to their name in the ranking, the galaxy and the chat, so you can see who belongs to the staff.'),
    ],
  },
  '0.81.1': {
    title: 'Galaxy and ranking: quadrants first, shield next to the name',
    items: [
      changed('The galaxy and the ranking now show quadrants before the score.'),
      changed('The siege status no longer has its own column: a shield with a percentage right next to the empire name shows how much the empire still loses in a further defeat (50 % or 25 %). Without a shield it loses fully as usual. The tooltip explains the value; your own status is still shown below the targets.'),
    ],
  },
  '0.81.0': {
    title: 'Points for research, ship brood in the shipyard',
    items: [
      added('Tech Collective: the shipyard now shows how many ships the ship brood adds per tick, in total and per ship type in the column "Brood/tick". When your ship capacity is full, it says that the brood pauses.'),
      changed('Research now counts towards your score: every researched level adds points according to its cost, e.g. 24 for the first level of a tier 1 research, 510 for a complete tier 1 research and 2,550 for a complete tier 3 research. A race discount on research does not cost you points. This affects the ranking and size protection, not the size corridor (still based on quadrants).'),
    ],
  },
  '0.80.2': {
    title: 'Calmer target list',
    items: [
      changed('Galaxy: “Status” now only shows restrictions such as a cooldown or a right of revenge. An empty field means: attackable right away.'),
    ],
  },
  '0.80.1': {
    title: 'Tidier lists',
    items: [
      changed('News: ten versions per page, newest first; use “Previous” and “Next” to browse older versions.'),
      changed('Galaxy: points now sit right next to quadrants.'),
      changed('Ranking: new column with the attack status (white, yellow, red), as in the galaxy.'),
      changed('Shipyard & Fleet: your fleets in flight are now at the very top.'),
    ],
  },
  '0.80.0': {
    title: 'Stronger ship brood',
    items: [
      changed('Tech Collective: the ship brood now yields free ships worth 3% of your quadrants every tick instead of 3% per 120 ticks, so 120 times as many. With 250 quadrants that is 7.5 ships per tick until your ship capacity is full.'),
    ],
  },
  '0.79.0': {
    title: 'Ship brood every tick',
    items: [
      changed('Tech Collective: the ship brood now works continuously every tick instead of once per hour. The amount stays 3% of your quadrants per 120 ticks; fractions add up, so small empires get ships too. Which ships appear depends on the share of your ship types (fleets underway included); without any ships you get Blast Drones. The new ships appear in your home sector without a separate notice, as long as there is room in your ship capacity.'),
    ],
  },
  '0.78.1': {
    title: 'Fleet movements in the shipyard',
    items: [
      changed('Shipyard & Fleet: your fleets underway, spy fleets included, are now also listed here under “Fleet movements”, with target, outbound or returning, time left and ships.'),
    ],
  },
  '0.78.0': {
    title: 'New race bonuses',
    items: [
      added('Tech Collective: ship brood. Every 120 ticks free Blast Drones appear, as many as 3 % of your quadrants, as long as there is room in your ship capacity.'),
      added('Umbrites: a won attack destroys half of the target’s saved spy actions.'),
      added('Umbrites: 80 % of their attacks are cloaked. The target does not learn who attacked and gets no right of revenge; if the Umbrites win, they lose no ships. The combat report shows the cloak.'),
    ],
  },
  '0.77.0': {
    title: 'AI expands faster',
    items: [
      changed('AI empires now buy quadrants much faster as long as the empires that could attack them look weak by score per quadrant (at most 1.25 times their own). Arming up strongly slows down AI expansion within your reach. Values in that case:', [
        value('Growth per turn (at most)', '10 %', '20 %'),
        value('Buys more once free quadrants drop below', '20 %', '40 %'),
        value('Share of target fleet needed', 'half', 'a quarter'),
      ]),
    ],
  },
  '0.76.1': {
    title: 'Galaxy: fleets and chosen target first',
    items: [
      changed('Galaxy: fleet movements now come first, then the chosen target for espionage or an attack, and only then the reachable and the unreachable empires. The form no longer sits between the two lists.'),
    ],
  },
  '0.76.0': {
    title: 'Size corridor by quadrants, quadrant counts public',
    items: [
      changed('Trial: the size corridor for attacks and espionage now depends on space quadrants instead of score. A target needs at least half as many quadrants as you; there is still no upper limit. Facilities and ships no longer shift the corridor.'),
      changed('The quadrant count of every empire is now public and shown in the galaxy and the ranking, without reconnaissance.'),
    ],
  },
  '0.75.0': {
    title: 'Faster annexation, share combat reports',
    items: [
      added('Reports: combat reports can now be copied and, on your phone, shared too, as easy-to-read text with opponent, combat power, losses and conquered quadrants.'),
      added('Start page: a small space scene with stars, a planet and ships greets you, in the colors of your theme.'),
      changed('Settlement Logistics now shortens annexing quadrants by 1 tick per level instead of 5 % (at least 1 tick). This applies to new annexations; running ones keep their remaining time. Duration at level 10:', [
        value('Most races', '20 ticks', '10 ticks'),
        value('Terrans', '15 ticks', '5 ticks'),
        value('Sylphs', '10 ticks', '1 tick'),
      ]),
    ],
  },
  '0.74.3': {
    title: 'Command center: your empire first, capacity explained',
    items: [
      added('Reports: on your phone, recon reports can be sent straight to other apps with “Share”, for example to a messenger.'),
      changed('The overview of your empire with resources, territory and facilities now always comes first in the command center; missions follow it.'),
      changed('Shipyard: an ⓘ next to the capacity explains why every ship takes exactly one slot, however big: fill up cheaply with small ships first, replace them with big ones later.'),
    ],
  },
  '0.74.2': {
    title: 'Command center: "In progress" sorted',
    items: [
      changed('In the command center, running orders are now listed by kind: quadrants, facilities, ships and research, each with its own heading.'),
    ],
  },
  '0.74.1': {
    title: 'Chat: start typing right away',
    items: [
      changed('When you open the chat or switch channels, the cursor is already in the message field. On phones and tablets the keyboard stays closed until you tap the field.'),
    ],
  },
  '0.74.0': {
    title: 'AI scouts strong empires too',
    items: [
      changed('The AI no longer picks reconnaissance targets by the lowest score, but by its oldest own report. Strong empires no longer go unwatched and get attacked by the AI as well; the field of AI empires becomes more even.'),
      fixed('Emblems in the chat now appear in full with their pattern, as in the ranking and the galaxy.'),
    ],
  },
  '0.73.0': {
    title: 'New season',
    items: [
      changed('The season starts over, with five AI empires per race. Also a small fix in the server logs.'),
    ],
  },
  '0.72.0': {
    title: 'Ship values ×10, ship decay, facilities without titanium and a smarter AI',
    items: [
      added('If your fleet is over ship capacity, 10 % of the excess ships (at least one) are lost from your home sector every tick, proportionally by ship type. This applies after demolishing docks as well as after losing quadrants. Fleets underway and ships under construction count, but are not lost.'),
      added('The shipyard and the status bar warn you while you are over capacity and show how many ships are too many. Every decay shows up as a message.'),
      added('Hovering over or tapping a facility\'s share of your quadrants (command center and facilities) shows the exact value. For scout stations, intelligence centers, construction halls and nanite factories it also shows how many buildings give the full effect and how many are still missing.'),
      changed('All combat and espionage values of the ships are ten times as large. The race bonuses on attack, defense and espionage defense are now part of the ship values instead of being added on top. Combat strength stays the same; only the Terran escort frigate is very slightly stronger due to rounding.'),
      changed('Everything measured in combat or espionage power has grown with them. A ship value point gives a tenth of the ranking points it did before.', [
        value('Planetary bulwarks: defense per quadrant and level', '+0.1', '+1'),
        value('Mission defense power', '500', '5,000'),
        value('Mission espionage defense', '250', '2,500'),
      ]),
      changed('Ships of races that used to have a combat or espionage bonus therefore count a little more towards your score, because their stronger values now go into it.'),
      changed('Combat losses are no longer rounded up against you. Fractions are decided by chance: if you lose 2.4 ships on paper, you lose 2, and a third with a 40 % chance. Small fleets are no longer wiped out for sure.'),
      changed('When you dismiss ships, you get back 40 % of their base price in credits and titanium. The confirmation shows you how much beforehand.'),
      changed('Facilities no longer cost titanium, but a few more credits instead. You only need titanium for ships now. For example the dock:', [
        value('Credits', '1,500', '2,700'),
        value('Titanium', '300', 'none'),
      ]),
      changed('AI empires plan their mines and spaceports: if their ships need a lot of titanium, they build more mines, otherwise more spaceports. If the balance is far off, they demolish the surplus, and when their shipyard is full, they replace weak ships with much stronger ones.'),
      changed('AI empires only expand their territory when their fleet keeps up. They grow much more slowly and are better armed for their size.'),
      changed('AI empires get new names in every game: they are put together from syllables that sound like their race, sometimes with an epithet. Running games keep their current names.'),
      changed('The command center shows your empire in three groups: resources, territory (now with free quadrants) and facilities. Facility names wrap less often on phones.'),
      fixed('Clearing a collapsed queue now opens it for the confirmation instead of asking out of sight.'),
      fixed('Percentages no longer break between the number and the % sign.'),
    ],
  },
  '0.71.1': {
    title: 'Command center: facility shares',
    items: [
      added('The command center shows behind every facility what percentage of your quadrants it takes up. Its bonuses depend on that.'),
      changed('Once you have completed all missions, the congratulations only show for a while and then leave the command center.'),
    ],
  },
  '0.71.0': {
    title: 'Emblems in the season archive',
    items: [
      added('The final ranking of a season now also keeps every empire\'s emblem. For game admins it appears in front of the name in the season view.'),
    ],
  },
  '0.70.0': {
    title: 'Seasons in the admin area',
    items: [
      added('For game admins: the admin area has a new "Seasons" sub-tab. It shows the current game and every archived season with ranking, results per race and the history of the ten best empires. A snapshot can be archived there with one click.'),
    ],
  },
  '0.69.1': {
    title: 'Tidier admin view',
    items: [
      changed('For game admins: the view of an empire in the admin area is now split into sub-tabs (Overview, Edit, Building & research, Fleet, Attacks & espionage, Chat, Changes) instead of one long page.'),
    ],
  },
  '0.69.0': {
    title: 'Round results are kept',
    items: [
      added('Getting ready for the next round: when a round ends, the final ranking and the progress of all empires stay saved on the server, as do the chat and the attack log of that round.'),
    ],
  },
  '0.68.0': {
    title: 'AI keeps reserves',
    items: [
      changed('The AI empires no longer spend almost everything right away: they keep credits and titanium worth about 10 ticks of their income in stock. Stealing from the AI now pays off much more. In turn, the AI empires also steal from each other more often.'),
    ],
  },
  '0.67.1': {
    title: 'Better chat notices',
    items: [
      fixed('When you rejoin a match, the "new messages" notice no longer reports the chat history you already know, only messages that are actually new, including those that arrived while you were away.'),
      fixed('"Open chat" in the notice now opens the conversation the message came from.'),
    ],
  },
  '0.67.0': {
    title: 'Empire emblems',
    items: [
      added('Design your empire’s emblem at the start from a shape, a pattern, a symbol and three colors – or roll one. It stays the same for the whole game, so other players always recognize you.'),
      added('Emblems appear next to the name in the ranking, galaxy, intelligence, combat and espionage reports, chat and your command center.'),
    ],
  },
  '0.66.0': {
    title: 'Report archive and intelligence overview',
    items: [
      added('The new “Intelligence” panel under “Reports” shows your latest intelligence on every empire: age of the report, quadrants, resources and estimated defense and spy defense. From there you jump straight to spying or attacking.'),
      added('“History” shows all your past recon reports on an empire and how its quadrants, resources and defense have changed since the previous report – online also from the archive.'),
      added('“All reports” shows only the battles and espionage involving one particular empire under “Reports”.'),
      added('Online, combat and espionage reports are no longer lost: “Load older reports” fetches them from the server archive, even long after they have dropped off the list. They are also part of your account’s data export and open in the combat calculator.'),
      changed('The quadrant count of other empires in the galaxy and ranking stays visible even after the recon report has dropped off the list.'),
    ],
  },
  '0.65.0': {
    title: 'No more base defense, combat reports without exact defense, a learning AI',
    items: [
      added('AI opponents learn from lost attacks: if they fail against you, they remember for a while that you were at least that strong and only attack again with a bigger fleet.'),
      changed('Quadrants no longer defend themselves. Combat and spy defense now come only from your ships. Without spy ships, enemy espionage almost always succeeds and recon reports on you are complete.'),
      changed('Planetary Bulwarks now give +0.1 defense per quadrant and level (was +0.5).'),
      changed('As the attacker, the combat report no longer shows the target’s exact defense, only whether your fleet was slightly, clearly or far stronger or weaker. Exact values come from a recon report. As the defender you still see the exact attack power.'),
      changed('Two missions reward more credits, because they now need more ships:', [
        value('500 defense power', '150,000', '170,000'),
        value('250 spy defense', '200,000', '230,000'),
      ]),
    ],
  },
  '0.64.0': {
    title: 'Salvage and construction halls weakened, AI raids earlier',
    items: [
      changed('Construction halls lower ship costs less. You still reach the maximum at 15 % halls. Halls still pay off for fleet builders, but they are no longer a must.', [
        value('Reduction per percent of your quadrants with halls', '5 %', '4 %'),
        value('At most', '75 %', '60 %'),
      ]),
      changed('Salvage teams recover 1.5 % of the titanium of your destroyed combat ships per level (was 5 %), so 15 % at level 10.'),
      changed('Computer opponents now rob empires with half the stock per quadrant they needed before. If you hoard a lot, keep an eye on resource bunkers and espionage defense.'),
      fixed('With many construction halls and salvage teams, a lost ship returned more titanium than it had cost. Losing ships on purpose no longer pays off.'),
    ],
  },
  '0.63.5': {
    title: 'Queues without misclicks',
    items: [
      added('Queues and the “in progress” lists can be collapsed via their heading; your browser remembers this.'),
      changed('When you build or queue, the button stays under your mouse or finger: if the queue or the “in progress” list above grows, the page scrolls along. Quick clicks no longer hit a different button.'),
    ],
  },
  '0.63.4': {
    title: 'Icons for events, reports and buildings',
    items: [
      changed('Events in the command center, in the reports and in the return summary have an icon for their kind, such as combat, espionage, construction, research or market.'),
      changed('For combat and espionage, ✓ or ✗ shows whether it went well or badly for you.'),
      changed('The report filters have icons; on smartphones they show the icons only.'),
      changed('Every building has its own icon, in the command center and under “Quadrants”.'),
    ],
  },
  '0.63.3': {
    title: 'Icons instead of labels',
    items: [
      changed('The status bar shows icons instead of labels (tick, credits, titanium, quadrants, capacity, protection); the name appears on hover.'),
      changed('Costs and rewards use resource icons instead of “Cr” and “Ti”; shipyard, galaxy and combat calculator show icons for attack, defense, espionage and build time.'),
      changed('The menu groups, Feedback and Menu have icons. On smartphones they appear as icons only in a single row, leaving more room for the game.'),
    ],
  },
  '0.63.2': {
    title: 'Chat dates, your own tones and new themes',
    items: [
      added('In the chat, a line with the date (or “Today”/“Yesterday”) separates messages from different days.'),
      added('Under Menu → Settings you pick your own tone per event type from nine sounds and preview it; “Automatic” sounds as before.'),
      added('Five new colour themes: Light Sand, Light Arctic, Nebula Violet, Amber and High Contrast.'),
      changed('In the “Light” theme the green for good values is slightly darker and easier to read.'),
    ],
  },
  '0.63.1': {
    title: 'Help and news before playing',
    items: [
      added('Help and news are now available without a running game too: via the buttons on the start screen or a link. Unread news is marked there.'),
    ],
  },
  '0.63.0': {
    title: 'Intelligence center and recon by superiority',
    items: [
      added('New facility intelligence center: it strengthens your spy attack and spy defense the larger its share of your quadrants (+2 % per percent, up to +40 %).'),
      changed('Recon reports only show as much as your espionage is superior: otherwise quadrants, facilities and resources, from 25 % superiority also the ships, from 50 % also the research. The spy form shows the expected report level.'),
      changed('The AI now only knows your empire from its recon reports and your score. Strong spy defense therefore also protects you from AI attacks. The AI attacks less often, but more deliberately.'),
    ],
  },
  '0.62.0': {
    title: 'Construction halls pay off',
    items: [
      changed('Construction halls lower ship costs more. So far a spaceport on the same spot almost always earned more; if you build many ships, halls now pay off.', [
        value('Reduction per percent of your quadrants with halls', '2.5 %', '5 %'),
        value('At most', '50 %', '75 %'),
        value('Maximum reached at a hall share of', '20 %', '15 %'),
      ]),
      changed('AI empires only build construction halls when they pay off for their ship spending – and then up to the maximum. This makes them somewhat stronger.'),
    ],
  },
  '0.61.2': {
    title: 'More opponents in single player',
    items: [
      added('When starting a single-player game, you decide which races your AI opponents play: in turn as before, random (always the same with the same seed) or chosen for each opponent.'),
      changed('Single player now allows up to 15 AI opponents instead of at most 5.'),
    ],
  },
  '0.61.1': {
    title: 'Large numbers at a glance',
    items: [
      changed('Numbers from 100,000 up are abbreviated, e.g. 12.3 M instead of 12,300,000 – in the status bar, command center, ranking, galaxy, market and costs. Hover to see the exact number; tapping or clicking toggles between the short form and the exact number.'),
    ],
  },
  '0.61.0': {
    title: 'Combat report shows your fleet coming home',
    items: [
      added('Combat reports of your attacks now show which ships survived and on which tick they are back home – or that none survived. Even after a lost attack, part of the fleet usually returns.'),
    ],
  },
  '0.60.4': {
    title: 'Ship values explain themselves',
    items: [
      changed('Shipyard: instead of the ⓘ next to the ship name, every value explains itself. Hover over it or tap it: the tooltip shows the base value, the bonuses and the final value. Values with a bonus have a dotted underline.'),
      changed('Attack, defense and spy values in the shipyard now show the final value with all bonuses, like cost and build time already did.'),
    ],
  },
  '0.60.3': {
    title: 'Notifications in the background',
    items: [
      added('While the game is in the background, your device reports attacks, your own battles and direct messages as system notifications; tapping opens the report or the chat. Set per event in the new “System” column (Settings), after granting permission once.'),
      added('Installed app: the app icon shows the number of unread chat messages and missed notifications.'),
      changed('Several open missions are no longer listed one below the other in the Command Center: use ‹ and › to flip between them.'),
      fixed('The volume slider reaches all the way to the end at 100%.'),
    ],
  },
  '0.60.2': {
    title: 'Install the app and shortcuts',
    items: [
      added('Settings → App: an “Install app” button where the browser offers it, otherwise short instructions (e.g. for iPhone and iPad).'),
      added('Installed app: a long press on the icon jumps straight to Command Center, Shipyard & Fleet, Galaxy or Reports – in your language.'),
      added('Your single-player game can be stored persistently so the browser does not delete it when cleaning up. The installed app does this automatically.'),
    ],
  },
  '0.60.1': {
    title: 'Cleaner app updates',
    items: [
      fixed('Installed app: a new version only takes over once you choose “Reload now” in the notice. Before, it could disturb the old version mid-game, e.g. the guide would no longer open. Other open windows reload as well.'),
    ],
  },
  '0.60.0': {
    title: 'Faster tests',
    items: [
      changed('Behind the scenes: the game server got a test helper that makes our automated tests run faster. Nothing changes in the game.'),
    ],
  },
  '0.59.0': {
    title: 'Research slots on tier 3',
    items: [
      added('Tier 3 now has 4 slots: you can have at most four of the ten research projects at a time. Table and tree show how many slots are taken.'),
      added('"Abandon" frees a slot. All levels of that research are lost and nothing is refunded.'),
      changed('If you already have more than four tier 3 research projects, you keep them all and can raise them further. You can only start a new one once you are below four.'),
      changed('Computer empires pick four tier 3 research projects that suit their race.'),
    ],
  },
  '0.58.0': {
    title: 'Four new tier 3 research projects',
    items: [
      added('Planetary Bulwarks (Reinforced Shields 3, Extended Planetary Capacity 2): +0.5 base defense per quadrant and level.'),
      added('Salvage Teams (Reinforced Shields 3, Weapon Technology 3): after every battle you get back 5 % per level of the titanium of your destroyed combat ships. The battle report and the combat calculator show the salvage.'),
      added('Orbital Carrier Docks (Dock Extension 3, Extended Planetary Capacity 3): +3 % total ship capacity per level.'),
      added('Invasion Doctrine (Weapon Technology 3, Reinforced Shields 2): victories conquer 0.5 percentage points more quadrants per level.'),
      changed('Every tier 2 research now leads to a tier 3 research. Help and formulas show the new values.'),
    ],
  },
  '0.57.2': {
    title: 'Install as an app',
    items: [
      added('Quadrant Reign can be installed as an app – on a computer via the browser menu, on a phone via “Add to Home Screen”. With its own icon and a title bar colour matching the theme.'),
      added('Once opened, the single-player game also runs without an internet connection.'),
    ],
  },
  '0.57.1': {
    title: 'Notifications with text and sound',
    items: [
      added('Attacks, battle reports, espionage, missions, market trades and direct messages show a short notification at the bottom, with sound if you like. Several events in one tick are combined.'),
      added('New “Settings” view in the menu: text and sound on or off per event, volume and “Mute all sounds”.'),
    ],
  },
  '0.57.0': {
    title: 'Values and formulas explained',
    items: [
      added('In the shipyard, ⓘ next to a ship name shows its effective values – attack, defense, espionage, cost and build time – and where they come from: race, research and buildings.'),
      added('New help topic “Formulas & durations”: your current build, research and travel times and the formulas for points, combat, losses and espionage.'),
    ],
  },
  '0.56.1': {
    title: 'Prices in the research tree',
    items: [
      added('The research tree shows what the next level of each research costs – in red when your credits are short.'),
    ],
  },
  '0.56.0': {
    title: 'Several missions at once, statistics',
    items: [
      added('After the tutorial you can have several missions at once. Each appears as soon as its requirements are met and stays until you complete it. The command center shows all open missions.'),
      added('Five new missions: build nanite factories, build up spy defense, repel an attack, bring a research to level 10 and reach 500 quadrants.'),
      added('Statistics in the reports: your attacks and spy missions as well as attacks and noticed espionage against you – each successful or lost.'),
      changed('Your mission progress is kept. New missions you already fulfil are credited on the next tick.'),
    ],
  },
  '0.55.0': {
    title: 'New missions, higher rewards',
    items: [
      added('Four new missions: add an order to a queue, trade at the market, build up a defense power of 500 (before your newbie protection ends) and research Settlement Logistics.'),
      changed('Missions that make you build, buy or research now pay back more than they cost – for example 70,000 credits for the first research instead of 20,000. You stay on your current mission; new missions before it count as skipped.'),
    ],
  },
  '0.54.1': {
    title: 'Clear queues',
    items: [
      added('Every queue now has a "Clear" button: after a confirmation it removes all entries at once. Nothing has been paid yet, so nothing is lost.'),
    ],
  },
  '0.54.0': {
    title: 'Settlement Logistics',
    items: [
      added('New research Settlement Logistics (tier 2, after Economic Development 2): annexations take 5 % less time per level, half as long at level 10.'),
      changed('Colonial Administration now requires Settlement Logistics 2 and the Pioneer Program Settlement Logistics 3 instead of Economic Development. You keep levels you have already researched.'),
    ],
  },
  '0.53.1': {
    title: 'Research tree',
    items: [
      added('Research can now also be shown as a tree: lines connect each research with its prerequisites – solid when the prerequisite is met, dashed when not yet. Tap a research to start or queue it. Switch between table and tree at the top.'),
    ],
  },
  '0.53.0': {
    title: 'Pioneers open up quadrants',
    items: [
      added('New research Pioneer Program (after Economic Development 5): pioneers open up quadrants for free – 0.1 per tick and level, fewer for large empires. At 500 quadrants it is half as many.'),
      added('Below "Annex quadrants" you can see how many quadrants your pioneers open up per tick and when the next one arrives.'),
    ],
  },
  '0.52.0': {
    title: 'Spy actions in reserve',
    items: [
      added('New research Rapid Deployment: each level adds 0.1 spy actions per tick; the fractions add up to whole actions.'),
      added('New research Operations Reserve: unused spy actions are no longer simply lost – each level stores up to 5 of them, so you can send several missions at once later. Failed enemy spies also lose more ships against you.'),
      changed('Espionage in the galaxy shows how many actions are ready, how many you can store and how many you get per tick.'),
    ],
  },
  '0.51.0': {
    title: 'Two new research projects, all up to level 10',
    items: [
      added('New research Dock Extension: each level gives every dock room for one more ship.'),
      added('New research Trace Analysis: each level gives a 10% chance to identify the sender of successful espionage against you – even recon you would otherwise not notice at all.'),
      changed('All research now goes up to level 10.'),
      changed('Two research topics now have half the effect per level. Your current levels stay – you can research further to make up for it.', [
        value('Hyperdrive: shorter travel time per level', '2 ticks', '1 tick'),
        value('Colonial administration: cheaper quadrants per level', '5 %', '2.5 %'),
      ]),
    ],
  },
  '0.50.0': {
    title: 'Smarter AI research',
    items: [
      changed('Every AI empire now researches by its own plan that suits its race: Drakonids go for weapons and shields, Nyxari for cloaking fields, Umbrites for their defense grid. The AI brings economic research forward as soon as it pays for itself quickly.'),
      changed('The AI no longer neglects research because building and ships spend the money first. AI empires grow noticeably faster and are better researched later on. Attacks and espionage on players stay about as frequent as before.'),
    ],
  },
  '0.49.0': {
    title: 'Combat report explained, spies need time',
    items: [
      added('The combat report breaks down attack and defense power: ships, quadrant base defense, bonuses and chance. It also shows the balance of forces and your loss rate. You see your own bonuses one by one, the opponent’s only combined.'),
      added('Recon reports show the estimated defense power and espionage defense of the target. Spy reports show how many spies return and when, and an info button in the spy form explains losses and return.'),
      added('The game masters see all in-game details of every empire and its latest messages in the general chat. Rooms and direct messages stay private.'),
      changed('Spies now take 2 ticks to reach the target and as long to return. You get the report on arrival. While they are away, they are listed under fleet movements and do not count towards your espionage defense.'),
    ],
  },
  '0.48.1': {
    title: 'Finished facilities in detail',
    items: [changed('"While you were away" lists the finished facilities by type, e.g. "300× Spaceport, 109× Titanium Mine".')],
  },
  '0.48.0': {
    title: 'Trade instantly with the system',
    items: [
      added('Trade with the system right away: at the bottom of the market, the system buys titanium from you and sells it to you at any time – at the worst allowed price, but without waiting and without a fee. For emergencies when no matching offer is around.'),
      changed('Trades with the system do not count towards the average price; offers from other empires are almost always better.'),
    ],
  },
  '0.47.1': {
    title: 'Minimum fleet, clearer return summary, new pictures',
    items: [
      added('Combat calculator: the "Minimum fleet" button plans only as many ships from home as a sure win needs, smaller ones first.'),
      changed('The combat calculator starts with an empty fleet and only shows ships that can attack.'),
      changed('"While you were away" lists the finished ships by type and, for research, the level before and after.'),
      fixed('The pictures in "How to play" show the current interface again.'),
    ],
  },
  '0.47.0': {
    title: 'Nobody is out of reach anymore',
    items: [
      added('A victory conquers at most as many quadrants as you own yourself.'),
      changed('The size corridor is open upwards: you can always attack and spy on larger empires, however far ahead they are. Smaller empires below half your score stay protected.'),
      changed('The right of revenge now mainly lets you strike back at an attacker that would otherwise be too small for you.'),
    ],
  },
  '0.46.0': {
    title: 'Less base defense, protection for smaller empires',
    items: [
      added('Size protection: if an empire with more points attacks you, you lose fewer quadrants and ships – only a quarter against an attacker twice your size. The combat report and the combat calculator show it.'),
      changed('The base defense of quadrants drops from 5 to 1 per quadrant. Large empires are now mostly as strong as their fleet.'),
      changed('Newbie protection lasts 96 instead of 48 ticks.'),
    ],
  },
  '0.45.2': {
    title: 'Arrival times and explanations',
    items: [
      added('When annexing you see in how many ticks and at which tick the quadrants arrive; when attacking, when the fleet reaches its target and when the survivors return. Online, the approximate clock time is shown too.'),
      added('Info buttons (ⓘ) explain the size corridor in the galaxy, who shares the market and what attack and defense do in the shipyard. A tap opens the explanation.'),
      changed('Each queue entry now says when it starts: the top one with the next tick or with the reason it is waiting, all others after the entry above.'),
      fixed('Annexation time and travel time now take your race and the hyperdrive into account.'),
    ],
  },
  '0.45.1': {
    title: 'Quadrants in the galaxy and ranking',
    items: [
      added('The galaxy and the ranking show a "Quadrants" column: your own count exactly, for other empires the count from your latest recon report with its age, and "?" if you have not spied on them yet.'),
      changed('The "Last recon" column in the galaxy is merged into the new column.'),
    ],
  },
  '0.45.0': {
    title: 'Dismiss ships',
    items: [
      added('In the shipyard you can dismiss combat and spy ships in your home sector. After a confirmation they are gone and the capacity is free at once; costs are not refunded.'),
    ],
  },
  '0.44.4': {
    title: 'Admin view with sub-tabs',
    items: [
      changed('For game admins: the admin view is split into sub-tabs – empires, attacks & espionage, chat reports, feedback and change log. Open reports and unread feedback are counted on their sub-tab.'),
    ],
  },
  '0.44.3': {
    title: 'Tidier menu and a notice when you are attacked',
    items: [
      added('When you are attacked or spied on, a clear notice appears at the top with a link to the report and tips for your defense; "Military" and "Reports" show the number of new hostile actions.'),
      changed('The tabs are sorted into five groups: Empire, Military, Trade, Community and Info. Below them are the tabs of the open group; each group remembers the tab you had open last.'),
      changed('Language, theme, account, admin and leave game or new game are now in the "Menu" on the right; "Feedback" stays right next to it.'),
    ],
  },
  '0.44.2': {
    title: 'Quadrant purchase moved up',
    items: [
      changed('On the quadrants page, “Annex quadrants” now comes before the list of facilities, right below “Under construction” and the queues.'),
    ],
  },
  '0.44.1': {
    title: 'Tidier quadrants, fleets in the galaxy',
    items: [
      added('The galaxy now shows your fleet movements: where your ships are heading and when they arrive or return – online with the time of day, as in the command center.'),
      changed('On the quadrants page, facilities under construction and quadrant purchases share one list “Under construction” at the top, with the queues right below. Empty queues are hidden.'),
    ],
  },
  '0.44.0': {
    title: 'Repelled espionage in detail',
    items: [
      added('When you repel a spy mission, you now see how many enemy spies were sent and killed – in the report also per ship type. Successful theft and sabotage stay anonymous as before.'),
    ],
  },
  '0.43.0': {
    title: 'Espionage with several ship types',
    items: [
      added('The form shows the number of selected spies and their combined spy attack; spy reports list the ships sent and lost per type.'),
      changed('In the espionage form you now choose, from all your spy ships with spy attack, how many of each type go along – several types at once. Until now only the strongest spy ship went on missions.'),
    ],
  },
  '0.42.0': {
    title: 'Combat calculator',
    items: [
      added('New "Combat calculator" tab: it shows an opponent’s defense power and lets you try out how many and which of your ships you need to win – with the chance to win in percent, expected losses and conquered quadrants. Your own bonuses are included automatically.'),
      added('With "Use in attack form" the fleet you tried goes straight into the attack on the chosen target.'),
      added('Take the opponent from one of your recon reports, paste a copied report (also one from other players in the chat) or enter race, quadrants, ships, research and facilities yourself.'),
      added('Recon reports now also show the target’s research and have the buttons "Copy report" and "Open in combat calculator".'),
    ],
  },
  '0.41.3': {
    title: 'Ships grouped by kind',
    items: [
      changed('Under "Fleet movements" and in spy reports, combat ships and spy ships are now listed separately.'),
    ],
  },
  '0.41.2': {
    title: 'Menu stays on top',
    items: [
      changed('On a computer, the status bar and the menu stay at the top of the screen while scrolling. On a phone they scroll away as before, leaving more room for the content.'),
    ],
  },
  '0.41.1': {
    title: 'Wider number fields',
    items: [
      changed('The fields for the number of ships when attacking, the number of spies and the titanium amount on the market are wider, so large numbers fit completely.'),
    ],
  },
  '0.41.0': {
    title: 'A livelier titanium market',
    items: [
      changed('The AI no longer has a fixed minimum price for titanium: the bigger its surplus, the cheaper it sells. The price can now drop well below 3.60.'),
      changed('The AI follows the price: when titanium is cheap it builds more spaceports and buys more; when it is expensive it builds more mines. Race and research (economic development, deep drilling) decide where that pays off for each AI.'),
    ],
  },
  '0.40.1': {
    title: 'All spies at once',
    items: [
      added('When spying, the "Max" button selects all spies currently at home.'),
    ],
  },
  '0.40.0': {
    title: 'Three new facilities',
    items: [
      added('Nanite factory: facilities get cheaper (up to −20%) and finish sooner (up to −4 ticks) the more of your quadrants hold nanite factories.'),
      added('Resource bunker: each bunker keeps 5,000 credits and 1,500 titanium safe from enemy probes and thieves.'),
      added('Underground hangar: each hangar saves 4 combat ships when you defend. The combat report shows how many were saved.'),
      fixed('Facility build times now show the real value including race bonus and nanite factories.'),
    ],
  },
  '0.39.0': {
    title: 'Own game server',
    items: [
      added('Online games now run on their own game server – around the clock, even when nobody is online. New versions are deployed there automatically, after a backup of the game.'),
      changed('Online games now run on their own game server around the clock. Choosing a server address on the online start screen is gone – the game always connects to this server.'),
      changed('A saved login for an earlier server is removed. Simply log in or register again.'),
    ],
  },
  '0.38.2': {
    title: 'Emoji in the chat',
    items: [
      added('Text smileys like :) :( ;) :D :P <3 appear as emoji in the chat – in older messages too. Links and times like 10:30 stay as they are.'),
      added('The 🙂 button next to the input field opens an emoji picker and inserts at the cursor.'),
    ],
  },
  '0.38.1': {
    title: 'Chat notices and jump to the form',
    items: [
      changed('Clicking “Spy” or “Attack” in the galaxy jumps straight to the form below.'),
      fixed('If a chat message cannot be delivered (for example because the recipient blocked you), the reason now appears right above the input field instead of up in the status bar, and your text stays in the input field.'),
    ],
  },
  '0.38.0': {
    title: 'Protection against pile-ons and a more focused AI',
    items: [
      added('Siege status: an empire that lost a defense in the last 48 ticks is yellow (once) or red (more often) and loses only half or a quarter of the quadrants and ships in further defeats. Several attacks in a row no longer do as much damage.'),
      added('The galaxy shows the siege status of every empire and your own; the combat report shows the defender\'s.'),
      changed('The AI spies with a purpose and much less often: recon on possible attack targets, theft on rich and sabotage on threatening empires. Each empire is spied on by an AI at most every 24 ticks.'),
      changed('Running games are kept. Server and game must both be on 0.38.0.'),
      fixed('The first tutorial missions no longer count the starting stock: "Build 5 more spaceports" instead of "Build 15 spaceports", likewise for mines and quadrants.'),
      fixed('The AI only builds docks once its ship capacity runs short and uses the quadrants for other facilities otherwise.'),
      fixed('The AI no longer builds scout stations or construction halls whose bonus is already full.'),
    ],
  },
  '0.37.0': {
    title: 'A market of player offers',
    items: [
      added('The market is new: instead of trading with the system, you now trade with the other empires. Place buy or sell offers at your own price, or accept waiting offers – completely or in part.'),
      added('In the form you enter the amount and your maximum or minimum price. You trade at once with the cheapest sellers or the highest bidders; the rest can become your own offer. "Take" in the offer list fills the form.'),
      added('The offer list groups equal prices and shows how many offers there are – without names. Under "My offers" you withdraw your own offers.'),
      changed('Prices are allowed within ±50% of the average price of recent trades. Only whoever accepts an offer pays the 2% fee. The goods of an offer are reserved right away; offers expire after 20,160 ticks.'),
      changed('The AI trades through offers as well and builds more titanium mines. Running games are kept; the market starts empty.'),
    ],
  },
  '0.36.0': {
    title: 'Chat rooms, direct messages and reports',
    items: [
      added('Your own chat rooms: /create makes a room, /join enters one. Rooms are hidden – anyone who knows the name can join. Every room gets its own tab with a counter for unread messages.'),
      added('Direct messages to other players: click a name or use /msg. Every conversation has its own tab.'),
      added('Report annoying players to the game masters by clicking their name or with /report. /help lists all commands.'),
      changed('Blocking now works on all your devices: you no longer see messages from blocked players anywhere, and they cannot send you direct messages. The old block list in the browser is gone.'),
    ],
  },
  '0.35.0': {
    title: 'A chat with a longer memory',
    items: [
      changed('The chat of an online game is now kept for 90 days instead of only the last 100 messages. When you join, you still see the newest messages. If you delete your account, all your messages are removed; the data download contains all of them.'),
    ],
  },
  '0.34.0': {
    title: 'Restoring the game safely',
    items: [
      added('The game server can now reliably restore an earlier backup, for example after a broken save. The state before is backed up automatically, so nothing is lost.'),
    ],
  },
  '0.33.0': {
    title: 'Tracing attacks and espionage',
    items: [
      added('The game admins now see every attack and spy mission of the game with attacker and target, including successful espionage. If you get in touch, they can find out who robbed or sabotaged you. Your own reports still do not name the attacker of successful espionage.'),
    ],
  },
  '0.32.0': {
    title: 'Ten races, new ships and a fresh start',
    items: [
      added('Four new races: Sylphs, Chitari, Pyrarchs and Umbrites. The Elonids become the Nyxari.'),
      added('New bonuses: shorter build and flight times, recycling of destroyed ships, more enemy losses, more loot from theft and higher losses of enemy spies.'),
      added('More bonuses are already announced: the race selection and the help list them as “planned”.'),
      changed('All races have new ships with new values and costs: four combat ships and one or two spy ships. Missions use the spy ship with the highest spy attack.'),
      changed('Fleets now fly 20 ticks each way.'),
      changed('This needs a new game: old saves cannot be carried over.'),
    ],
  },
  '0.31.0': {
    title: 'Building takes time',
    items: [
      changed('Facilities, ships and new quadrants now all take 20 ticks.'),
      changed('Bought quadrants arrive only after 20 ticks. You pay right away, and purchases in progress already count towards the price. “Quadrants” and the command center show when they arrive.'),
    ],
  },
  '0.30.0': {
    title: 'End protection early',
    items: [
      added('If you do not want to wait, you can end your newbie protection early in the galaxy and attack and spy right away – but others can then attack you too. This cannot be undone.'),
    ],
  },
  '0.29.0': {
    title: 'A safer game server',
    items: [
      added('The game server now backs up the game and accounts regularly. If something goes wrong, an earlier state can be restored.'),
      added('The server reports its health for monitoring, so a stuck tick is noticed right away.'),
    ],
  },
  '0.28.0': {
    title: 'Coming back and feedback',
    items: [
      added('"While you were away": after a few ticks away, a summary shows what happened – attacks, espionage, finished orders, rank and points, with links to the reports.'),
      added('While the game runs in the background, the tab title shows new attacks and spy incidents, for example "(2) Quadrant Reign".'),
      added('New "Feedback" button: bugs, ideas and balance notes go straight to the developers – from single-player too.'),
      changed('The history and the market price history now go back up to 1,000 ticks. The value table below the charts is only built when you open it.'),
    ],
  },
  '0.27.0': {
    title: 'Two new races',
    items: [
      added('Korund Clans: miners and fortress builders with +30% titanium, 20% cheaper facilities and +15% defense, but −15% attack.'),
      added('Lumen Order: scholars with 25% cheaper and 20% faster research and +10% spy defense, but −10% ship capacity.'),
      added('Both races have four combat ships and one spy ship of their own. AI empires of these races also play on the server.'),
      changed('A race’s drawbacks are marked as “drawback” in the race selection and in the help.'),
    ],
  },
  '0.26.0': {
    title: 'Manage your account',
    items: [
      added('New “Account” tab: change your password there. All other devices are signed out.'),
      added('Under “My data” you download everything the server stores about your account.'),
      added('You can delete your account. The AI then plays on your empire under an AI name, and your chat messages are removed.'),
      added('Forgot your password? The server operator can reset it and give you a temporary password.'),
    ],
  },
  '0.25.0': {
    title: 'Queues',
    items: [
      added('Facilities, ships, quadrants and research each have a queue with up to 10 entries. “Queue” plans an order ahead.'),
      added('Queued orders start in order as soon as resources and room allow, and are paid only then. The next research begins as soon as the running one is done.'),
      added('Entries can be moved and removed; the first one shows what it is waiting for.'),
    ],
  },
  '0.24.0': {
    title: 'Accounts for online games',
    items: [
      added('Online games now use an account: a username and password are enough, no e-mail address is stored.'),
      added('With your account you can continue your empire on any device. The browser remembers your login; “Log out” ends it.'),
      added('After logging in, you can move an empire without an account into your account once.'),
    ],
  },
  '0.23.0': {
    title: 'Admin: change log and additions',
    items: [
      added('The admin view shows a change log: who changed what in which empire and when, with the old and new value. An empire’s editor lists only its own changes.'),
      added('Fields in the admin editor also accept +1000 or -50. The server calculates with the value at the time of saving; a preview shows the result.'),
    ],
  },
  '0.22.0': {
    title: 'Admin view for online games',
    items: [
      added('New “Admin” tab for the game admin of an online game: every empire with its points, resources, quadrants and ships at a glance.'),
      added('The game admin can set the credits, titanium, quadrants, facilities and ships of an empire. The server decides who is admin; everyone else does not see the tab.'),
      added('If the game admin changes your empire, it appears in your events.'),
    ],
  },
  '0.21.0': {
    title: 'Links to reports and news',
    items: [
      added('Every report has its own address (#reports/…): expanding it sets the address, the back button collapses it again, and reloading keeps the report open.'),
      added('In the command center, battles and espionage under “Recent events” lead straight to the report.'),
      added('Every version in the news has a link (#news/…). After an update, “Reload now” shows right away what is new.'),
      fixed('On phones the game now starts at the top of the page instead of at the height of the start button.'),
      fixed('On narrow phones with wide fonts the server field on the start screen is no longer wider than the screen.'),
    ],
  },
  '0.20.0': {
    title: 'Addresses for every view',
    items: [
      added('Every tab has its own address (for example #market, #galaxy). Bookmarks and links open it directly, and reloading keeps you in the same tab.'),
      added('The browser back button returns to the previous tab.'),
      added('Help topics have their own addresses such as #help/combat. Without a running game the linked tab opens once you start.'),
      changed('“Back to the game” in the guide returns to the tab you were on before.'),
    ],
  },
  '0.19.0': {
    title: 'Chat and build progress',
    items: [
      added('Online games have a chat: in the “Chat” tab you write to every player in the game. After joining you see the latest messages.'),
      added('A counter on the tab shows unread messages. “Block” hides an empire in your browser and can be undone.'),
      added('Quadrants, Shipyard & Fleet and Research show what is being built or researched, with the remaining time and a progress bar. Online games also show the expected finishing time.'),
    ],
  },
  '0.18.0': {
    title: 'Races in detail, labels in the news',
    items: [
      added('Help and the guide show every race’s bonuses and all of its ships with attack, defense, cost and build time.'),
      added('Every point in the news shows whether something was added, changed or fixed – older versions included.'),
    ],
  },
  '0.17.0': {
    title: 'How to play, in the game',
    items: [
      added('A guide with screenshots that walks through every view. Open it with “How to play” on the start screen or at the top of the Help tab.'),
      added('The guide appears in the language you chose. Your game keeps running while you read, and “Back to the game” returns you to the same tab.'),
    ],
  },
  '0.16.0': {
    title: 'Notice about new versions',
    items: [
      added('If a new version comes out while the game is open, a notice at the top of the page offers a link to reload. Your game is kept.'),
      added('“Later” hides the notice until the next new version.'),
    ],
  },
  '0.15.0': {
    title: 'Right of revenge',
    items: [
      added('If you are attacked, you may attack and spy on the attacker for 48 ticks even outside the score corridor, even if it has grown much larger since.'),
      added('Your first counter-attack uses up the right. The galaxy marks targets you may take revenge on, and the combat report says how long the right lasts.'),
    ],
  },
  '0.14.0': {
    title: 'History of your empire',
    items: [
      added('The command center shows how your empire developed over the last 100 ticks: points, rank, quadrants, credits and titanium.'),
      added('Pick the metric with the buttons. Point at or tap the chart for the value of a tick, or open the values as a table.'),
    ],
  },
  '0.13.0': {
    title: 'Empires as a treemap',
    items: [
      added('The ranking shows all empires as tiles: the more points, the bigger the tile. The colour stands for the race.'),
      added('Your empire is outlined. Point at or tap a tile to see its rank, race and share of points.'),
    ],
  },
  '0.12.0': {
    title: 'Price chart',
    items: [
      added('The market shows the price history of the last 100 ticks as a chart, with the base price for comparison.'),
      added('Point at or tap the chart to see the price of a tick. All values are also available as a table.'),
    ],
  },
  '0.11.0': {
    title: 'News',
    items: [
      added('This tab: it lists what has changed in the game. A “new” on the tab marks unread entries.'),
    ],
  },
  '0.10.0': {
    title: 'Market',
    items: [
      added('“Market” tab: buy and sell titanium for credits.'),
      added('All empires share one price. Buying raises it, selling lowers it, and every tick it moves a little back towards the base price.'),
      changed('The AI trades too when it is short of titanium or has far too much.'),
    ],
  },
  '0.9.0': {
    title: 'Missions, tutorial and help',
    items: [
      added('A chain of missions with rewards. The first eight guide you through the game as a tutorial.'),
      added('“Help” tab with all the rules and a search.'),
      added('Players joining a running online game get starting capital and longer newbie protection.'),
    ],
  },
  '0.8.0': {
    title: 'Research tree',
    items: [
      added('New research: cloaking fields, defense grid, hyperdrive and colonial administration.'),
      changed('Research in three tiers with prerequisites and maximum levels.'),
      changed('Race names in the galaxy and ranking shown in their faction colour.'),
    ],
  },
  '0.7.0': {
    title: 'Stronger AI, longer build times',
    items: [
      changed('The AI grows faster and researches more purposefully.'),
      changed('Building, ship and research times are twice as long.'),
      changed('The shipyard lists combat and spy ships separately.'),
    ],
  },
  '0.6.0': {
    title: 'Ranking, “Max” and smartphones',
    items: [
      added('“Ranking” tab with all empires by score.'),
      added('“Max” picks the largest possible amount when building or annexing.'),
      changed('The galaxy shows the targets you can attack right now first.'),
      changed('The game is easy to play on a smartphone.'),
      changed('Online games are better protected against abuse.'),
    ],
  },
  '0.5.0': {
    title: 'Languages, themes and a new name',
    items: [
      added('The game is available in German and English.'),
      added('Four colour themes to choose from.'),
      changed('The game is now called Quadrant Reign.'),
    ],
  },
  '0.4.0': {
    title: 'Play online',
    items: [
      added('Online games with other players on a shared server.'),
      added('After reloading the page you continue right in your game.'),
    ],
  },
  '0.3.0': {
    title: 'The interface',
    items: [
      added('All views to play: command center, quadrants, shipyard, research, galaxy and reports.'),
      added('Auto-tick, and the game is saved in the browser.'),
    ],
  },
  '0.2.0': {
    title: 'Combat, espionage and AI',
    items: [
      added('Send fleets to attack and conquer quadrants.'),
      added('Recon, theft and sabotage through espionage.'),
      added('AI opponents with their own strategy per race, and protection rules for weaker empires.'),
    ],
  },
  '0.1.0': {
    title: 'The beginning',
    items: [
      added('Four races, facilities, ships and research – the foundation of the game.'),
    ],
  },
};
