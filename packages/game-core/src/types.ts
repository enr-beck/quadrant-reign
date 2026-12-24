import type { RngState } from './rng';

// ---------------------------------------------------------------------------
// IDs
// ---------------------------------------------------------------------------

export type RaceId =
  | 'terran'
  | 'drakonid'
  | 'nyxari'
  | 'collective'
  | 'korund'
  | 'lumen'
  | 'sylph'
  | 'chitari'
  | 'pyrarch'
  | 'umbrite';

/** Einrichtungen, deren Wirkung vom Anteil an allen Quadranten abhängt (Werte in `PERCENT_BUILDINGS`). */
export type PercentBuildingId = 'scoutStation' | 'intelligenceCenter' | 'constructionHall' | 'naniteFactory';

/** Einrichtungen mit Ausbaustufen (Phase 146): Prozent-Einrichtungen (Verdichtung) und Docks. */
export type UpgradableBuildingId = PercentBuildingId | 'dock';

export type BuildingId =
  | 'spaceport'
  | 'titaniumMine'
  | 'dock'
  | 'scoutStation'
  | 'constructionHall'
  | 'naniteFactory'
  | 'resourceBunker'
  | 'undergroundHangar'
  | 'intelligenceCenter'
  | 'refinery';

export type ResearchId =
  | 'weaponTech'
  | 'defenseBelt'
  | 'reinforcedShields'
  | 'economicDevelopment'
  | 'deepDrilling'
  | 'modularShipyards'
  | 'extendedCapacity'
  | 'dockExtension'
  | 'cloakingFields'
  | 'defenseGrid'
  | 'traceAnalysis'
  | 'rapidDeployment'
  | 'operationsReserve'
  | 'pioneerProgram'
  | 'settlementLogistics'
  | 'hyperdrive'
  | 'colonialAdministration'
  | 'planetaryBulwarks'
  | 'salvageTeams'
  | 'carrierDocks'
  | 'invasionDoctrine'
  | 'nexiumSynthesis'
  | 'specialProjects';

/** Ebene im Forschungsbaum; höhere Ebenen sind teurer, dauern länger und haben Voraussetzungen. */
export type ResearchTier = 1 | 2 | 3;

export type ShipTypeId =
  // Terraner
  | 'terranPatrolFighter'
  | 'terranEscortFrigate'
  | 'terranLineCruiser'
  | 'terranBattlecruiser'
  | 'terranNightjar'
  | 'terranSignalWarden'
  // Drakoniden
  | 'drakonidClawFighter'
  | 'drakonidScaleFrigate'
  | 'drakonidFlameCruiser'
  | 'drakonidWyrmDreadnought'
  | 'drakonidMistStalker'
  | 'drakonidHoardWard'
  // Nyxari
  | 'nyxariLightGlider'
  | 'nyxariPrismFrigate'
  | 'nyxariSpectralCruiser'
  | 'nyxariStarArk'
  | 'nyxariWhisperScout'
  | 'nyxariVeilKeeper'
  // Tech-Kollektiv
  | 'collectiveBlastDrone'
  | 'collectiveGuardDrone'
  | 'collectiveMonolith'
  | 'collectiveConstructColossus'
  | 'collectiveProbeNode'
  | 'collectiveCloakNode'
  // Korund-Clans
  | 'korundDrillCutter'
  | 'korundBastionFrigate'
  | 'korundCrystalCruiser'
  | 'korundMountainFortress'
  | 'korundTremorProbe'
  // Lumen-Orden
  | 'lumenLightSeeker'
  | 'lumenArchivistFrigate'
  | 'lumenRefractorCruiser'
  | 'lumenLightCathedral'
  | 'lumenGlimmerProbe'
  // Sylphen
  | 'sylphGustFighter'
  | 'sylphWindShield'
  | 'sylphCycloneFrigate'
  | 'sylphHurricaneDreadnought'
  | 'sylphWhisperwing'
  | 'sylphCalmWarden'
  // Chitari
  | 'chitariCarapaceDrone'
  | 'chitariBladewing'
  | 'chitariBroodCruiser'
  | 'chitariHiveQueen'
  | 'chitariFeeler'
  | 'chitariNestGuard'
  // Pyrarchen
  | 'pyrarchHeatShield'
  | 'pyrarchSparkFighter'
  | 'pyrarchEmberBreaker'
  | 'pyrarchFireColossus'
  | 'pyrarchSmoketongue'
  | 'pyrarchAshWatch'
  // Umbriten
  | 'umbriteDuskBlade'
  | 'umbriteTwilightScreen'
  | 'umbriteNightReaver'
  | 'umbriteDarkThrone'
  | 'umbriteListener'
  | 'umbriteMirage'
  // Spezialschiffe (Phase 92; Schiffe der übrigen Rassen folgen in Teil 3)
  | 'nyxariShadowCourier'
  | 'korundDeepDriller'
  | 'lumenGuidingStar'
  | 'sylphJumpCorvette'
  | 'chitariNestShip'
  // Phase 93
  | 'terranSalvageCarrier'
  | 'drakonidHoardRaider'
  | 'collectiveAssimilator'
  | 'pyrarchEmberBomber'
  | 'umbriteInterceptorNet';

export type EmpireId = string;

export type ShipKind = 'combat' | 'spy';

/**
 * Fähigkeit eines Spezialschiffs (Phase 92). Die Werte stehen in constants.ts; jede Art hat ihre eigene Regel:
 * - theftBoost: Beute eines Diebstahls × (1 + `bonusPerShip` je mitfliegendem Schiff, höchstens `maxBonus`); bei erfolgreichen
 *   Missionen gehen solche Schiffe nicht verloren (Phase 140, ersetzt bunkerBypass)
 * - homeProduction: jedes Schiff im Heimatsektor fördert je Tick `titanium` und `nexium` (ohne Boni)
 * - fleetCommand: je Schiff +`bonus` auf Angriff und Verteidigung seiner Schiffsgruppe; höchstens 1 je `perShips` Schiffe zählt
 * - jumpDrive: Flugzeit × `travelFactor`, wenn mindestens 1 solches Schiff je `perShips` Schiffe mitfliegt
 * - nest: alle `intervalTicks` Ticks je Schiff im Heimatsektor `count` Schiffe vom Typ `ship` (bis zur freien Kapazität)
 */
export type ShipAbility =
  | { kind: 'theftBoost'; bonusPerShip: number; maxBonus: number }
  | { kind: 'homeProduction'; titanium: number; nexium: number }
  | { kind: 'fleetCommand'; bonus: number; perShips: number }
  | { kind: 'jumpDrive'; travelFactor: number; perShips: number }
  | { kind: 'nest'; ship: ShipTypeId; count: number; intervalTicks: number }
  // Phase 93
  | { kind: 'salvage'; shipsPerCarrier: number; maxShare: number }
  | { kind: 'plunder'; share: number; cargoPerShip: number }
  | { kind: 'assimilate'; ship: ShipTypeId; sharePerShip: number; maxShare: number }
  | { kind: 'scorch'; buildingsPerShip: number; maxPerBattle: number; minScoreRatio: number }
  | { kind: 'interceptSpy'; chancePerShip: number; maxChance: number };

// ---------------------------------------------------------------------------
// Definitionen (statische Spieldaten in constants.ts)
// ---------------------------------------------------------------------------

/**
 * Rassen-Modifikatoren als relative Anteile (0.2 = +20 %, -0.25 = −25 %).
 * Ein Wert wirkt immer als Faktor (1 + wert) auf die jeweilige Größe.
 */
export interface RaceModifiers {
  /** Eigene Kampfverluste (Phase 2) */
  combatLosses: number;
  /** Menge eroberter Quadranten bei Sieg (Phase 2) */
  conqueredQuadrants: number;
  /** Credits-Produktion der Weltraumhäfen */
  creditsProduction: number;
  /** Kosten für das Annektieren von Quadranten */
  annexCost: number;
  /** Schiffskapazität */
  shipCapacity: number;
  /** Baukosten von Kampfschiffen */
  combatShipCost: number;
  /** Baukosten von Spionageschiffen */
  spyShipCost: number;
  /** Eigene Spionageverluste (Phase 2) */
  spyLosses: number;
  /** Zusätzliche Spionageaktionen pro Tick, absolut (Phase 2) */
  extraSpyActionsPerTick: number;
  /** Titanium-Produktion der Minen (Phase 27) */
  titaniumProduction: number;
  /** Nexium-Ertrag der Raffinerien (Phase 89) */
  nexiumProduction: number;
  /** Baukosten von Einrichtungen, Credits und Titanium (Phase 27) */
  buildingCost: number;
  /** Kosten jeder Forschungsstufe (Phase 27) */
  researchCost: number;
  /** Dauer jeder Forschungsstufe (Phase 27) */
  researchDuration: number;
  /** Bauzeit von Einrichtungen und Quadrantenkäufen in Ticks, absolut (negativ = schneller; Phase 32) */
  buildingTicks: number;
  /** Bauzeit von Schiffen in Ticks, absolut (negativ = schneller; Phase 32) */
  shipTicks: number;
  /** Flugzeit von Angriffsflotten je Richtung in Ticks, absolut (negativ = schneller; Phase 32) */
  travelTicks: number;
  /** Anteil des Werts aller im Kampf zerstörten Schiffe, der als Credits gutgeschrieben wird (Phase 32) */
  recycling: number;
  /** Verlustrate des Gegners im Kampf (Phase 32) */
  enemyLosses: number;
  /** Beute beim Diebstahl, auch die Obergrenzen je Agent (Phase 32) */
  theftAmount: number;
  /** Verluste fremder Spione bei misslungenen Missionen gegen diese Rasse (Phase 32) */
  enemySpyLosses: number;
  /** Anteil der angesparten Spionageaktionen des Ziels, den ein gewonnener Angriff vernichtet (Phase 83) */
  enemySpyActionsDestroyed: number;
  /** Schiffsbrut (Phase 84): kostenlose Schiffe je Tick als Anteil der Quadranten, nach Anteil der Schiffstypen verteilt */
  shipBrood: number;
  /**
   * Chance je Angriff auf Tarnung (Phase 83): Das Ziel erfährt nicht, wer angegriffen hat (kein Racherecht), und bei
   * einem Sieg verliert der Angreifer keine Schiffe.
   */
  cloakedAttacks: number;
}

export interface RaceDef {
  id: RaceId;
  modifiers: RaceModifiers;
}

export interface BuildingDef {
  id: BuildingId;
  costCredits: number;
  costTitanium: number;
  buildTicks: number;
  /** Forschung, die mindestens Stufe 1 haben muss, bevor die Einrichtung gebaut werden kann (Phase 89) */
  requiresResearch?: ResearchId;
}

export interface ShipDef {
  id: ShipTypeId;
  race: RaceId;
  kind: ShipKind;
  attack: number;
  defense: number;
  spyAttack: number;
  spyDefense: number;
  costCredits: number;
  costTitanium: number;
  /** Nexium-Kosten (Phase 92; nur Spezialschiffe) */
  costNexium: number;
  buildTicks: number;
  /** Belegte Schiffskapazität je Schiff (Spezialschiffe mehr als 1) */
  capacity: number;
  /** Fähigkeit; nur Spezialschiffe haben eine */
  ability?: ShipAbility;
}

export interface ResearchRequirement {
  research: ResearchId;
  /** Mindestens erreichte Stufe */
  level: number;
}

export interface ResearchDef {
  id: ResearchId;
  tier: ResearchTier;
  /** Wirkung pro Level (Bedeutung je Forschung; Anzeigetexte liegen im Frontend) */
  effectPerLevel: number;
  /** Höchste erreichbare Stufe */
  maxLevel: number;
  /** Alle müssen erfüllt sein, bevor die Forschung starten kann */
  requires: readonly ResearchRequirement[];
}

export interface ResearchTierDef {
  /** Credits-Kosten der ersten Stufe */
  baseCost: number;
  /** Forschungsdauer jeder Stufe in Ticks */
  durationTicks: number;
}

// ---------------------------------------------------------------------------
// Spielzustand
// ---------------------------------------------------------------------------

export interface Resources {
  credits: number;
  titanium: number;
  /** Dritter Rohstoff aus der Raffinerie (Phase 89) */
  nexium: number;
}

export interface BuildOrder {
  building: BuildingId;
  count: number;
  ticksLeft: number;
}

export interface ShipOrder {
  shipType: ShipTypeId;
  count: number;
  ticksLeft: number;
}

/** Laufender Quadrantenkauf: bezahlt, die Quadranten kommen nach ticksLeft Ticks dazu */
export interface AnnexOrder {
  count: number;
  ticksLeft: number;
}

/** Laufender Ausbau eines Einrichtungstyps auf `level` (Phase 146): bezahlt, wirkt nach ticksLeft Ticks */
export interface UpgradeOrder {
  building: UpgradableBuildingId;
  level: number;
  ticksLeft: number;
}

export interface ResearchOrder {
  research: ResearchId;
  ticksLeft: number;
}

export type ShipCounts = Partial<Record<ShipTypeId, number>>;

/** Die Arten von Aufträgen in der Warteschlange (Ausbau seit Phase 146) */
export type QueueKind = 'building' | 'ship' | 'annex' | 'research' | 'upgrade';

// ---------------------------------------------------------------------------
// Kommandozentrale (Phase 122): Anordnung und Einstellungen je Panel
// ---------------------------------------------------------------------------

export type OverviewPanelId = 'empire' | 'quest' | 'idle' | 'queue' | 'fleets' | 'recent' | 'history' | 'threats' | 'forecast' | 'ranking' | 'market' | 'notes';
/** Breite in Spalten des Desktop-Rasters */
export type OverviewSpan = 1 | 2 | 3;
/** Höhe in Zeilen des Desktop-Rasters (Phase 155) */
export type OverviewRows = 1 | 2 | 3;
/** Wert einer Panel-Einstellung: Schalter, Auswahl oder Menge (Liste ohne Doppelte) */
export type OverviewOptionValue = boolean | number | string | readonly string[];
export interface OverviewLayoutEntry {
  id: OverviewPanelId;
  span: OverviewSpan;
  /** Höhe in Zeilen, wenn größer als 1 (fehlt = eine Zeile; Phase 155) */
  rows?: Exclude<OverviewRows, 1>;
  /** ausgeblendet (fehlt = sichtbar) */
  hidden?: true;
  /** eingeklappt, nur der Kopf ist sichtbar (fehlt = offen) */
  collapsed?: true;
  /** nur vom Standard abweichende Einstellungen (Standardwerte in `OVERVIEW_PANEL_OPTIONS`) */
  options?: Readonly<Record<string, OverviewOptionValue>>;
}
export type OverviewLayout = readonly OverviewLayoutEntry[];
export interface StoredOverviewLayout {
  version: number;
  panels: OverviewLayout;
}

/** Geplanter Auftrag: wird erst beim Start bezahlt (je Forschungseintrag eine Stufe). */
export type QueuedOrder =
  | { kind: 'building'; building: BuildingId; count: number }
  | { kind: 'ship'; shipType: ShipTypeId; count: number }
  | { kind: 'annex'; count: number }
  | { kind: 'research'; research: ResearchId }
  /** Ausbau eines Einrichtungstyps um eine Stufe (Phase 146) */
  | { kind: 'upgrade'; building: UpgradableBuildingId };

export type QueueEntry = QueuedOrder & { id: number };

/** Verschieben: eine Position nach oben/unten, ganz nach vorn oder an die Position `index` (Ziehen, Phase 126) */
export type QueueDirection = 'up' | 'down' | 'top' | 'to';

/**
 * Abarbeitung der gemeinsamen Warteschlange (Phase 126):
 * - strict: in der Reihenfolge der Liste; wartet ein Eintrag auf Credits oder Titanium, startet danach nichts mehr,
 *   wartet er auf etwas anderes (Platz, Kapazität, laufende Forschung), warten nur die späteren Einträge seiner Art.
 * - firstPossible: jeder Eintrag startet, sobald er machbar ist, auch vor früheren, die noch warten.
 */
export type QueueMode = 'strict' | 'firstPossible';

export type FleetPhase = 'outbound' | 'returning';

/**
 * Eine Flotte unterwegs: eine Angriffsflotte oder (mit `mission`) Spione auf einer Spionagemission (Phase 49).
 * Gehört dem Absender und belegt weiter dessen Kapazität.
 */
export interface Fleet {
  id: number;
  targetId: EmpireId;
  ships: ShipCounts;
  phase: FleetPhase;
  ticksLeft: number;
  /** Flugdauer des Hinflugs beim Start (Phase 119, für den Rückruf); fehlt bei älteren Spielständen */
  travelTicks?: number;
  /** Nur bei Spionen: die Mission, die bei Ankunft ausgeführt wird */
  mission?: SpyMission;
  /** Phase 124: Bericht bei Ankunft mit der Allianz teilen (nur Spione) */
  share?: true;
  /** Phase 136: was der Start ausgelöst hat, damit ein Rückruf es zurücknehmen kann; fehlt bei älteren Spielständen */
  launch?: FleetLaunch;
}

/**
 * Folgen eines Flottenstarts (Phase 136). tick = Start-Tick (Wert in lastAttackTickByTarget bzw. lastSpyTickByTarget),
 * previousTick = Wert davor, revengeUntil = Ablauf des dabei verbrauchten Racherechts (nur Angriffe).
 */
export interface FleetLaunch {
  tick: number;
  previousTick?: number;
  revengeUntil?: number;
}

/** Kampfrelevante Daten eines Imperiums (echter Kampf und Kampfrechner nutzen dieselben Formeln darauf). */
export type CombatProfile = Pick<Empire, 'race' | 'quadrants' | 'ships' | 'research' | 'buildings' | 'buildingLevels'>;

/**
 * Imperiums-Wappen (Phase 67): nur Indizes – Bilder, Farben und Namen liegen im Web.
 * shape < EMBLEM_SHAPE_COUNT, pattern < EMBLEM_PATTERN_COUNT (0 = einfarbig), symbol < EMBLEM_SYMBOL_COUNT,
 * colors = [Feld, Muster, Symbol] je < EMBLEM_COLOR_COUNT.
 */
export interface Emblem {
  shape: number;
  pattern: number;
  symbol: number;
  colors: [number, number, number];
}

export interface Empire {
  id: EmpireId;
  name: string;
  race: RaceId;
  isAI: boolean;
  /** KI-Strategie (Phase 133): Abweichung vom Rassenprofil; fehlt = Rassenprofil. Nur im eigenen State, nicht öffentlich */
  aiStrategy?: AiStrategyId;
  /** Phase 134: Tick der letzten selbst ausgelösten Aktion (nur Menschen; Aufträge aus der Warteschlange zählen seit Phase 168 nicht); fehlt = unbekannt. Sehen nur Allianzmitglieder */
  lastActionTick?: number;
  /** Wappen, festgelegt beim Erstellen; im laufenden Match nicht änderbar (Phase 67) */
  emblem: Emblem;
  resources: Resources;
  /** Gesamtzahl der Raumquadranten */
  quadrants: number;
  /** Fertig gebaute Einrichtungen */
  buildings: Record<BuildingId, number>;
  /** Fertige Schiffe im Heimatsektor; fehlende Einträge = 0 */
  ships: ShipCounts;
  /** Forschungslevel */
  research: Record<ResearchId, number>;
  buildQueue: BuildOrder[];
  shipQueue: ShipOrder[];
  /** Laufende Quadrantenkäufe (noch nicht in quadrants enthalten) */
  annexQueue: AnnexOrder[];
  activeResearch: ResearchOrder | null;
  /** Ausbaustufe je Einrichtungstyp (Phase 146); fehlt bzw. fehlender Eintrag = Stufe 1 */
  buildingLevels?: Partial<Record<UpgradableBuildingId, number>>;
  /** Laufende Ausbauten (Phase 146), höchstens einer je Typ; fehlt = keine */
  upgradeQueue?: UpgradeOrder[];
  /** Gemeinsame Warteschlange (Phase 126): geplante Aufträge aller Arten in Startreihenfolge */
  queue: QueueEntry[];
  /** Abarbeitung der Warteschlange (Phase 126); fehlt = strict */
  queueMode?: QueueMode;
  /** ID für den nächsten Warteschlangen-Eintrag */
  nextQueueEntryId: number;
  /** Ausgesandte Angriffsflotten (Hin- und Rückflug) */
  fleets: Fleet[];
  /** Anfängerschutz gilt, solange state.tick < protectedUntilTick */
  protectedUntilTick: number;
  /** Tick des letzten Angriffsstarts je Ziel (für den Cooldown) */
  lastAttackTickByTarget: Partial<Record<EmpireId, number>>;
  /** Tick der letzten eigenen Spionagemission je Ziel (Zielsperre der KI, Phase 38) */
  lastSpyTickByTarget: Partial<Record<EmpireId, number>>;
  /**
   * Ticks der verlorenen Verteidigungen (Angreifer hat gewonnen) innerhalb von SIEGE_WINDOW_TICKS,
   * älteste zuerst – Grundlage des Angriffs-Status (Phase 38).
   */
  lostDefenseTicks: number[];
  /** Racherecht gegen Angreifer: gilt, solange state.tick < Wert (je Angreifer-ID) */
  revengeUntilByTarget: Partial<Record<EmpireId, number>>;
  /** Letzter erfolgreicher eigener Aufklärungsbericht je Ziel (Phase 63; Wissensstand, auch der KI) */
  knownIntel: Partial<Record<EmpireId, KnownIntel>>;
  /**
   * Nur KI (Phase 65): Mindestverteidigung je Ziel aus dem letzten verlorenen Angriff (ohne Glück), mit Tick; fehlt bei
   * älteren Spielständen und bei Spielern.
   */
  aiDefenseFloors?: Partial<Record<EmpireId, AiDefenseFloor>>;
  /** Nur KI (Phase 144): stärkster Angriff der letzten Zeit (recordAiRebuild); fehlt bei Spielern und älteren Spielständen. */
  aiRebuild?: AiRebuild;
  /**
   * Nur KI (Phase 79): geglätteter geplanter Bedarf je Ressource (aiUpdateDemand); bestimmt den Minenanteil. Fehlt bei
   * Spielern und älteren Spielständen – dann gilt der feste Mix des Profils.
   */
  aiDemand?: Resources;
  /**
   * Nur KI (Phase 79): Züge in Folge, in denen der Minenanteil um mehr als AI_DEMOLISH_DEVIATION über (positiv) bzw.
   * unter (negativ) dem Ziel liegt; Grundlage des Abrisses (aiDemolish).
   */
  aiImbalanceTicks?: number;
  /** In diesem Tick bereits verbrauchte Spionageaktionen */
  /** Vorrat an Spionageaktionen (Phase 52, Bruchteile möglich); jede Mission verbraucht eine ganze Aktion */
  spyActions: number;
  /** Bruchteil eines Quadranten, den Pioniere schon erschlossen haben (Phase 53, 0 … < 1) */
  pioneerProgress: number;
  /** Phase 170: Die Spielleitung hat Werte dieses Imperiums geändert; es sammelt bis zum Ende der Season keine Achievements */
  adminAdjusted?: true;
  /** Raffinerien angehalten (Phase 89): keine Umwandlung, solange true */
  refineriesPaused: boolean;
  /** Eigene Notizen (Phase 121): Freitext, nur in der eigenen Spielersicht; fehlt, solange leer */
  notes?: string;
  /** Anordnung und Einstellungen der Kommandozentrale (Phase 122), nur in der eigenen Spielersicht; fehlt = Standard */
  overviewLayout?: StoredOverviewLayout;
  /** Schiffsbrut (Phase 84): angesammelter Bruchteil je Schiffstyp (0 … < 1); fehlt bei Rassen ohne Bonus und alten Spielständen */
  broodProgress?: Partial<Record<ShipTypeId, number>>;
  /** Erledigte Aufträge (Phase 56) */
  missionsDone: MissionId[];
  /** Freigeschaltete, noch offene Aufträge in der Reihenfolge ihrer Freischaltung (Phase 56) */
  missionsActive: MissionId[];
  /** Zähler für Aufträge, die sich nicht aus dem Bestand ablesen lassen */
  stats: EmpireStats;
  /** Messpunkte der letzten Ticks (höchstens EMPIRE_HISTORY_TICKS), ältester zuerst; der letzte gehört zum aktuellen Tick */
  history: EmpireSample[];
}

/** Stand eines Imperiums am Ende eines Ticks – für die Verlaufsdiagramme. */
export interface EmpireSample {
  /** Ranglistenpunkte (gerundet wie in der Rangliste) */
  points: number;
  /** Platz in der Rangliste, ab 1 */
  rank: number;
  quadrants: number;
  credits: number;
  titanium: number;
}

export interface EmpireStats {
  /** Gestartete Spionagemissionen */
  spyMissions: number;
  /** Gestartete Angriffe */
  attacks: number;
  /** In Warteschlangen eingereihte Einträge (Phase 55) */
  queued: number;
  /** Eingestellte Marktangebote und Handel mit dem System-Händler (Phase 55) */
  trades: number;
  /** Abgewehrte Angriffe: der Angreifer hat nicht gewonnen (Phase 56) */
  defensesWon: number;
  /** Angriffe gegen das Imperium, die der Angreifer gewonnen hat (Phase 56, Statistik) */
  defensesLost: number;
  /** Eigene Angriffe, die gewonnen bzw. verloren wurden (Phase 56, Statistik) */
  attacksWon: number;
  attacksLost: number;
  /** Eigene Spionagemissionen mit Erfolg bzw. Misserfolg (Phase 56, Statistik) */
  spySucceeded: number;
  spyFailed: number;
  /**
   * Spionage gegen das Imperium, soweit es sie bemerkt (Phase 56, Statistik): abgewehrt bzw. erfolgreich (Raub, Sabotage,
   * per Spurenanalyse erkannte Aufklärung). Unbemerkte Aufklärung zählt nicht – die Statistik verrät nicht mehr als die Berichte.
   */
  spyRepelled: number;
  spySuffered: number;
}

// ---------------------------------------------------------------------------
// Achievements (Phase 170)
// ---------------------------------------------------------------------------

/** Dauerhafte Abzeichen, Werte in constants/achievements.ts. */
export type AchievementId =
  | 'points'
  | 'quadrants'
  | 'researchLevel'
  | 'topResearch'
  | 'buildingLevels'
  | 'attackPower'
  | 'defensePower'
  | 'conquest'
  | 'theft'
  | 'sabotage'
  | 'attacksWon'
  | 'defensesWon'
  | 'seasonRank'
  | 'allianceJoined'
  | 'allianceFounded';

/** Stufe eines Achievements: 1 = Bronze, 2 = Silber, 3 = Gold, 4 = Platin; einfache Achievements haben nur Stufe 1. */
export type AchievementTier = 1 | 2 | 3 | 4;

export interface AchievementDef {
  id: AchievementId;
  kind: 'tiers' | 'single' | 'medals';
  /** Wert, ab dem Stufe `i + 1` erreicht ist, aufsteigend; leer bei Medaillen */
  thresholds: readonly number[];
  onlineOnly?: true;
}

// ---------------------------------------------------------------------------
// Aufträge (feste Kette, zugleich Tutorial)
// ---------------------------------------------------------------------------

export type MissionId =
  | 'buildSpaceports'
  | 'buildMines'
  | 'queueOrder'
  | 'annexQuadrants'
  | 'firstTrade'
  | 'buildFleet'
  | 'firstResearch'
  | 'buildSpies'
  | 'firstSpyMission'
  | 'defendEmpire'
  | 'firstAttack'
  | 'reach100Quadrants'
  | 'buildNaniteFactories'
  | 'researchTier2'
  | 'buildScoutStations'
  | 'spyDefense'
  | 'researchSettlementLogistics'
  | 'reach200Quadrants'
  | 'researchTier3'
  | 'researchLevel10'
  | 'reach500Quadrants'
  | 'repelAttack';

/** Schritte der Checkliste „Erste Schritte“ in der Hilfe (0.90.0). */
export type FirstStepId = 'empire' | 'economy' | 'quadrants' | 'fleet' | 'research' | 'protection';

/** Ein Schritt ist erledigt, wenn alle seine Tutorial-Aufträge erledigt oder ihre Ziele gerade erfüllt sind. */
export interface FirstStepDef {
  id: FirstStepId;
  missions: readonly MissionId[];
}

export type MissionGoal =
  /**
   * Fertige Einrichtungen eines Typs. Mit beyondStart zählen nur die über den Startbestand
   * (STARTING_BUILDINGS) hinaus – „Baue n weitere“.
   */
  | { type: 'buildings'; building: BuildingId; count: number; beyondStart?: boolean }
  /** Quadranten; mit beyondStart nur die über STARTING_QUADRANTS hinaus. */
  | { type: 'quadrants'; count: number; beyondStart?: boolean }
  /** Fertige Schiffe einer Art, im Heimatsektor und in Flotten */
  | { type: 'ships'; kind: ShipKind; count: number }
  /** Summe aller erreichten Forschungsstufen */
  | { type: 'researchLevels'; count: number }
  /** Mindestens eine Forschung dieser Ebene erforscht */
  | { type: 'researchTier'; tier: ResearchTier }
  /** Eine bestimmte Forschung mindestens auf dieser Stufe (Phase 55) */
  | { type: 'research'; research: ResearchId; level: number }
  /** Verteidigungskraft im Heimatsektor (getDefensePower, abgerundet; Phase 55) */
  | { type: 'defensePower'; power: number }
  /** Spionageabwehr (getSpyDefensePower, abgerundet; Phase 56) */
  | { type: 'spyDefensePower'; power: number }
  /** Irgendeine Forschung mindestens auf dieser Stufe (Phase 56) */
  | { type: 'researchMaxLevel'; level: number }
  /** Angriffe auf das eigene Imperium, die der Angreifer nicht gewonnen hat (Phase 56) */
  | { type: 'defensesWon'; count: number }
  /** Einträge in Warteschlangen eingereiht (Phase 55) */
  | { type: 'queued'; count: number }
  /** Angebote am Markt eingestellt oder mit dem System-Händler gehandelt (Phase 55) */
  | { type: 'trades'; count: number }
  | { type: 'spyMissions'; count: number }
  | { type: 'attacks'; count: number };

/** Voraussetzungen, damit ein Auftrag erscheint (Phase 56): erledigte Aufträge und erfüllte Bedingungen im Spiel. */
export interface MissionRequirements {
  missions?: readonly MissionId[];
  conditions?: readonly MissionGoal[];
}

export interface MissionDef {
  id: MissionId;
  goal: MissionGoal;
  reward: Resources;
  /** Fehlt: von Anfang an aktiv. Einmal freigeschaltet, bleibt ein Auftrag aktiv, bis er erledigt ist. */
  requires?: MissionRequirements;
}

/** Handelbare Waren (Phase 89): je Ware ein eigener Markt gegen Credits. */
export type TradeGood = 'titanium' | 'nexium';

/** buy = Ware gegen Credits kaufen, sell = Ware gegen Credits verkaufen */
export type TradeSide = 'buy' | 'sell';

/**
 * Offenes Angebot am Markt einer Ware. Die Ware ist reserviert: bei sell die restliche Menge,
 * bei buy die Credits für den Rest (getOrderReserve).
 */
export interface MarketOrder {
  id: number;
  empireId: EmpireId;
  side: TradeSide;
  /** Preis in Hundertstel Credits je Einheit der Ware */
  priceCents: number;
  /** noch offene Menge der Ware */
  remaining: number;
  createdTick: number;
}

/** Fremdes Angebot in der Spielersicht: ohne ID und Imperium. */
export type MarketOffer = Pick<MarketOrder, 'side' | 'priceCents' | 'remaining'>;

/** Gehandelte Menge und Credits (ohne Gebühr) je Tick, ältester zuerst. */
export interface MarketHistory {
  amount: number[];
  credits: number[];
}

/** Erfüllungen eines Angebots im laufenden Tick; werden zum Tickende als ein Bericht gemeldet. */
export interface MarketPendingFill {
  orderId: number;
  empireId: EmpireId;
  side: TradeSide;
  priceCents: number;
  amount: number;
  credits: number;
}

/** Markt einer Ware gegen Credits, gemeinsam für alle Imperien. */
export interface MarketState {
  /** offene Angebote in Reihenfolge des Einstellens */
  orders: MarketOrder[];
  nextOrderId: number;
  /** Durchschnittspreis (Credits je Einheit) der letzten MARKET_REFERENCE_TICKS Ticks; ohne Handel der letzte gültige Wert */
  referencePrice: number;
  /** abgeschlossene Ticks, höchstens max(MARKET_REFERENCE_TICKS, MARKET_HISTORY_TICKS) */
  history: MarketHistory;
  /** Handel im laufenden Tick */
  current: { amount: number; credits: number };
  pendingFills: MarketPendingFill[];
}

/** Markt aus Sicht eines Imperiums: fremde Angebote ohne Herkunft, eigene vollständig. */
export interface MarketView {
  referencePrice: number;
  /** die letzten MARKET_HISTORY_TICKS abgeschlossenen Ticks */
  history: MarketHistory;
  current: { amount: number; credits: number };
  /** Angebote anderer Imperien je Seite in Vorrangfolge (bester Preis, dann ältestes zuerst) */
  offers: MarketOffer[];
  /** eigene offene Angebote */
  ownOrders: MarketOrder[];
}

export interface GameState {
  version: 26;
  tick: number;
  rng: RngState;
  empires: Record<EmpireId, Empire>;
  events: GameEvent[];
  nextEventId: number;
  nextFleetId: number;
  /** Ein Markt je Ware (Phase 89; vorher nur Titanium als `market`) */
  markets: Record<TradeGood, MarketState>;
  /** Allianzen (Phase 91); fehlt bei älteren Spielständen und solange keine gegründet wurde */
  alliances?: Alliance[];
  /** ID für die nächste Allianz (fehlt = 1) */
  nextAllianceId?: number;
  /** Austritte und Rauswürfe mit laufender Sperre (Phase 124); fehlt = keine */
  allianceExits?: AllianceExit[];
  /** Geteilte Aufklärung (Phase 124): je Allianz der neueste geteilte Bericht pro Ziel; fehlt = keine */
  allianceIntel?: SharedSpyReport[];
  /**
   * Regel-Einstellungen der Partie (Phase 127), vom Server aus seinen Einstellungen geschrieben; fehlt ein Wert,
   * gilt die Vorgabe aus constants. Nicht Teil der Spielersicht.
   */
  rules?: GameRules;
}

/** Einstellbare Regeln einer Partie (alle optional; fehlt = Vorgabe aus constants). */
export interface GameRules {
  /** Höchstgröße einer KI-Allianz (fehlt = AI_ALLIANCE_MAX_MEMBERS; Bereich AI_ALLIANCE_MAX_MEMBERS_MIN–_MAX) */
  aiAllianceMaxMembers?: number;
  /** Höchstanteil verbündeter KI in Prozent (fehlt = AI_ALLIANCE_MAX_SHARE_PERCENT; Bereich _MIN–_MAX, 0 = keine KI-Allianzen) */
  aiAllianceMaxShare?: number;
}

// ---------------------------------------------------------------------------
// Allianzen (Phase 91)
// ---------------------------------------------------------------------------

export type AllianceId = number;

/**
 * Bündnis menschlicher Spieler: Mitglieder greifen sich gegenseitig nicht an und spionieren sich nicht aus.
 * Rollen: Gründer (lädt ein, zieht Einladungen zurück, entfernt Mitglieder) und Mitglied.
 */
export interface Alliance {
  id: AllianceId;
  name: string;
  /** Kürzel, z. B. in Rangliste und Galaxie */
  tag: string;
  founderId: EmpireId;
  /** Mitglieder in der Reihenfolge des Beitritts (inkl. Gründer) */
  members: EmpireId[];
  /** Eingeladene Imperien, die noch nicht angenommen haben */
  invites: EmpireId[];
  foundedTick: number;
  /** Phase 134: Beschreibung für die Allianzliste (eine Zeile); fehlt = keine */
  description?: string;
  /** Phase 134: Aufnahme-Status; fehlt = closed (nur Einladung) */
  recruiting?: AllianceRecruiting;
  /** Phase 134: Bewerber in Reihenfolge der Bewerbung; fehlt = keine */
  applications?: EmpireId[];
}

/** Aufnahme in eine Allianz (Phase 134): direkt beitreten, bewerben oder nur auf Einladung. */
export type AllianceRecruiting = 'open' | 'apply' | 'closed';

/**
 * Austritt oder Rauswurf (Phase 124): Bis `protectedUntil` (ausschließlich) greifen sich `empireId` und
 * `formerAllies` nicht an; der Wiedereintritt in `allianceId` ist erst ab `rejoinFrom` möglich.
 */
export interface AllianceExit {
  empireId: EmpireId;
  allianceId: AllianceId;
  formerAllies: EmpireId[];
  tick: number;
  protectedUntil: number;
  rejoinFrom: number;
}

/**
 * Geteilter Aufklärungsbericht (Phase 124) im Speicher der Allianz: `tick` ist der Tick des Berichts, `eventId` die
 * ID des Ereignisses beim Teilenden. Je Allianz und Ziel nur der neueste.
 */
export interface SharedSpyReport {
  allianceId: AllianceId;
  sharedBy: EmpireId;
  eventId: number;
  tick: number;
  report: SpyReport;
}

/** Was im Allianz-Ereignis passiert ist (Ereignis ALLIANCE). */
export type AllianceChange =
  | 'founded'
  | 'invited'
  | 'joined'
  | 'declined'
  | 'left'
  | 'kicked'
  | 'dissolved'
  | 'founderChanged'
  /** Phase 134: Bewerbung eingegangen (an den Gründer) bzw. abgelehnt (an den Bewerber) */
  | 'applied'
  | 'applicationRejected'
  /** Phase 134: Führung wegen Inaktivität übergeben (subjectId = neuer Gründer, byId = bisheriger) */
  | 'founderInactive';

// ---------------------------------------------------------------------------
// Spielersicht (was ein einzelner Spieler sehen darf)
// ---------------------------------------------------------------------------

/** Öffentliche Daten eines Imperiums – für alle Spieler sichtbar. */
export interface PublicEmpire {
  id: EmpireId;
  name: string;
  race: RaceId;
  isAI: boolean;
  emblem: Emblem;
  /** Punkte für Rangliste und Größenschutz */
  score: number;
  /** Raumquadranten (öffentlich seit Phase 81, Grundlage des Größenkorridors) */
  quadrants: number;
  protectedUntilTick: number;
  /** Angriffs-Status zum Tick der Sicht (Phase 38) */
  siege: SiegeStatus;
  /** Allianz des Imperiums (Phase 91); fehlt ohne Allianz */
  allianceId?: AllianceId;
}

/**
 * Gefilterte Sicht eines Spielers: eigenes Imperium vollständig, andere nur öffentlich,
 * nur eigene Ereignisse. Enthält keinen PRNG-Zustand.
 */
export interface PlayerView {
  tick: number;
  playerId: EmpireId;
  self: Empire;
  /** alle Imperien inkl. des eigenen */
  empires: Record<EmpireId, PublicEmpire>;
  events: GameEvent[];
  markets: Record<TradeGood, MarketView>;
  /** Alle Allianzen (Phase 91); Einladungen nur bei der eigenen Allianz vollständig, sonst höchstens die an dich */
  alliances: Alliance[];
  /**
   * Phase 124: von den übrigen Mitgliedern geteilte Aufklärung aus dem Speicher der eigenen Allianz, als SPY_REPORT
   * (id = Ereignis-ID beim Teilenden, empireId = Teilender), älteste zuerst; fehlt = keine
   */
  allianceReports?: SpyReportEvent[];
  /** Phase 124: laufende Sperren nach Austritt oder Rauswurf, an denen der Spieler beteiligt ist; fehlt = keine */
  allianceExits?: AllianceExit[];
  /** Phase 134: Tick der letzten Aktion je Mitglied der eigenen Allianz (ohne bekannte Aktivität kein Eintrag); fehlt ohne Allianz */
  allianceActivity?: Record<EmpireId, number>;
}

// ---------------------------------------------------------------------------
// Aktionen
// ---------------------------------------------------------------------------

export type PlayerAction =
  | { type: 'ANNEX_QUADRANTS'; empireId: EmpireId; count: number }
  | { type: 'BUILD'; empireId: EmpireId; building: BuildingId; count: number }
  /** Phase 146: Einrichtungstyp um eine Stufe ausbauen (Nexium je vorhandener Einrichtung) */
  | { type: 'UPGRADE_BUILDING'; empireId: EmpireId; building: UpgradableBuildingId }
  | { type: 'DEMOLISH'; empireId: EmpireId; building: BuildingId; count: number }
  | { type: 'BUILD_SHIPS'; empireId: EmpireId; shipType: ShipTypeId; count: number }
  /** Fertige Schiffe im Heimatsektor entlassen (ohne Erstattung); Schiffe in Flotten zählen nicht */
  | { type: 'DISMISS_SHIPS'; empireId: EmpireId; shipType: ShipTypeId; count: number }
  | { type: 'START_RESEARCH'; empireId: EmpireId; research: ResearchId }
  /** Forschung einer Ebene mit Plätzen aufgeben (Phase 59): Stufe fällt auf 0, keine Erstattung */
  | { type: 'ABANDON_RESEARCH'; empireId: EmpireId; research: ResearchId }
  | { type: 'LAUNCH_ATTACK'; empireId: EmpireId; targetId: EmpireId; ships: ShipCounts }
  | { type: 'RECALL_FLEET'; empireId: EmpireId; fleetId: number }
  /** Spionagemission mit den gewählten Spionageschiffen je Typ (nur Typen mit Spionageangriff) */
  | { type: 'SPY'; empireId: EmpireId; targetId: EmpireId; mission: SpyMission; spies: ShipCounts; /** Phase 124: Bericht mit der Allianz teilen */ share?: boolean }
  /**
   * Kaufen/Verkaufen von count Einheiten der Ware good bis zur Preisgrenze priceCents (Hundertstel Credits je Einheit):
   * handelt sofort mit den besten fremden Angeboten; der Rest wird bei keepRest zum eigenen Angebot, sonst verworfen.
   */
  | { type: 'PLACE_ORDER'; empireId: EmpireId; good: TradeGood; side: TradeSide; count: number; priceCents: number; keepRest: boolean }
  /** Eigenes offenes Angebot zurückziehen; die Reservierung kommt zurück */
  | { type: 'CANCEL_ORDER'; empireId: EmpireId; good: TradeGood; orderId: number }
  /** Sofortiger Handel mit dem System zum Rand des Preisbands (Phase 48); `count` = Menge der Ware */
  | { type: 'SYSTEM_TRADE'; empireId: EmpireId; good: TradeGood; side: TradeSide; count: number }
  /** Alle Raffinerien anhalten bzw. wieder laufen lassen (Phase 89) */
  | { type: 'SET_REFINERIES_PAUSED'; empireId: EmpireId; paused: boolean }
  /** Eigene Notizen ersetzen (Phase 121); leerer Text löscht sie */
  | { type: 'SET_NOTES'; empireId: EmpireId; text: string }
  | { type: 'SET_OVERVIEW_LAYOUT'; empireId: EmpireId; layout: OverviewLayout | null }
  /** Auftrag ans Ende seiner Warteschlange stellen */
  | { type: 'QUEUE_ADD'; empireId: EmpireId; order: QueuedOrder }
  | { type: 'QUEUE_REMOVE'; empireId: EmpireId; entryId: number }
  /** Phase 111: laufenden Auftrag abbrechen; index = Position in buildQueue/shipQueue/annexQueue (bei Forschung ohne Bedeutung) */
  | { type: 'CANCEL_RUNNING'; empireId: EmpireId; order: QueuedOrder; index: number }
  /**
   * Eintrag verschieben; sameKind: am nächsten Eintrag derselben Art vorbei (Ansicht je Art), sonst in der ganzen Liste.
   * direction 'to': an die Position index (0-basiert; mit sameKind unter den Einträgen derselben Art), ein Zug = eine Aktion.
   */
  | { type: 'QUEUE_MOVE'; empireId: EmpireId; entryId: number; direction: QueueDirection; index?: number; sameKind?: boolean }
  /** Abarbeitung der Warteschlange wählen (Phase 126) */
  | { type: 'SET_QUEUE_MODE'; empireId: EmpireId; mode: QueueMode }
  /** Eigenen Anfängerschutz sofort und endgültig beenden */
  | { type: 'END_PROTECTION'; empireId: EmpireId }
  /** Allianzen (Phase 91): gründen (Name und Kürzel werden bereinigt) */
  | { type: 'ALLIANCE_FOUND'; empireId: EmpireId; name: string; tag: string }
  /** Gründer lädt ein bzw. zieht eine Einladung zurück, entfernt ein Mitglied */
  | { type: 'ALLIANCE_INVITE' | 'ALLIANCE_CANCEL_INVITE' | 'ALLIANCE_KICK'; empireId: EmpireId; targetId: EmpireId }
  /** Eingeladener nimmt an bzw. lehnt ab */
  | { type: 'ALLIANCE_ACCEPT' | 'ALLIANCE_DECLINE'; empireId: EmpireId; allianceId: AllianceId }
  /** Phase 134: Gründer setzt Beschreibung und Aufnahme-Status */
  | { type: 'ALLIANCE_SET_PROFILE'; empireId: EmpireId; description: string; recruiting: AllianceRecruiting }
  /** Phase 134: offener Allianz direkt beitreten, sich bewerben bzw. die Bewerbung zurückziehen */
  | { type: 'ALLIANCE_JOIN' | 'ALLIANCE_APPLY' | 'ALLIANCE_WITHDRAW_APPLICATION'; empireId: EmpireId; allianceId: AllianceId }
  /** Phase 134: Gründer nimmt eine Bewerbung an bzw. lehnt sie ab */
  | { type: 'ALLIANCE_APPLICATION_ACCEPT' | 'ALLIANCE_APPLICATION_REJECT'; empireId: EmpireId; targetId: EmpireId }
  | { type: 'ALLIANCE_LEAVE'; empireId: EmpireId }
  /** Phase 124: eigenen Aufklärungsbericht (Ereignis-ID) nachträglich mit der Allianz teilen */
  | { type: 'ALLIANCE_SHARE_REPORT'; empireId: EmpireId; eventId: number };

export type SpyMission = 'recon' | 'theft' | 'sabotage';

export type ValidationResult = { ok: true } | { ok: false; reason: string };

// ---------------------------------------------------------------------------
// Ereignisse
// ---------------------------------------------------------------------------

interface EventBase {
  id: number;
  tick: number;
  empireId: EmpireId;
}

/** Ergebnis eines Kampfes – identisch für Angreifer- und Verteidigerbericht. */
/**
 * Angriffs-Status eines Imperiums aus den verlorenen Verteidigungen der letzten SIEGE_WINDOW_TICKS:
 * white = keine, yellow = eine, red = mehr als eine. Gelb und Rot senken die Verluste des Verteidigers.
 */
export type SiegeStatus = 'white' | 'yellow' | 'red';

/** Mindestverteidigung eines Ziels, die eine KI aus einem verlorenen Angriff kennt (Phase 65). */
export interface AiDefenseFloor {
  tick: number;
  defense: number;
}

/**
 * Nur KI (Phase 144): stärkster Angriff auf das Imperium innerhalb von AI_REBUILD.memoryTicks (aus dem Bericht des
 * Verteidigers, mit Glück). Grundlage des Wiederaufbau-Plans (aiRebuildPlan).
 */
export interface AiRebuild {
  tick: number;
  attackPower: number;
}

/** Grobe Einschätzung des Kräfteverhältnisses Angriff ÷ Verteidigung im Bericht des Angreifers (Phase 65). */
export type CombatForceTier = 'farInferior' | 'inferior' | 'slightlyInferior' | 'slightlySuperior' | 'superior' | 'farSuperior';

export interface CombatReport {
  /** null nur im Bericht des Verteidigers bei einem getarnten Angriff (Phase 83) */
  attackerId: EmpireId | null;
  /** Getarnter Angriff (Rassenbonus cloakedAttacks, Phase 83) */
  cloaked?: true;
  defenderId: EmpireId;
  attackPower: number;
  /** Verteidigungskraft; fehlt im Bericht des Angreifers (Phase 65, dort nur forceTier) */
  defensePower?: number;
  /** nur Angreifer: grobe Einschätzung des Kräfteverhältnisses (Phase 65) */
  forceTier?: CombatForceTier;
  attackerWon: boolean;
  /** im Bericht des Verteidigers eines getarnten Angriffs leer (Phase 110), dann steht die Summe in attackerLossesTotal */
  attackerLosses: ShipCounts;
  /** Phase 110: nur im Bericht des Verteidigers eines getarnten Angriffs – Verluste des Angreifers ohne Schiffstypen */
  attackerLossesTotal?: number;
  defenderLosses: ShipCounts;
  quadrantsConquered: number;
  /** Kampfschiffe des Verteidigers, die Untergrundhangars vor der Zerstörung bewahrt haben, nur wenn > 0; seit Phase 110 nur im Bericht des Verteidigers */
  defenderSheltered?: number;
  /** Angriffs-Status des Verteidigers vor dem Kampf, nur wenn er die Verluste gesenkt hat (gelb/rot) */
  defenderSiege?: Exclude<SiegeStatus, 'white'>;
  /** Größenschutz des Verteidigers (Phase 46): Faktor auf seine Verluste, nur wenn < 1 */
  defenderSizeFactor?: number;
  /** Credits aus Recycling (Rassenbonus), nur wenn > 0 */
  attackerRecycled?: number;
  defenderRecycled?: number;
  /** Titanium der Bergungsteams aus den eigenen Verlusten (Phase 58) */
  attackerSalvaged?: number;
  defenderSalvaged?: number;
  /** Vom Rassenbonus des Angreifers vernichtete Spionageaktionen des Verteidigers (Phase 83), nur wenn > 0 */
  defenderSpyActionsDestroyed?: number;
  /** Phase 93, Bergungsträger: nach dem Sieg zurückgeholte eigene Kampfschiffe (Angreifer: fliegen mit der Rückflotte heim) */
  attackerRecovered?: ShipCounts;
  defenderRecovered?: ShipCounts;
  /** Phase 93, Assimilator: aus zerstörten Gegnerschiffen gewonnene eigene Schiffe */
  attackerAssimilated?: ShipCounts;
  defenderAssimilated?: ShipCounts;
  /** Phase 93, Hortplünderer: Beute des siegreichen Angreifers aus den ungeschützten Vorräten */
  plundered?: Resources;
  /** Phase 93, Glutbomber: zusätzlich zerstörte Einrichtungen des Verteidigers */
  buildingsBurned?: Partial<Record<BuildingId, number>>;
}

/**
 * Zusammensetzung einer Kampfkraft (Phase 49): Kraft = (ships + base) × (1 + bonus) × luck.
 * Die einzelnen Boni und die Verlustquote stehen nur bei der eigenen Seite.
 */
export interface PowerBreakdown {
  /** Kraft der Schiffe vor Boni */
  ships: number;
  /** Grundverteidigung der Quadranten vor Boni (beim Angriff 0) */
  base: number;
  /** Alle Boni zusammen als Anteil (0,25 = +25 %) */
  bonus: number;
  /** Zufallsfaktor des Kampfs (1 = neutral) */
  luck: number;
  /** Einzelne Boni als Anteil; nur für die eigene Seite */
  parts?: { research: number; scouts: number; /** Leitsterne (Phase 92); fehlt in älteren Berichten */ command?: number };
  /** Anteil der eigenen Kampfschiffe, der verloren ging (vor Untergrundhangars); nur für die eigene Seite */
  lossRate?: number;
}

export interface CombatBreakdown {
  attack: PowerBreakdown;
  /** fehlt beim Angreifer (Phase 65) */
  defense?: PowerBreakdown;
}

/** Vollständige Aufschlüsselung beider Seiten, nur in game-core (Ausgang von resolveBattle). */
export interface FullCombatBreakdown extends CombatBreakdown {
  defense: PowerBreakdown;
}

/** Aufklärungsdaten eines erfolgreichen Spionageberichts. */
/**
 * Inhalt eines Aufklärungsberichts. Was fehlt, war nicht aufgeklärt (Phase 63, Stufe nach Überlegenheit):
 * ohne `ships` Basis, ohne `research` erweitert, mit beidem vollständig. Ältere Berichte sind vollständig.
 */
/** Vorrat in einem Aufklärungsbericht: Nexium erst ab Stufe „erweitert“ (Phase 89) und nicht in älteren Berichten. */
export type IntelResources = Omit<Resources, 'nexium'> & { nexium?: number };

export interface SpyIntel {
  resources: IntelResources;
  quadrants: number;
  buildings: Record<BuildingId, number>;
  /** Phase 146: Ausbaustufen über 1 (fehlt in älteren Berichten und ohne Ausbau) */
  buildingLevels?: Partial<Record<UpgradableBuildingId, number>>;
  ships?: ShipCounts;
  research?: Record<ResearchId, number>;
  /** Phase 128: Flotten unterwegs, nur in vollständigen Berichten (fehlt in älteren) */
  fleets?: IntelFleet[];
}

/** Phase 128: eine Flotte des Ziels in einem vollständigen Aufklärungsbericht. */
export interface IntelFleet {
  /** Ziel der Flotte (auf dem Heimweg: woher sie kommt) */
  targetId: EmpireId;
  ships: ShipCounts;
  phase: FleetPhase;
  /** Tick der Ankunft beim Ziel (Hinflug) bzw. daheim (Heimweg) */
  arrivalTick: number;
  /** nur Spione */
  mission?: SpyMission;
}

/** Stufe eines Aufklärungsberichts (Phase 63). */
export type ReconLevel = 'basic' | 'extended' | 'full';

/** Ein eigener Aufklärungsbericht mit dem Tick, an dem er entstand. */
export interface KnownIntel {
  tick: number;
  intel: SpyIntel;
}

export interface SpyReport {
  attackerId: EmpireId;
  targetId: EmpireId;
  mission: SpyMission;
  success: boolean;
  spiesSent: number;
  spiesLost: number;
  /** geschickte Schiffe je Typ (fehlt in Berichten vor 0.43.0) */
  sent?: ShipCounts;
  /** verlorene Schiffe je Typ (fehlt in Berichten vor 0.43.0) */
  lost?: ShipCounts;
  /** nur bei erfolgreicher Aufklärung */
  intel?: SpyIntel;
  /** nur bei erfolgreichem Raub */
  stolen?: Resources;
  /** Phase 92: Anteil der Bunker, den Schattenkuriere beim Diebstahl umgangen haben (nur noch in Berichten vor Phase 140) */
  bunkerBypass?: number;
  /** Phase 140: Zuschlag auf die Beute durch Schattenkuriere (0,5 = +50 %) */
  theftBonus?: number;
  /** Phase 93: vom Abfangnetz des Ziels vor der Ausführung abgefangen (zählt als gescheitert) */
  intercepted?: boolean;
  /** nur bei erfolgreicher Sabotage */
  destroyed?: ShipCounts;
  /** Tick, an dem die überlebenden Spione wieder daheim sind (Phase 49; fehlt, wenn keiner überlebt hat, und in älteren Berichten) */
  returnTick?: number;
}

export type GameEventPayload =
  /** Quadrantenkauf bezahlt; die Quadranten kommen nach ANNEX_TICKS (QUADRANTS_ARRIVED) */
  | { type: 'QUADRANTS_ANNEXED'; count: number; cost: number }
  /** Gekaufte Quadranten sind angekommen und gehören jetzt zum Imperium */
  | { type: 'QUADRANTS_ARRIVED'; count: number; /** von Pionieren erschlossen (Phase 53) statt annektiert */ pioneers?: boolean }
  | { type: 'BUILDINGS_DEMOLISHED'; building: BuildingId; count: number }
  | { type: 'BUILDING_COMPLETED'; building: BuildingId; count: number }
  /** Phase 146: Ausbau fertig, der Typ steht jetzt auf `level` */
  | { type: 'BUILDING_UPGRADED'; building: UpgradableBuildingId; level: number }
  | { type: 'SHIPS_COMPLETED'; shipType: ShipTypeId; count: number; /** durch die Schiffsbrut entstanden (Phase 83; seit Phase 84 ohne Ereignis, nur in alten Protokollen) */ brood?: boolean }
  /** refund seit Phase 73 (fehlt bei älteren Ereignissen) */
  | { type: 'SHIPS_DISMISSED'; shipType: ShipTypeId; count: number; refund?: Resources }
  /** Verfall über der Kapazität (Phase 77): verlorene Heimatschiffe und der Überschuss vor dem Verfall */
  | { type: 'SHIPS_DECAYED'; ships: ShipCounts; excess: number }
  | { type: 'RESEARCH_COMPLETED'; research: ResearchId; level: number }
  /** Forschung aufgegeben (Phase 59); `level` = Stufe davor */
  | { type: 'RESEARCH_ABANDONED'; research: ResearchId; level: number }
  /** Phase 111: laufender Auftrag abgebrochen; refund nur bei Schiffen */
  | { type: 'RUNNING_CANCELLED'; order: QueuedOrder; refund?: Resources }
  | { type: 'FLEET_LAUNCHED'; fleetId: number; targetId: EmpireId; ships: ShipCounts; arrivalTick: number; /** nur Spione (Phase 49) */ mission?: SpyMission }
  | { type: 'FLEET_RECALLED'; fleetId: number; targetId: EmpireId; ships: ShipCounts; returnTick: number; /** nur Spione */ mission?: SpyMission }
  | { type: 'FLEET_RETURNED'; fleetId: number; ships: ShipCounts; /** nur Spione (Phase 49) */ mission?: SpyMission }
  /** Kampfbericht – je ein Eintrag für Angreifer (role attacker) und Verteidiger (role defender) */
  | {
      type: 'COMBAT';
      role: 'attacker' | 'defender';
      report: CombatReport;
      /** nur Verteidiger: Racherecht bis zu diesem Tick (ausschließlich) */
      revengeUntil?: number;
      /** Aufschlüsselung der Kräfte aus Sicht dieser Seite (Phase 49; fehlt bei älteren Berichten) */
      breakdown?: CombatBreakdown;
      /** nur Angreifer: überlebende Schiffe auf dem Heimweg, leer bei Totalverlust (Phase 61; fehlt bei älteren Berichten) */
      survivors?: ShipCounts;
      /** nur Angreifer: Tick, an dem die Überlebenden wieder daheim sind; fehlt bei Totalverlust */
      returnTick?: number;
    }
  /** Bericht für den Spion */
  | { type: 'SPY_REPORT'; report: SpyReport; /** Phase 124: mit der Allianz geteilt */ shared?: true }
  /** Meldung für das Ziel: bemerkte Spionage (attackerId nur bei Misserfolg bekannt) */
  /**
   * Feindliche Spionage beim Opfer. Erfolgreich: anonym, nur Beute bzw. Zerstörtes. Abgewehrt: Absender sowie
   * geschickte und getötete Spione (Summe und je Typ; fehlen in Meldungen vor 0.44.0).
   */
  | {
      type: 'SPY_INCIDENT';
      mission: SpyMission;
      success: boolean;
      attackerId: EmpireId | null;
      /** Erfolgreiche Spionage, deren Auftraggeber die Spurenanalyse erkannt hat (Phase 51); attackerId ist dann gesetzt */
      traced?: boolean;
      /** Phase 93: vom eigenen Abfangnetz abgefangen */
      intercepted?: boolean;
      stolen?: Resources;
      destroyed?: ShipCounts;
      spiesSent?: number;
      spiesLost?: number;
      sent?: ShipCounts;
      lost?: ShipCounts;
    }
  /** Auftrag erfüllt, Belohnung gutgeschrieben */
  | { type: 'MISSION_COMPLETED'; mission: MissionId; reward: Resources }
  | { type: 'MISSION_UNLOCKED'; mission: MissionId }
  /**
   * Eigene Marktaktion: amount der Ware good sofort gehandelt für credits (ohne Gebühr), dazu fee;
   * placed = als Angebot eingestellter Rest zum Preis priceCents (0 = keiner)
   */
  | { type: 'MARKET_TRADE'; good: TradeGood; side: TradeSide; amount: number; credits: number; fee: number; placed: number; priceCents: number }
  /** Handel mit dem System (Phase 48): side aus Sicht des Imperiums */
  | { type: 'SYSTEM_TRADE'; good: TradeGood; side: TradeSide; amount: number; credits: number; priceCents: number }
  /** Eigenes Angebot wurde in diesem Tick (teilweise) erfüllt; remaining = danach noch offen */
  | { type: 'MARKET_FILL'; good: TradeGood; orderId: number; side: TradeSide; priceCents: number; amount: number; credits: number; remaining: number }
  /** Eigenes Angebot abgelaufen bzw. zurückgezogen; refund = zurückgegebene Reservierung */
  | { type: 'MARKET_EXPIRED' | 'MARKET_CANCELLED'; good: TradeGood; orderId: number; side: TradeSide; priceCents: number; remaining: number; refund: Resources }
  /** Die Spielleitung (Admin) hat Werte des Imperiums gesetzt; changes = neue Werte */
  | { type: 'ADMIN_ADJUSTED'; changes: AdminEmpireChanges }
  /** Warteschlange hat einen Auftrag gestartet und bezahlt (Quadranten melden QUADRANTS_ANNEXED) */
  | { type: 'QUEUE_STARTED'; order: QueuedOrder }
  /** Warteschlange hat einen Auftrag verworfen, der nicht mehr starten kann */
  | { type: 'QUEUE_DROPPED'; order: QueuedOrder; reason: string }
  /** Der Spieler hat seinen Anfängerschutz vorzeitig beendet */
  | { type: 'PROTECTION_ENDED' }
  /**
   * Allianz (Phase 91): `subjectId` ist das Imperium, um das es geht (eingeladen, beigetreten, gegangen, entfernt,
   * neuer Gründer); `byId` wer gehandelt hat. Name und Kürzel zum Zeitpunkt des Ereignisses.
   */
  | { type: 'ALLIANCE'; change: AllianceChange; allianceId: AllianceId; name: string; tag: string; subjectId: EmpireId; byId?: EmpireId }
  /**
   * Kampf gegen einen Verbündeten (Phase 124): an die übrigen Mitglieder der Allianz des Ziels nach dem Kampf.
   * `attackerId` ist bei getarnten Angriffen (Phase 83) null, wie im Kampfbericht des Opfers.
   */
  | { type: 'ALLY_COMBAT'; targetId: EmpireId; attackerId: EmpireId | null; attackerWon: boolean; allianceId: AllianceId; tag: string }
  /**
   * Phase 128: Eine vollständige Aufklärung von `spotterId` bei `attackerId` hat eine Flotte entdeckt, die auf
   * `targetId` zufliegt (Angriff oder Spione). Geht an das Ziel; `allianceId`/`tag`, wenn das Ziel in einer Allianz ist
   * (auch bei eigener Entdeckung; dann meldet der Server sie im Allianz-Kanal).
   */
  | {
      type: 'THREAT_SPOTTED';
      attackerId: EmpireId;
      targetId: EmpireId;
      fleetId: number;
      ships: ShipCounts;
      arrivalTick: number;
      mission?: SpyMission;
      spotterId: EmpireId;
      allianceId?: AllianceId;
      tag?: string;
    };

export type GameEvent = EventBase & GameEventPayload;
export type SpyReportEvent = Extract<GameEvent, { type: 'SPY_REPORT' }>;

// ---------------------------------------------------------------------------
// Admin (nur Online, Recht vergibt der Server)
// ---------------------------------------------------------------------------

/** Neue absolute Werte eines Imperiums; nur angegebene Felder ändern sich. */
export interface AdminEmpireChanges {
  credits?: number;
  titanium?: number;
  nexium?: number;
  quadrants?: number;
  buildings?: Partial<Record<BuildingId, number>>;
  /** Schiffe im Heimatsektor */
  ships?: ShipCounts;
}

/**
 * Eingriffe der Spielleitung – bewusst getrennt von PlayerAction, damit Spieler sie nie senden können.
 * changes: neue absolute Werte; deltas: Zu- oder Abschläge auf den Wert beim Anwenden (negativ erlaubt).
 * Ein Feld darf nur in einem der beiden stehen.
 */
export type AdminAction = { type: 'ADMIN_SET_EMPIRE'; targetId: EmpireId; changes: AdminEmpireChanges; deltas?: AdminEmpireChanges };

/** Ein Feld, das die Spielleitung ändern kann. */
export type AdminField =
  | { field: 'credits' | 'titanium' | 'nexium' | 'quadrants' }
  | { field: 'building'; id: BuildingId }
  | { field: 'ship'; id: ShipTypeId };

/** Änderung eines Felds mit altem und neuem Wert. */
export type AdminFieldChange = AdminField & { before: number; after: number };

/** Eintrag im Änderungsprotokoll (führt der Server, nicht der GameState). */
export interface AdminLogEntry {
  /** laufende Nummer */
  id: number;
  /** Zeitpunkt (ms seit Epoche, Serverzeit) */
  at: number;
  tick: number;
  adminId: EmpireId;
  adminName: string;
  targetId: EmpireId;
  targetName: string;
  fields: AdminFieldChange[];
}

/** Übersicht eines Imperiums für die Admin-Ansicht. */
export interface AdminEmpire {
  id: EmpireId;
  name: string;
  race: RaceId;
  isAI: boolean;
  points: number;
  resources: Resources;
  quadrants: number;
  freeQuadrants: number;
  buildings: Record<BuildingId, number>;
  ships: ShipCounts;
  /** Schiffe in Flotten unterwegs (Summe) */
  shipsAway: number;
  usedCapacity: number;
  shipCapacity: number;
}

/** Eine Angriffsflotte auf dem Hinflug (Admin-Ansicht). */
export interface AdminFleet {
  fleetId: number;
  ownerId: EmpireId;
  targetId: EmpireId;
  ships: ShipCounts;
  /** Ticks bis zur Ankunft beim Ziel */
  ticksLeft: number;
  /** Nur bei Spionen: ihre Mission (Phase 49) */
  mission?: SpyMission;
}

export interface AdminView {
  tick: number;
  empires: AdminEmpire[];
  /** Flotten auf dem Hinflug, die zuerst ankommenden zuerst */
  incomingFleets: AdminFleet[];
}

/** Art einer feindlichen Aktion: Angriff oder eine Spionagemission. */
export type HostileKind = 'attack' | SpyMission;

/** Ergebnis je Art: beim Angriff die Verluste, bei Spionage Spione, Beute und zerstörte Schiffe. */
export type HostileOutcome =
  | { kind: 'attack'; attackerLosses: ShipCounts; defenderLosses: ShipCounts; quadrantsConquered: number }
  | { kind: SpyMission; spiesSent: number; spiesLost: number; stolen?: Resources; destroyed?: ShipCounts };

/**
 * Ein Angriff oder eine Spionagemission, gewonnen aus den Ereignissen des Täters
 * (Grundlage des Protokolls, das der Server führt). Namen zum Zeitpunkt der Aktion.
 */
export type HostileAction = HostileOutcome & {
  /** ID des Ereignisses beim Täter (COMBAT bzw. SPY_REPORT) */
  eventId: number;
  tick: number;
  actorId: EmpireId;
  actorName: string;
  targetId: EmpireId;
  targetName: string;
  /** Angriff: Angreifer hat gewonnen; Spionage: Mission gelungen */
  success: boolean;
};

/** Eintrag im Protokoll der Angriffe und Spionage (führt der Server, nicht der GameState). */
export type HostileLogEntry = HostileAction & {
  /** laufende Nummer, über Partien hinweg eindeutig */
  id: number;
  /** Zeitpunkt der Erfassung (ms seit Epoche, Serverzeit) */
  at: number;
};

/** Filter für die Abfrage des Protokolls; alle Angaben optional und kombinierbar. */
export interface HostileFilter {
  targetId?: EmpireId;
  actorId?: EmpireId;
  /** Imperium ist Täter oder Ziel */
  involvedId?: EmpireId;
  kind?: HostileKind;
}

// ---------------------------------------------------------------------------
// KI
// ---------------------------------------------------------------------------

/** Verhaltensprofil eines KI-Imperiums (Werte in constants.ts). */
/** Schritt eines KI-Forschungsplans: Forschung bis zu dieser Stufe. */
export type ResearchStep = readonly [research: ResearchId, level: number];

/** KI-Strategien (Phase 133); `standard` = Rassenprofil unverändert */
export type AiStrategyId = 'standard' | 'economy' | 'defense' | 'attack' | 'espionage' | 'rush';

/** Zahlenwerte eines KI-Profils (für Strategie-Faktoren) */
export type AiProfileNumberKey = { [K in keyof AiProfile]: AiProfile[K] extends number ? K : never }[keyof AiProfile];

/** Abweichung einer Strategie vom Rassenprofil (Phase 133). */
export interface AiStrategyDef {
  /** Faktoren auf Zahlenwerte des Profils */
  factors: Partial<Record<AiProfileNumberKey, number>>;
  /** Faktoren auf den Einrichtungsmix; danach auf die alte Summe normiert */
  mix: Partial<Record<BuildingId, number>>;
  /** Nexium-Synthese und Sonderprojekte nach so vielen Schritten des Forschungsplans (null = Plan unverändert) */
  specialAfterSteps: number | null;
}

export interface AiProfile {
  /** Angestrebter Anteil je Gebäudetyp an allen Quadranten (Summe ≤ 1) */
  buildingMix: Record<BuildingId, number>;
  /**
   * Forschungsplan (Phase 50): Schritte „Forschung auf Stufe X“, abgearbeitet in dieser Reihenfolge. Forschungen ohne
   * Schritt erforscht die KI nie; die höchste Stufe je Forschung im Plan begrenzt auch die Amortisations-Forschung.
   */
  researchPlan: readonly ResearchStep[];
  /** Wirtschaftsforschung, die sich innerhalb so vieler Ticks bezahlt macht, zieht die KI dem Plan vor (0 = nie) */
  researchPaybackTicks: number;
  /** Die KI spart auf die nächste Forschung, sobald sie höchstens so viele Ticks an Credits-Einnahmen kostet */
  researchSavingTicks: number;
  /** Untergrenze der Credits-Rücklage, die die KI nie ausgibt */
  reserveCredits: number;
  /** Rücklage in Ticks des eigenen Einkommens bei Credits und Titanium (Phase 68), siehe aiReserve */
  reserveTicks: number;
  /** Angestrebte Angriffskraft der Kampfflotte pro Quadrant; darunter rüstet die KI auf */
  fleetPowerPerQuadrant: number;
  /** Angestrebte Zahl an Spionageschiffen pro Quadrant */
  spiesPerQuadrant: number;
  /** Anteil der frei verfügbaren Credits, der pro Zug in Schiffe fließt, solange ein Ziel unterschritten ist */
  shipBudgetShare: number;
  /** Anteil der frei verfügbaren Credits, der pro Zug in neue Quadranten fließt */
  annexBudgetShare: number;
  /** Abstand zum Durchschnittspreis bei eigenen Angeboten (0,05 = Kaufgesuche 5 % darüber, Verkaufsangebote 5 % darunter) */
  marketMargin: number;
  /** Wahrscheinlichkeit pro Tick, eine Spionagemission zu starten */
  spyChancePerTick: number;
  /** Wahrscheinlichkeit pro Tick, einen Angriff zu prüfen */
  attackChancePerTick: number;
  /** Angriff nur, wenn eigene Angriffskraft ≥ Verteidigung × attackMargin */
  attackMargin: number;
  /** Phase 139: Anteil je Angriffsschiffsart, den die KI auf einen Angriff schickt (vorher fest 80 %) */
  attackFleetShare: number;
  /**
   * Phase 139: Höchstzahl eigener Angriffsflotten unterwegs (Hin- und Rückflug, ohne Spione); ist sie erreicht, startet
   * die KI keinen weiteren Angriff. Strategiefaktoren können Bruchteile ergeben: verglichen wird Anzahl ≥ Wert.
   */
  maxAttackFleets: number;
  /**
   * Phase 139: 1 = kein Angriff, solange die KI eine feindliche Angriffsflotte im Anflug auf sich bemerkt hat
   * (THREAT_SPOTTED, Ankunft noch offen); 0 = aus. Als Zahl, damit `simulate --set` sie umschalten kann.
   */
  holdAttackOnThreat: number;
  /**
   * Phase 127: Chance je Diplomatie-Prüfung (AI_DIPLOMACY_INTERVAL_TICKS), als KI ohne Allianz eine zu gründen.
   * 0 = gründet nie (nimmt Einladungen trotzdem an).
   */
  allianceWillingness: number;
}
