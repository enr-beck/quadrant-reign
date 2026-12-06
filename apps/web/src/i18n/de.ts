/**
 * Deutsche Texte. Diese Datei legt die Struktur fest (Typ `Messages`); jede weitere Sprache
 * muss sie vollständig erfüllen – fehlende Texte meldet der Typecheck.
 * Zahlen kommen bereits formatiert als Text an (Formatierung je Sprache in i18n.ts).
 */
import type {
  BuildingId,
  RaceId,
  RaceModifiers,
  Reason,
  ResearchId,
  MissionId,
  ShipKind,
  ShipTypeId,
  SpyMission,
  TradeSide,
} from '@quadrant-reign/game-core';
import type { OnlineError } from '../game/online';
import type { ThemeId } from '../theme/themes';
import { added, changed, fixed, type NewsKind } from './newsItems';

type N = string;

/** Zahlenwerte für die Hilfe, bereits formatiert (kommen aus den Konstanten in game-core). */
export interface HelpValues {
  startQuadrants: N; startCredits: N; startTitanium: N;
  spaceportCredits: N; mineTitanium: N; dockCapacity: N; capacityPerQuadrant: N;
  scoutPerPercent: N; scoutMax: N; hallPerPercent: N; hallMax: N;
  annexBase: N; annexPerQuadrant: N;
  tier1Cost: N; tier1Ticks: N; tier2Cost: N; tier2Ticks: N; tier3Cost: N; tier3Ticks: N; researchGrowth: N;
  travelTicks: N; conquestRate: N; minQuadrants: N;
  spyActions: N; newbieTicks: N; corridorMin: N; corridorMax: N; cooldown: N; revengeTicks: N;
  lateShare: N; lateProtectionShare: N; lateMaxProtection: N;
  tutorialCount: N; missionCount: N;
  marketBase: N; marketFee: N; marketMin: N; marketMax: N; marketRecovery: N;
}

export const de = {
  common: {
    credits: 'Credits',
    titanium: 'Titanium',
    creditsShort: 'Cr',
    titaniumShort: 'Ti',
    none: 'keine',
    close: 'Schließen',
    build: 'Bauen',
    count: (what: string) => `Anzahl ${what}`,
    max: 'Max',
    maxLabel: (field: string) => `Höchstwert für ${field}`,
    maxTitle: (n: N) => `Höchstens ${n} möglich`,
    maxNone: 'Derzeit nicht möglich',
    ticksShort: (n: N) => `${n} T`,
    ticksLeft: (n: N) => `noch ${n} Tick(s)`,
    perTick: (n: N) => `+${n} / Tick`,
    tick: (n: N) => `Tick ${n}`,
    countOf: (n: N, what: string) => `${n}× ${what}`,
  },

  races: {
    terran: { name: 'Terraner', description: 'Ausgewogen mit starker Wirtschaft.' },
    drakonid: { name: 'Drakoniden', description: 'Offensive Kriegerrasse.' },
    elonid: { name: 'Eloniden', description: 'Meister der Spionage.' },
    collective: { name: 'Tech-Kollektiv', description: 'Masse und günstiger Bau.' },
  } satisfies Record<RaceId, { name: string; description: string }>,

  buildings: {
    spaceport: 'Weltraumhafen',
    titaniumMine: 'Titanium-Mine',
    dock: 'Dock',
    scoutStation: 'Späher-Station',
    constructionHall: 'Konstruktionshalle',
  } satisfies Record<BuildingId, string>,

  ships: {
    terranPatrolFighter: 'Patrouillenjäger',
    terranFrigate: 'Geleitfregatte',
    terranDestroyer: 'Zerstörer',
    terranBattlecruiser: 'Schlachtkreuzer',
    terranShadowRunner: 'Schattenläufer',
    drakonidClawFighter: 'Klauenjäger',
    drakonidScaleFrigate: 'Schuppenfregatte',
    drakonidFlameCruiser: 'Flammenkreuzer',
    drakonidWyrmDreadnought: 'Lindwurm-Schlachtschiff',
    drakonidMistStalker: 'Nebelpirscher',
    elonidLightGlider: 'Lichtgleiter',
    elonidPrismFrigate: 'Prismafregatte',
    elonidSpectralCruiser: 'Spektralkreuzer',
    elonidStarArk: 'Sternenarche',
    elonidWhisperScout: 'Flüsterkundschafter',
    collectiveDrone: 'Arbeitsdrohne',
    collectiveSwarmFighter: 'Schwarmjäger',
    collectiveMonolith: 'Monolith',
    collectiveConstructColossus: 'Konstrukt-Koloss',
    collectiveProbeNode: 'Sondenknoten',
  } satisfies Record<ShipTypeId, string>,

  /** `effect` bekommt die Wirkung pro Stufe (Prozent bereits formatiert bzw. Anzahl) */
  research: {
    weaponTech: { name: 'Waffentechnologie', effect: (v: N) => `+${v} Angriff pro Stufe` },
    defenseBelt: { name: 'Verteidigungsgürtel', effect: (v: N) => `+${v} Verteidigung pro Stufe` },
    reinforcedShields: { name: 'Verstärkte Schilde', effect: (v: N) => `−${v} Kampfverluste pro Stufe` },
    economicDevelopment: { name: 'Wirtschaftsentwicklung', effect: (v: N) => `+${v} Hafen-Einnahmen pro Stufe` },
    deepDrilling: { name: 'Tiefenbohrer', effect: (v: N) => `+${v} Minen-Einnahmen pro Stufe` },
    modularShipyards: { name: 'Modulare Werften', effect: (v: N) => `−${v} Tick Schiffsbauzeit pro Stufe` },
    extendedCapacity: { name: 'Erweiterte Planetenkapazität', effect: (v: N) => `+${v} Schiffskapazität pro Quadrant und Stufe` },
    cloakingFields: { name: 'Tarnfelder', effect: (v: N) => `+${v} Spionageangriff pro Stufe` },
    defenseGrid: { name: 'Abwehrnetz', effect: (v: N) => `+${v} Spionageabwehr pro Stufe` },
    hyperdrive: { name: 'Hyperraumantrieb', effect: (v: N) => `−${v} Tick Flugzeit je Richtung pro Stufe` },
    colonialAdministration: { name: 'Kolonialverwaltung', effect: (v: N) => `−${v} Quadrantenkosten pro Stufe` },
  } satisfies Record<ResearchId, { name: string; effect: (v: N) => string }>,

  raceGuide: {
    bonuses: 'Boni',
    ship: 'Schiff',
    kind: 'Art',
    attack: 'Angriff',
    defense: 'Verteidigung',
    credits: 'Credits',
    titanium: 'Titanium',
    buildTime: 'Bauzeit',
    kinds: { combat: 'Kampf', spy: 'Spionage' } satisfies Record<ShipKind, string>,
    ticks: (n: N) => `${n} Ticks`,
    withBase: (value: N, base: N) => `${value} (${base})`,
  },

  modifiers: {
    attack: 'Angriff',
    defense: 'Verteidigung',
    combatLosses: 'Kampfverluste',
    conqueredQuadrants: 'eroberte Quadranten',
    creditsProduction: 'Credits-Produktion',
    annexCost: 'Quadranten-Kosten',
    shipCapacity: 'Schiffskapazität',
    combatShipCost: 'Kampfschiff-Kosten',
    spyShipCost: 'Spionageschiff-Kosten',
    spyAttack: 'Spionageangriff',
    spyDefense: 'Spionageabwehr',
    spyLosses: 'Spionageverluste',
    extraSpyActionsPerTick: 'Spionageaktion/Tick',
  } satisfies Record<keyof RaceModifiers, string>,

  reasons: {
    UNKNOWN_EMPIRE: 'Unbekanntes Imperium',
    UNKNOWN_ACTION: 'Unbekannte Aktion',
    INVALID_COUNT: 'Ungültige Anzahl',
    UNKNOWN_BUILDING: 'Unbekannte Einrichtung',
    UNKNOWN_SHIP_TYPE: 'Unbekannter Schiffstyp',
    UNKNOWN_RESEARCH: 'Unbekannte Forschung',
    WRONG_RACE: 'Schiffstyp gehört zu einer anderen Rasse',
    INSUFFICIENT_CREDITS: 'Nicht genug Credits',
    INSUFFICIENT_TITANIUM: 'Nicht genug Titanium',
    NO_FREE_QUADRANTS: 'Nicht genug freie Quadranten',
    NOT_ENOUGH_BUILDINGS: 'Nicht genug Einrichtungen vorhanden',
    INSUFFICIENT_CAPACITY: 'Schiffskapazität reicht nicht',
    RESEARCH_IN_PROGRESS: 'Es läuft bereits eine Forschung',
    RESEARCH_MAX_LEVEL: 'Höchststufe bereits erreicht',
    RESEARCH_LOCKED: 'Voraussetzungen noch nicht erfüllt',
    UNKNOWN_TARGET: 'Unbekanntes Ziel',
    SELF_TARGET: 'Eigenes Imperium kann nicht Ziel sein',
    ATTACKER_PROTECTED: 'Während des Anfängerschutzes nicht möglich',
    TARGET_PROTECTED: 'Ziel steht unter Anfängerschutz',
    TARGET_TOO_SMALL: 'Ziel ist zu klein (Größenkorridor)',
    TARGET_TOO_LARGE: 'Ziel ist zu groß (Größenkorridor)',
    ATTACK_COOLDOWN: 'Ziel wurde kürzlich angegriffen (Cooldown)',
    EMPTY_FLEET: 'Keine Schiffe ausgewählt',
    NOT_A_COMBAT_SHIP: 'Nur Kampfschiffe können angreifen',
    NOT_ENOUGH_SHIPS: 'Nicht genug Schiffe im Heimatsektor',
    UNKNOWN_SPY_MISSION: 'Unbekannte Mission',
    UNKNOWN_TRADE_SIDE: 'Unbekannte Handelsart',
    MARKET_PRICE_LIMIT: 'Zu große Menge – der Kurs würde seine Grenze überschreiten',
    NOT_ENOUGH_SPIES: 'Nicht genug Spionageschiffe',
    NO_SPY_ACTIONS_LEFT: 'Keine Spionageaktion mehr in diesem Tick',
    INVALID_VALUE: 'Nur ganze Zahlen ab 0 (Quadranten ab 1) bis 1 Billion',
    NO_CHANGES: 'Keine Änderungen',
  } satisfies Record<Reason, string>,

  online: {
    NOT_CONNECTED: 'Keine Verbindung zum Server',
    CONNECTION_FAILED: 'Server nicht erreichbar',
    REPLACED: 'Dein Imperium wurde in einem anderen Fenster geöffnet',
    INVALID_MESSAGE: 'Der Server hat eine Nachricht nicht verstanden',
    PROTOCOL_MISMATCH: 'Server und Spiel haben unterschiedliche Versionen',
    NOT_JOINED: 'Noch nicht beigetreten',
    ALREADY_JOINED: 'Bereits beigetreten',
    UNKNOWN_TOKEN: 'Dein Imperium ist auf diesem Server nicht bekannt',
    INVALID_NAME: 'Ungültiger Name oder Rasse',
    GAME_FULL: 'Die Partie ist voll',
    RATE_LIMITED: 'Zu viele Befehle in kurzer Zeit – bitte kurz warten',
    TOO_MANY_EMPIRES: 'Von deiner Adresse wurden zuletzt zu viele Imperien gegründet – bitte später erneut versuchen',
    CHAT_RATE_LIMITED: 'Zu viele Chatnachrichten in kurzer Zeit – bitte kurz warten',
    INVALID_CHAT: 'Die Chatnachricht ist leer oder zu lang',
    NOT_ADMIN: 'Keine Admin-Rechte',
  } satisfies Record<OnlineError | 'NOT_CONNECTED', string>,

  missions: {
    recon: 'Aufklärung',
    theft: 'Ressourcenraub',
    sabotage: 'Sabotage',
  } satisfies Record<SpyMission, string>,

  events: {
    questCompleted: (title: string, reward: string) => `Auftrag erfüllt: ${title} – Belohnung ${reward}`,
    annexed: (n: N, cost: N) => `${n} Quadrant(en) für ${cost} Credits annektiert`,
    demolished: (n: N, building: string) => `${n}× ${building} abgerissen`,
    completed: (n: N, what: string) => `${n}× ${what} fertiggestellt`,
    researchCompleted: (research: string, level: N) => `${research} erreicht Stufe ${level}`,
    tradeBought: (titanium: N, credits: N, price: N) => `${titanium} Titanium für ${credits} Credits gekauft – Kurs jetzt ${price}`,
    tradeSold: (titanium: N, credits: N, price: N) => `${titanium} Titanium für ${credits} Credits verkauft – Kurs jetzt ${price}`,
    fleetLaunched: (id: N, target: string, tick: N) => `Flotte #${id} gegen ${target} gestartet – Ankunft Tick ${tick}`,
    fleetReturned: (id: N, ships: string) => `Flotte #${id} zurückgekehrt: ${ships}`,
    attackWon: (target: string, n: N) => `Angriff auf ${target} erfolgreich – ${n} Quadranten erobert`,
    attackRepelled: (target: string) => `Angriff auf ${target} abgewehrt`,
    defenseLost: (attacker: string, n: N) => `${attacker} hat uns besiegt – ${n} Quadranten verloren`,
    defenseWon: (attacker: string) => `Angriff von ${attacker} abgewehrt`,
    revengeUntil: (tick: N) => ` · Racherecht bis Tick ${tick}`,
    spyReport: (mission: string, target: string, success: boolean, lost: N, sent: N) =>
      `${mission} bei ${target} ${success ? 'erfolgreich' : 'gescheitert'} – ${lost} von ${sent} Spionen verloren`,
    spyIncidentUnknown: (mission: string) => `Feindliche ${mission} bemerkt – Täter unbekannt`,
    spyIncidentRepelled: (mission: string, attacker: string | null) =>
      attacker ? `${mission} von ${attacker} abgewehrt` : `${mission} abgewehrt`,
    adminAdjusted: 'Die Spielleitung hat dein Imperium angepasst',
  },

  app: {
    tabs: {
      overview: 'Kommandozentrale',
      quadrants: 'Quadranten',
      shipyard: 'Werft & Flotte',
      research: 'Forschung',
      market: 'Markt',
      galaxy: 'Galaxie',
      ranking: 'Rangliste',
      help: 'Hilfe',
      news: 'Neuigkeiten',
      reports: 'Berichte',
      chat: 'Chat',
      admin: 'Admin',
    },
    tabsLabel: 'Ansichten',
    leave: 'Partie verlassen',
    newGame: 'Neues Spiel',
    confirmNewGame: 'Aktuelles Spiel verwerfen und ein neues beginnen?',
  },

  settings: {
    language: 'Sprache',
    theme: 'Theme',
    themes: {
      blue: 'Retro-Sci-Fi Blau',
      terminal: 'Terminal Grün',
      imperial: 'Imperial Rot/Gold',
      light: 'Hell',
    } satisfies Record<ThemeId, string>,
  },

  status: {
    tick: 'Tick',
    quadrants: 'Quadranten',
    capacity: 'Kapazität',
    protection: 'Schutz',
    free: (n: N) => `${n} frei`,
    protectedUntil: (n: N) => `bis Tick ${n}`,
    unprotected: 'keiner',
    nextTickButton: 'Nächster Tick ▸',
    auto: 'Auto',
    autoOff: 'aus',
    seconds: (n: N) => `${n} s`,
    nextTick: 'Nächster Tick',
    secondsLabel: 'Sekunden bis zum nächsten Tick',
    every: (n: N) => `alle ${n} s`,
    online: '● online',
    reconnecting: '○ Verbindung wird wiederhergestellt …',
    dismiss: 'Hinweis schließen',
  },

  newGame: {
    tagline: 'Ein tick-basiertes Weltraum-Strategiespiel',
    incompatible: 'Der gespeicherte Spielstand stammt aus einer älteren Version und wurde verworfen.',
    corrupt: 'Der gespeicherte Spielstand war beschädigt und wurde verworfen.',
    modeLabel: 'Spielmodus',
    local: 'Einzelspieler',
    online: 'Online',
    savedEmpire: 'Gespeichertes Imperium',
    onServer: (url: string) => `auf ${url}`,
    resume: 'Fortsetzen',
    forget: 'Vergessen',
    name: 'Name deines Imperiums',
    defaultName: 'Kommandant',
    race: 'Rasse',
    opponents: 'Gegner (KI)',
    seed: 'Seed (optional)',
    seedPlaceholder: 'zufällig',
    server: 'Server',
    start: 'Spiel starten',
    connecting: 'Verbinde …',
    join: 'Partie beitreten',
  },

  quests: {
    title: (n: N, total: N) => `Auftrag ${n} von ${total}`,
    tutorial: 'Tutorial',
    allDone: 'Alle Aufträge erledigt. Weiter so!',
    allDoneTitle: 'Aufträge',
    progressLabel: 'Auftragsfortschritt',
    progress: (current: N, target: N) => `${current} / ${target}`,
    reward: 'Belohnung:',
    open: 'Hingehen',
    items: {
      buildSpaceports: { title: (n: N) => `Baue ${n} Weltraumhäfen`, hint: 'Weltraumhäfen bringen Credits in jedem Tick. Bau sie unter „Quadranten“ auf freien Quadranten.' },
      buildMines: { title: (n: N) => `Baue ${n} Titanium-Minen`, hint: 'Schiffe und manche Einrichtungen kosten Titanium. Minen liefern es in jedem Tick.' },
      annexQuadrants: { title: (n: N) => `Erweitere dein Imperium auf ${n} Quadranten`, hint: 'Jede Einrichtung braucht einen eigenen Quadranten. Neue Quadranten annektierst du unter „Quadranten“.' },
      buildFleet: { title: (n: N) => `Baue ${n} Kampfschiffe`, hint: 'Kampfschiffe verteidigen deinen Heimatsektor und greifen andere Imperien an. Du baust sie in der Werft.' },
      firstResearch: { title: () => 'Schließe eine Forschung ab', hint: 'Forschung verbessert dein Imperium dauerhaft. Starte unter „Forschung“ eine Technologie der Ebene 1.' },
      buildSpies: { title: (n: N) => `Baue ${n} Spionageschiffe`, hint: 'Spionageschiffe klären Gegner auf, stehlen Ressourcen oder sabotieren Flotten. Sie stehen in der Werft unten.' },
      firstSpyMission: { title: () => 'Starte eine Spionagemission', hint: 'In der Galaxie stehen erreichbare Ziele. Eine Aufklärung zeigt dir, wie stark ein Gegner ist.' },
      firstAttack: { title: () => 'Greife ein anderes Imperium an', hint: 'Wähle in der Galaxie ein Ziel und schicke Kampfschiffe los. Gewinnst du, eroberst du Quadranten.' },
      reach100Quadrants: { title: (n: N) => `Erreiche ${n} Quadranten`, hint: 'Ein größeres Imperium produziert mehr. Annektiere weiter und bebaue die neuen Quadranten.' },
      researchTier2: { title: () => 'Erforsche eine Technologie der Ebene 2', hint: 'Ebene 2 braucht Vorstufen aus Ebene 1. Die Forschungsansicht zeigt, was noch fehlt.' },
      buildScoutStations: { title: (n: N) => `Baue ${n} Späher-Stationen`, hint: 'Späher-Stationen stärken Angriff und Verteidigung, je größer ihr Anteil an deinen Quadranten ist.' },
      reach200Quadrants: { title: (n: N) => `Erreiche ${n} Quadranten`, hint: 'Kolonialverwaltung aus Ebene 3 macht neue Quadranten günstiger.' },
      researchTier3: { title: () => 'Erforsche eine Technologie der Ebene 3', hint: 'Ebene 3 bietet Hyperraumantrieb und Kolonialverwaltung.' },
    } satisfies Record<MissionId, { title: (n: N) => string; hint: string }>,
  },

  help: {
    searchLabel: 'Hilfe durchsuchen',
    searchPlaceholder: 'Suchbegriff, z. B. Spionage',
    contents: 'Themen',
    noResults: (q: string) => `Nichts gefunden für „${q}“.`,
    results: (n: N) => `${n} Thema/Themen gefunden`,
    topics: {
      basics: {
        title: 'Grundlagen',
        body: (v: HelpValues) => [
          `Das Spiel läuft in Ticks. In jedem Tick produzieren deine Einrichtungen Credits und Titanium, und laufende Bauvorhaben, Forschungen und Flotten kommen einen Schritt voran.`,
          `Du startest mit ${v.startQuadrants} Quadranten, ${v.startCredits} Credits und ${v.startTitanium} Titanium. Ziel ist, dein Imperium auszubauen und in der Rangliste aufzusteigen.`,
          'Im Einzelspiel löst du Ticks mit „Nächster Tick“ aus oder schaltest den Auto-Tick ein. Online laufen die Ticks auf dem Server.',
          'Jeder Reiter hat eine eigene Adresse, z. B. #market für den Markt oder #help/combat für ein Hilfe-Thema. Auch einzelne Berichte (#reports/…) und Versionen der Neuigkeiten (#news/…) haben eine. Lesezeichen und Links führen direkt dorthin, die Zurück-Taste des Browsers wechselt zum vorigen Reiter.',
        ],
      },
      races: {
        title: 'Rassen & ihre Schiffe',
        body: () => [
          'Die Rasse wählst du beim Start, sie gilt für die ganze Partie. Jede Rasse hat feste Boni, vier eigene Kampfschiffe und ein Spionageschiff. Schiffe anderer Rassen kannst du nicht bauen.',
          'Angriff und Verteidigung wirken auf alle Kampfschiffe und kommen zu Forschung und Späher-Stationen hinzu. Mit geringeren Kampfverlusten verlierst du in jedem Kampf weniger eigene Schiffe, mit mehr eroberten Quadranten gewinnst du bei einem erfolgreichen Angriff mehr Land.',
          'Spionageangriff stärkt deine Missionen, Spionageabwehr schützt dich vor fremden. Geringere Spionageverluste kosten dich weniger Spione je Mission, und eine zusätzliche Spionageaktion erlaubt eine Mission mehr je Tick.',
          'Kostenboni senken den Preis von Schiffen und neuen Quadranten, zusätzlich zum Rabatt der Konstruktionshallen. Die Credits-Produktion gilt für alle Weltraumhäfen, die Schiffskapazität für deine gesamte Kapazität.',
          'Die Tabellen zeigen die Werte mit Rassenbonus, in Klammern den Grundwert, wenn er abweicht. Forschung, Späher-Stationen und Konstruktionshallen kommen im Spiel noch hinzu. Beim Spionageschiff stehen unter Angriff und Verteidigung sein Spionageangriff und seine Spionageabwehr.',
        ],
      },
      quadrants: {
        title: 'Quadranten',
        body: (v: HelpValues) => [
          'Auf jedem Quadranten steht höchstens eine Einrichtung. Freie Quadranten brauchst du für neue Einrichtungen.',
          `Neue Quadranten annektierst du gegen Credits. Der nächste kostet ${v.annexBase} Credits plus ${v.annexPerQuadrant} Credits je Quadrant, den du schon besitzt. Rassen und die Forschung Kolonialverwaltung senken die Kosten.`,
          'Durch erfolgreiche Angriffe eroberst du Quadranten von anderen Imperien.',
        ],
      },
      buildings: {
        title: 'Einrichtungen',
        body: (v: HelpValues) => [
          `Weltraumhafen: +${v.spaceportCredits} Credits pro Tick. Titanium-Mine: +${v.mineTitanium} Titanium pro Tick.`,
          `Dock: +${v.dockCapacity} Schiffskapazität. Ohne Docks hast du ${v.capacityPerQuadrant} Plätze je Quadrant.`,
          `Späher-Station: +${v.scoutPerPercent} Angriff und Verteidigung je Prozent deiner Quadranten mit Späher-Stationen, höchstens +${v.scoutMax}.`,
          `Konstruktionshalle: −${v.hallPerPercent} Schiffskosten je Prozent deiner Quadranten mit Konstruktionshallen, höchstens −${v.hallMax}.`,
          'Abreißen gibt den Quadranten frei, erstattet aber keine Kosten.',
        ],
      },
      ships: {
        title: 'Schiffe & Werft',
        body: () => [
          'Jede Rasse hat vier eigene Kampfschiffe und ein Spionageschiff. Kampfschiffe haben Angriff und Verteidigung, Spionageschiffe Spionageangriff und -verteidigung.',
          'Alle Schiffe belegen Kapazität, auch solche im Bau und in Flotten. Mehr Kapazität bringen Quadranten, Docks und Erweiterte Planetenkapazität.',
          '„Max“ wählt die größte Anzahl, die Ressourcen und Kapazität erlauben.',
        ],
      },
      research: {
        title: 'Forschung',
        body: (v: HelpValues) => [
          `Der Forschungsbaum hat drei Ebenen. Ebene 1 kostet ${v.tier1Cost} Credits und dauert ${v.tier1Ticks} Ticks je Stufe, Ebene 2 ${v.tier2Cost} Credits und ${v.tier2Ticks} Ticks, Ebene 3 ${v.tier3Cost} Credits und ${v.tier3Ticks} Ticks.`,
          `Jede erreichte Stufe verteuert nur die nächste Stufe derselben Forschung, um ${v.researchGrowth} der Grundkosten. Jede Forschung hat eine Höchststufe.`,
          'Ab Ebene 2 brauchen Forschungen Vorstufen. Es läuft immer nur eine Forschung gleichzeitig.',
        ],
      },
      espionage: {
        title: 'Spionage & Sabotage',
        body: (v: HelpValues) => [
          'Aufklärung zeigt Ressourcen, Einrichtungen, Schiffe und Forschung des Ziels. Ressourcenraub stiehlt einen Teil der Credits und des Titaniums. Sabotage zerstört Kampfschiffe.',
          'Die Erfolgschance hängt von deinem Spionageangriff gegen die Spionageabwehr des Ziels ab. Raub und Sabotage sind schwerer als Aufklärung. Bei Misserfolg gehen mehr Spione verloren, und das Ziel erfährt, wer es war.',
          `Du hast ${v.spyActions} Spionageaktion(en) pro Tick. Die Eloniden haben eine zusätzliche.`,
        ],
      },
      combat: {
        title: 'Angriff & Kampf',
        body: (v: HelpValues) => [
          `Eine Angriffsflotte fliegt ${v.travelTicks} Ticks zum Ziel und genauso lange zurück. Der Hyperraumantrieb verkürzt das.`,
          'Beim Eintreffen kämpft deine Flotte gegen die Schiffe im Heimatsektor des Ziels und dessen Grundverteidigung. Beide Seiten schwanken leicht zufällig.',
          `Ein Sieg erobert ${v.conquestRate} der Quadranten des Ziels. Kein Imperium fällt unter ${v.minQuadrants} Quadranten. Beide Seiten verlieren Schiffe, der Verlierer mehr.`,
        ],
      },
      protection: {
        title: 'Schutzregeln',
        body: (v: HelpValues) => [
          `Anfängerschutz: Die ersten ${v.newbieTicks} Ticks kannst du weder angegriffen noch ausspioniert werden. Du selbst kannst in dieser Zeit auch niemanden angreifen.`,
          `Punktekorridor: Du kannst nur Imperien mit ${v.corridorMin} bis ${v.corridorMax} deiner eigenen Punkte angreifen oder ausspionieren.`,
          `Dasselbe Ziel kannst du erst ${v.cooldown} Ticks nach deinem letzten Angriff wieder angreifen.`,
          `Racherecht: Wirst du angegriffen, darfst du den Angreifer ${v.revengeTicks} Ticks lang auch außerhalb des Punktekorridors angreifen und ausspionieren. Dein erster Gegenangriff verbraucht das Recht; Anfängerschutz und Wartezeit gelten weiter.`,
        ],
      },
      quests: {
        title: 'Aufträge & Tutorial',
        body: (v: HelpValues) => [
          `Die Kommandozentrale zeigt deinen aktuellen Auftrag. Die ersten ${v.tutorialCount} der ${v.missionCount} Aufträge führen als Tutorial durch das Spiel.`,
          'Ein erfüllter Auftrag wird am Ende des Ticks automatisch belohnt, danach erscheint der nächste. „Hingehen“ öffnet die passende Ansicht.',
        ],
      },
      market: {
        title: 'Markt',
        body: (v: HelpValues) => [
          'Am Markt tauschst du Titanium gegen Credits und umgekehrt. Alle Imperien handeln mit demselben Kurs, auch die KI.',
          `Der Grundkurs liegt bei ${v.marketBase} Credits je Titanium. Kaufen hebt den Kurs, Verkaufen senkt ihn – je größer der Handel, desto stärker. Du zahlst den Durchschnittskurs über die ganze Menge.`,
          `Auf jeden Handel kommt eine Gebühr von ${v.marketFee}. Der Kurs bleibt zwischen ${v.marketMin} und ${v.marketMax} Credits und nähert sich jeden Tick um ${v.marketRecovery} des Abstands wieder dem Grundkurs.`,
        ],
      },
      online: {
        title: 'Online-Partien & Späteinsteiger',
        body: (v: HelpValues) => [
          'Online spielen alle in derselben Galaxie. Ticks laufen auf dem Server weiter, auch wenn du nicht verbunden bist. Mit deinem gespeicherten Zugang kehrst du zu deinem Imperium zurück.',
          'Im Reiter „Chat“ schreibst du allen Spielern der Partie. Der Server bewahrt die letzten Nachrichten auf und begrenzt, wie schnell du schreiben kannst. „Blockieren“ blendet ein Imperium nur in deinem Browser aus.',
          `Wer einer laufenden Partie beitritt, bekommt einen Ausgleich: Quadranten bis zu ${v.lateShare} des Durchschnitts aller Imperien, Kapital zum Bebauen und einen längeren Anfängerschutz. Dazu kommen ${v.lateProtectionShare} der bisherigen Spieldauer, höchstens ${v.lateMaxProtection} Ticks.`,
        ],
      },
    },
  },

  chart: {
    tick: (tick: N) => `Tick ${tick}`,
    startsNextTick: 'Der Verlauf füllt sich ab dem nächsten Tick.',
    showTable: 'Werte als Tabelle',
    tickHeader: 'Tick',
  },

  overview: {
    history: {
      title: 'Verlauf',
      metricLabel: 'Kennzahl',
      metrics: {
        points: 'Punkte',
        rank: 'Platz',
        quadrants: 'Quadranten',
        credits: 'Credits',
        titanium: 'Titanium',
      },
      caption: (metric: N, ticks: N) => `${metric} am Ende jedes Ticks, letzte ${ticks} Ticks`,
      summary: (metric: N, from: N, to: N, first: N, last: N, low: N, high: N) =>
        `${metric} von Tick ${from} bis ${to}: von ${first} auf ${last}, zwischen ${low} und ${high}`,
      rankValue: (rank: N) => `${rank}.`,
    },
    queue: 'In Arbeit',
    researchItem: 'Forschung:',
    noQueue: 'Nichts in Arbeit.',
    fleets: 'Flottenbewegungen',
    arrival: (n: N) => `Ankunft in ${n} Tick(s)`,
    returning: (n: N) => `Rückkehr in ${n} Tick(s)`,
    noFleets: 'Keine Flotten unterwegs.',
    home: 'Im Heimatsektor:',
    recent: 'Letzte Ereignisse',
    noEvents: 'Noch keine Ereignisse.',
  },

  inProgress: {
    buildingsTitle: 'Im Bau',
    noBuildings: 'Keine Einrichtungen im Bau.',
    shipsTitle: 'Schiffe im Bau',
    noShips: 'Keine Schiffe im Bau.',
    researchLevel: (name: string, level: N) => `${name}, Stufe ${level}`,
    progress: (what: string) => `Fortschritt: ${what}`,
    finishAt: (time: string) => `fertig gegen ${time}`,
  },

  quadrants: {
    title: 'Einrichtungen',
    free: (free: N, total: N) => `${free} von ${total} Quadranten frei`,
    building: 'Einrichtung',
    effect: 'Wirkung',
    stock: 'Bestand',
    queued: 'Im Bau',
    share: 'Anteil',
    costEach: 'Kosten je Stück',
    buildTime: 'Bauzeit',
    count: 'Anzahl',
    demolish: 'Abreißen',
    effects: {
      spaceport: (n: N) => `+${n} Credits/Tick (vor Boni)`,
      titaniumMine: (n: N) => `+${n} Titanium/Tick (vor Boni)`,
      dock: (n: N) => `+${n} Schiffskapazität`,
      scoutStation: (pct: string) => `Angriff/Verteidigung: aktuell ${pct}`,
      constructionHall: (pct: string) => `Schiffskosten: aktuell ${pct}`,
    } satisfies Record<BuildingId, (v: string) => string>,
    note: 'Pro Quadrant ist eine Einrichtung möglich. Kosten werden beim Auftrag sofort abgezogen; Abriss erstattet nichts.',
    annexTitle: 'Quadranten annektieren',
    annexCount: 'Anzahl Quadranten',
    cost: 'Kosten:',
    annex: 'Annektieren',
    annexNote: 'Jeder weitere Quadrant wird etwas teurer.',
  },

  shipyard: {
    combatTitle: 'Kampfschiffe',
    spyTitle: 'Spionageschiffe',
    capacity: (used: N, total: N) => `Kapazität ${used} / ${total}`,
    capacityLabel: 'Schiffskapazität',
    ship: 'Schiff',
    attack: 'Angr.',
    defense: 'Vert.',
    spyAttack: 'Spio-A.',
    spyDefense: 'Spio-V.',
    costEach: 'Kosten je Stück',
    buildTime: 'Bauzeit',
    home: 'Heimat',
    away: 'Unterwegs',
    queued: 'Im Bau',
    count: 'Anzahl',
    note: 'Kosten enthalten Rassen- und Konstruktionshallen-Rabatte. Schiffe in Flotten und im Bau belegen ebenfalls Kapazität.',
  },

  market: {
    price: 'Aktueller Kurs je Titanium:',
    deviation: (pct: N, base: N) => `${pct} zum Grundkurs ${base}`,
    sideTitle: { buy: 'Titanium kaufen', sell: 'Titanium verkaufen' } satisfies Record<TradeSide, string>,
    amount: { buy: 'Titanium zum Kaufen', sell: 'Titanium zum Verkaufen' } satisfies Record<TradeSide, string>,
    submit: { buy: 'Kaufen', sell: 'Verkaufen' } satisfies Record<TradeSide, string>,
    pay: 'Du zahlst',
    receive: 'Du erhältst',
    priceAfter: (price: N) => `Kurs danach ${price}`,
    chart: {
      caption: (ticks: N) => `Kursverlauf: Schlusskurs je Tick, letzte ${ticks} Ticks`,
      summary: (from: N, to: N, low: N, high: N, last: N) =>
        `Kursverlauf von Tick ${from} bis ${to}: zwischen ${low} und ${high} Credits, zuletzt ${last}`,
      base: 'Grundkurs',
      priceHeader: 'Schlusskurs',
    },
    note: (fee: N, recovery: N, min: N, max: N) =>
      `Preise enthalten die Gebühr von ${fee}. Große Mengen bewegen den Kurs stärker. Der Kurs bleibt zwischen ${min} und ${max} Credits und nähert sich jeden Tick um ${recovery} des Abstands wieder dem Grundkurs.`,
  },

  researchView: {
    tier: (n: N) => `Ebene ${n}`,
    tierInfo: (ticks: N) => `Dauer je Stufe: ${ticks} Ticks`,
    idle: 'Gerade läuft keine Forschung.',
    technology: 'Technologie',
    effect: 'Wirkung',
    level: 'Stufe',
    levelOf: (level: N, max: N) => `${level} / ${max}`,
    cost: 'Kosten',
    requires: 'Voraussetzung',
    requirement: (research: string, level: N) => `${research} ${level}`,
    maxed: 'Höchststufe',
    start: 'Erforschen',
    note: 'Jede Stufe verteuert nur die nächste Stufe derselben Forschung. Höhere Ebenen kosten mehr, dauern länger und brauchen Vorstufen. Es läuft immer nur eine Forschung gleichzeitig.',
  },

  ranking: {
    title: 'Rangliste',
    ownRank: (rank: N, total: N) => `Dein Platz: ${rank} von ${total}`,
    rank: 'Platz',
    empire: 'Imperium',
    race: 'Rasse',
    score: 'Punkte',
    behind: 'Rückstand',
    status: 'Status',
    you: 'Du',
    ai: 'KI',
    protectedUntil: (n: N) => `Anfängerschutz bis Tick ${n}`,
    treemap: {
      caption: 'Fläche = Punkte, Farbe = Rasse',
      legend: 'Rassen',
      summary: (n: N, top: string, topShare: N, ownShare: N) =>
        `Größe der ${n} Imperien nach Punkten: ${top} hat den größten Anteil mit ${topShare}, dein Anteil beträgt ${ownShare}`,
      rankPoints: (rank: N, points: N) => `${rank}. Platz · ${points} P.`,
      pointsShare: (points: N, share: N) => `${points} Punkte (${share})`,
    },
    note: 'Punkte ergeben sich aus Quadranten, Einrichtungen und Schiffen (auch unterwegs). Gleiche Punkte teilen sich einen Platz; der Rückstand bezieht sich auf das nächstbessere Imperium.',
  },

  galaxy: {
    targetsTitle: 'Erreichbare Ziele',
    blockedTitle: 'Derzeit nicht erreichbar',
    corridorRange: (own: N, min: N, max: N) => `Eigene Punkte: ${own} · erreichbar: ${min} – ${max}`,
    noTargets: 'Derzeit liegt kein Imperium ohne Anfängerschutz in deinem Punktebereich.',
    ownProtected: (n: N) => `Du stehst bis Tick ${n} unter Anfängerschutz: Bis dahin kannst du weder angreifen noch spionieren und wirst selbst nicht angegriffen.`,
    afterOwnProtection: 'erreichbar nach Ende deines Anfängerschutzes',
    reason: 'Grund',
    empire: 'Imperium',
    race: 'Rasse',
    score: 'Punkte',
    status: 'Status',
    lastRecon: 'Letzte Aufklärung',
    protectedUntil: (n: N) => `Anfängerschutz bis Tick ${n}`,
    attackable: 'angreifbar',
    cooldown: (n: N) => ` (${n} T)`,
    revenge: (n: N) => `Racherecht · noch ${n} T`,
    revengeTitle: 'Dieses Imperium hat dich angegriffen. Du darfst es auch außerhalb des Punktekorridors angreifen und ausspionieren; dein erster Gegenangriff verbraucht das Recht.',
    spy: 'Spionage',
    attack: 'Angriff',
    player: 'Spieler',
    corridorNote: (min: string, max: string) =>
      `Punkte bestimmen den Größenkorridor: Angriffe und Spionage sind nur gegen Imperien mit ${min} bis ${max} der eigenen Punkte erlaubt.`,
    spyTitle: (name: string) => `Spionage: ${name}`,
    mission: 'Mission',
    spies: 'Spione',
    spiesLabel: 'Anzahl Spione',
    of: (n: N) => ` von ${n}`,
    startMission: 'Mission starten',
    actionsPerTick: (used: N, max: N) => `Aktionen pro Tick: ${used} / ${max}`,
    chance: (pct: string, tick: N) => `geschätzte Erfolgschance ${pct} (laut Aufklärung von Tick ${tick})`,
    chanceUnknown: 'Erfolgschance unbekannt – zuerst aufklären.',
    reconReport: (tick: N) => `Aufklärungsbericht (Tick ${tick})`,
    reconSummary: (q: N, cr: N, ti: N) => `${q} Quadranten · ${cr} Credits · ${ti} Titanium`,
    shipsLabel: 'Schiffe:',
    attackTitle: (name: string) => `Angriff: ${name}`,
    ship: 'Schiff',
    attackValue: 'Angriff',
    available: 'Verfügbar',
    send: 'Entsenden',
    all: 'Alle',
    attackPower: 'Angriffskraft:',
    targetDefense: 'Verteidigung des Ziels:',
    reconTick: (n: N) => `(Aufklärung Tick ${n})`,
    defenseUnknown: 'unbekannt – zuerst aufklären',
    attackNote: (ticks: N, variance: string) =>
      `Flugzeit ${ticks} Ticks je Richtung. Beide Seiten schwanken im Kampf um bis zu ±${variance}. Spionageschiffe kämpfen nicht.`,
    launch: 'Flotte entsenden',
  },

  gameplay: {
    title: 'Spielanleitung',
    link: 'Spielanleitung',
    helpLink: 'Spielanleitung mit Bildern',
    helpIntro: 'Ein Rundgang durch alle Ansichten mit Screenshots:',
    backToGame: 'Zurück zum Spiel',
    backToStart: 'Zurück zum Start',
  },

  chat: {
    intro: 'Nachrichten an alle Spieler dieser Partie. Der Server bewahrt die letzten Nachrichten auf.',
    logLabel: 'Chatnachrichten',
    empty: 'Noch keine Nachrichten. Schreib die erste!',
    you: 'du',
    messageLabel: 'Nachricht',
    placeholder: 'Nachricht an alle …',
    send: 'Senden',
    counter: (n: N, max: N) => `${n}/${max}`,
    offline: 'Keine Verbindung zum Server – Senden ist gerade nicht möglich.',
    block: 'Blockieren',
    blockTitle: (name: string) => `Nachrichten von ${name} in diesem Browser ausblenden`,
    hidden: (n: N) => `${n} Nachricht(en) blockierter Imperien ausgeblendet.`,
    blockedTitle: 'Blockiert',
    blockedIntro: 'Nachrichten dieser Imperien siehst du nicht. Das gilt nur in diesem Browser.',
    unblock: 'Aufheben',
    unreadHint: (n: N) => `${n} ungelesene Chatnachricht(en)`,
  },

  admin: {
    intro: 'Alle Imperien der Partie. Wähle ein Imperium, um seine Werte zu ändern. Jede Änderung wird auf dem Server protokolliert und dem Imperium als Ereignis gemeldet.',
    noAccess: 'Für diese Ansicht fehlen die Admin-Rechte.',
    loading: 'Übersicht wird geladen …',
    missing: 'Dieses Imperium gibt es nicht.',
    tick: (tick: N) => `Tick ${tick}`,
    empire: 'Imperium',
    race: 'Rasse',
    points: 'Punkte',
    quadrants: 'Quadranten',
    ships: 'Schiffe',
    ai: 'KI',
    quadrantsValue: (total: N, free: N) => `${total} (${free} frei)`,
    shipsValue: (home: N, away: N) => `${home} + ${away} unterwegs`,
    editTitle: (name: string) => `Admin: ${name}`,
    back: 'Alle Imperien',
    summary: (race: string, id: string, free: N, used: N, capacity: N, away: N) =>
      `${race} · ${id} · ${free} freie Quadranten · Kapazität ${used}/${capacity} · ${away} Schiffe unterwegs`,
    resources: 'Ressourcen & Quadranten',
    buildings: 'Einrichtungen',
    homeShips: 'Schiffe im Heimatsektor',
    hint: 'Die Felder zeigen die aktuellen Werte. Eine Zahl setzt den neuen Wert, +1000 oder -50 ändert den Wert beim Speichern um diesen Betrag. Gesendet werden nur geänderte Felder. Einrichtungen brauchen freie Quadranten; die Schiffskapazität darf überschritten werden.',
    preview: (value: N) => `→ ${value}`,
    invalidInput: 'Zahl, +Zahl oder -Zahl',
    logTitle: 'Änderungsprotokoll',
    logTitleEmpire: (name: string) => `Änderungen an ${name}`,
    logEmpty: 'Noch keine Änderungen.',
    logTime: 'Zeit',
    logTick: 'Tick',
    logAdmin: 'Admin',
    logChanges: 'Änderungen',
    logNoChange: 'keine Wertänderung',
    logField: (field: string, before: N, after: N) => `${field}: ${before} → ${after}`,
    save: 'Änderungen speichern',
    saving: 'Wird gespeichert …',
    reset: 'Zurücksetzen',
    saved: 'Gespeichert.',
  },

  update: {
    label: 'Neue Version',
    title: 'Eine neue Version ist verfügbar.',
    titleVersion: (version: N) => `Version ${version} ist verfügbar.`,
    body: 'Lade die Seite neu, um sie zu nutzen. Dein Spielstand bleibt erhalten.',
    reload: 'Jetzt neu laden',
    later: 'Später',
  },

  news: {
    intro: 'Was sich im Spiel geändert hat, neueste Version zuerst.',
    newBadge: 'neu',
    newHint: 'Es gibt ungelesene Neuigkeiten',
    version: (version: string) => `Version ${version}`,
    latest: 'aktuell',
    kinds: { added: 'Neu', changed: 'Geändert', fixed: 'Behoben' } satisfies Record<NewsKind, string>,
    entries: {
      '0.23.0': {
        title: 'Admin: Änderungsprotokoll und Zuschläge',
        items: [
          added('Die Admin-Ansicht zeigt ein Änderungsprotokoll: wer wann was an welchem Imperium geändert hat, mit altem und neuem Wert. Im Editor eines Imperiums stehen nur dessen Änderungen.'),
          added('Felder im Admin-Editor nehmen auch +1000 oder -50 an. Der Server rechnet mit dem Wert beim Speichern; eine Vorschau zeigt das Ergebnis.'),
        ],
      },
      '0.22.0': {
        title: 'Admin-Ansicht für Online-Partien',
        items: [
          added('Neuer Reiter „Admin“ für die Spielleitung einer Online-Partie: alle Imperien mit Punkten, Ressourcen, Quadranten und Schiffen auf einen Blick.'),
          added('Die Spielleitung kann Credits, Titanium, Quadranten, Einrichtungen und Schiffe eines Imperiums setzen. Wer Admin ist, legt der Server fest; für alle anderen gibt es den Reiter nicht.'),
          added('Ändert die Spielleitung dein Imperium, steht das unter deinen Ereignissen.'),
        ],
      },
      '0.21.0': {
        title: 'Links zu Berichten und Neuigkeiten',
        items: [
          added('Jeder Bericht hat eine eigene Adresse (#reports/…): Aufklappen setzt sie, die Zurück-Taste klappt wieder zu, nach dem Neuladen bleibt der Bericht offen.'),
          added('In der Kommandozentrale führen Kämpfe und Spionage unter „Letzte Ereignisse“ direkt zum Bericht.'),
          added('Jede Version in den Neuigkeiten hat einen Link (#news/…). „Jetzt neu laden“ zeigt nach einem Update gleich, was neu ist.'),
          fixed('Auf dem Smartphone beginnt das Spiel nach dem Start oben statt auf Höhe des Startknopfs.'),
          fixed('Auf schmalen Smartphones mit breiter Schrift ist das Server-Feld auf dem Startbildschirm nicht mehr breiter als der Bildschirm.'),
        ],
      },
      '0.20.0': {
        title: 'Adressen für alle Ansichten',
        items: [
          added('Jeder Reiter hat eine eigene Adresse (z. B. #market, #galaxy). Lesezeichen und Links öffnen ihn direkt, nach dem Neuladen bleibst du im selben Reiter.'),
          added('Die Zurück-Taste des Browsers wechselt zum vorigen Reiter.'),
          added('Hilfe-Themen haben eigene Adressen wie #help/combat. Ohne laufendes Spiel öffnet sich der verlinkte Reiter nach dem Start.'),
          changed('„Zurück zum Spiel“ in der Spielanleitung führt in den Reiter, in dem du vorher warst.'),
        ],
      },
      '0.19.0': {
        title: 'Chat und Baufortschritt',
        items: [
          added('Online-Partien haben einen Chat: Im Reiter „Chat“ schreibst du allen Spielern der Partie. Nach dem Beitritt siehst du die letzten Nachrichten.'),
          added('Ein Zähler am Reiter zeigt ungelesene Nachrichten. „Blockieren“ blendet ein Imperium in deinem Browser aus und lässt sich wieder aufheben.'),
          added('Quadranten, Werft & Flotte und Forschung zeigen, was gerade gebaut oder erforscht wird, mit Restdauer und Fortschrittsbalken. Online steht dazu die voraussichtliche Uhrzeit.'),
        ],
      },
      '0.18.0': {
        title: 'Rassen im Detail, Etiketten in den Neuigkeiten',
        items: [
          added('Hilfe und Spielanleitung zeigen die Boni jeder Rasse und alle ihre Schiffe mit Angriff, Verteidigung, Kosten und Bauzeit.'),
          added('Jeder Punkt in den Neuigkeiten zeigt, ob etwas neu ist, geändert oder behoben wurde – auch bei älteren Versionen.'),
        ],
      },
      '0.17.0': {
        title: 'Spielanleitung im Spiel',
        items: [
          added('Eine Spielanleitung mit Screenshots, die alle Ansichten vorstellt. Du erreichst sie über „Spielanleitung“ auf dem Startbildschirm und oben im Reiter „Hilfe“.'),
          added('Die Anleitung erscheint in der gewählten Sprache. Beim Lesen läuft dein Spiel weiter, „Zurück zum Spiel“ bringt dich in denselben Reiter.'),
        ],
      },
      '0.16.0': {
        title: 'Hinweis auf neue Versionen',
        items: [
          added('Erscheint eine neue Version, während das Spiel offen ist, zeigt ein Hinweis oben auf der Seite einen Link zum Neuladen. Dein Spielstand bleibt dabei erhalten.'),
          added('„Später“ blendet den Hinweis bis zur nächsten neuen Version aus.'),
        ],
      },
      '0.15.0': {
        title: 'Racherecht',
        items: [
          added('Wirst du angegriffen, darfst du den Angreifer 48 Ticks lang auch außerhalb des Punktekorridors angreifen und ausspionieren, selbst wenn er inzwischen viel größer ist.'),
          added('Dein erster Gegenangriff verbraucht das Recht. Die Galaxie markiert Ziele mit Racherecht, der Kampfbericht nennt, bis wann es gilt.'),
        ],
      },
      '0.14.0': {
        title: 'Verlauf deines Imperiums',
        items: [
          added('Die Kommandozentrale zeigt, wie sich dein Imperium über die letzten 100 Ticks entwickelt hat: Punkte, Platz in der Rangliste, Quadranten, Credits und Titanium.'),
          added('Wähle die Kennzahl über die Knöpfe. Zeig oder tippe auf das Diagramm für den Wert eines Ticks, oder öffne die Werte als Tabelle.'),
        ],
      },
      '0.13.0': {
        title: 'Imperien als Treemap',
        items: [
          added('Die Rangliste zeigt alle Imperien als Kacheln: Je mehr Punkte, desto größer die Kachel. Die Farbe steht für die Rasse.'),
          added('Dein Imperium ist umrandet. Zeig oder tippe auf eine Kachel, um Platz, Rasse und Punkteanteil zu sehen.'),
        ],
      },
      '0.12.0': {
        title: 'Kursgraph',
        items: [
          added('Der Markt zeigt den Kursverlauf der letzten 100 Ticks als Graphen, mit dem Grundkurs zum Vergleich.'),
          added('Zeig oder tippe auf den Graphen, um den Kurs eines Ticks zu sehen. Alle Werte gibt es auch als Tabelle.'),
        ],
      },
      '0.11.0': {
        title: 'Neuigkeiten',
        items: [
          added('Dieser Reiter: Hier steht, was sich im Spiel geändert hat. Ein „neu“ am Reiter zeigt ungelesene Einträge.'),
        ],
      },
      '0.10.0': {
        title: 'Markt',
        items: [
          added('Reiter „Markt“: Titanium gegen Credits kaufen und verkaufen.'),
          added('Der Kurs gilt für alle Imperien. Kaufen hebt ihn, Verkaufen senkt ihn, und jeden Tick kehrt er ein Stück zum Grundkurs zurück.'),
          changed('Auch die KI handelt, wenn ihr Titanium fehlt oder sie zu viel davon hat.'),
        ],
      },
      '0.9.0': {
        title: 'Aufträge, Tutorial und Hilfe',
        items: [
          added('Eine Kette aus Aufträgen mit Belohnungen. Die ersten acht führen als Tutorial durch das Spiel.'),
          added('Reiter „Hilfe“ mit allen Regeln und einer Suche.'),
          added('Wer einer laufenden Online-Partie beitritt, bekommt Startkapital und einen längeren Anfängerschutz.'),
        ],
      },
      '0.8.0': {
        title: 'Forschungsbaum',
        items: [
          added('Neue Forschungen: Tarnfelder, Abwehrnetz, Hyperraumantrieb und Kolonialverwaltung.'),
          changed('Forschung in drei Ebenen mit Voraussetzungen und Höchststufen.'),
          changed('Rassennamen in Galaxie und Rangliste in der Farbe ihrer Fraktion.'),
        ],
      },
      '0.7.0': {
        title: 'Stärkere KI, längere Bauzeiten',
        items: [
          changed('Die KI wächst schneller und forscht gezielter.'),
          changed('Bau-, Schiffs- und Forschungszeiten sind doppelt so lang.'),
          changed('Die Werft trennt Kampf- und Spionageschiffe.'),
        ],
      },
      '0.6.0': {
        title: 'Rangliste, „Max“ und Smartphone',
        items: [
          added('Reiter „Rangliste“ mit allen Imperien nach Punkten.'),
          added('„Max“ wählt beim Bauen und Annektieren die größte mögliche Anzahl.'),
          changed('Die Galaxie zeigt zuerst die Ziele, die du gerade angreifen kannst.'),
          changed('Das Spiel lässt sich bequem auf dem Smartphone spielen.'),
          changed('Online-Partien sind besser gegen Missbrauch geschützt.'),
        ],
      },
      '0.5.0': {
        title: 'Sprachen und Themes',
        items: [
          added('Das Spiel gibt es auf Deutsch und Englisch.'),
          added('Vier Farbthemes zur Auswahl.'),
          changed('Das Spiel heißt jetzt Quadrant Reign.'),
        ],
      },
      '0.4.0': {
        title: 'Online spielen',
        items: [
          added('Online-Partien mit anderen Spielern auf einem gemeinsamen Server.'),
          added('Nach dem Neuladen geht es automatisch in deiner Partie weiter.'),
        ],
      },
      '0.3.0': {
        title: 'Die Oberfläche',
        items: [
          added('Alle Ansichten zum Spielen: Kommandozentrale, Quadranten, Werft, Forschung, Galaxie und Berichte.'),
          added('Auto-Tick, und der Spielstand wird im Browser gespeichert.'),
        ],
      },
      '0.2.0': {
        title: 'Kampf, Spionage und KI',
        items: [
          added('Flotten angreifen lassen und Quadranten erobern.'),
          added('Aufklärung, Diebstahl und Sabotage durch Spionage.'),
          added('KI-Gegner mit eigener Strategie je Rasse und Schutzregeln für schwächere Imperien.'),
        ],
      },
      '0.1.0': {
        title: 'Der Anfang',
        items: [
          added('Vier Rassen, Einrichtungen, Schiffe und Forschung – das Fundament des Spiels.'),
        ],
      },
    },
  },

  reports: {
    title: 'Berichte',
    filters: { all: 'Alle', combat: 'Kampf', espionage: 'Spionage', economy: 'Wirtschaft' },
    missing: 'Dieser Bericht ist nicht mehr vorhanden. Es werden nur die letzten Ereignisse aufbewahrt.',
    attacker: 'Angreifer',
    defender: 'Verteidiger',
    power: 'Kampfkraft',
    powerVs: (a: N, d: N) => `${a} gegen ${d}`,
    attackerLosses: 'Verluste Angreifer',
    defenderLosses: 'Verluste Verteidiger',
    conquered: 'Eroberte Quadranten',
    spies: 'Spione',
    spiesSentLost: (sent: N, lost: N) => `${sent} entsandt, ${lost} verloren`,
    loot: 'Erbeutet',
    stolen: 'Gestohlen',
    resourcesValue: (cr: N, ti: N) => `${cr} Credits, ${ti} Titanium`,
    destroyed: 'Zerstört',
    resources: 'Ressourcen',
    quadrants: 'Quadranten',
    buildings: 'Einrichtungen',
    ships: 'Schiffe',
    empty: 'Keine Berichte.',
  },
};

export type Messages = typeof de;
