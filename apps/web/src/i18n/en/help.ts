/** Help and gameplay guide. Part of the English texts, assembled in ../en.ts. */
import type { HelpValues, Messages } from '../de.ts';

type N = string;

export const help: Messages['help'] = {
  searchLabel: 'Search help',
  searchPlaceholder: 'Search term, e.g. spy',
  contents: 'Topics',
  noResults: (q: string) => `Nothing found for "${q}".`,
  results: (n: N) => `${n} topic(s) found`,
  groups: { start: 'Getting started', build: 'Building up', military: 'Fleet & war', more: 'Trade & more' },
  previous: (title: string) => `← ${title}`,
  next: (title: string) => `${title} →`,
  topicNav: 'Previous and next topic',
  raceSelect: 'Choose race',
  openTopic: (title: string) => `Help: ${title}`,
  summary: 'In short',
  facts: 'Key values',
  details: 'All details',
  seeAlso: 'See also',
  /** Frequently asked questions (0.90.0): from player feedback; each answer links to its topic (FAQ_TOPICS in Help.tsx) */
  faqMore: (title: string) => `More: ${title}`,
  faqItems: {
    attacked: {
      q: 'How do I notice that I was attacked?',
      a: () => 'An attack or spy mission shows a notice at the bottom, with a sound if you like. When you come back after a while, “While you were away” sums everything up, and in the background the tab title counts new attacks. All combat and spy reports are under “Reports”.',
    },
    defend: {
      q: 'How do I defend myself?',
      a: () => 'You do not have to trigger anything: all combat ships in your home sector defend automatically with their defense. Ships that are on the way are missing. Spy ships at home help against spies. Resource bunkers protect part of your stock, underground hangars part of your ships.',
    },
    conquest: {
      q: 'Why did I conquer only a few quadrants despite a clear win?',
      a: (v: HelpValues) => `A win conquers ${v.conquestRate} of the target's quadrants, no more – however clear it is. It gets smaller through the target's attack status (attacked often), size protection (you have more quadrants than the target), the cap of ${v.conquestCap} of your quadrants and the minimum size of ${v.minQuadrants} quadrants. The galaxy shows in the “If won” column roughly how many it will be.`,
    },
    noSpies: {
      q: 'I have no spies left – why was a spy mission still repelled?',
      a: (v: HelpValues) => `No mission is certain: even against a target without any spy defense the chance of success is at most ${v.spyMax}. The target repels the rest, even without spies.`,
    },
    theft: {
      q: 'Is resource theft worth it?',
      a: () => 'A theft steals part of the stock that is not protected in bunkers. Many empires, especially the AI, spend their resources quickly. So scout the target first: the report shows how much is stored there. Theft is harder than reconnaissance and costs more spies when it fails.',
    },
    raceBonus: {
      q: 'Why race bonuses if every race has its own ships?',
      a: () => 'A race’s combat and spy strength is already part of its ship values. The bonuses affect other things such as production, costs, build times, capacity or losses. In the shipyard, tapping a value shows what it is made of.',
    },
    fleets: {
      q: 'Where do I see which fleets are on the way?',
      a: () => 'Under “Shipyard & Fleet” you find your attack fleets and spy missions with target and arrival, and also in the galaxy under fleet movements.',
    },
    dismiss: {
      q: 'Can I get rid of ships again?',
      a: (v: HelpValues) => `Yes: “Dismiss” in the shipyard gives up ships in your home sector after a confirmation. The capacity is freed at once and you get ${v.dismissRefund} of the base price back. Ships on the way or under construction cannot be dismissed.`,
    },
    market: {
      q: 'Do I trade only for myself on the market?',
      a: () => 'No: the market belongs to the whole game. Online you trade with all players and AI empires, in single player with your AI opponents. If you need titanium or credits right away, the system trades too – but at worse prices.',
    },
    queues: {
      q: 'In which order do queued orders start?',
      a: () => 'In the order of the shared queue (“Queue” tab), as soon as resources and space suffice; you pay only when they start. There you also choose whether the order is strict or the first possible entry starts.',
    },
    lateJoin: {
      q: 'Why does a new empire have so many quadrants and long protection?',
      a: (v: HelpValues) => `Whoever joins a running game gets compensation: quadrants up to ${v.lateShare} of the average, capital to build on and longer newbie protection. That way late joiners can still keep up.`,
    },
  },
  firstStepsLabel: 'Checklist for getting started',
  firstStepDone: 'done',
  firstStepsNext: 'After that, the tutorial missions guide you on:',
  firstStepsCommand: 'Missions in the command center',
  firstStepsStart: 'To the start screen',
  firstStepItems: {
    empire: {
      title: 'Found your empire',
      text: (v: HelpValues) => `On the start screen you choose race, name and emblem. You start with ${v.startQuadrants} quadrants, ${v.startCredits} credits and ${v.startTitanium} titanium.`,
    },
    economy: {
      title: 'Build spaceports and titanium mines',
      text: (v: HelpValues) => `A spaceport yields ${v.spaceportCredits} credits per tick, a titanium mine ${v.mineTitanium} titanium. Every facility takes up a free quadrant.`,
    },
    quadrants: {
      title: 'Annex quadrants',
      text: (v: HelpValues) => `New quadrants give room for more facilities and ${v.capacityPerQuadrant} slots of ship capacity each. With the queues you plan several orders ahead.`,
    },
    fleet: {
      title: 'Build docks and combat ships',
      text: (v: HelpValues) => `Each dock adds ${v.dockCapacity} slots of ship capacity. Combat ships in your home sector defend your empire automatically.`,
    },
    research: {
      title: 'Start your first research',
      text: (v: HelpValues) => `A level on tier 1 costs ${v.tier1Cost} credits and takes ${v.tier1Ticks} ticks. Research improves your empire permanently.`,
    },
    protection: {
      title: 'Use your newbie protection',
      text: (v: HelpValues) => `For the first ${v.newbieTicks} ticks nobody can attack or spy on you. Set up a defense before then.`,
    },
  },
  glossaryLabel: 'Game terms',
  glossaryItems: {
    tick: { term: 'Tick', text: () => 'One game step. In every tick your facilities produce resources, and orders, research and fleets move one step forward.' },
    quadrant: { term: 'Quadrant', text: () => 'A piece of land of your empire, Q for short. Each quadrant holds at most one facility.' },
    capacity: { term: 'Ship capacity', text: (v: HelpValues) => `How many ships you may have: ${v.capacityPerQuadrant} slots per quadrant and ${v.dockCapacity} per dock. Every ship takes up one slot, also while being built and on the way.` },
    corridor: { term: 'Size corridor', text: () => 'The range of quadrants an empire must be in for you to attack or spy on it.' },
    sizeProtection: { term: 'Size protection', text: () => 'When a larger empire attacks, the defender loses fewer quadrants and ships – the fewer, the bigger the gap.' },
    attackStatus: { term: 'Attack status', text: (v: HelpValues) => `White, yellow or red: how often an empire lost a defense in the last ${v.siegeWindow} ticks. On yellow and red it loses less in further attacks.` },
    revenge: { term: 'Right of revenge', text: (v: HelpValues) => `After an attack you may attack and spy on the attacker for ${v.revengeTicks} ticks, even outside your size corridor.` },
    spyAttack: { term: 'Spy attack', text: () => 'The strength of your spies on a mission. Together with the target’s spy defense it decides whether the mission succeeds.' },
    spyDefense: { term: 'Spy defense', text: () => 'The strength of the spy ships at home against foreign spies.' },
    power: { term: 'Power', text: () => 'Attack power or defense power: the sum of the ship values with all bonuses. In battle the higher power wins.' },
    newbieProtection: { term: 'Newbie protection', text: (v: HelpValues) => `For the first ${v.newbieTicks} ticks a new empire can neither be attacked nor spied on, and cannot attack itself.` },
    lateJoiner: { term: 'Late joiner', text: () => 'Someone who joins a running online game. As compensation they get more quadrants, capital and a longer newbie protection.' },
    nexium: { term: 'Nexium', text: () => 'Rare resource from refineries, needed for high research levels and special ships.' },
    queue: { term: 'Queue', text: (v: HelpValues) => `Up to ${v.queueMax} queued orders per area. They start in order as soon as resources and space suffice.` },
    cooldown: { term: 'Cooldown', text: (v: HelpValues) => `You can attack the same target again only ${v.cooldown} ticks after your last attack.` },
    spyAction: { term: 'Spy action', text: (v: HelpValues) => `Every spy mission uses one. You get ${v.spyActions} per tick; unused ones expire.` },
    reportLevel: { term: 'Report level', text: () => 'How much a recon report shows (basic, extended, full). It depends on your spy attack relative to the target’s spy defense.' },
    specialShip: { term: 'Special ship', text: () => 'One ship per race with a special ability, unlocked by the research Special Projects.' },
    homeSector: { term: 'Home sector', text: () => 'Where your ships are when they are not on the way. Only combat ships in the home sector defend.' },
    score: { term: 'Score', text: () => 'Value of your empire from quadrants, facilities, ships and research. The ranking is based on it.' },
  },
  strategiesLabel: 'Play styles',
  strategyHow: 'How it works',
  strategyWeakness: 'Weak spot',
  strategyRaces: 'Suits',
  strategyAnyRace: 'every race',
  counterTitle: 'What works against which strategy?',
  counterStrategy: 'Strategy',
  counterHelps: 'What helps against it',
  raceStrategies: 'Suitable strategies',
  strategyItems: {
    economy: {
      title: 'Economic growth',
      idea: () => 'Grow first, fight later: you put almost everything into facilities, quadrants and research and build only as many ships as it takes to deter attackers.',
      how: (v: HelpValues) => `Build spaceports and titanium mines, annex quadrants early (they only arrive after ${v.annexTicks} ticks) and keep every queue filled. Use the full newbie protection (${v.newbieTicks} ticks) and do not end it early.`,
      weakness: () => 'A large empire with a small fleet is a rewarding target once the protection ends – anyone can attack larger empires.',
      counter: (v: HelpValues) => `Attack early while the fleet is small; theft hits the full stores. If you play this way yourself, protect yourself with resource bunkers (${v.bunkerCredits} credits and ${v.bunkerTitanium} titanium each) and scout stations.`,
    },
    rush: {
      title: 'Early attack',
      idea: () => 'Battle is the fastest way to win land: you build docks and combat ships early and attack smaller or poorly defended neighbours once the newbie protection ends.',
      how: (v: HelpValues) => `Scout targets first and check them in the combat calculator. Alternate between several targets: the same target is locked for ${v.cooldown} ticks after an attack, and an empire that lost recently only loses ${v.siegeYellow} or ${v.siegeRed} of the usual quadrants and ships.`,
      weakness: (v: HelpValues) => `Ships on the way are missing from your defense at home, and every victim has a right of revenge against you for ${v.revengeTicks} ticks. Against much smaller targets, size protection reduces the spoils.`,
      counter: () => 'Keep combat ships at home, build underground hangars and research defense; after an attack, use the right of revenge while the attacker’s fleet is still on the way.',
    },
    spy: {
      title: 'Espionage & theft',
      idea: () => 'Instead of combat fleets, you weaken rivals with spies: theft fills your stores, sabotage destroys their combat ships without an open battle.',
      how: (v: HelpValues) => `Many spy ships and research for espionage attack and more espionage actions. Scout targets first: full stores are worth it, because the AI spends its resources quickly. Spies need ${v.spyTravel} ticks to get there and as long to return.`,
      weakness: () => 'Failed missions cost spies and give you away. While your spies are away they are missing from your own espionage defense, and they do not help against attacks.',
      counter: () => 'Spy ships at home and research for espionage defense; resource bunkers protect part of your stock, and spending resources right away leaves little to steal.',
    },
    mass: {
      title: 'Quantity over quality',
      idea: () => 'Many cheap ships instead of a few expensive ones: sheer numbers make up for weaker individual values.',
      how: (v: HelpValues) => `Docks and capacity research for room, construction halls for up to −${v.hallMax} ship cost. Ship capacity is the limit – plan it before every large build order.`,
      weakness: (v: HelpValues) => `If you lose docks or quadrants, the fleet is over capacity and ${v.overCapacityDecay} of the excess is lost every tick. Against races with high enemy combat losses, numbers are expensive.`,
      counter: () => 'Conquer quadrants so that capacity drops and the fleet falls over it; races with high enemy combat losses.',
    },
    defense: {
      title: 'Defense',
      idea: () => 'You make your empire so costly to attack that nobody dares, and keep growing calmly.',
      how: (v: HelpValues) => `Keep combat ships at home, build scout stations (up to +${v.scoutMax} attack and defense), underground hangars (${v.hangarShips} fewer combat ships lost each) and research defense and combat losses. Repelled attacks cost the attacker ships.`,
      weakness: () => 'Defense alone conquers no land; waiting falls behind in the ranking, and espionage bypasses combat ships.',
      counter: () => 'Theft and sabotage instead of open attacks; or grow faster and simply leave the defender behind.',
    },
    trade: {
      title: 'Trade',
      idea: () => 'You specialise in one resource and trade the rest at the market – so every quadrant does what it does best.',
      how: (v: HelpValues) => `Post your own offers instead of buying at once: whoever accepts a waiting offer pays a ${v.marketFee} fee, and prices may only move ${v.marketBand} around the average. Use the system trade only in emergencies, it trades at the worst allowed price. Later, Nexium is good trading stock.`,
      weakness: () => 'You depend on others: without buyers or sellers only the expensive system trade is left. Full stores attract thieves.',
      counter: () => 'Hard to counter directly; theft hits traders with full stores hardest.',
    },
    tech: {
      title: 'Technology',
      idea: () => 'Research pays off late, but then strongly: you research early and a lot and end up relying on Nexium and your race’s special ship.',
      how: (v: HelpValues) => `From Deep Drilling level ${v.nexiumRequiresLevel}, Nexium Synthesis unlocks refineries (${v.refineryCost} credits each), then Special Projects the special ship. Every refinery occupies a quadrant – weigh it against spaceports and mines.`,
      weakness: () => 'Little fleet for a long time; research is expensive, and if you are attacked early you lose quadrants before the research pays off.',
      counter: () => 'Put pressure on early, before the research takes effect; theft takes the resources for expensive research levels.',
    },
  },
  topics: {
    firstSteps: {
      title: 'First steps',
      summary: () => ['The most important steps for the start, in order. Each step leads to the matching topic; in a game you see what is already done.'],
      facts: () => [],
      body: () => [],
    },
    basics: {
      title: 'Basics',
      summary: (v: HelpValues) => [
        'The game runs in ticks: every tick your facilities produce resources, and construction, research and fleets advance one step.',
        'Grow your empire with quadrants, facilities, ships and research and climb the ranking.',
      ],
      facts: (v: HelpValues) => [
        ['Starting quadrants', v.startQuadrants],
        ['Starting credits', v.startCredits],
        ['Starting titanium', v.startTitanium],
        ['Newbie protection', `${v.newbieTicks} ticks`],
      ],
      body: (v: HelpValues) => [
        'The game runs in ticks. Every tick your facilities produce credits and titanium, and construction, research and fleets advance one step.',
        `You start with ${v.startQuadrants} quadrants, ${v.startCredits} credits and ${v.startTitanium} titanium. The goal is to grow your empire and climb the ranking.`,
        'At the start you design your empire’s emblem from a shape, a pattern, a symbol and three colors – or roll a random one. It appears next to your name in the ranking, galaxy, reports and chat and stays the same for the whole game, so other players always recognize you.',
        'In a local game you trigger ticks with "Next tick" or turn on auto tick. Online, ticks run on the server.',
      ],
    },
    interface: {
      title: 'Controls & settings',
      summary: () => [
        'Every tab and every help topic has its own address, and the browser back button works as usual.',
        'Notifications, sounds, language, theme and graphics are set in the menu under “Settings”.',
      ],
      facts: () => [],
      body: () => [
        'Every tab has its own address, for example #market for the market or #help/combat for a help topic. Single reports (#reports/…) and news versions (#news/…) have one too. Bookmarks and links lead straight there, and the browser back button returns to the previous tab.',
        'When you come back after a few ticks, "While you were away" sums up above the tab what happened: attacks, espionage, finished orders, rank and points – with links to the reports. While the game runs in a background tab, the tab title shows the number of new attacks and spy incidents, for example "(2) Quadrant Reign".',
        'Important events – attack, battle report, espionage, mission, market, direct message – show a short notification at the bottom. In the menu under “Settings” you choose text and sound per event and set the volume.',
        'You can install the game as an app: via “Install app” in the browser menu, or on the iPhone via “Share → Add to Home Screen”. Once loaded, the single-player game then also runs without internet; online games still need a connection.',
        'With "Feedback" in the top bar you send bugs, ideas or balance notes straight to the developers – from single-player too. Only version, game mode, language, tick, race, tab and screen width are sent along; the dialog shows them first.',
        'Many headings have a “?” next to them: it opens the matching topic of this help directly. The search at the top finds terms in all topics.',
        'In the menu you also choose language and theme and whether extra graphics for buildings and ships appear; on automatic the game shows them only on large screens.',
      ],
    },
    races: {
      title: 'Races & their ships',
      summary: () => [
        'You choose your race at the start, and it stays for the whole game. Each race has fixed bonuses, its own combat and spy ships and a special ship.',
        'Pick a race below to see its bonuses and all ship values.',
      ],
      facts: () => [],
      body: () => [
        'You choose your race at the start, and it stays for the whole game. Each race has fixed bonuses, four combat ships of its own and one or two spy ships. You cannot build the ships of other races.',
        'A race’s attack and defense are part of its ships’ values. Lower combat losses mean you lose fewer of your own ships in every battle; more conquered quadrants mean a successful attack wins more land. Higher enemy combat losses cost your opponent more ships in every battle. With recycling you receive a share of the value of all ships destroyed in a battle – yours and theirs – as credits, also as the defender.',
        'Espionage attack and espionage defense are part of the spy ships’ values. Lower espionage losses cost you fewer spies per mission, and an extra espionage action allows one more mission per tick. More loot from theft raises what a theft takes, even beyond the cap per spy. Higher losses of enemy spies make failed missions against you more costly.',
        'Cost bonuses lower the price of ships and new quadrants, on top of the construction hall discount. Credits production applies to all spaceports, ship capacity to your whole capacity.',
        'Titanium production applies to all titanium mines and adds to the deep drilling bonus. Lower facility cost reduces the price of every facility. Lower research cost and shorter research time apply to every level of every research.',
        'Bonuses marked as “planned” are not in the game yet; they will come with a later version.',
        'Bonuses in ticks are fixed: −5 ticks build time of facilities and quadrants shortens every build order and every quadrant purchase by 5 ticks, ship build time every ship order, flight time every outbound and return flight. At least 1 tick always remains.',
        'The tables show the values with the race bonus, and the base value in brackets where it differs (cost and build time). Research, scout stations and construction halls add to them in the game. For spy ships, attack and defense are their espionage attack and espionage defense. Missions can use every spy ship with espionage attack, several types together; all spy ships add to your espionage defense.',
      ],
    },
    strategies: {
      title: 'Strategies',
      summary: () => [
        'There is no single right way: here you find typical play styles with how they work, their weak spot and the races that suit them.',
        'Most successful empires mix them – for example economic growth first, then attack. The table below shows what works against which strategy.',
      ],
      facts: (): [string, string][] => [],
      body: (v: HelpValues) => [
        'Defense: only combat ships in your home sector defend. So never send out your whole fleet when attackers are near. Resource bunkers and underground hangars secure a base even if a battle is lost.',
        v.corridorMax
          ? `Size corridor: you can attack empires with ${v.corridorMin} to ${v.corridorMax} of your quadrants. As you grow, your neighbours change – growth needs a fleet that grows with it.`
          : `Size corridor: you can attack every empire with at least ${v.corridorMin} of your quadrants; there is no upper limit. So the faster you grow, the more empires can attack you – growth needs a fleet that grows with it.`,
        `Right of revenge: after an attack you may attack and spy on the attacker for ${v.revengeTicks} ticks, even if they are too small for your corridor. Scout them: if their fleet is still on the way, they are vulnerable at home.`,
        'Use the combat calculator before every attack: it shows the chance of winning, the losses and size protection. Against a much smaller or recently defeated target, a win conquers less land.',
        `Watch your capacity: if your fleet is over capacity, ${v.overCapacityDecay} of the excess is lost every tick. Dismissing ships at home refunds ${v.dismissRefund} of the base price.`,
        'Do not hoard resources: full stores attract thieves. What you will not need soon is better built or sold at the market.',
        'The galaxy shows the quadrants and attack status of every empire. Only reconnaissance reveals how strong a target really is – always scout before an attack.',
      ],
    },
    quadrants: {
      title: 'Quadrants',
      summary: (v: HelpValues) => [
        'Each quadrant holds at most one facility – new facilities need free quadrants.',
        'You annex new quadrants for credits or conquer them in battle. Each one costs a bit more than the last.',
      ],
      facts: (v: HelpValues) => [
        ['Short form', 'Q'],
        ['Price of the next quadrant', `${v.annexBase} credits + ${v.annexPerQuadrant} per quadrant`],
        ['Duration of a purchase', `${v.annexTicks} ticks`],
        ['Your duration now', v.myAnnex && `${v.myAnnex} ticks`],
      ],
      body: (v: HelpValues) => [
        'Each quadrant holds at most one facility. You need free quadrants for new facilities.',
        `You annex new quadrants for credits. The next one costs ${v.annexBase} credits plus ${v.annexPerQuadrant} credits per quadrant you already own. Races and Colonial Administration lower the cost. The quadrants arrive after ${v.annexTicks} ticks (races shorten this as for facilities); the Settlement Logistics research cuts the time by ${v.logisticsPerLevel} tick per level (down to ${v.minTicks} tick). The Pioneer Program research also adds quadrants for free: ${v.pioneerPerLevel} per tick and level, divided by 1 + quadrants / ${v.pioneerHalf} – so only half as many at ${v.pioneerHalf} quadrants.`,
        `A purchase takes ${v.buildTicks} ticks: you pay right away and the quadrants arrive afterwards. Until then you can neither build on them nor lose them. Purchases in progress already count towards the price as if you owned them.`,
        'Successful attacks conquer quadrants from other empires.',
      ],
    },
    buildings: {
      title: 'Facilities',
      summary: (v: HelpValues) => [
        'Every facility takes up one quadrant. Spaceports and titanium mines produce resources; the others add capacity, bonuses or protection.',
        'Bonus facilities work by their share of your quadrants, up to a cap.',
      ],
      facts: (v: HelpValues) => [
        ['Spaceport', `+${v.spaceportCredits} credits per tick`],
        ['Titanium mine', `+${v.mineTitanium} titanium per tick`],
        ['Dock', `+${v.dockCapacity} ship capacity`],
        ['Scout station', `up to +${v.scoutMax} attack and defense`],
        ['Construction hall', `up to −${v.hallMax} ship cost`],
        ['Nanite factory', `up to −${v.naniteMax} cost, up to −${v.naniteTicksMax} ticks`],
        ['Resource bunker', `${v.bunkerCredits} credits, ${v.bunkerTitanium} titanium, ${v.bunkerNexium} nexium protected`],
        ['Underground hangar', `${v.hangarShips} fewer combat ships lost`],
        ['Intelligence center', `up to +${v.intelMax} espionage`],
        ['Build time', `${v.buildTicks} ticks`],
        ['Your build time now', v.myBuild && `${v.myBuild} ticks`],
      ],
      body: (v: HelpValues) => [
        `Spaceport: +${v.spaceportCredits} credits per tick. Titanium mine: +${v.mineTitanium} titanium per tick.`,
        `Dock: +${v.dockCapacity} ship capacity. Without docks you have ${v.capacityPerQuadrant} slots per quadrant. The research Orbital Carrier Docks raises total capacity by ${v.carrierPerLevel} per level.`,
        `Scout station: +${v.scoutPerPercent} attack and defense per percent of your quadrants with scout stations, up to +${v.scoutMax}.`,
        `Intelligence center: +${v.intelPerPercent} spy attack and spy defense per percent of your quadrants with intelligence centers, up to +${v.intelMax}.`,
        `Construction hall: −${v.hallPerPercent} ship cost per percent of your quadrants with construction halls, up to −${v.hallMax}.`,
        `Nanite factory: −${v.nanitePerPercent} facility cost per percent of your quadrants with nanite factories, up to −${v.naniteMax}. Every full ${v.nanitePercentPerTick}% makes each facility finish 1 tick sooner, up to ${v.naniteTicksMax} ticks.`,
        `Resource bunker: each bunker protects ${v.bunkerCredits} credits and ${v.bunkerTitanium} titanium. Probes cannot see these stocks and spies cannot steal them.`,
        `Underground hangar: each hangar saves ${v.hangarShips} combat ships when you defend, the most valuable first. It does not apply to attacking fleets. Only your report shows how many ships were saved; the attacker does not learn it.`,
        `Every facility takes ${v.buildTicks} ticks to build. The cost is paid when you order it, and the quadrant is taken from then on.`,
        'Demolishing frees the quadrant but refunds nothing.',
      ],
    },
    nexium: {
      title: 'Nexium',
      summary: (v: HelpValues) => [
        'Nexium is a rare resource: refineries turn titanium and credits into nexium.',
        'You need it for high levels of tier 3 research and for special ships.',
      ],
      facts: (v: HelpValues) => [
        ['Unlocked by', `Nexium synthesis (from deep drilling level ${v.nexiumRequiresLevel})`],
        ['Refinery', `${v.refineryCost} credits`],
        ['Conversion per refinery and tick', `${v.refineryTitanium} titanium + ${v.refineryCredits} credits → ${v.refineryNexium} nexium`],
        ['Starting market price', `${v.nexiumMarketBase} credits`],
      ],
      body: (v: HelpValues) => [
        `Nexium is a rare resource that no mine extracts. The research Nexium Synthesis (from Deep Drilling level ${v.nexiumRequiresLevel}) unlocks the refinery; it costs ${v.refineryCost} credits and, like every facility, occupies a quadrant.`,
        `Each refinery converts ${v.refineryTitanium} titanium and ${v.refineryCredits} credits into ${v.refineryNexium} Nexium per tick, after production. Each level of Nexium Synthesis adds ${v.nexiumSynthesisPerLevel} yield, and races gain different amounts. If titanium or credits run short, refineries work partially; you can pause them under "Quadrants".`,
        `Nexium is needed for tier 3 research: from level ${v.researchNexiumFrom} each level also costs Nexium, starting at ${v.researchNexiumPerLevel} and rising by that much per level.`,
        `Each resource bunker protects ${v.bunkerNexium} Nexium. Theft takes at most ${v.theftNexium} Nexium per spy. Extended recon shows the target's Nexium stock.`,
        `Nexium has its own market with a starting price of ${v.nexiumMarketBase} credits; offers cover at least ${v.nexiumMinOrder} Nexium.`,
      ],
    },
    specialShips: {
      title: 'Special ships',
      summary: (v: HelpValues) => [
        'Each race has a special ship with a unique ability, unlocked by the special projects research.',
        'How many you may have depends on your quadrants.',
      ],
      facts: (v: HelpValues) => [
        ['Cost', `${v.specialCredits} credits, ${v.specialTitanium} titanium, ${v.specialNexium} nexium`],
        ['Build time', `${v.specialTicks} ticks`],
        ['Ship capacity', `${v.specialCapacity} slots`],
        ['Allowed number', `1 per ${v.specialPerQuadrants} quadrants, at least 1`],
      ],
      body: (v: HelpValues) => [
        `Every race has its own special ship with a special ability; the shipyard and the race guide show which.`,
        `It is unlocked by the research Special Projects (tier 3, from Nexium Synthesis level ${v.specialRequiresLevel}). A special ship costs ${v.specialCredits} credits, ${v.specialTitanium} titanium and ${v.specialNexium} Nexium, takes ${v.specialTicks} ticks to build and uses ${v.specialCapacity} slots of ship capacity.`,
        `You may have one special ship per full ${v.specialPerQuadrants} quadrants, at least one; ships at home, in fleets and under construction count. If you lose quadrants, you keep existing special ships but cannot build new ones.`,
        'Special ships fight along with weak values and can be destroyed. Ship brood never produces special ships.',
      ],
    },
    ships: {
      title: 'Ships & shipyard',
      summary: (v: HelpValues) => [
        'Combat ships attack and defend; spy ships spy and fend off spies.',
        'Every ship takes one slot of ship capacity, also while being built and in fleets.',
      ],
      facts: (v: HelpValues) => [
        ['Capacity without docks', `${v.capacityPerQuadrant} per quadrant`],
        ['Dock', `+${v.dockCapacity} slots`],
        ['Over capacity', `${v.overCapacityDecay} of the surplus decays per tick`],
        ['Refund when dismissing', `${v.dismissRefund} of the base price`],
        ['Your build time now', v.myShips && `${v.myShips} ticks`],
      ],
      body: (v: HelpValues) => [
        'Each race has four combat ships and one or two spy ships of its own. Combat ships have attack and defense, spy ships have spy attack and spy defense. Combat ships without attack only protect your home sector.',
        'All ships use capacity, including those under construction and in fleets. Quadrants, docks and Extended Planetary Capacity add capacity. Every ship takes one slot, however big: fill up cheaply with small ships early on and replace them with big ones later, when space runs short.',
        `If you are over capacity (e.g. after demolishing docks or losing quadrants), ${v.overCapacityDecay} of the excess is lost each tick, at least one ship. Only ships in your home sector are affected, proportionally by type; fleets and ships under construction count toward the excess but are not lost.`,
        '"Max" picks the largest number your resources and capacity allow.',
        `"Dismiss" gives up ships in your home sector after a confirmation. The capacity is freed at once, and you get back ${v.dismissRefund} of the base price in credits and titanium (without the construction hall discount). Ships in fleets or under construction cannot be dismissed.`,
      ],
    },
    research: {
      title: 'Research',
      summary: (v: HelpValues) => [
        'Research improves your empire permanently. The tree has three tiers, and only one research runs at a time.',
        `Tier 3 has only ${v.tier3Slots} slots – choose carefully.`,
      ],
      facts: (v: HelpValues) => [
        ['Tier 1', `${v.tier1Cost} credits, ${v.tier1Ticks} ticks per level`],
        ['Tier 2', `${v.tier2Cost} credits, ${v.tier2Ticks} ticks per level`],
        ['Tier 3', `${v.tier3Cost} credits, ${v.tier3Ticks} ticks per level`],
        ['Cost increase per level', `+${v.researchGrowth} of the base cost`],
        ['Your duration now', v.myResearch1 && `${v.myResearch1} / ${v.myResearch2} / ${v.myResearch3} ticks`],
      ],
      body: (v: HelpValues) => [
        `The research tree has three tiers. Tier 1 costs ${v.tier1Cost} credits and takes ${v.tier1Ticks} ticks per level, tier 2 ${v.tier2Cost} credits and ${v.tier2Ticks} ticks, tier 3 ${v.tier3Cost} credits and ${v.tier3Ticks} ticks.`,
        `Each level only makes the next level of the same research more expensive, by ${v.researchGrowth} of the base cost. Every research has a maximum level.`,
        'From tier 2 on, research needs prerequisites. Only one research runs at a time.',
        `Tier 3 has ${v.tier3Slots} slots: a research takes a slot from level 1 on or while it is in progress. Started research can always be raised further. "Abandon" frees a slot – its levels are lost and nothing is refunded.`,
      ],
    },
    queues: {
      title: 'Queues',
      summary: (v: HelpValues) => [
        'With “Queue” you plan orders ahead. You only pay when they start.',
        'All entries share one list; you choose whether they start strictly in order or the first possible one starts.',
      ],
      facts: (v: HelpValues) => [
        ['Entries per kind', v.queueMax],
      ],
      body: (v: HelpValues) => [
        `Facilities, ships, quadrants and research share one queue (“Queue” tab), with up to ${v.queueMax} entries per kind. “Queue” adds an order at the end; the Quadrants, Shipyard and Research views each show the entries of their kind.`,
        'At the end of each tick the game goes through the list from top to bottom and starts every entry for which resources, free quadrants and ship capacity allow. Only then is it paid; costs and build times are the same as when building directly. If there is enough for several entries, they start one after another in the same tick.',
        '“Strict” (default): if an entry lacks credits or titanium, nothing below it starts, so the resources are kept for it. If it only waits for room, capacity or the running research, only entries of the same kind below it wait. “First possible”: every entry starts as soon as it can, even before earlier entries that still wait.',
        'To change the order, drag an entry by its handle ⠿ to a new place (with mouse or finger; a line shows where it lands), or use the arrows (⤒ moves an entry to the top). In the Quadrants, Shipyard and Research views you only move among entries of the same kind; the others stay where they are. ✕ removes an entry. A research starts as soon as the running one is done. If an entry can never start (for example maximum level reached), it is dropped once no entry above it is waiting; you see this in your events.',
      ],
    },
    espionage: {
      title: 'Espionage & sabotage',
      summary: (v: HelpValues) => [
        'Spies scout targets, steal resources or sabotage combat ships.',
        'Success depends on your espionage attack against the target’s espionage defense. If a mission fails, the target learns who sent it.',
      ],
      facts: (v: HelpValues) => [
        ['Espionage actions per tick', v.spyActions],
        ['Flight time', `${v.spyTravel} ticks each way`],
        ['Your flight time now', v.mySpy && `${v.mySpy} ticks`],
        ['Success chance', `${v.spyMin} to ${v.spyMax}`],
        ['Report level (attack ÷ defense)', `extended from ${v.reconExtended}, full from ${v.reconFull}`],
      ],
      body: (v: HelpValues) => [
        "Recon shows the target's quadrants, facilities and resources, and with enough superiority also its ships and research. Theft steals part of its credits and titanium. Sabotage destroys combat ships.",
        "The success chance depends on your spy attack against the target's spy defense. Theft and sabotage are harder than recon. On failure you lose more spies, and the target learns who it was and how many spies of each type were sent and killed. Successful theft and sabotage stay anonymous and successful recon goes unnoticed – unless the target's trace analysis research identifies the sender.",
        `You get ${v.spyActions} spy action(s) per tick, some races one more; each mission uses one. Unused actions are lost unless the operations reserve research makes room: ${v.reserveActions} stored actions per level, and failed enemy spies lose ${v.reserveLosses} more per level. Rapid deployment adds ${v.rapidActions} actions per tick and level; fractions add up to whole actions. For each mission you choose how many of your spy ships with spy attack go along, several types together; their spy attack adds up and losses hit the types proportionally.`,
        `How much a recon report contains depends on the ratio of your spy attack to the target's spy defense: below ${v.reconExtended} only quadrants, facilities and resources (basic), from ${v.reconExtended} also the ships at home (extended), from ${v.reconFull} the research as well (full). More spies, cloaking fields and intelligence centers therefore also give you more detailed reports.`,
        'The AI, too, only knows your empire from its recon reports, its combat reports and your public score. Strong spy defense therefore also protects you from targeted attacks: whoever cannot scout you has to guess your strength. If an AI attack on you fails, it remembers for a while that you were at least that strong.',
        `Spies take ${v.spyTravel} ticks to reach the target. The mission is carried out on arrival, and that is when you get the report and the loot of a theft. The survivors take as long to return. While they are away, they do not count towards your espionage defense. Your missions are listed under fleet movements; the target only notices the spies when they arrive.`,
      ],
    },
    combat: {
      title: 'Attack & combat',
      summary: (v: HelpValues) => [
        'Your fleet flies to the target and fights its combat ships at home. The stronger side wins.',
        'A victory conquers quadrants. The combat calculator predicts the outcome beforehand.',
      ],
      facts: (v: HelpValues) => [
        ['Flight time', `${v.travelTicks} ticks each way`],
        ['Your flight time now', v.myFleet && `${v.myFleet} ticks`],
        ['Conquest', `${v.conquestRate} of the target’s quadrants`],
        ['At most', `${v.conquestCap} of your quadrants`],
        ['Minimum empire size', `${v.minQuadrants} quadrants`],
        ['Randomness', `±${v.combatVariance}`],
      ],
      body: (v: HelpValues) => [
        `An attack fleet takes ${v.travelTicks} ticks to reach its target and as long to return. Some races fly faster, and hyperdrive shortens this further.`,
        'While a fleet is still on its way out, you can recall it under fleet movements. It turns back without a battle and takes as long to return as it has already been flying (at least 1 tick). The revenge right and the attack cooldown on the target stay used; the target does not notice the attack. Spies can be recalled the same way.',
        `On arrival your fleet fights the combat ships in the target's home sector. Quadrants do not defend themselves; only the research Planetary Bulwarks adds +${v.bulwarkPerLevel} defense per quadrant and level. Both sides vary slightly at random.`,
        'The combat report breaks down your own power (ships, planetary bulwarks, each bonus and chance) and shows your loss rate. As the attacker you learn the target’s defense only as a rough estimate, such as “slightly weaker” – exact values come from a recon report. As the defender you see the attack power with ships, combined bonuses and chance.',
        'The combat calculator (#calculator) predicts an attack: take the opponent from a recon report – from the list, via “Copy report” or as selected report text – or enter race, quadrants, ships, research and facilities yourself. It shows the defense power, your chance to win, the expected losses and how many ships are missing for a certain victory. “Minimum fleet” plans only as many ships from home as that needs, smaller ones first. Your own bonuses are included automatically. With a target chosen, “Use in attack form” takes the fleet into the attack.',
        `A victory conquers ${v.conquestRate} of the target's quadrants, but at most ${v.conquestCap} of your own quadrants. No empire drops below ${v.minQuadrants} quadrants. Both sides lose ships, the loser more. Races with recycling then receive credits from the wreckage. The research Invasion Doctrine raises conquest by ${v.invasionPerLevel} per level; Salvage Teams recover ${v.salvagePerLevel} per level of the titanium of your destroyed combat ships.`,
      ],
    },
    protection: {
      title: 'Protection rules',
      summary: (v: HelpValues) => [
        'New empires are protected for a while, and you can only attack empires within your size corridor.',
        'Empires that lost often recently or are much smaller than the attacker lose less in further attacks.',
      ],
      facts: (v: HelpValues) => [
        ['Newbie protection', `${v.newbieTicks} ticks`],
        ['Size corridor', v.corridorMax ? `${v.corridorMin} to ${v.corridorMax} of your quadrants` : `from ${v.corridorMin} of your quadrants`],
        ['Cooldown per target', `${v.cooldown} ticks`],
        ['Right of revenge', `${v.revengeTicks} ticks`],
        ['Attack status yellow / red', `${v.siegeYellow} / ${v.siegeRed} of the losses`],
        ['Against an attacker twice your size', `${v.sizeDouble} of the losses`],
      ],
      body: (v: HelpValues) => [
        `Newbie protection: for the first ${v.newbieTicks} ticks nobody can attack or spy on you. You cannot attack anyone during that time either. You can end the protection early in the galaxy; this cannot be undone.`,
        v.corridorMax
          ? `Size corridor: you can only attack or spy on empires with ${v.corridorMin} to ${v.corridorMax} of your quadrants. Score, facilities and ships do not count for it.`
          : `Size corridor: you can attack or spy on empires with at least ${v.corridorMin} of your quadrants. There is no upper limit. Score, facilities and ships do not count for it; the galaxy and the ranking show the quadrant count of every empire.`,
        `You can attack the same target again only ${v.cooldown} ticks after your last attack on it.`,
        `Right of revenge: if you are attacked, you may attack and spy on the attacker for ${v.revengeTicks} ticks even outside the size corridor (that is, even if they are too small). Your first counter-attack uses up the right; newbie protection and the cooldown still apply.`,
        `Siege status: counts how often an empire lost a defense in the last ${v.siegeWindow} ticks. White: never, full losses. Yellow: once, in a further lost battle it loses only ${v.siegeYellow} of the usual quadrants and ships. Red: more than once, only ${v.siegeRed}. Repelled attacks do not count. The galaxy shows the status of every empire.`,
        `Size protection: if an empire with more quadrants attacks, the defender loses fewer quadrants and ships – the fewer, the bigger the gap. Against an attacker twice its size it loses only ${v.sizeDouble} of the usual losses. Size protection comes on top of the siege status; the combat report and the combat calculator show it.`,
      ],
    },
    formulas: {
      title: 'Formulas & durations',
      summary: (v: HelpValues) => [
        'The exact formulas for points, combat and espionage.',
        'In a game you also see how long your orders currently take.',
      ],
      facts: (v: HelpValues) => [
        ['Facility', v.myBuild && `${v.myBuild} ticks`],
        ['Quadrant purchase', v.myAnnex && `${v.myAnnex} ticks`],
        ['Ships', v.myShips && `${v.myShips} ticks`],
        ['Research (tier 1 / 2 / 3)', v.myResearch1 && `${v.myResearch1} / ${v.myResearch2} / ${v.myResearch3} ticks`],
        ['Attack fleet', v.myFleet && `${v.myFleet} ticks each way`],
        ['Spies', v.mySpy && `${v.mySpy} ticks each way`],
        ['Points per quadrant', v.scoreQuadrant],
        ['Points per facility', v.scoreBuilding],
      ],
      body: (v: HelpValues) => [
        ...(v.myBuild === '' ? [] : [`Your durations right now (race, research and buildings included): facility ${v.myBuild} ticks, quadrant purchase ${v.myAnnex} ticks, ships ${v.myShips} ticks, research ${v.myResearch1} / ${v.myResearch2} / ${v.myResearch3} ticks per level (tier 1 / 2 / 3), attack fleet ${v.myFleet} ticks each way, spies ${v.mySpy} ticks each way. Online, a tick lasts as long as the server sets; the forms show the expected time of day.`]),
        `Points: quadrants × ${v.scoreQuadrant} + facilities × ${v.scoreBuilding} + (attack + defense + spy attack + spy defense of all ships, including those under way) × ${v.scoreShipPoint} + base cost of all researched levels (without race discount) / ${v.scoreResearch}. The ranking is based on them (size protection and the attack corridor count quadrants).`,
        `Attack power: sum of the attack of the ships sent × (1 + weapon technology) × (1 + scout stations). Defense power: (quadrants × ${v.bulwarkPerLevel} × planetary bulwarks + sum of the defense of all combat ships at home) × (1 + defense belt) × (1 + scout stations). Each side varies randomly by up to ±${v.combatVariance}. The higher power wins.`,
        `Losses: the winner loses ${v.winnerLoss} × (loser's power / own power) of its combat ships – the clearer the victory, the fewer. The loser loses ${v.loserLoss} × power ratio, at most ${v.loserMax} (ratio up to ${v.loserCap}). Race, reinforced shields and the opponent's bonus on enemy losses apply on top; for the defender also attack status, size protection and underground hangars. Fractions are decided by chance: if a side loses 2.4 ships of a type on paper, it loses 2, and a third with a 40 % chance. So even a single ship is only lost with the loss rate as its probability. The combat calculator shows the rounded expected value.`,
        `Size protection: if the attacker has more quadrants, the defender loses only (defender quadrants / attacker quadrants)^${v.sizeExponent} of the usual ships and quadrants. Conquest: (${v.conquestRate} + ${v.invasionPerLevel} × invasion doctrine) × (1 + race) of the target's quadrants, at most ${v.conquestCap} of your own.`,
        `Espionage: success chance = spy attack / (spy attack + spy defense), between ${v.spyMin} and ${v.spyMax}. Spy attack = sum of the ships sent × (1 + cloaking fields) × (1 + intelligence centers) × mission factor (recon 1, theft ${v.missionTheft}, sabotage ${v.missionSabotage}). Spy defense = spy defense of all ships at home × (1 + defense grid) × (1 + intelligence centers). Report level: spy attack / spy defense from ${v.reconExtended} extended, from ${v.reconFull} full. Losses: ${v.spyLossFail} of the spies on failure, ${v.spyLossSuccess} on success, changed by race and research.`,
        'The success chance of espionage is not a chance to win a battle. The combat calculator (#calculator) predicts whether an attack succeeds. The shipyard shows the effective values of your ships; hover over or tap a value to see where it comes from.',
      ],
    },
    quests: {
      title: 'Missions & tutorial',
      summary: (v: HelpValues) => [
        `The first ${v.tutorialCount} missions guide you through the game as a tutorial; more missions with rewards follow.`,
        'Completed missions are rewarded automatically at the end of the tick.',
      ],
      facts: (v: HelpValues) => [
        ['Missions in total', v.missionCount],
        ['Of which tutorial', v.tutorialCount],
      ],
      body: (v: HelpValues) => [
        `The command center shows your open missions. The first ${v.tutorialCount} of ${v.missionCount} missions guide you through the game as a tutorial, one after another.`,
        'After that, several missions can be open at once. Each appears as soon as its requirements are met – another completed mission, sometimes a research level. Once it has appeared, it stays until you complete it.',
        'A completed mission is rewarded automatically at the end of the tick. "Go there" opens the matching view.',
      ],
    },
    market: {
      title: 'Market',
      summary: (v: HelpValues) => [
        'At the market you trade titanium and nexium for credits with other empires – instantly at the best offer or with an offer of your own.',
        'In an emergency the system also buys and sells, but at worse prices.',
      ],
      facts: (v: HelpValues) => [
        ['Fee for accepting', v.marketFee],
        ['Allowed prices', `${v.marketBand} around the average price`],
        ['Open offers', `at most ${v.marketMaxOrders}`],
        ['Minimum amount', `${v.marketMinOrder} titanium or ${v.nexiumMinOrder} nexium`],
        ['Offer lifetime', `${v.marketLifetime} ticks`],
      ],
      body: (v: HelpValues) => [
        'At the market, empires trade titanium for credits with each other, including the AI. To buy or sell, you place an offer at your own price or accept a waiting offer. Nexium has its own market with the same rules; choose the good at the top.',
        'In the form you choose buy or sell, the amount and your maximum or minimum price. You trade at once with the cheapest sellers or the highest bidders, always at the price of their offer. Whatever is left can become your own offer. "Take" in the offer list fills the form with the price and amount of a row.',
        `Whoever accepts a waiting offer pays a ${v.marketFee} fee on the credit amount; placing offers is free. The goods of an offer are reserved right away: titanium when selling, credits when buying. When you withdraw an offer or it expires, you get the rest back.`,
        `Prices are only allowed within ${v.marketBand} of the average price. It is the average of all trades in the last ${v.marketReference} ticks, weighted by amount; before the first trade it is ${v.marketBase} credits per titanium.`,
        `You can have at most ${v.marketMaxOrders} offers at a time, each for at least ${v.marketMinOrder} titanium. An offer expires after ${v.marketLifetime} ticks. The list shows no names, only how many sellers or buyers there are at a price.`,
        `For emergencies, the system trades too: it buys titanium from you at any time at the lowest allowed price and sells it at the highest (${v.marketBand} around the average price), right away and without a fee. This does not count towards the average price. Offers from other empires are almost always better.`,
      ],
    },
    faq: {
      title: 'FAQ',
      summary: () => ['Answers to questions players often ask. Each answer leads to the matching topic with all details.'],
      facts: () => [],
      body: () => [],
    },
    glossary: {
      title: 'Glossary',
      summary: () => ['Game terms explained briefly, in alphabetical order. Each term leads to the topic with all details.'],
      facts: () => [],
      body: () => [],
    },
    online: {
      title: 'Online games & late joiners',
      summary: (v: HelpValues) => [
        'Online, everyone plays in the same galaxy. Ticks keep running on the server even while you are not connected.',
        'Late joiners get quadrants, capital and longer newbie protection to catch up.',
      ],
      facts: (v: HelpValues) => [
        ['Quadrants for late joiners', `up to ${v.lateShare} of the average`],
        ['Extra newbie protection', `${v.lateProtectionShare} of the game time, at most ${v.lateMaxProtection} ticks`],
      ],
      body: (v: HelpValues) => [
        'Online, everyone plays in the same galaxy. Ticks keep running on the server while you are disconnected. Your saved access brings you back to your empire.',
        'In the “Chat” tab you write to every player in the game, in your own rooms or privately. Commands start with “/”: /create and /join open a room (anyone who knows the name can join; its tab appears only after joining), /msg sends a direct message, /help lists all commands. Clicking a name offers direct message, block and report. You no longer see blocked empires anywhere, and they cannot message you directly. Reports go to the game masters with the latest visible messages.',
        `Joining a running game gives you a head start: quadrants up to ${v.lateShare} of the average empire, capital to build on them, and longer newbie protection: ${v.lateProtectionShare} of the elapsed game time on top, at most ${v.lateMaxProtection} ticks.`,
      ],
    },
  },
};

export const gameplay: Messages['gameplay'] = {
  title: 'How to play',
  link: 'How to play',
  helpLink: 'How to play, with pictures',
  helpIntro: 'A tour of every view with screenshots:',
  backToGame: 'Back to the game',
  backToStart: 'Back to the start',
};
