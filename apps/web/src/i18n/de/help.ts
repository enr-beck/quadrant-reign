/** Hilfe und Spielanleitung. Teil der deutschen Texte, zusammengesetzt in ../de.ts. */

type N = string;

/** Geschütztes Leerzeichen zwischen Zahl und „%“ in festen Texten */
const NBSP = String.fromCharCode(160);

/** Zahlenwerte für die Hilfe, bereits formatiert (kommen aus den Konstanten in game-core). */
export interface HelpValues {
  startQuadrants: N; startCredits: N; startTitanium: N;
  spaceportCredits: N; mineTitanium: N; dockCapacity: N; capacityPerQuadrant: N;
  scoutPerPercent: N; scoutMax: N; hallPerPercent: N; hallMax: N;
  nanitePerPercent: N; naniteMax: N; nanitePercentPerTick: N; naniteTicksMax: N;
  bunkerCredits: N; bunkerTitanium: N; hangarShips: N; intelPerPercent: N; intelMax: N; reconExtended: N; reconFull: N;
  annexBase: N; annexPerQuadrant: N; annexTicks: N; logisticsPerLevel: N; minTicks: N; pioneerPerLevel: N; pioneerHalf: N; buildTicks: N;
  tier3Slots: N; masterNexium: N; masterGrowth: N; masterTicks: N; tier1Cost: N; tier1Ticks: N; tier2Cost: N; tier2Ticks: N; tier3Cost: N; tier3Ticks: N; researchGrowth: N;
  travelTicks: N; conquestRate: N; conquestCap: N; minQuadrants: N; dismissRefund: N; overCapacityDecay: N;
  bulwarkPerLevel: N; salvagePerLevel: N; carrierPerLevel: N; invasionPerLevel: N;
  spyActions: N; rapidActions: N; reserveActions: N; reserveLosses: N; newbieTicks: N; corridorMin: N; /** leer = nach oben offen */ corridorMax: N; cooldown: N; revengeTicks: N; siegeWindow: N; siegeYellow: N; siegeRed: N; sizeDouble: N; spyTravel: N;
  lateShare: N; lateProtectionShare: N; lateMaxProtection: N;
  tutorialCount: N; missionCount: N;
  marketBase: N; marketFee: N; marketBand: N; marketMaxOrders: N; marketMinOrder: N; marketLifetime: N; marketReference: N; marketRefMin: N; marketRefMax: N; marketRefChange: N; marketSystemTitanium: N; marketSystemNexium: N;
  queueMax: N;
  allianceMax: N; allianceExitProtection: N; allianceRejoin: N; allianceFounderInactive: N;
  refineryCost: N; refineryTitanium: N; refineryCredits: N; refineryNexium: N; nexiumRequiresLevel: N; nexiumRequiresEconomyLevel: N; nexiumSynthesisPerLevel: N;
  researchNexiumFrom: N; researchNexiumPerLevel: N; bunkerNexium: N; theftNexium: N; nexiumMarketBase: N; nexiumMinOrder: N;
  specialCredits: N; specialTitanium: N; specialNexium: N; specialTicks: N; specialCapacity: N; specialPerQuadrants: N; specialRequiresLevel: N;
  /** Phase 146 */
  upgradeTicks: N; densify2: N; densify3: N; dock2: N; dock3: N; upgradeNexium2: N; upgradeNexium3: N; dockNexium2: N; dockNexium3: N;
  myBuild: N; myAnnex: N; myShips: N; myResearch1: N; myResearch2: N; myResearch3: N; myFleet: N; mySpy: N;
  scoreQuadrant: N; scoreBuilding: N; scoreShipPoint: N; scoreResearch: N;
  combatVariance: N; winnerLoss: N; loserLoss: N; loserCap: N; loserMax: N; sizeExponent: N;
  spyMin: N; spyMax: N; missionTheft: N; missionSabotage: N; spyLossFail: N; spyLossSuccess: N; spyLossMin: N;
}

export const help = {
  searchLabel: 'Hilfe durchsuchen',
  searchPlaceholder: 'Suchbegriff, z. B. Spionage',
  contents: 'Themen',
  noResults: (q: string) => `Nichts gefunden für „${q}“.`,
  results: (n: N) => `${n} Thema/Themen gefunden`,
  groups: { start: 'Einstieg', build: 'Aufbau', military: 'Flotte & Krieg', more: 'Handel & Mehr' },
  previous: (title: string) => `← ${title}`,
  next: (title: string) => `${title} →`,
  topicNav: 'Vorheriges und nächstes Thema',
  raceSelect: 'Rasse wählen',
  openTopic: (title: string) => `Hilfe: ${title}`,
  summary: 'Kurz gesagt',
  facts: 'Wichtige Werte',
  details: 'Alle Details',
  seeAlso: 'Siehe auch',
  /** Häufige Fragen (0.90.0): aus Spieler-Feedback; jede Antwort verweist auf ihr Thema (FAQ_TOPICS in Help.tsx) */
  faqMore: (title: string) => `Mehr dazu: ${title}`,
  faqItems: {
    attacked: {
      q: 'Woran merke ich, dass ich angegriffen wurde?',
      a: () => 'Bei einem Angriff oder einer Spionage erscheint unten ein Hinweis, auf Wunsch mit Ton. Kommst du nach einer Weile zurück, fasst „Während du weg warst“ alles zusammen, und im Hintergrund zählt der Tab-Titel neue Angriffe mit. Alle Kampf- und Spionageberichte stehen unter „Berichte“. Flotten im Anflug siehst du schon vorher, wenn ein vollständiger Aufklärungsbericht sie entdeckt: Dann warnt ein Hinweis, und das Panel „Schutz & Bedrohung“ in der Kommandozentrale zeigt sie bis zur Ankunft.',
    },
    defend: {
      q: 'Wie verteidige ich mich?',
      a: () => 'Du musst nichts auslösen: Alle Kampfschiffe in deinem Heimatsektor verteidigen automatisch mit ihrer Verteidigung. Schiffe, die gerade unterwegs sind, fehlen dabei. Gegen Spione helfen Spionageschiffe daheim. Ressourcenbunker schützen einen Teil der Vorräte, Untergrundhangars einen Teil der Schiffe.',
    },
    conquest: {
      q: 'Warum habe ich trotz klarem Sieg nur wenige Quadranten erobert?',
      a: (v: HelpValues) => `Ein Sieg erobert ${v.conquestRate} der Quadranten des Ziels, nicht mehr – egal wie deutlich er ausfällt. Weniger wird es durch den Angriffs-Status des Ziels (oft angegriffen), den Größenschutz (du hast mehr Quadranten als das Ziel), die Obergrenze von ${v.conquestCap} deiner Quadranten und die Mindestgröße von ${v.minQuadrants} Quadranten. Die Galaxie zeigt vorher in der Spalte „Bei Sieg“, wie viele es ungefähr werden.`,
    },
    noSpies: {
      q: 'Ich habe keine Spione mehr – warum wurde trotzdem eine Spionage abgewehrt?',
      a: (v: HelpValues) => `Keine Mission gelingt sicher: Selbst gegen ein Ziel ohne jede Spionageabwehr liegt die Erfolgschance bei höchstens ${v.spyMax}. Den Rest wehrt das Ziel ab, auch ganz ohne Spione.`,
    },
    theft: {
      q: 'Lohnt sich ein Ressourcenraub?',
      a: () => 'Ein Raub stiehlt einen Teil der Vorräte, die nicht im Bunker geschützt sind. Viele Imperien, vor allem die KI, geben ihre Ressourcen schnell wieder aus. Kläre das Ziel deshalb vorher auf: Der Bericht zeigt, wie viel dort lagert. Raub ist schwerer als Aufklärung und kostet bei Misserfolg mehr Spione.',
    },
    raceBonus: {
      q: 'Wozu Rassenboni, wenn jede Rasse eigene Schiffe hat?',
      a: () => 'Die Kampf- und Spionagestärke einer Rasse steckt bereits in den Werten ihrer Schiffe. Die Boni betreffen andere Dinge, etwa Produktion, Kosten, Bauzeiten, Kapazität oder Verluste. In der Werft zeigt ein Tipp auf einen Wert, woraus er sich zusammensetzt.',
    },
    fleets: {
      q: 'Wo sehe ich, welche Flotten gerade unterwegs sind?',
      a: () => 'Bei den Flottenbewegungen: in der Kommandozentrale, unter „Werft & Flotte“ und in der Galaxie, jeweils mit Ziel, Ankunft und Rückflug. Dort rufst du Flotten und Spione auf dem Hinflug auch zurück.',
    },
    dismiss: {
      q: 'Kann ich Schiffe wieder loswerden?',
      a: (v: HelpValues) => `Ja: „Entlassen“ in der Werft gibt Schiffe im Heimatsektor nach einer Rückfrage auf. Die Kapazität wird sofort frei, und du bekommst ${v.dismissRefund} des Grundpreises zurück. Schiffe unterwegs oder im Bau lassen sich nicht entlassen.`,
    },
    market: {
      q: 'Handle ich am Markt nur für mich?',
      a: () => 'Nein: Der Markt gehört zur ganzen Partie. Online handelst du mit allen Spielern und KI-Imperien, im Einzelspiel mit deinen KI-Gegnern. Brauchst du sofort Titanium oder Credits, handelt auch das System – aber zu schlechteren Preisen.',
    },
    queues: {
      q: 'In welcher Reihenfolge starten eingereihte Aufträge?',
      a: () => 'In der Reihenfolge der gemeinsamen Warteschlange (Reiter „Warteschlange“), sobald Ressourcen und Platz reichen; bezahlt wird erst beim Start. Dort wählst du auch, ob die Reihenfolge streng gilt oder jeweils der erste machbare Eintrag startet.',
    },
    lateJoin: {
      q: 'Warum hat ein neues Imperium so viele Quadranten und langen Schutz?',
      a: (v: HelpValues) => `Wer einer laufenden Partie beitritt, bekommt einen Ausgleich: Quadranten bis zu ${v.lateShare} des Durchschnitts, Kapital zum Bebauen und einen längeren Anfängerschutz. So können auch Späteinsteiger noch mithalten.`,
    },
  },
  /** Erste Schritte (0.90.0): Checkliste in der Reihenfolge von FIRST_STEPS (game-core), je Schritt ein Thema (FIRST_STEP_TOPICS in Help.tsx) */
  firstStepsLabel: 'Checkliste für den Einstieg',
  firstStepDone: 'erledigt',
  firstStepsNext: 'Danach führen dich die Tutorial-Aufträge weiter:',
  firstStepsCommand: 'Aufträge in der Kommandozentrale',
  firstStepsStart: 'Zum Startbildschirm',
  firstStepItems: {
    empire: {
      title: 'Imperium gründen',
      text: (v: HelpValues) => `Auf dem Startbildschirm wählst du Rasse, Namen und Wappen. Du beginnst mit ${v.startQuadrants} Quadranten, ${v.startCredits} Credits und ${v.startTitanium} Titanium.`,
    },
    economy: {
      title: 'Weltraumhäfen und Titanium-Minen bauen',
      text: (v: HelpValues) => `Ein Weltraumhafen bringt ${v.spaceportCredits} Credits je Tick, eine Titanium-Mine ${v.mineTitanium} Titanium. Jede Einrichtung belegt einen freien Quadranten.`,
    },
    quadrants: {
      title: 'Quadranten annektieren',
      text: (v: HelpValues) => `Neue Quadranten geben Platz für weitere Einrichtungen und je ${v.capacityPerQuadrant} Plätze Schiffskapazität. Mit den Warteschlangen planst du mehrere Aufträge im Voraus.`,
    },
    fleet: {
      title: 'Docks und Kampfschiffe bauen',
      text: (v: HelpValues) => `Jedes Dock bringt ${v.dockCapacity} Plätze Schiffskapazität. Kampfschiffe im Heimatsektor verteidigen dein Imperium automatisch.`,
    },
    research: {
      title: 'Erste Forschung starten',
      text: (v: HelpValues) => `Eine Stufe auf Ebene 1 kostet ${v.tier1Cost} Credits und dauert ${v.tier1Ticks} Ticks. Forschung verbessert dein Imperium dauerhaft.`,
    },
    protection: {
      title: 'Anfängerschutz nutzen',
      text: (v: HelpValues) => `Die ersten ${v.newbieTicks} Ticks kann dich niemand angreifen oder ausspionieren. Stelle bis dahin eine Verteidigung auf.`,
    },
  },
  /** Glossar (0.90.0): Begriffe wie in den Ansichten, je Sprache alphabetisch angezeigt, je Begriff ein Thema (GLOSSARY_TOPICS in Help.tsx) */
  glossaryLabel: 'Fachbegriffe',
  glossaryItems: {
    tick: { term: 'Tick', text: () => 'Ein Spielschritt. In jedem Tick produzieren deine Einrichtungen Rohstoffe, und Aufträge, Forschungen und Flotten kommen einen Schritt voran.' },
    quadrant: { term: 'Quadrant', text: () => 'Ein Stück Land deines Imperiums, kurz Q. Auf jedem Quadranten steht höchstens eine Einrichtung.' },
    capacity: { term: 'Schiffskapazität', text: (v: HelpValues) => `Wie viele Schiffe du haben darfst: ${v.capacityPerQuadrant} Plätze je Quadrant und ${v.dockCapacity} je Dock. Jedes Schiff belegt einen Platz, auch im Bau und unterwegs.` },
    corridor: { term: 'Größenkorridor', text: () => 'Die Spanne an Quadranten, in der ein Imperium liegen muss, damit du es angreifen oder ausspionieren kannst.' },
    sizeProtection: { term: 'Größenschutz', text: () => 'Greift ein größeres Imperium an, verliert der Verteidiger weniger Quadranten und Schiffe – umso weniger, je größer der Abstand ist.' },
    attackStatus: { term: 'Angriffs-Status', text: (v: HelpValues) => `Weiß, Gelb oder Rot: wie oft ein Imperium in den letzten ${v.siegeWindow} Ticks eine Verteidigung verloren hat. Bei Gelb und Rot verliert es bei weiteren Angriffen weniger.` },
    revenge: { term: 'Racherecht', text: (v: HelpValues) => `Nach einem Angriff darfst du den Angreifer ${v.revengeTicks} Ticks lang auch außerhalb des Größenkorridors angreifen und ausspionieren.` },
    spyAttack: { term: 'Spionageangriff', text: () => 'Die Stärke deiner Spione bei einer Mission. Er entscheidet zusammen mit der Spionageabwehr des Ziels über den Erfolg.' },
    spyDefense: { term: 'Spionageabwehr', text: () => 'Die Stärke der Spionageschiffe daheim gegen fremde Spione.' },
    power: { term: 'Kraft', text: () => 'Angriffskraft bzw. Verteidigungskraft: die Summe der Schiffswerte mit allen Boni. Im Kampf gewinnt die höhere Kraft.' },
    newbieProtection: { term: 'Anfängerschutz', text: (v: HelpValues) => `Die ersten ${v.newbieTicks} Ticks kann ein neues Imperium weder angegriffen noch ausspioniert werden und selbst nicht angreifen.` },
    lateJoiner: { term: 'Späteinsteiger', text: () => 'Wer einer laufenden Online-Partie beitritt. Als Ausgleich gibt es mehr Quadranten, Kapital und einen längeren Anfängerschutz.' },
    nexium: { term: 'Nexium', text: () => 'Seltener Rohstoff aus Raffinerien, gebraucht für hohe Forschungsstufen und Spezialschiffe.' },
    queue: { term: 'Warteschlange', text: (v: HelpValues) => `Bis zu ${v.queueMax} eingereihte Aufträge je Bereich. Sie starten der Reihe nach, sobald Ressourcen und Platz reichen.` },
    cooldown: { term: 'Wartezeit', text: (v: HelpValues) => `Dasselbe Ziel kannst du erst ${v.cooldown} Ticks nach deinem letzten Angriff wieder angreifen.` },
    spyAction: { term: 'Spionageaktion', text: (v: HelpValues) => `Jede Spionagemission verbraucht eine. Du bekommst ${v.spyActions} je Tick; nicht genutzte verfallen.` },
    reportLevel: { term: 'Berichtsstufe', text: () => 'Wie viel ein Aufklärungsbericht zeigt (Basis, erweitert, vollständig). Sie hängt von deinem Spionageangriff im Verhältnis zur Spionageabwehr des Ziels ab.' },
    specialShip: { term: 'Spezialschiff', text: () => 'Ein Schiff je Rasse mit einer besonderen Fähigkeit, freigeschaltet durch die Forschung Sonderprojekte.' },
    homeSector: { term: 'Heimatsektor', text: () => 'Wo deine Schiffe stehen, wenn sie nicht unterwegs sind. Nur Kampfschiffe im Heimatsektor verteidigen.' },
    score: { term: 'Punkte', text: () => 'Wert deines Imperiums aus Quadranten, Einrichtungen, Schiffen und Forschung. Danach richtet sich die Rangliste.' },
    alliance: { term: 'Allianz', text: (v: HelpValues) => `Bündnis von bis zu ${v.allianceMax} Spielern einer Online-Partie. Mitglieder greifen sich nicht an, spionieren sich nicht aus und teilen einen Chat-Kanal.` },
    season: { term: 'Season', text: () => 'Eine Online-Partie mit Anfang und Ende. Am Ende zählt die Rangliste als Endstand, danach beginnt eine neue Season mit neuer Galaxie.' },
  },
  /** Strategien (0.90.1): Spielstile mit Vorgehen, Schwachpunkt und Gegenmittel; passende Rassen und Thema je Strategie in STRATEGIES (Help.tsx) */
  strategiesLabel: 'Spielstile',
  strategyHow: 'So geht’s',
  strategyWeakness: 'Schwachpunkt',
  strategyRaces: 'Passt gut zu',
  strategyAnyRace: 'jeder Rasse',
  counterTitle: 'Was hilft gegen welche Strategie?',
  counterStrategy: 'Strategie',
  counterHelps: 'Was dagegen hilft',
  raceStrategies: 'Passende Strategien',
  strategyItems: {
    economy: {
      title: 'Wirtschaftsaufbau',
      idea: () => 'Erst wachsen, später kämpfen: Du steckst fast alles in Einrichtungen, Quadranten und Forschung und baust nur so viele Schiffe, wie zur Abschreckung nötig sind.',
      how: (v: HelpValues) => `Weltraumhäfen und Titanium-Minen bauen, früh Quadranten annektieren (sie kommen erst nach ${v.annexTicks} Ticks) und alle Warteschlangen gefüllt halten. Den Anfängerschutz (${v.newbieTicks} Ticks) voll ausnutzen und nicht vorzeitig beenden.`,
      weakness: () => 'Mit großem Imperium und kleiner Flotte bist du ein lohnendes Ziel, sobald der Schutz endet – größere Imperien kann jeder angreifen.',
      counter: (v: HelpValues) => `Früh angreifen, solange die Flotte klein ist; Raub trifft die vollen Lager. Wer selbst so spielt, schützt sich mit Ressourcenbunkern (je ${v.bunkerCredits} Credits und ${v.bunkerTitanium} Titanium) und Späher-Stationen.`,
    },
    rush: {
      title: 'Früher Angriff',
      idea: () => 'Land gewinnst du am schnellsten im Kampf: Du baust früh Docks und Kampfschiffe und greifst nach dem Anfängerschutz kleinere oder schlecht verteidigte Nachbarn an.',
      how: (v: HelpValues) => `Ziele vorher aufklären und im Kampfrechner prüfen. Mehrere Ziele abwechselnd angreifen: Dasselbe Ziel ist nach einem Angriff ${v.cooldown} Ticks gesperrt, und wer kürzlich verloren hat, verliert danach nur noch ${v.siegeYellow} bzw. ${v.siegeRed} der üblichen Quadranten und Schiffe.`,
      weakness: (v: HelpValues) => `Unterwegs fehlen deine Schiffe daheim in der Verteidigung, und jedes Opfer hat ${v.revengeTicks} Ticks lang ein Racherecht gegen dich. Gegen viel kleinere Ziele bremst der Größenschutz die Beute.`,
      counter: () => 'Kampfschiffe daheim behalten, Untergrundhangars und Verteidigungsforschung; nach einem Angriff das Racherecht nutzen, solange die Flotte des Angreifers noch unterwegs ist.',
    },
    spy: {
      title: 'Spionage & Raub',
      idea: () => 'Statt mit Kampfflotten schwächst du Gegner mit Spionen: Raub füllt deine Lager, Sabotage zerstört ihre Kampfschiffe ohne offene Schlacht.',
      how: (v: HelpValues) => `Viele Spionageschiffe und Forschung für Spionageangriff und mehr Spionageaktionen. Ziele erst aufklären: Lohnend sind volle Lager, denn die KI gibt ihre Vorräte schnell aus. Spione brauchen ${v.spyTravel} Ticks hin und genauso lange zurück.`,
      weakness: () => 'Gescheiterte Missionen kosten Spione und verraten dich. Solange deine Spione unterwegs sind, fehlen sie in deiner eigenen Spionageabwehr, und gegen Angriffe helfen sie nicht.',
      counter: () => 'Spionageschiffe daheim und Forschung für Spionageabwehr; Ressourcenbunker schützen einen Teil der Vorräte, und wer Rohstoffe gleich verbaut, bietet wenig Beute.',
    },
    mass: {
      title: 'Masse statt Klasse',
      idea: () => 'Viele billige Schiffe statt weniger teurer: Die schiere Zahl gleicht schwächere Einzelwerte aus.',
      how: (v: HelpValues) => `Docks und Kapazitätsforschung für Platz, Konstruktionshallen für bis zu −${v.hallMax} Schiffskosten. Die Schiffskapazität ist die Grenze – plane sie vor jedem großen Bauauftrag ein.`,
      weakness: (v: HelpValues) => `Verlierst du Docks oder Quadranten, liegt die Flotte über der Kapazität, und jeden Tick gehen ${v.overCapacityDecay} des Überschusses verloren. Gegen Rassen mit hohen gegnerischen Kampfverlusten ist Masse teuer.`,
      counter: () => 'Quadranten erobern, damit die Kapazität sinkt und die Flotte darüber fällt; Rassen mit hohen gegnerischen Kampfverlusten.',
    },
    defense: {
      title: 'Verteidigung',
      idea: () => 'Du machst dein Imperium so teuer zum Angreifen, dass sich niemand traut, und wächst dabei ruhig weiter.',
      how: (v: HelpValues) => `Kampfschiffe daheim lassen, Späher-Stationen (bis +${v.scoutMax} Angriff und Verteidigung), Untergrundhangars (je ${v.hangarShips} Kampfschiffe weniger Verlust) und Forschung für Verteidigung und Kampfverluste. Abgewehrte Angriffe kosten den Angreifer Schiffe.`,
      weakness: () => 'Verteidigung allein erobert kein Land; wer nur abwartet, fällt in der Rangliste zurück, und Spionage geht an Kampfschiffen vorbei.',
      counter: () => 'Raub und Sabotage statt offener Angriffe; oder schneller wachsen und den Verteidiger einfach hinter sich lassen.',
    },
    trade: {
      title: 'Handel',
      idea: () => 'Du spezialisierst dich auf einen Rohstoff und tauschst den Rest am Markt – so nutzt du jeden Quadranten für das, was er am besten kann.',
      how: (v: HelpValues) => `Eigene Angebote statt sofortiger Käufe: Wer ein wartendes Angebot annimmt, zahlt ${v.marketFee} Gebühr, und die Preise dürfen nur ${v.marketBand} um den Durchschnitt schwanken. Den Systemhandel nur im Notfall, er tauscht zum schlechtesten erlaubten Preis. Später ist Nexium eine gute Handelsware.`,
      weakness: () => 'Du bist auf andere angewiesen: Fehlen Käufer oder Verkäufer, bleibt dir nur der teure Systemhandel. Volle Lager locken Diebe.',
      counter: () => 'Kaum direkt zu kontern; Raub trifft Händler mit vollen Lagern am härtesten.',
    },
    tech: {
      title: 'Technologie',
      idea: () => 'Forschung zahlt sich spät aus, dann aber stark: Du forschst früh und viel und setzt am Ende auf Nexium und das Spezialschiff deiner Rasse.',
      how: (v: HelpValues) => `Ab Tiefenbohrer Stufe ${v.nexiumRequiresLevel} und Wirtschaftsentwicklung Stufe ${v.nexiumRequiresEconomyLevel} schaltet Nexium-Synthese Raffinerien frei (je ${v.refineryCost} Credits), Sonderprojekte dann das Spezialschiff. Jede Raffinerie belegt einen Quadranten – wäge sie gegen Häfen und Minen ab.`,
      weakness: () => 'Lange Zeit wenig Flotte; Forschung ist teuer, und wer früh angegriffen wird, verliert Quadranten, bevor sich die Forschung lohnt.',
      counter: () => 'Früh unter Druck setzen, bevor die Forschung wirkt; Raub nimmt die Rohstoffe für teure Forschungsstufen.',
    },
  },
  topics: {
    firstSteps: {
      title: 'Erste Schritte',
      summary: () => ['Die wichtigsten Schritte für den Anfang, der Reihe nach. Jeder Schritt führt zum passenden Thema; im Spiel siehst du, was schon erledigt ist.'],
      facts: () => [],
      body: () => [],
    },
    basics: {
      title: 'Grundlagen',
      summary: (v: HelpValues) => [
        'Das Spiel läuft in Ticks: In jedem Tick produzieren deine Einrichtungen Rohstoffe, und Bauaufträge, Forschungen und Flotten kommen einen Schritt voran.',
        'Baue dein Imperium aus Quadranten, Einrichtungen, Schiffen und Forschung aus und steige in der Rangliste auf.',
      ],
      facts: (v: HelpValues): [string, string][] => [
        ['Start-Quadranten', v.startQuadrants],
        ['Start-Credits', v.startCredits],
        ['Start-Titanium', v.startTitanium],
        ['Anfängerschutz', `${v.newbieTicks} Ticks`],
      ],
      body: (v: HelpValues) => [
        `Das Spiel läuft in Ticks. In jedem Tick produzieren deine Einrichtungen Credits und Titanium, und laufende Bauvorhaben, Forschungen und Flotten kommen einen Schritt voran.`,
        `Du startest mit ${v.startQuadrants} Quadranten, ${v.startCredits} Credits und ${v.startTitanium} Titanium. Ziel ist, dein Imperium auszubauen und in der Rangliste aufzusteigen.`,
        'Beim Start gestaltest du das Wappen deines Imperiums aus Form, Muster, Symbol und drei Farben – oder würfelst eins. Es steht in Rangliste, Galaxie, Berichten und Chat neben deinem Namen und gilt für die ganze Partie; ändern lässt es sich danach nicht, damit dich andere immer wiedererkennen.',
        'Im Einzelspiel löst du Ticks mit „Nächster Tick“ aus oder schaltest den Auto-Tick ein. Online laufen die Ticks auf dem Server. Auf dem Smartphone zeigt der Knopf oben statt der Beschriftung den aktuellen Tick.',
      ],
    },
    interface: {
      title: 'Bedienung & Einstellungen',
      summary: () => [
        'Jeder Reiter und jedes Hilfe-Thema hat eine eigene Adresse, die Zurück-Taste des Browsers funktioniert wie gewohnt.',
        'Hinweise, Töne, Sprache, Farbschema und Grafiken stellst du im Menü unter „Einstellungen“ ein.',
        'Die Kommandozentrale ordnest du selbst an: Panels ein- und ausblenden, verschieben, verbreitern und einzeln einstellen.',
      ],
      facts: (): [string, string][] => [],
      body: () => [
        'Jeder Reiter hat eine eigene Adresse, z. B. #market für den Markt oder #help/combat für ein Hilfe-Thema. Auch einzelne Berichte (#reports/…) und Versionen der Neuigkeiten (#news/…) haben eine. Lesezeichen und Links führen direkt dorthin, die Zurück-Taste des Browsers wechselt zum vorigen Reiter.',
        'Kommst du nach einigen Ticks zurück, fasst „Während du weg warst“ über dem Reiter zusammen, was passiert ist: Angriffe, Spionage, fertige Aufträge, Platz und Punkte – mit Links zu den Berichten. Läuft das Spiel in einem Tab im Hintergrund, zeigt der Tab-Titel die Zahl neuer Angriffe und Spionagefälle, z. B. „(2) Quadrant Reign“.',
        'Die Kommandozentrale ist deine Startansicht; ein Klick auf „QUADRANT REIGN“ oben links (am Desktop) führt immer dorthin. Unter „Anordnen“ blendest du Panels ein oder aus (etwa Leerlauf, Schutz & Bedrohung, Prognose, Rangliste, Markt und Notizen), änderst ihre Reihenfolge und auf breiten Bildschirmen ihre Breite von 1 bis 3 Spalten und ihre Höhe von 1 bis 3 Zeilen. Das Zahnrad im Kopf eines Panels öffnet seine Einstellungen, ein Klick auf die Überschrift klappt es ein. Anordnung, Einstellungen und Notizen gehören zu deinem Imperium und sind auf jedem Gerät gleich; nur du siehst sie. In den Notizen werden Zeilen mit „- [ ]“ zu einer Checkliste zum Abhaken.',
        'Bei wichtigen Ereignissen – Angriff, Kampfbericht, Spionage, Auftrag, Markt, Direktnachricht, Reaktion im Chat – erscheint unten ein kurzer Hinweis. Im Menü unter „Einstellungen“ legst du je Ereignis fest, ob Text, Ton oder eine Benachrichtigung des Systems kommt, und stellst die Lautstärke ein.',
        'Mit Konto bekommst du im Onlinespiel auf Wunsch auch Push-Meldungen, wenn das Spiel geschlossen ist: Unter „Einstellungen“ schaltest du Push auf diesem Gerät ein und wählst in der Spalte „Push“ die Ereignisse (vorgegeben sind Angriffe, eigene Kämpfe und Direktnachrichten). Sie kommen aus jeder Welt, in der du ein Imperium hast, und nur, solange du nicht verbunden bist. Auf iPhone und iPad geht das nur in der installierten App.',
        'Du kannst das Spiel als App installieren: im Browser-Menü über „App installieren“ bzw. auf dem iPhone über „Teilen → Zum Home-Bildschirm“. Einmal geladen, läuft das Einzelspiel dann auch ohne Internet; Online-Partien brauchen weiterhin eine Verbindung.',
        'Mit „Feedback“ oben in der Leiste schickst du Fehler, Ideen oder Balancing-Hinweise direkt an die Entwickler – auch aus dem Einzelspiel. Mitgeschickt werden nur Version, Spielmodus, Sprache, Tick, Rasse, Reiter und Bildschirmbreite; der Dialog zeigt sie vorher an.',
        'Neben vielen Überschriften steht ein „?“: Es öffnet direkt das passende Thema dieser Hilfe. Die Suche oben findet Begriffe in allen Themen.',
        'Im Menü wählst du außerdem Sprache und Farbschema und ob Zusatzgrafiken für Gebäude und Schiffe erscheinen; automatisch zeigt das Spiel sie nur auf großen Bildschirmen. Das Muster deiner Rasse im Hintergrund schaltest du unter Einstellungen → Darstellung einzeln ab; „Stil deiner Rasse“ gibt dort Menü, Panels und Knöpfen in zwei Stufen das Aussehen deiner Rasse oder schaltet es aus. Auch die saisonalen Effekte wie Schnee und Festtagsschmuck schaltest du dort ab. Dort stellst du auch die Darstellungsgröße ein: Sie macht Schrift, Abstände und Bedienelemente der ganzen Oberfläche kleiner oder größer. Ebenfalls dort hebt „Kontrast“ in jedem Theme Schrift und auf Wunsch Rahmen stärker hervor. Mit Tastatur öffnen die Ziffern 1 bis 9 und 0 die ersten zehn Reiter; abschalten kannst du das unter Einstellungen → Spiel. Dort stellst du auch den Chat ein: Allianz-Kürzel, Uhrzeit und Schriftgröße.',
        'Die Einstellungen sind in „Darstellung“, „Benachrichtigungen“, „Spiel“ und „App“ aufgeteilt; jeder Bereich hat eine eigene Adresse, z. B. #settings/notifications.',
        'Im Reiter „Erfolge“ sammelst du Abzeichen für besondere Leistungen, die meisten in Bronze, Silber, Gold und Platin. Online bleiben sie für immer an deinem Konto, über alle Welten und Seasons; im Einzelspiel merkt sie sich dein Browser. Einen Vorteil im Spiel bringen sie nicht.',
        'Datenschutzerklärung und Impressum findest du unten auf dem Startbildschirm und unter jeder Ansicht im Spiel. Dort steht, welche Daten das Spiel speichert, wofür und wie lange. Daneben steht die Version des Spiels, die du gerade nutzt. Unter „Lizenzen“ stehen die freien Bibliotheken, die im Spiel stecken.',
      ],
    },
    races: {
      title: 'Rassen & ihre Schiffe',
      summary: () => [
        'Die Rasse wählst du beim Start, sie gilt für die ganze Partie. Jede Rasse hat feste Boni, eigene Kampf- und Spionageschiffe und ein Spezialschiff.',
        'Unten wählst du eine Rasse aus und siehst ihre Boni und alle Schiffswerte.',
      ],
      facts: (): [string, string][] => [],
      body: () => [
        'Die Rasse wählst du beim Start, sie gilt für die ganze Partie. Jede Rasse hat feste Boni, vier eigene Kampfschiffe und ein oder zwei Spionageschiffe. Schiffe anderer Rassen kannst du nicht bauen.',
        'Angriff und Verteidigung einer Rasse stecken in den Werten ihrer Schiffe. Mit geringeren Kampfverlusten verlierst du in jedem Kampf weniger eigene Schiffe, mit mehr eroberten Quadranten gewinnst du bei einem erfolgreichen Angriff mehr Land. Höhere gegnerische Kampfverluste kosten deinen Gegner in jedem Kampf mehr Schiffe. Mit Recycling bekommst du nach jedem Kampf einen Anteil am Wert aller zerstörten Schiffe – eigener und fremder – als Credits, auch als Verteidiger.',
        'Spionageangriff und Spionageabwehr stecken in den Werten der Spionageschiffe. Geringere Spionageverluste kosten dich weniger Spione je Mission, und eine zusätzliche Spionageaktion erlaubt eine Mission mehr je Tick. Mehr Beute beim Diebstahl erhöht, was ein Raub erbeutet, auch über die Obergrenze je Spion hinaus. Höhere Verluste fremder Spione machen gescheiterte Missionen gegen dich teurer.',
        'Kostenboni senken den Preis von Schiffen und neuen Quadranten, zusätzlich zum Rabatt der Konstruktionshallen. Die Credits-Produktion gilt für alle Weltraumhäfen, die Schiffskapazität für deine gesamte Kapazität.',
        'Die Titanium-Produktion gilt für alle Titanium-Minen und kommt zum Bonus der Tiefenbohrer hinzu. Günstigere Einrichtungskosten senken den Preis jeder Einrichtung. Geringere Forschungskosten und kürzere Forschungsdauer gelten für jede Stufe jeder Forschung.',
        'Als „geplant“ markierte Boni gibt es noch nicht im Spiel; sie kommen mit einer späteren Version.',
        'Boni in Ticks gelten fest: −5 Ticks Bauzeit Einrichtungen und Quadranten verkürzt jeden Bauauftrag und jeden Quadrantenkauf um 5 Ticks, die Bauzeit Schiffe jeden Schiffsauftrag, die Flugzeit jeden Hin- und Rückflug. Mindestens 1 Tick bleibt immer.',
        'Die Tabellen zeigen die Werte mit Rassenbonus, in Klammern den Grundwert, wenn er abweicht (Kosten und Bauzeit). Forschung, Späher-Stationen und Konstruktionshallen kommen im Spiel noch hinzu. Bei Spionageschiffen stehen unter Angriff und Verteidigung ihr Spionageangriff und ihre Spionageabwehr. Auf Missionen gehen alle Spionageschiffe mit Spionageangriff, auch mehrere Typen zusammen; alle Spionageschiffe stärken deine Spionageabwehr.',
      ],
    },
    strategies: {
      title: 'Strategien',
      summary: () => [
        'Es gibt keinen einzig richtigen Weg: Hier findest du typische Spielstile mit Vorgehen, Schwachpunkt und passenden Rassen.',
        'Die meisten erfolgreichen Imperien mischen sie – etwa erst Wirtschaftsaufbau, dann Angriff. Die Tabelle unten zeigt, was gegen welche Strategie hilft.',
      ],
      facts: (): [string, string][] => [],
      body: (v: HelpValues) => [
        `Verteidigung: Nur Kampfschiffe in deinem Heimatsektor verteidigen. Schicke deshalb nie die ganze Flotte los, wenn Angreifer in der Nähe sind. Ressourcenbunker und Untergrundhangars sichern einen Sockel ab, auch wenn ein Kampf verloren geht.`,
        v.corridorMax
          ? `Größenkorridor: Du kannst Imperien mit ${v.corridorMin} bis ${v.corridorMax} deiner Quadranten angreifen. Wer wächst, bekommt andere Nachbarn – Wachstum braucht eine Flotte, die mitwächst.`
          : `Größenkorridor: Du kannst jedes Imperium mit mindestens ${v.corridorMin} deiner Quadranten angreifen, nach oben gibt es keine Grenze. Wer schnell wächst, wird also für mehr Imperien angreifbar – Wachstum braucht eine Flotte, die mitwächst.`,
        `Racherecht: Nach einem Angriff darfst du den Angreifer ${v.revengeTicks} Ticks lang angreifen und ausspionieren, auch wenn er zu klein für deinen Korridor ist. Kläre ihn auf: Ist seine Flotte noch unterwegs, ist er daheim verwundbar.`,
        `Vor jedem Angriff den Kampfrechner nutzen: Er zeigt Siegchance, Verluste und Größenschutz. Gegen ein viel kleineres oder kürzlich besiegtes Ziel erobert ein Sieg weniger Land.`,
        `Kapazität im Blick behalten: Liegt deine Flotte über der Kapazität, gehen jeden Tick ${v.overCapacityDecay} des Überschusses verloren. Ausmustern daheim erstattet ${v.dismissRefund} des Grundpreises.`,
        'Rohstoffe nicht horten: Volle Lager locken Diebe. Was du nicht bald brauchst, verbaust du besser oder verkaufst es am Markt.',
        'Die Galaxie zeigt Quadranten und Angriffs-Status jedes Imperiums. Wie stark ein Ziel wirklich ist, verrät erst die Aufklärung – kläre vor einem Angriff immer auf.',
      ],
    },
    quadrants: {
      title: 'Quadranten',
      summary: (v: HelpValues) => [
        'Auf jedem Quadranten steht höchstens eine Einrichtung – für neue Einrichtungen brauchst du freie Quadranten.',
        'Neue Quadranten annektierst du gegen Credits oder eroberst sie im Kampf. Jeder weitere wird etwas teurer.',
      ],
      facts: (v: HelpValues): [string, string][] => [
        ['Kurzform', 'Q'],
        ['Preis des nächsten Quadranten', `${v.annexBase} Credits + ${v.annexPerQuadrant} je Quadrant`],
        ['Dauer eines Kaufs', `${v.annexTicks} Ticks`],
        ['Deine Dauer jetzt', v.myAnnex && `${v.myAnnex} Ticks`],
      ],
      body: (v: HelpValues) => [
        'Auf jedem Quadranten steht höchstens eine Einrichtung. Freie Quadranten brauchst du für neue Einrichtungen.',
        `Neue Quadranten annektierst du gegen Credits. Der nächste kostet ${v.annexBase} Credits plus ${v.annexPerQuadrant} Credits je Quadrant, den du schon besitzt. Rassen und die Forschung Kolonialverwaltung senken die Kosten. Die Quadranten kommen nach ${v.annexTicks} Ticks an (Rassen verkürzen das wie bei Einrichtungen); die Forschung Siedlungslogistik verkürzt die Dauer um ${v.logisticsPerLevel} Tick je Stufe (bis auf ${v.minTicks} Tick). Mit der Forschung Pionierprogramm kommen außerdem kostenlos Quadranten dazu: je Stufe ${v.pioneerPerLevel} pro Tick, geteilt durch 1 + Quadranten / ${v.pioneerHalf} – bei ${v.pioneerHalf} Quadranten also nur noch halb so viele.`,
        `Ein Kauf dauert ${v.buildTicks} Ticks: Du bezahlst sofort, die Quadranten kommen danach dazu. Bis dahin kannst du sie weder bebauen noch verlieren. Laufende Käufe zählen beim Preis schon mit, als besäßest du sie bereits.`,
        'Durch erfolgreiche Angriffe eroberst du Quadranten von anderen Imperien.',
      ],
    },
    buildings: {
      title: 'Einrichtungen',
      summary: (v: HelpValues) => [
        'Jede Einrichtung belegt einen Quadranten. Weltraumhäfen und Titanium-Minen liefern Rohstoffe, die übrigen bringen Kapazität, Boni oder Schutz.',
        'Bonus-Einrichtungen wirken nach ihrem Anteil an deinen Quadranten, bis zu einer Obergrenze.',
      ],
      facts: (v: HelpValues): [string, string][] => [
        ['Weltraumhafen', `+${v.spaceportCredits} Credits je Tick`],
        ['Titanium-Mine', `+${v.mineTitanium} Titanium je Tick`],
        ['Dock', `+${v.dockCapacity} Schiffskapazität`],
        ['Späher-Station', `bis +${v.scoutMax} Angriff und Verteidigung`],
        ['Konstruktionshalle', `bis −${v.hallMax} Schiffskosten`],
        ['Nanitenfabrik', `bis −${v.naniteMax} Kosten, bis −${v.naniteTicksMax} Ticks`],
        ["Ausbaustufen", `Stufe 2 und 3 ab Nexium-Synthese, je ${v.upgradeTicks} Ticks`],
        ['Ressourcenbunker', `${v.bunkerCredits} Credits, ${v.bunkerTitanium} Titanium, ${v.bunkerNexium} Nexium geschützt`],
        ['Untergrundhangar', `${v.hangarShips} Kampfschiffe weniger Verlust`],
        ['Geheimdienstzentrale', `bis +${v.intelMax} Spionage`],
        ['Bauzeit', `${v.buildTicks} Ticks`],
        ['Deine Bauzeit jetzt', v.myBuild && `${v.myBuild} Ticks`],
      ],
      body: (v: HelpValues) => [
        `Weltraumhafen: +${v.spaceportCredits} Credits pro Tick. Titanium-Mine: +${v.mineTitanium} Titanium pro Tick.`,
        `Dock: +${v.dockCapacity} Schiffskapazität. Ohne Docks hast du ${v.capacityPerQuadrant} Plätze je Quadrant. Die Forschung Orbitale Trägerdocks erhöht die gesamte Kapazität um ${v.carrierPerLevel} je Stufe.`,
        `Späher-Station: +${v.scoutPerPercent} Angriff und Verteidigung je Prozent deiner Quadranten mit Späher-Stationen, höchstens +${v.scoutMax}.`,
        `Konstruktionshalle: −${v.hallPerPercent} Schiffskosten je Prozent deiner Quadranten mit Konstruktionshallen, höchstens −${v.hallMax}.`,
        `Nanitenfabrik: −${v.nanitePerPercent} Kosten für Einrichtungen je Prozent deiner Quadranten mit Nanitenfabriken, höchstens −${v.naniteMax}. Je volle ${v.nanitePercentPerTick}${NBSP}% wird jede Einrichtung 1 Tick schneller fertig, höchstens ${v.naniteTicksMax} Ticks.`,
        `Ressourcenbunker: Je Bunker sind ${v.bunkerCredits} Credits und ${v.bunkerTitanium} Titanium geschützt. Sonden sehen diesen Vorrat nicht, und Spione können ihn nicht stehlen.`,
        `Untergrundhangar: Je Hangar verlierst du bei einer Verteidigung ${v.hangarShips} Kampfschiffe weniger, die wertvollsten zuerst. Für angreifende Flotten gilt das nicht. Wie viele Schiffe gerettet wurden, steht nur in deinem Bericht; der Angreifer erfährt es nicht.`,
        `Geheimdienstzentrale: +${v.intelPerPercent} Spionageangriff und Spionageabwehr je Prozent deiner Quadranten mit Geheimdienstzentralen, höchstens +${v.intelMax}.`,
        `Jede Einrichtung braucht ${v.buildTicks} Ticks Bauzeit. Kosten werden beim Auftrag abgezogen, der Quadrant ist ab dann belegt.`,
        'Abreißen gibt den Quadranten frei, erstattet aber keine Kosten.',
        `Ausbaustufen: Ab der Forschung Nexium-Synthese baust du Späher-Stationen, Geheimdienstzentralen, Konstruktionshallen, Nanitenfabriken und Docks je Typ auf Stufe 2 und 3 aus. Eine Bonus-Einrichtung gibt dann ${v.densify2}-mal bzw. ${v.densify3}-mal so viel Bonus pro % deiner Quadranten, die Obergrenze bleibt gleich – du erreichst sie mit weniger Quadranten und baust die übrigen zu Weltraumhäfen oder Minen um. Docks fassen ${v.dock2} bzw. ${v.dock3} statt ${v.dockCapacity} Plätze. Ein Ausbau dauert ${v.upgradeTicks} Ticks und kostet je vorhandener Einrichtung ${v.upgradeNexium2} bzw. ${v.upgradeNexium3} Nexium (Docks ${v.dockNexium2} bzw. ${v.dockNexium3}). Es läuft immer nur ein Ausbau gleichzeitig; weitere kannst du einreihen. Jede später gebaute Einrichtung eines ausgebauten Typs kostet diese Beträge zusätzlich in Nexium.`,
      ],
    },
    nexium: {
      title: 'Nexium',
      summary: (v: HelpValues) => [
        'Nexium ist ein seltener Rohstoff: Raffinerien wandeln Titanium und Credits in Nexium um.',
        'Du brauchst es für hohe Stufen der Forschungen auf Ebene 3 und für Spezialschiffe.',
      ],
      facts: (v: HelpValues): [string, string][] => [
        ['Freigeschaltet durch', `Nexium-Synthese (ab Tiefenbohrer Stufe ${v.nexiumRequiresLevel} und Wirtschaftsentwicklung Stufe ${v.nexiumRequiresEconomyLevel})`],
        ['Raffinerie', `${v.refineryCost} Credits`],
        ['Umwandlung je Raffinerie und Tick', `${v.refineryTitanium} Titanium + ${v.refineryCredits} Credits → ${v.refineryNexium} Nexium`],
        ['Startpreis am Markt', `${v.nexiumMarketBase} Credits`],
      ],
      body: (v: HelpValues) => [
        `Nexium ist ein seltener Rohstoff, den keine Mine fördert. Die Forschung Nexium-Synthese (ab Tiefenbohrer Stufe ${v.nexiumRequiresLevel} und Wirtschaftsentwicklung Stufe ${v.nexiumRequiresEconomyLevel}) schaltet die Raffinerie frei; sie kostet ${v.refineryCost} Credits und belegt wie jede Einrichtung einen Quadranten.`,
        `Jede Raffinerie wandelt je Tick ${v.refineryTitanium} Titanium und ${v.refineryCredits} Credits in ${v.refineryNexium} Nexium um, nach der Produktion. Jede Stufe Nexium-Synthese bringt ${v.nexiumSynthesisPerLevel} mehr Ertrag, und die Rassen gewinnen unterschiedlich viel. Reichen Titanium oder Credits nicht, arbeiten die Raffinerien anteilig; in „Quadranten“ kannst du sie pausieren.`,
        `Gebraucht wird Nexium für Forschungen der Ebene 3: Ab Stufe ${v.researchNexiumFrom} kostet jede Stufe zusätzlich Nexium, beginnend mit ${v.researchNexiumPerLevel} und mit jeder Stufe um so viel mehr.`,
        `Der Rohstoffbunker schützt je Bunker ${v.bunkerNexium} Nexium. Diebstahl erbeutet höchstens ${v.theftNexium} Nexium je Spion. Erweiterte Aufklärung zeigt den Nexium-Vorrat des Ziels.`,
        `Nexium hat einen eigenen Markt mit Startpreis ${v.nexiumMarketBase} Credits; Angebote umfassen mindestens ${v.nexiumMinOrder} Nexium.`,
      ],
    },
    specialShips: {
      title: 'Spezialschiffe',
      summary: (v: HelpValues) => [
        'Jede Rasse hat ein Spezialschiff mit einer besonderen Fähigkeit, freigeschaltet durch die Forschung Sonderprojekte.',
        'Wie viele du haben darfst, hängt von deinen Quadranten ab.',
      ],
      facts: (v: HelpValues): [string, string][] => [
        ['Kosten', `${v.specialCredits} Credits, ${v.specialTitanium} Titanium, ${v.specialNexium} Nexium`],
        ['Bauzeit', `${v.specialTicks} Ticks`],
        ['Schiffskapazität', `${v.specialCapacity} Plätze`],
        ['Erlaubte Anzahl', `1 je ${v.specialPerQuadrants} Quadranten, mindestens 1`],
      ],
      body: (v: HelpValues) => [
        `Jede Rasse hat ein eigenes Spezialschiff mit einer besonderen Fähigkeit; welches, steht in der Werft und bei den Rassen.`,
        `Freigeschaltet wird es mit der Forschung Sonderprojekte (Ebene 3, ab Nexium-Synthese Stufe ${v.specialRequiresLevel}). Ein Spezialschiff kostet ${v.specialCredits} Credits, ${v.specialTitanium} Titanium und ${v.specialNexium} Nexium, braucht ${v.specialTicks} Ticks Bauzeit und belegt ${v.specialCapacity} Plätze Schiffskapazität.`,
        `Je volle ${v.specialPerQuadrants} Quadranten darfst du ein Spezialschiff haben, mindestens eines; Schiffe daheim, in Flotten und im Bau zählen mit. Verlierst du Quadranten, behältst du vorhandene Spezialschiffe, kannst aber keine neuen bauen.`,
        'Spezialschiffe kämpfen mit schwachen Werten mit und können zerstört werden. Die Schiffsbrut erzeugt keine Spezialschiffe.',
      ],
    },
    ships: {
      title: 'Schiffe & Werft',
      summary: (v: HelpValues) => [
        'Kampfschiffe greifen an und verteidigen, Spionageschiffe spionieren und wehren Spione ab.',
        'Jedes Schiff belegt einen Platz Schiffskapazität, auch im Bau und unterwegs.',
      ],
      facts: (v: HelpValues): [string, string][] => [
        ['Kapazität ohne Docks', `${v.capacityPerQuadrant} je Quadrant`],
        ['Dock', `+${v.dockCapacity} Plätze`],
        ['Über der Kapazität', `${v.overCapacityDecay} des Überschusses verfallen je Tick`],
        ['Erstattung beim Entlassen', `${v.dismissRefund} des Grundpreises`],
        ['Deine Bauzeit jetzt', v.myShips && `${v.myShips} Ticks`],
      ],
      body: (v: HelpValues) => [
        'Jede Rasse hat vier eigene Kampfschiffe und ein oder zwei Spionageschiffe. Kampfschiffe haben Angriff und Verteidigung, Spionageschiffe Spionageangriff und -verteidigung. Kampfschiffe ohne Angriff schützen nur deinen Heimatsektor.',
        'Alle Schiffe belegen Kapazität, auch solche im Bau und in Flotten. Mehr Kapazität bringen Quadranten, Docks und Erweiterte Planetenkapazität. Jedes Schiff belegt einen Platz, egal wie groß: Fülle anfangs günstig mit kleinen Schiffen auf und ersetze sie später durch große, wenn der Platz knapp wird.',
        `Liegst du über der Kapazität (z. B. nach dem Abriss von Docks oder dem Verlust von Quadranten), verfallen jeden Tick ${v.overCapacityDecay} des Überschusses, mindestens ein Schiff. Betroffen sind nur Schiffe im Heimatsektor, anteilig je Typ; Flotten und Aufträge im Bau zählen zum Überschuss, verfallen aber nicht.`,
        '„Max“ wählt die größte Anzahl, die Ressourcen und Kapazität erlauben.',
        `„Entlassen“ gibt nach einer Rückfrage Schiffe im Heimatsektor auf. Die Kapazität wird sofort frei, und du bekommst ${v.dismissRefund} des Grundpreises in Credits und Titanium zurück (ohne Rabatt der Konstruktionshallen). Schiffe in Flotten und im Bau lassen sich nicht entlassen.`,
      ],
    },
    research: {
      title: 'Forschung',
      summary: (v: HelpValues) => [
        'Forschung verbessert dein Imperium dauerhaft. Der Baum hat drei Ebenen, und es läuft immer nur eine Forschung gleichzeitig.',
        `Auf Ebene 3 hast du nur ${v.tier3Slots} Plätze – wähle gezielt.`,
      ],
      facts: (v: HelpValues): [string, string][] => [
        ['Ebene 1', `${v.tier1Cost} Credits, ${v.tier1Ticks} Ticks je Stufe`],
        ['Ebene 2', `${v.tier2Cost} Credits, ${v.tier2Ticks} Ticks je Stufe`],
        ['Ebene 3', `${v.tier3Cost} Credits, ${v.tier3Ticks} Ticks je Stufe`],
        ['Verteuerung je Stufe', `+${v.researchGrowth} der Grundkosten`],
        ['Deine Dauer jetzt', v.myResearch1 && `${v.myResearch1} / ${v.myResearch2} / ${v.myResearch3} Ticks`],
      ],
      body: (v: HelpValues) => [
        `Der Forschungsbaum hat drei Ebenen. Ebene 1 kostet ${v.tier1Cost} Credits und dauert ${v.tier1Ticks} Ticks je Stufe, Ebene 2 ${v.tier2Cost} Credits und ${v.tier2Ticks} Ticks, Ebene 3 ${v.tier3Cost} Credits und ${v.tier3Ticks} Ticks.`,
        `Jede erreichte Stufe verteuert nur die nächste Stufe derselben Forschung, um ${v.researchGrowth} der Grundkosten. Jede Forschung hat eine Höchststufe.`,
        'Ab Ebene 2 brauchen Forschungen Vorstufen. Es läuft immer nur eine Forschung gleichzeitig.',
        `Auf Ebene 3 hast du ${v.tier3Slots} Plätze: Eine Forschung belegt ab Stufe 1 oder solange sie läuft einen Platz. Begonnene Forschungen kannst du immer weiter ausbauen. Mit „Aufgeben“ machst du einen Platz frei – die Stufen sind dann weg, nichts wird erstattet.`,
        `Meisterstufen: Steht eine Forschung der Ebene 3 auf Stufe 10, kannst du sie als Meisterstufe (M1, M2 …) weiter erforschen – nur gegen Nexium, ohne Obergrenze. M1 kostet ${v.masterNexium} Nexium, jede weitere das ${v.masterGrowth}-Fache der vorigen, und dauert ${v.masterTicks} Ticks. Jede Meisterstufe wirkt etwa ein Drittel einer normalen Stufe; Bergungsteams, Invasionsdoktrin und Kolonialverwaltung haben einen Gesamtdeckel. Spurenanalyse, Hyperraumantrieb und Sonderprojekte haben keine Meisterstufen.`,
      ],
    },
    queues: {
      title: 'Warteschlangen',
      summary: (v: HelpValues) => [
        'Mit „Einreihen“ planst du Aufträge voraus. Bezahlt wird erst, wenn sie starten.',
        'Alle Einträge stehen in einer gemeinsamen Liste; du wählst, ob sie streng der Reihe nach starten oder jeweils der erste machbare.',
      ],
      facts: (v: HelpValues): [string, string][] => [
        ['Einträge je Art', v.queueMax],
      ],
      body: (v: HelpValues) => [
        `Einrichtungen, Schiffe, Quadranten und Forschung stehen in einer gemeinsamen Warteschlange (Reiter „Warteschlange“), je Art mit bis zu ${v.queueMax} Einträgen. „Einreihen“ stellt einen Auftrag ans Ende; die Ansichten Quadranten, Werft und Forschung zeigen jeweils die Einträge ihrer Art.`,
        'Am Ende jedes Ticks geht das Spiel die Liste von oben nach unten durch und startet jeden Eintrag, für den Ressourcen, freie Quadranten und Schiffskapazität reichen. Erst dann wird bezahlt; Kosten und Bauzeiten sind dieselben wie beim direkten Bauen. Reicht es für mehrere Einträge, starten sie im selben Tick nacheinander.',
        '„Streng“ (Standard): Fehlen einem Eintrag Credits, Titanium oder Nexium, startet nichts darunter, damit die Ressourcen für ihn bleiben. Wartet er nur auf Platz, Kapazität oder die laufende Forschung, warten nur die Einträge derselben Art darunter. „Erstes machbares“: Jeder Eintrag startet, sobald er machbar ist, auch vor früheren, die noch warten.',
        'Die Reihenfolge änderst du, indem du einen Eintrag am Griff ⠿ an eine neue Stelle ziehst (mit Maus oder Finger; eine Linie zeigt, wo er landet), oder mit den Pfeilen (⤒ setzt einen Eintrag ganz nach oben, ⤓ ganz nach unten). In den Ansichten Quadranten, Werft und Forschung verschiebst du nur unter den Einträgen derselben Art, die übrigen bleiben an ihrem Platz. ✕ entfernt einen Eintrag. Eine Forschung startet, sobald die laufende fertig ist. Kann ein Eintrag nie mehr starten (etwa Höchststufe erreicht), wird er verworfen, sobald kein Eintrag über ihm mehr wartet; das steht unter deinen Ereignissen.',
      ],
    },
    espionage: {
      title: 'Spionage & Sabotage',
      summary: (v: HelpValues) => [
        'Spione klären Ziele auf, stehlen Rohstoffe oder sabotieren Kampfschiffe.',
        'Der Erfolg hängt von deinem Spionageangriff gegen die Spionageabwehr des Ziels ab. Scheitert eine Mission, erfährt das Ziel, wer es war.',
      ],
      facts: (v: HelpValues): [string, string][] => [
        ['Spionageaktionen je Tick', v.spyActions],
        ['Flugzeit', `${v.spyTravel} Ticks je Richtung`],
        ['Deine Flugzeit jetzt', v.mySpy && `${v.mySpy} Ticks`],
        ['Erfolgschance', `${v.spyMin} bis ${v.spyMax}`],
        ['Berichtsstufe (Angriff ÷ Abwehr)', `erweitert ab ${v.reconExtended}, vollständig ab ${v.reconFull}`],
      ],
      body: (v: HelpValues) => [
        'Aufklärung zeigt Quadranten, Einrichtungen und Ressourcen des Ziels, bei genug Überlegenheit auch Schiffe und Forschung. Ressourcenraub stiehlt einen Teil der Credits und des Titaniums. Sabotage zerstört Kampfschiffe.',
        'Die Erfolgschance hängt von deinem Spionageangriff gegen die Spionageabwehr des Ziels ab. Raub und Sabotage sind schwerer als Aufklärung. Bei Misserfolg gehen mehr Spione verloren, und das Ziel erfährt, wer es war und wie viele Spione je Typ geschickt und getötet wurden. Erfolgreicher Raub und erfolgreiche Sabotage bleiben anonym, erfolgreiche Aufklärung unbemerkt – außer die Forschung Spurenanalyse des Ziels erkennt den Auftraggeber.',
        `Du bekommst ${v.spyActions} Spionageaktion(en) pro Tick, manche Rassen eine mehr; jede Mission verbraucht eine. Nicht genutzte Aktionen verfallen, außer die Forschung Einsatzreserve schafft Platz: je Stufe ${v.reserveActions} gespeicherte Aktionen, dazu verlieren fehlgeschlagene feindliche Spione je Stufe ${v.reserveLosses} mehr. Schnelle Einsatzplanung bringt je Stufe ${v.rapidActions} Aktionen pro Tick dazu; Bruchteile sammeln sich zu ganzen Aktionen. Für jede Mission wählst du, wie viele deiner Spionageschiffe mit Spionageangriff mitfliegen, auch mehrere Typen zusammen; ihr Spionageangriff zählt zusammen, Verluste treffen die Typen anteilig.`,
        `Wie viel ein Aufklärungsbericht enthält, hängt vom Verhältnis deines Spionageangriffs zur Spionageabwehr des Ziels ab: unter ${v.reconExtended} nur Quadranten, Einrichtungen und Ressourcen (Basis), ab ${v.reconExtended} zusätzlich die Schiffe daheim (erweitert), ab ${v.reconFull} auch die Forschung und die Flotten des Ziels, die gerade unterwegs sind, mit Ziel, Schiffen und Ankunft (vollständig). Fliegt eine davon auf dich oder ein Mitglied deiner Allianz zu, warnt ein Hinweis „Feindliche Flotte im Anflug!“. Mehr Spione, Tarnfelder und Geheimdienstzentralen bringen also auch genauere Berichte.`,
        'Auch die KI kennt dein Imperium nur aus ihren Aufklärungsberichten, ihren Kampfberichten und deiner öffentlichen Punktzahl. Eine starke Spionageabwehr schützt dich deshalb auch vor gezielten Angriffen: Wer dich nicht aufklären kann, muss deine Stärke schätzen. Scheitert ein Angriff der KI an dir, merkt sie sich eine Weile, dass du mindestens so stark warst.',
        `Spione brauchen ${v.spyTravel} Ticks bis zum Ziel. Erst bei Ankunft wird die Mission ausgeführt: Dann bekommst du den Bericht und bei einem Raub die Beute. Die Überlebenden fliegen ebenso lange zurück. Solange sie unterwegs sind, fehlen sie daheim bei der Spionageabwehr. Deine Missionen stehen bei den Flottenbewegungen; das Ziel bemerkt die Spione erst bei ihrer Ankunft.`,
        'Vor einer Mission hilft der Spionagerechner: Im Kampfrechner schaltest du oben auf „Spionage“ um. Mit dem Gegner aus einem Bericht zeigt er Erfolgschance, Berichtsstufe, Verluste und Beute und wie viele Spione für einen vollständigen Bericht nötig sind; die gewählten Spione übernimmt er ins Spionageformular.',
      ],
    },
    combat: {
      title: 'Angriff & Kampf',
      summary: (v: HelpValues) => [
        'Deine Flotte fliegt zum Ziel und kämpft gegen seine Kampfschiffe daheim. Die höhere Kraft gewinnt.',
        'Ein Sieg erobert Quadranten. Wie ein Angriff ausgeht, sagt vorher der Kampfrechner voraus.',
      ],
      facts: (v: HelpValues): [string, string][] => [
        ['Flugzeit', `${v.travelTicks} Ticks je Richtung`],
        ['Deine Flugzeit jetzt', v.myFleet && `${v.myFleet} Ticks`],
        ['Eroberung', `${v.conquestRate} der Quadranten des Ziels`],
        ['Höchstens', `${v.conquestCap} deiner Quadranten`],
        ['Mindestgröße eines Imperiums', `${v.minQuadrants} Quadranten`],
        ['Zufall', `±${v.combatVariance}`],
      ],
      body: (v: HelpValues) => [
        `Eine Angriffsflotte fliegt ${v.travelTicks} Ticks zum Ziel und genauso lange zurück. Manche Rassen fliegen schneller, der Hyperraumantrieb verkürzt das zusätzlich.`,
        'Solange eine Flotte noch auf dem Hinflug ist, kannst du sie bei den Flottenbewegungen zurückrufen. Sie kehrt dann ohne Kampf um und braucht für den Rückweg so lange, wie sie schon unterwegs war (mindestens 1 Tick). Das Ziel bemerkt von dem Angriff nichts, und der Rückruf nimmt zurück, was der Start ausgelöst hat: Die Angriffssperre auf das Ziel endet, und ein dabei verbrauchtes Racherecht gilt wieder bis zu seinem ursprünglichen Ablauf. Spione lassen sich genauso zurückrufen; du bekommst dann auch die Spionageaktion zurück.',
        `Beim Eintreffen kämpft deine Flotte gegen die Kampfschiffe im Heimatsektor des Ziels. Quadranten selbst verteidigen nicht, nur die Forschung Planetare Bollwerke gibt +${v.bulwarkPerLevel} Verteidigung je Quadrant und Stufe. Beide Seiten schwanken leicht zufällig.`,
        'Der Kampfbericht schlüsselt deine eigene Kraft auf (Schiffe, Planetare Bollwerke, Boni einzeln und Zufall) und zeigt deine Verlustquote. Als Angreifer erfährst du die Verteidigung des Ziels nur als grobe Einschätzung, etwa „knapp unterlegen“ – genaue Werte liefert ein Aufklärungsbericht. Als Verteidiger siehst du die Angriffskraft mit Schiffen, Boni zusammengefasst und Zufall.',
        'Der Kampfrechner (#calculator) sagt einen Angriff voraus: Übernimm den Gegner aus einem Aufklärungsbericht – aus der Liste, über „Bericht kopieren“ oder als markierten Berichtstext – oder gib Rasse, Quadranten, Schiffe, Forschung und Einrichtungen selbst ein. Er zeigt die Verteidigungskraft, deine Siegchance, die zu erwartenden Verluste und wie viele Schiffe für einen sicheren Sieg fehlen. „Mindestflotte“ plant nur so viele Schiffe von daheim ein, wie dafür nötig sind – die kleineren zuerst. Deine eigenen Boni rechnet er automatisch ein. Zeigt ein vollständiger Bericht Flotten des Gegners, die bis zu deiner Ankunft heimkehren, rechnet er sie mit (abschaltbar). Mit gewähltem Ziel übernimmt „Ins Angriffsformular übernehmen“ die Flotte in den Angriff.',
        `Ein Sieg erobert ${v.conquestRate} der Quadranten des Ziels, höchstens aber ${v.conquestCap} deiner eigenen Quadranten. Kein Imperium fällt unter ${v.minQuadrants} Quadranten. Beide Seiten verlieren Schiffe, der Verlierer mehr. Rassen mit Recycling bekommen danach Credits aus den Trümmern. Die Forschung Invasionsdoktrin erhöht die Eroberung um ${v.invasionPerLevel} je Stufe, Bergungsteams holen je Stufe ${v.salvagePerLevel} des Titaniums eigener zerstörter Kampfschiffe zurück.`,
      ],
    },
    protection: {
      title: 'Schutzregeln',
      summary: (v: HelpValues) => [
        'Neue Imperien sind eine Weile geschützt, und angreifen kannst du nur Imperien in deinem Größenkorridor.',
        'Wer zuletzt oft verloren hat oder viel kleiner ist als der Angreifer, verliert bei weiteren Angriffen weniger.',
      ],
      facts: (v: HelpValues): [string, string][] => [
        ['Anfängerschutz', `${v.newbieTicks} Ticks`],
        ['Größenkorridor', v.corridorMax ? `${v.corridorMin} bis ${v.corridorMax} deiner Quadranten` : `ab ${v.corridorMin} deiner Quadranten`],
        ['Wartezeit je Ziel', `${v.cooldown} Ticks`],
        ['Racherecht', `${v.revengeTicks} Ticks`],
        ['Angriffs-Status Gelb / Rot', `${v.siegeYellow} / ${v.siegeRed} der Verluste`],
        ['Gegen doppelt so großen Angreifer', `${v.sizeDouble} der Verluste`],
      ],
      body: (v: HelpValues) => [
        `Anfängerschutz: Die ersten ${v.newbieTicks} Ticks kannst du weder angegriffen noch ausspioniert werden. Du selbst kannst in dieser Zeit auch niemanden angreifen. In der Galaxie kannst du den Schutz vorzeitig beenden; das lässt sich nicht rückgängig machen.`,
        v.corridorMax
          ? `Größenkorridor: Du kannst nur Imperien mit ${v.corridorMin} bis ${v.corridorMax} deiner Quadranten angreifen oder ausspionieren. Punkte, Einrichtungen und Schiffe zählen dafür nicht.`
          : `Größenkorridor: Du kannst Imperien mit mindestens ${v.corridorMin} deiner Quadranten angreifen oder ausspionieren. Nach oben gibt es keine Grenze. Punkte, Einrichtungen und Schiffe zählen dafür nicht; die Quadrantenzahl aller Imperien siehst du in Galaxie und Rangliste.`,
        `Dasselbe Ziel kannst du erst ${v.cooldown} Ticks nach deinem letzten Angriff wieder angreifen.`,
        `Racherecht: Wirst du angegriffen, darfst du den Angreifer ${v.revengeTicks} Ticks lang auch außerhalb des Größenkorridors (also auch, wenn er zu klein ist) angreifen und ausspionieren. Dein erster Gegenangriff verbraucht das Recht; Anfängerschutz und Wartezeit gelten weiter.`,
        `Allianzen: Mitglieder derselben Allianz können sich weder angreifen noch ausspionieren, nach Austritt oder Rauswurf noch ${v.allianceExitProtection} Ticks lang. Wartezeit und Racherecht siehst du in der Galaxie als Etikett neben dem Namen; Ziele ohne Etikett sind sofort angreifbar.`,
        `Angriffs-Status: Zählt, wie oft ein Imperium in den letzten ${v.siegeWindow} Ticks eine Verteidigung verloren hat. Weiß: keinmal, volle Verluste. Gelb: einmal, bei einem weiteren verlorenen Kampf verliert es nur ${v.siegeYellow} der üblichen Quadranten und Schiffe. Rot: mehrmals, nur noch ${v.siegeRed}. Abgewehrte Angriffe zählen nicht. Die Galaxie zeigt den Status jedes Imperiums.`,
        `Größenschutz: Greift ein Imperium mit mehr Quadranten an, verliert der Verteidiger weniger Quadranten und Schiffe – umso weniger, je größer der Abstand ist. Gegen einen doppelt so großen Angreifer sind es nur ${v.sizeDouble} der üblichen Verluste. Der Größenschutz kommt zum Angriffs-Status hinzu; der Kampfbericht und der Kampfrechner zeigen ihn an.`,
      ],
    },
    formulas: {
      title: 'Formeln & Zeiten',
      summary: (v: HelpValues) => [
        'Hier stehen die genauen Formeln für Punkte, Kampf und Spionage.',
        'Im Spiel siehst du außerdem, wie lange deine Aufträge gerade dauern.',
      ],
      facts: (v: HelpValues): [string, string][] => [
        ['Einrichtung', v.myBuild && `${v.myBuild} Ticks`],
        ['Quadrantenkauf', v.myAnnex && `${v.myAnnex} Ticks`],
        ['Schiffe', v.myShips && `${v.myShips} Ticks`],
        ['Forschung (Ebene 1 / 2 / 3)', v.myResearch1 && `${v.myResearch1} / ${v.myResearch2} / ${v.myResearch3} Ticks`],
        ['Angriffsflotte', v.myFleet && `${v.myFleet} Ticks je Richtung`],
        ['Spione', v.mySpy && `${v.mySpy} Ticks je Richtung`],
        ['Punkte je Quadrant', v.scoreQuadrant],
        ['Punkte je Einrichtung', v.scoreBuilding],
      ],
      body: (v: HelpValues) => [
        ...(v.myBuild === '' ? [] : [`Deine Dauern jetzt (Rasse, Forschung und Gebäude eingerechnet): Einrichtung ${v.myBuild} Ticks, Quadrantenkauf ${v.myAnnex} Ticks, Schiffe ${v.myShips} Ticks, Forschung ${v.myResearch1} / ${v.myResearch2} / ${v.myResearch3} Ticks je Stufe (Ebene 1 / 2 / 3), Angriffsflotte ${v.myFleet} Ticks je Richtung, Spione ${v.mySpy} Ticks je Richtung. Ein Tick dauert online so lange, wie der Server es vorgibt; die Formulare zeigen die erwartete Uhrzeit.`]),
        `Punkte: Quadranten × ${v.scoreQuadrant} + Einrichtungen × ${v.scoreBuilding} + (Angriff + Verteidigung + Spionageangriff + Spionageabwehr aller Schiffe, auch unterwegs) × ${v.scoreShipPoint} + Grundkosten aller erforschten Stufen (ohne Rassenrabatt) / ${v.scoreResearch}. Danach richtet sich die Rangliste (Größenschutz und Angriffskorridor zählen Quadranten).`,
        `Angriffskraft: Summe des Angriffs der geschickten Schiffe × (1 + Waffentechnologie) × (1 + Späher-Stationen). Verteidigungskraft: (Quadranten × ${v.bulwarkPerLevel} × Planetare Bollwerke + Summe der Verteidigung aller Kampfschiffe daheim) × (1 + Verteidigungsgürtel) × (1 + Späher-Stationen). Jede Seite schwankt zufällig um bis zu ±${v.combatVariance}. Die höhere Kraft gewinnt.`,
        `Verluste: Der Sieger verliert ${v.winnerLoss} × (Kraft des Verlierers / eigene Kraft) seiner Kampfschiffe – je klarer der Sieg, desto weniger. Der Verlierer verliert ${v.loserLoss} × Kräfteverhältnis, höchstens ${v.loserMax} (Verhältnis bis ${v.loserCap}). Darauf wirken Rasse, Verstärkte Schilde und der Bonus des Gegners auf gegnerische Verluste; beim Verteidiger zusätzlich Angriffs-Status, Größenschutz und Untergrundhangars. Bruchteile entscheidet der Zufall: Verliert eine Seite rechnerisch 2,4 Schiffe eines Typs, sind es 2 und mit 40 % Wahrscheinlichkeit ein drittes. Auch ein einzelnes Schiff geht also nur mit der Verlustrate als Wahrscheinlichkeit verloren. Der Kampfrechner zeigt den gerundeten Erwartungswert.`,
        `Größenschutz: Hat der Angreifer mehr Quadranten, verliert der Verteidiger nur (Quadranten Verteidiger / Quadranten Angreifer)^${v.sizeExponent} der üblichen Schiffe und Quadranten. Eroberung: (${v.conquestRate} + ${v.invasionPerLevel} × Invasionsdoktrin) × (1 + Rasse) der Quadranten des Ziels, höchstens ${v.conquestCap} der eigenen.`,
        `Spionage: Erfolgschance = Spionageangriff / (Spionageangriff + Spionageabwehr), zwischen ${v.spyMin} und ${v.spyMax}. Spionageangriff = Summe der geschickten Schiffe × (1 + Tarnfelder) × (1 + Geheimdienstzentralen) × Missionsfaktor (Aufklärung 1, Raub ${v.missionTheft}, Sabotage ${v.missionSabotage}). Spionageabwehr = Spionageabwehr aller Schiffe daheim × (1 + Abwehrnetz) × (1 + Geheimdienstzentralen). Berichtsstufe: Spionageangriff / Spionageabwehr ab ${v.reconExtended} erweitert, ab ${v.reconFull} vollständig. Verluste: ${v.spyLossFail} der Spione bei Misserfolg, ${v.spyLossSuccess} bei Erfolg, jeweils × Spionageabwehr / Spionageangriff (höchstens 1, bei Raub und Sabotage mindestens ${v.spyLossMin}), verändert durch Rasse und Forschung; ein Misserfolg kostet mindestens einen Spion.`,
        'Die Erfolgschance der Spionage ist keine Siegchance im Kampf. Ob ein Angriff gelingt, sagt der Kampfrechner (#calculator) voraus. Die Werft zeigt die effektiven Werte deiner Schiffe; fahre über einen Wert oder tippe ihn an, um zu sehen, woher er kommt.',
      ],
    },
    quests: {
      title: 'Aufträge & Tutorial',
      summary: (v: HelpValues) => [
        `Die ersten ${v.tutorialCount} Aufträge führen als Tutorial durch das Spiel, danach kommen weitere mit Belohnungen.`,
        'Erfüllte Aufträge werden am Ende des Ticks automatisch belohnt.',
      ],
      facts: (v: HelpValues): [string, string][] => [
        ['Aufträge insgesamt', v.missionCount],
        ['Davon Tutorial', v.tutorialCount],
      ],
      body: (v: HelpValues) => [
        `Die Kommandozentrale zeigt deine offenen Aufträge. Die ersten ${v.tutorialCount} der ${v.missionCount} Aufträge führen als Tutorial durch das Spiel, einer nach dem anderen.`,
        'Danach können mehrere Aufträge gleichzeitig offen sein. Jeder erscheint, sobald seine Voraussetzungen erfüllt sind – ein anderer erledigter Auftrag, manchmal auch eine Forschungsstufe. Einmal erschienen, bleibt er, bis du ihn erledigst.',
        'Ein erfüllter Auftrag wird am Ende des Ticks automatisch belohnt. „Hingehen“ öffnet die passende Ansicht.',
      ],
    },
    market: {
      title: 'Markt',
      summary: (v: HelpValues) => [
        'Am Markt handelst du Titanium und Nexium gegen Credits mit anderen Imperien – sofort zum besten Angebot oder mit einem eigenen Angebot.',
        'Im Notfall kauft und verkauft auch das System, aber zu schlechteren Preisen.',
      ],
      facts: (v: HelpValues): [string, string][] => [
        ['Gebühr beim Annehmen', v.marketFee],
        ['Erlaubte Preise', `${v.marketBand} um den Durchschnittspreis`],
        ['Offene Angebote', `höchstens ${v.marketMaxOrders}`],
        ['Mindestmenge', `${v.marketMinOrder} Titanium bzw. ${v.nexiumMinOrder} Nexium`],
        ['Laufzeit eines Angebots', `${v.marketLifetime} Ticks`],
      ],
      body: (v: HelpValues) => [
        'Am Markt handeln die Imperien Titanium gegen Credits untereinander, auch die KI. Wer kaufen oder verkaufen will, stellt ein Angebot mit eigenem Preis ein oder nimmt ein wartendes Angebot an. Nexium hat einen eigenen Markt mit denselben Regeln; oben wählst du die Ware.',
        'Im Formular wählst du Kaufen oder Verkaufen, die Menge und deinen Höchst- bzw. Mindestpreis. Es wird sofort mit den günstigsten Verkäufern bzw. den meistbietenden Käufern gehandelt, immer zum Preis ihres Angebots. Was übrig bleibt, wird auf Wunsch zu deinem eigenen Angebot. „Übernehmen“ in der Angebotsliste füllt das Formular mit Preis und Menge einer Zeile.',
        `Wer ein wartendes Angebot annimmt, zahlt ${v.marketFee} Gebühr auf den Credit-Betrag; wer Angebote einstellt, zahlt nichts. Die Ware eines Angebots wird sofort reserviert: Titanium beim Verkauf, Credits beim Kauf. Beim Zurückziehen oder Ablaufen bekommst du den Rest zurück.`,
        `Preise sind nur bis ${v.marketBand} um den Durchschnittspreis erlaubt. Er ist der Durchschnitt aller Handel der letzten ${v.marketReference} Ticks, gewichtet nach Menge; vor dem ersten Handel gilt ${v.marketBase} Credits je Titanium. Er bleibt immer zwischen ${v.marketRefMin} und ${v.marketRefMax} des Startpreises und ändert sich höchstens um ${v.marketRefChange} je Tick.`,
        `Du kannst höchstens ${v.marketMaxOrders} Angebote gleichzeitig haben, jedes über mindestens ${v.marketMinOrder} Titanium. Ein Angebot läuft nach ${v.marketLifetime} Ticks ab. Die Liste zeigt keine Namen, nur wie viele Anbieter es zu einem Preis gibt.`,
        `Für den Notfall handelt auch das System: Es kauft dir Titanium jederzeit zum niedrigsten erlaubten Preis ab und verkauft es zum höchsten (${v.marketBand} um den Durchschnittspreis), sofort und ohne Gebühr. Das zählt nicht zum Durchschnittspreis. Angebote anderer Imperien sind fast immer günstiger. Es zahlt nie mehr als ${v.marketSystemTitanium} Credits je Titanium und ${v.marketSystemNexium} je Nexium.`,
      ],
    },
    faq: {
      title: 'Häufige Fragen',
      summary: () => ['Antworten auf Fragen, die Spieler oft stellen. Jede Antwort führt zum passenden Thema mit allen Details.'],
      facts: () => [],
      body: () => [],
    },
    glossary: {
      title: 'Glossar',
      summary: () => ['Fachbegriffe des Spiels kurz erklärt, alphabetisch. Jeder Begriff führt zum Thema mit allen Details.'],
      facts: () => [],
      body: () => [],
    },
    online: {
      title: 'Online-Partien, Seasons & Späteinsteiger',
      summary: (v: HelpValues) => [
        'Online spielen alle in derselben Galaxie. Die Ticks laufen auf dem Server weiter, auch wenn du nicht verbunden bist.',
        'Eine Online-Partie ist eine Season: Sie endet zu einem angekündigten Zeitpunkt, danach beginnt die nächste.',
        'Wer später einsteigt, bekommt als Ausgleich Quadranten, Kapital und einen längeren Anfängerschutz.',
      ],
      facts: (v: HelpValues): [string, string][] => [
        ['Quadranten für Späteinsteiger', `bis ${v.lateShare} des Durchschnitts`],
        ['Zusätzlicher Anfängerschutz', `${v.lateProtectionShare} der Spieldauer, höchstens ${v.lateMaxProtection} Ticks`],
      ],
      body: (v: HelpValues) => [
        'Online spielen alle in derselben Galaxie. Ticks laufen auf dem Server weiter, auch wenn du nicht verbunden bist. Mit deinem gespeicherten Zugang kehrst du zu deinem Imperium zurück.',
        'Im Reiter „Chat“ schreibst du allen Spielern der Partie, in eigenen Räumen oder privat. Befehle beginnen mit „/“: /create und /join öffnen einen Raum (beitreten kann, wer den Namen kennt; der Reiter erscheint erst nach dem Beitritt), /msg schreibt eine Direktnachricht, /help zeigt alle Befehle. Ein Klick auf einen Namen bietet Direktnachricht, Blockieren und Melden. Blockierte Imperien siehst du nirgends mehr, und sie können dir nicht direkt schreiben. Meldungen gehen mit den letzten sichtbaren Nachrichten an die Spielleitung. Auf Nachrichten reagierst du mit einem Emoji; reagiert jemand auf deine, bekommst du einen Hinweis. „Ältere Nachrichten laden“ holt frühere Nachrichten eines Gesprächs nach. Wie lange Nachrichten und Meldungen gespeichert bleiben, steht in der Datenschutzerklärung.',
        'Seasons: Die Spielleitung kündigt das Ende einer Season an; über jedem Reiter steht dann, wann sie endet. Zu diesem Zeitpunkt gibt es keine Ticks mehr, und die Rangliste ist der Endstand. Ist eine Siegbedingung eingeschaltet, gewinnt die Season vorzeitig, wer lange genug einen großen Teil aller Punkte hält; der Season-Hinweis zeigt, wer darauf zusteuert. Danach startet die nächste Season mit neuer Galaxie, sofort oder nach einer Pause, in der die alte Galaxie eingefroren sichtbar bleibt.',
        'Die Hall of Fame (Rangliste und Startseite) zeigt für jede beendete Season den Sieger und die Endrangliste. Deine eigenen Plätze und Punkte findest du im Reiter „Konto“ unter „Meine Seasons“.',
        'Welten: Der Server bietet mehrere Welten mit eigenem Tempo, z. B. eine Stunde oder 30 Minuten je Tick. Jede Welt hat ihre eigene Galaxie, ihre eigenen Seasons, ihren Chat und ihre Hall of Fame. Auf der Startseite wählst du die Welt; dein Konto gilt in allen, und in jeder gründest du ein eigenes Imperium. Im Spiel wechselst du mit dem Auswahlfeld „Welt: …“ neben der Tick-Anzeige (auf dem Smartphone im Menü) ohne neue Anmeldung direkt in eine andere Welt oder ins Einzelspiel; „Zur Weltauswahl“ führt zurück zur Startseite. Rufst du das Spiel später wieder auf, landest du gleich in der zuletzt gespielten Welt. Eine neue Welt kann zu einem festen Termin öffnen; bis dahin zeigt die Startseite „öffnet am …“ oder „Termin folgt“, und zur Eröffnung starten alle gleichzeitig.',
        `Wer einer laufenden Partie beitritt, bekommt einen Ausgleich: Quadranten bis zu ${v.lateShare} des Durchschnitts aller Imperien, Kapital zum Bebauen und einen längeren Anfängerschutz. Dazu kommen ${v.lateProtectionShare} der bisherigen Spieldauer, höchstens ${v.lateMaxProtection} Ticks.`,
      ],
    },
    alliances: {
      title: 'Allianzen',
      summary: (v: HelpValues) => [
        `Online schließt du dich mit anderen Spielern zu einer Allianz von bis zu ${v.allianceMax} Mitgliedern zusammen. Mitglieder greifen sich nicht an und spionieren sich nicht aus.`,
        'Ihr habt einen eigenen Chat-Kanal, erfahrt von Angriffen auf Mitglieder und teilt Aufklärungsberichte.',
      ],
      facts: (v: HelpValues): [string, string][] => [
        ['Mitglieder', `höchstens ${v.allianceMax}`],
        ['Schutz nach Austritt oder Rauswurf', `${v.allianceExitProtection} Ticks`],
        ['Wiedereintritt in dieselbe Allianz', `nach ${v.allianceRejoin} Ticks`],
        ['Gründer inaktiv, Übergabe nach', `${v.allianceFounderInactive} Ticks`],
      ],
      body: (v: HelpValues) => [
        `Im Reiter „Allianz“ gründest du mit Name und Kürzel eine Allianz für bis zu ${v.allianceMax} Spieler. Das Kürzel steht überall hinter dem Namen der Mitglieder; ein Klick darauf zeigt Gründer, Platz und Mitglieder der Allianz.`,
        'Im Profil legt der Gründer eine kurze Beschreibung fest und wie neue Mitglieder dazukommen: offen (jeder darf direkt beitreten), auf Bewerbung oder nur auf Einladung. In der Liste aller Allianzen trittst du offenen Allianzen bei oder bewirbst dich; der Gründer nimmt Bewerbungen an oder lehnt sie ab. Einladen und Entfernen darf nur er.',
        'Mitglieder können sich weder angreifen noch ausspionieren. Wird ein Mitglied angegriffen, erfahren die anderen nach dem Kampf, wer angegriffen hat und wie es ausging, auch im Allianz-Chat; getarnte Angreifer bleiben unbekannt.',
        'Aufklärungsberichte teilst du gezielt: per Häkchen beim Start der Spionage (die Vorgabe stellst du in den Einstellungen ein) oder nachträglich mit „Mit Allianz teilen“ am Bericht. Geteilte Berichte stehen in den Berichten unter „Allianz“ und mit Quelle in der Aufklärung, im Angriffsformular und im Kampfrechner. Im Chat hat die Allianz einen eigenen Kanal „Berichte“: Dort meldet das System neu geteilte Aufklärung, Angriffe auf Mitglieder und entdeckte Flotten im Anflug auf einen von euch.',
        `Nach Austritt oder Rauswurf greift ihr euch ${v.allianceExitProtection} Ticks lang nicht an, und in dieselbe Allianz geht es erst nach ${v.allianceRejoin} Ticks zurück. Fliegt eine Flotte einer Allianz auf dich zu, kannst du ihr erst danach beitreten.`,
        `Die Mitgliederliste zeigt Rasse und Quadranten, wann jemand zuletzt aktiv war und wie lange sein Anfängerschutz noch läuft. Verlässt der Gründer die Allianz oder ist er ${v.allianceFounderInactive} Ticks lang inaktiv, übernimmt das am längsten dabei gebliebene aktive Mitglied. Verlässt das letzte Mitglied die Allianz, wird sie aufgelöst.`,
        'Die Allianz-Rangliste unter „Rangliste“ ordnet alle Allianzen nach der Summe der Punkte ihrer Mitglieder. KI-Imperien bilden untereinander eigene kleine Allianzen und teilen ihre Aufklärung; mit Spielern verbünden sie sich nicht. In der Rangliste der Imperien sind die Mitglieder deiner eigenen Allianz farbig hinterlegt und mit „Verbündet“ markiert.',
      ],
    },
  },
};

export const gameplay = {
  title: 'Spielanleitung',
  link: 'Spielanleitung',
  helpLink: 'Spielanleitung mit Bildern',
  helpIntro: 'Ein Rundgang durch alle Ansichten mit Screenshots:',
  backToGame: 'Zurück zum Spiel',
  backToStart: 'Zurück zum Start',
};
