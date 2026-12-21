/**
 * Zusammengesetzte Anzeigetexte (Ereignisse, Gründe, Boni) in der gewählten Sprache.
 * Reine Darstellung – keine Spielregeln. Die einzelnen Texte liegen in i18n/de/ und i18n/en/ (zusammengesetzt in de.ts und en.ts).
 */
import {
  hasBuildingLevels,
  UPGRADABLE_BUILDING_IDS,
  type UpgradableBuildingId,
  areAllied,
  eventKind,
  BUILDING_IDS,
  formatIntelCode,
  getForceRatio,
  getIntelLevel,
  getRaceShipStats,
  getSpecialShipType,
  hasMasterLevels,
  getRaceShipTypes,
  MISSIONS,
  RACES,
  RESEARCH,
  RESEARCH_IDS,
  SHIPS,
  SHIP_TYPE_IDS,
  SIEGE_LOSS_FACTOR,
  type CombatReport,
  type GameEvent,
  type MissionGoal,
  type PlayerView,
  type PowerBreakdown,
  type QueuedOrder,
  type Resources,
  type RaceId,
  type RaceModifiers,
  type ResearchId,
  type ShipCounts,
  type ShipKind,
  type ShipTypeId,
  type ValidationResult,
} from '@quadrant-reign/game-core';
import type { I18n } from '../i18n/i18n';
import { estimateDefense, estimateSpyDefense, isLowerBound } from './intel';

function hasOwn(record: object, key: string): boolean {
  return Object.prototype.hasOwnProperty.call(record, key);
}

/** Text zu einem Ablehnungs- oder Fehlercode (unbekannte Codes werden unverändert angezeigt). */
export function codeText(i18n: I18n, code: string): string {
  const { reasons, online } = i18n.m;
  if (hasOwn(reasons, code)) return reasons[code as keyof typeof reasons];
  if (hasOwn(online, code)) return online[code as keyof typeof online];
  return code;
}

/** Lesbarer Grund für eine Ablehnung. */
export function reasonText(i18n: I18n, result: ValidationResult): string {
  return result.ok ? '' : codeText(i18n, result.reason);
}

/** Modifikatoren, bei denen ein negativer Wert gut ist (Kosten, Verluste, Dauer). */
const LOWER_IS_BETTER: ReadonlySet<keyof RaceModifiers> = new Set([
  'combatLosses',
  'annexCost',
  'combatShipCost',
  'spyShipCost',
  'spyLosses',
  'buildingCost',
  'researchCost',
  'researchDuration',
  'buildingTicks',
  'shipTicks',
  'travelTicks',
]);

/** Modifikatoren in Ticks (absolut) statt in Prozent. */
const TICK_MODIFIERS: ReadonlySet<keyof RaceModifiers> = new Set(['buildingTicks', 'shipTicks', 'travelTicks']);

export interface RaceBonus {
  key: keyof RaceModifiers;
  /** z. B. "+40 % Angriff" */
  text: string;
  /** Der Wert verschlechtert die Rasse (z. B. −15 % Angriff). */
  drawback: boolean;
}

/** Ein Modifikator als Text, z. B. "+40 % Angriff", "+1 Spionageaktion/Tick" oder "−5 Ticks Flugzeit". */
function modifierText(i18n: I18n, key: keyof RaceModifiers, value: number, label: string): string {
  if (key === 'extraSpyActionsPerTick') return `+${value} ${label}`;
  // Anteile ohne Vorzeichen: „80 % getarnte Angriffe“, „50 % vernichtete Spionageaktionen“ (Phase 83)
  if (key === 'cloakedAttacks' || key === 'enemySpyActionsDestroyed') return `${i18n.fmtPct(value)} ${label}`;
  if (key === 'shipBrood') return i18n.m.raceGuide.shipBrood(i18n.fmtPct(value));
  if (TICK_MODIFIERS.has(key)) {
    const signed = `${value > 0 ? '+' : '−'}${i18n.fmt(Math.abs(value))}`;
    return `${i18n.m.raceGuide.ticks(signed)} ${label}`;
  }
  return `${i18n.fmtSignedPct(value)} ${label}`;
}

/** Alle von 0 verschiedenen Rassenmodifikatoren, Nachteile markiert und zuletzt. */
export function raceBonuses(i18n: I18n, race: RaceId): RaceBonus[] {
  const mods = RACES[race].modifiers;
  const labels = i18n.m.modifiers;
  return (Object.keys(labels) as (keyof RaceModifiers)[])
    .filter((k) => mods[k] !== 0)
    .map((k) => ({
      key: k,
      text: modifierText(i18n, k, mods[k], labels[k]),
      drawback: LOWER_IS_BETTER.has(k) ? mods[k] > 0 : mods[k] < 0,
    }))
    .sort((a, b) => Number(a.drawback) - Number(b.drawback));
}

/** Rassenboni als Textzeilen; Nachteile tragen den Zusatz „(Nachteil)“. */
export function raceBonusLines(i18n: I18n, race: RaceId): string[] {
  return raceBonuses(i18n, race).map((b) => (b.drawback ? i18n.m.raceGuide.drawback(b.text) : b.text));
}

/** Geplante Rassenboni (noch ohne Mechanik im Spiel), leer bei den meisten Rassen. */
export function plannedRaceBonuses(i18n: I18n, race: RaceId): readonly string[] {
  const planned: Partial<Record<RaceId, readonly string[]>> = i18n.m.raceGuide.plannedBonuses;
  return planned[race] ?? [];
}

/** Tabelle der Schiffe einer Rasse für Hilfe und Spielanleitung: Spaltenköpfe und je Schiff eine Zeile Text. */
export interface RaceShipTable {
  columns: string[];
  /** Spalten mit Zahlen (rechtsbündig) */
  numeric: boolean[];
  rows: { id: ShipTypeId; cells: string[] }[];
}

export function raceShipTable(i18n: I18n, race: RaceId): RaceShipTable {
  const t = i18n.m.raceGuide;
  /** Wert mit Rassenbonus, dahinter der Grundwert, wenn er abweicht */
  const value = (withBonus: number, base: number, format: (n: number) => string) =>
    withBonus === base ? format(withBonus) : t.withBase(format(withBonus), format(base));
  return {
    columns: [t.ship, t.kind, t.attack, t.defense, t.credits, t.titanium, t.nexium, t.buildTime],
    numeric: [false, false, true, true, true, true, true, true],
    rows: getRaceShipTypes(race).map((id) => {
      const def = SHIPS[id];
      const stats = getRaceShipStats(id);
      const spy = def.kind === 'spy';
      return {
        id,
        cells: [
          i18n.m.ships[id],
          def.ability ? t.specialShip : t.kinds[def.kind],
          spy ? value(stats.spyAttack, def.spyAttack, i18n.fmtDecimal) : value(stats.attack, def.attack, i18n.fmtDecimal),
          spy ? value(stats.spyDefense, def.spyDefense, i18n.fmtDecimal) : value(stats.defense, def.defense, i18n.fmtDecimal),
          value(stats.costCredits, def.costCredits, i18n.fmt),
          value(stats.costTitanium, def.costTitanium, i18n.fmt),
          def.costNexium > 0 ? value(stats.costNexium, def.costNexium, i18n.fmt) : '–',
          t.ticks(i18n.fmt(stats.buildTicks)),
        ],
      };
    }),
  };
}

export function shipList(i18n: I18n, ships: ShipCounts, kind?: ShipKind): string {
  const parts = SHIP_TYPE_IDS.filter((id) => (ships[id] ?? 0) > 0 && (kind === undefined || SHIPS[id].kind === kind)).map((id) =>
    i18n.m.common.countOf(i18n.fmt(ships[id]!), i18n.m.ships[id]),
  );
  return parts.length > 0 ? parts.join(', ') : i18n.m.common.none;
}

/** Arten von Schiffen in der Reihenfolge der Anzeige: erst Kampf-, dann Spionageschiffe. */
export const SHIP_KINDS: readonly ShipKind[] = ['combat', 'spy'];

/** Ob unter den Schiffen mindestens eines dieser Art ist. */
export function hasShipsOfKind(ships: ShipCounts, kind: ShipKind): boolean {
  return SHIP_TYPE_IDS.some((id) => (ships[id] ?? 0) > 0 && SHIPS[id].kind === kind);
}

/** Schiffe nach Art getrennt, z. B. „Kampfschiffe: 15× Klauenjäger; Spionageschiffe: 3× Nebelpirscher“ (leere Arten fehlen). */
/** Verluste des Angreifers; beim getarnten Angriff sieht der Verteidiger nur die Summe (Phase 110). */
export function attackerLossesText(i18n: I18n, report: CombatReport): string {
  return report.attackerLossesTotal !== undefined
    ? i18n.m.reports.attackerLossesTotal(i18n.fmt(report.attackerLossesTotal))
    : shipList(i18n, report.attackerLosses);
}

export function shipListByKind(i18n: I18n, ships: ShipCounts): string {
  const parts = SHIP_KINDS.filter((kind) => hasShipsOfKind(ships, kind)).map(
    (kind) => `${i18n.m.common.shipKinds[kind]}: ${shipList(i18n, ships, kind)}`,
  );
  return parts.length > 0 ? parts.join('; ') : i18n.m.common.none;
}

/** Alles mit Imperiumsnamen: Spielersicht oder voller Spielstand (mit Allianzen für das Kürzel). */
export interface NameSource {
  empires: Record<string, { name: string; allianceId?: number } | undefined>;
  alliances?: readonly { id: number; tag: string }[];
}

/** Nur der Name, ohne Allianz-Kürzel (dort, wo das Kürzel als eigener Knopf daneben steht). */
export function plainEmpireName(names: NameSource, id: string): string {
  return hasOwn(names.empires, id) ? (names.empires[id]?.name ?? id) : id;
}

/** Name mit Allianz-Kürzel „Name [TAG]“ (seit 0.97.1 in Ereignissen, Berichten und Hinweisen), ohne Allianz nur der Name. */
export function empireName(names: NameSource, id: string): string {
  const name = plainEmpireName(names, id);
  const allianceId = hasOwn(names.empires, id) ? names.empires[id]?.allianceId : undefined;
  const alliance = allianceId === undefined ? undefined : names.alliances?.find((a) => a.id === allianceId);
  return alliance ? `${name} [${alliance.tag}]` : name;
}

/** Ereignisse mit aufklappbarem Bericht (eigene Adresse #reports/<id>) */
export function hasReportDetails(event: GameEvent): boolean {
  return event.type === 'COMBAT' || event.type === 'SPY_REPORT' || (event.type === 'SPY_INCIDENT' && (event.success || event.sent !== undefined));
}

export type EventCategory = 'economy' | 'combat' | 'espionage';

export function eventCategory(event: GameEvent): EventCategory {
  // Einteilung aus game-core (Phase 122); die Berichte fassen alles außer Kampf und Spionage als Wirtschaft zusammen
  const kind = eventKind(event);
  return kind === 'combat' || kind === 'espionage' ? kind : 'economy';
}

/** Einzeilige Zusammenfassung eines Ereignisses aus Sicht des betroffenen Imperiums. */
export function describeEvent(i18n: I18n, names: NameSource, event: GameEvent): string {
  const { m, fmt } = i18n;
  const t = m.events;
  switch (event.type) {
    case 'QUADRANTS_ANNEXED':
      return t.annexed(fmt(event.count), fmt(event.cost));
    case 'QUADRANTS_ARRIVED':
      return (event.pioneers ? t.quadrantsPioneered : t.quadrantsArrived)(fmt(event.count));
    case 'BUILDINGS_DEMOLISHED':
      return t.demolished(fmt(event.count), m.buildings[event.building]);
    case 'BUILDING_COMPLETED':
      return t.completed(fmt(event.count), m.buildings[event.building]);
    case 'BUILDING_UPGRADED':
      return t.buildingUpgraded(m.buildings[event.building], fmt(event.level));
    case 'SHIPS_COMPLETED':
      return (event.brood ? t.bred : t.completed)(fmt(event.count), m.ships[event.shipType]);
    case 'SHIPS_DISMISSED':
      return event.refund
        ? t.dismissedRefund(fmt(event.count), m.ships[event.shipType], fmt(event.refund.credits), fmt(event.refund.titanium))
        : t.dismissed(fmt(event.count), m.ships[event.shipType]);
    case 'SHIPS_DECAYED':
      return t.decayed(shipList(i18n, event.ships), fmt(event.excess));
    case 'RESEARCH_COMPLETED':
      return t.researchCompleted(m.research[event.research].name, fmt(event.level));
    case 'RESEARCH_ABANDONED':
      return t.researchAbandoned(m.research[event.research].name, fmt(event.level));
    case 'RUNNING_CANCELLED':
      return event.refund
        ? t.runningCancelledRefund(queuedOrderText(i18n, event.order), fmt(event.refund.credits), fmt(event.refund.titanium))
        : t.runningCancelled(queuedOrderText(i18n, event.order));
    case 'FLEET_LAUNCHED':
      return event.mission
        ? t.spiesLaunched(String(event.fleetId), m.missions[event.mission], empireName(names, event.targetId), String(event.arrivalTick))
        : t.fleetLaunched(String(event.fleetId), empireName(names, event.targetId), String(event.arrivalTick));
    case 'FLEET_RECALLED':
      return event.mission
        ? t.spiesRecalled(String(event.fleetId), empireName(names, event.targetId), String(event.returnTick))
        : t.fleetRecalled(String(event.fleetId), empireName(names, event.targetId), String(event.returnTick));
    case 'FLEET_RETURNED':
      return event.mission
        ? t.spiesReturned(String(event.fleetId), shipList(i18n, event.ships))
        : t.fleetReturned(String(event.fleetId), shipList(i18n, event.ships));
    case 'COMBAT': {
      const r = event.report;
      if (event.role === 'attacker') {
        return r.attackerWon
          ? t.attackWon(empireName(names, r.defenderId), fmt(r.quadrantsConquered))
          : t.attackRepelled(empireName(names, r.defenderId));
      }
      // Getarnter Angriff (Phase 83): Angreifer unbekannt
      const attackerId = r.attackerId;
      const text =
        attackerId === null
          ? r.attackerWon
            ? t.defenseLostCloaked(fmt(r.quadrantsConquered))
            : t.defenseWonCloaked
          : r.attackerWon
            ? t.defenseLost(empireName(names, attackerId), fmt(r.quadrantsConquered))
            : t.defenseWon(empireName(names, attackerId));
      return event.revengeUntil === undefined ? text : text + t.revengeUntil(fmt(event.revengeUntil));
    }
    case 'SPY_REPORT': {
      const r = event.report;
      return t.spyReport(m.missions[r.mission], empireName(names, r.targetId), r.success, fmt(r.spiesLost), fmt(r.spiesSent));
    }
    case 'SPY_INCIDENT':
      return event.success
        ? event.attackerId
          ? t.spyIncidentTraced(m.missions[event.mission], empireName(names, event.attackerId))
          : t.spyIncidentUnknown(m.missions[event.mission])
        : t.spyIncidentRepelled(
            m.missions[event.mission],
            event.attackerId ? empireName(names, event.attackerId) : null,
            event.spiesSent !== undefined && event.spiesLost !== undefined ? { sent: fmt(event.spiesSent), lost: fmt(event.spiesLost) } : null,
          );
    case 'MARKET_TRADE': {
      const price = i18n.fmtPrice(event.priceCents / 100);
      const good = m.common[event.good];
      const traded = event.amount > 0 ? (event.side === 'buy' ? t.marketBought : t.marketSold)(fmt(event.amount), good, fmt(event.credits), fmt(event.fee)) : '';
      const placed = event.placed > 0 ? t.marketPlaced(event.side, fmt(event.placed), good, price) : '';
      return [traded, placed].filter(Boolean).join(' · ');
    }
    case 'SYSTEM_TRADE':
      return t.systemTrade(event.side, fmt(event.amount), m.common[event.good], fmt(event.credits), i18n.fmtPrice(event.priceCents / 100));
    case 'MARKET_FILL':
      return t.marketFill(event.side, fmt(event.amount), m.common[event.good], i18n.fmtPrice(event.priceCents / 100), fmt(event.credits), event.remaining > 0 ? fmt(event.remaining) : null);
    case 'MARKET_EXPIRED':
    case 'MARKET_CANCELLED':
      return t.marketEnded(
        event.type === 'MARKET_EXPIRED' ? 'expired' : 'cancelled',
        event.side,
        fmt(event.remaining),
        m.common[event.good],
        i18n.fmtPrice(event.priceCents / 100),
        nonZeroResourcesText(i18n, event.refund),
      );
    case 'MISSION_COMPLETED': {
      const def = MISSIONS.find((q) => q.id === event.mission);
      const target = def ? missionTarget(def.goal) : 0;
      return t.questCompleted(m.quests.items[event.mission].title(fmt(target)), resourcesText(i18n, event.reward));
    }
    case 'MISSION_UNLOCKED': {
      const def = MISSIONS.find((q) => q.id === event.mission);
      return t.questUnlocked(m.quests.items[event.mission].title(fmt(def ? missionTarget(def.goal) : 0)));
    }
    case 'ADMIN_ADJUSTED':
      return t.adminAdjusted;
    case 'QUEUE_STARTED':
      return t.queueStarted(queuedOrderText(i18n, event.order));
    case 'QUEUE_DROPPED':
      return t.queueDropped(queuedOrderText(i18n, event.order), codeText(i18n, event.reason));
    case 'PROTECTION_ENDED':
      return t.protectionEnded;
    case 'ALLIANCE':
      return allianceEventText(i18n, names, event);
    case 'ALLY_COMBAT':
      return t.allyCombat(
        event.tag,
        empireName(names, event.targetId),
        event.attackerId === null ? t.allyCombatCloaked : empireName(names, event.attackerId),
        event.attackerWon,
      );
    case 'THREAT_SPOTTED':
      return t.threatSpotted(
        empireName(names, event.attackerId),
        event.mission ? t.threatSpies(m.missions[event.mission]) : t.threatAttack,
        fmt(event.arrivalTick),
        event.spotterId === event.empireId ? null : empireName(names, event.spotterId),
      );
  }
}

/** Allianz-Ereignis (Phase 91): aus Sicht des Empfängers, „du“, wenn es um ihn selbst geht. */
function allianceEventText(i18n: I18n, names: NameSource, event: Extract<GameEvent, { type: 'ALLIANCE' }>): string {
  const t = i18n.m.events.alliance;
  const label = i18n.m.alliance.label(event.name, event.tag);
  const self = event.subjectId === event.empireId;
  const who = empireName(names, event.subjectId);
  switch (event.change) {
    case 'founded':
      return t.founded(label);
    case 'invited':
      return t.invited(label, event.byId ? empireName(names, event.byId) : '?');
    case 'joined':
      return self ? t.joinedSelf(label) : t.joined(label, who);
    case 'declined':
      return t.declined(label, who);
    case 'left':
      return self ? t.leftSelf(label) : t.left(label, who);
    case 'kicked':
      return self ? t.kickedSelf(label) : t.kicked(label, who);
    case 'dissolved':
      return t.dissolved(label);
    case 'founderChanged':
      return self ? t.founderSelf(label) : t.founder(label, who);
    case 'applied':
      return t.applied(label, who);
    case 'applicationRejected':
      return t.applicationRejected(label);
    case 'founderInactive': {
      const old = event.byId ? empireName(names, event.byId) : '?';
      return self ? t.founderInactiveSelf(label, old) : t.founderInactive(label, who, old);
    }
  }
}

/** Ausbaustufen über 1 als Liste „Späher-Station Stufe 3, Dock Stufe 2“ (Phase 146). */
export function buildingLevelList({ m, fmt }: I18n, levels: Partial<Record<UpgradableBuildingId, number>>): string {
  return UPGRADABLE_BUILDING_IDS.filter((b) => (levels[b] ?? 1) > 1)
    .map((b) => `${m.buildings[b]} ${m.quadrants.upgrades.badge(fmt(levels[b]!))}`)
    .join(', ');
}

/** Forschung im Aufklärungsbericht: „Name (Stufe 7)“, über der Höchststufe „Name (Stufe 10 + M2)“ (Meisterstufen). */
export function researchValueText({ m, fmt }: I18n, id: ResearchId, level: number): string {
  const max = RESEARCH[id].maxLevel;
  return hasMasterLevels(id) && level > max
    ? m.reports.researchValueMaster(m.research[id].name, fmt(max), fmt(level - max))
    : m.reports.researchValue(m.research[id].name, fmt(level));
}

/** Kurzbezeichnung eines Warteschlangen-Auftrags; bei Forschung mit Zielstufe, wenn bekannt. */
export function queuedOrderText(i18n: I18n, order: QueuedOrder, researchLevel?: number): string {
  const { m, fmt } = i18n;
  switch (order.kind) {
    case 'building':
      return m.common.countOf(fmt(order.count), m.buildings[order.building]);
    case 'ship':
      return m.common.countOf(fmt(order.count), m.ships[order.shipType]);
    case 'annex':
      return m.queue.annexEntry(fmt(order.count));
    case 'research':
      return researchLevel === undefined
        ? m.research[order.research].name
        : researchLevelText(i18n, order.research, researchLevel);
    case 'upgrade':
      return m.queue.upgradeEntry(m.buildings[order.building]);
  }
}

/** „Name, Stufe n“, über der Höchststufe „Name, Meisterstufe m“ (Phase 145). */
export function researchLevelText(i18n: I18n, id: ResearchId, level: number): string {
  const { m, fmt } = i18n;
  const max = RESEARCH[id].maxLevel;
  return hasMasterLevels(id) && level > max
    ? m.inProgress.researchMaster(m.research[id].name, fmt(level - max))
    : m.inProgress.researchLevel(m.research[id].name, fmt(level));
}

/** Zielwert eines Auftrags (für den Titel, z. B. „Baue 5 weitere Weltraumhäfen“). */
export function missionTarget(goal: MissionGoal): number {
  if ('count' in goal) return goal.count;
  if (goal.type === 'defensePower' || goal.type === 'spyDefensePower' || goal.type === 'defensePerQuadrant') return goal.power;
  if (goal.type === 'researchMaxLevel') return goal.level;
  return goal.type === 'research' ? goal.level : 1;
}

/** Credits und Titanium kurz, z. B. „10.000 Cr · 2.000 Ti“ (Titanium nur, wenn vorhanden). */
export function resourcesText({ m, fmt }: I18n, r: Resources): string {
  const parts = [`${fmt(r.credits)} ${m.common.creditsShort}`];
  if (r.titanium > 0) parts.push(`${fmt(r.titanium)} ${m.common.titaniumShort}`);
  // ältere Berichte (vor Phase 89) haben kein Nexium
  if ((r.nexium ?? 0) > 0) parts.push(`${fmt(r.nexium)} ${m.common.nexiumShort}`);
  return parts.join(' · ');
}

/** Nur die vorhandenen Teile (z. B. Reservierung eines Angebots: Credits oder Titanium); sonst „0 Cr“. */
export function nonZeroResourcesText({ m, fmt }: I18n, r: Resources): string {
  const parts: string[] = [];
  if (r.credits > 0) parts.push(`${fmt(r.credits)} ${m.common.creditsShort}`);
  if (r.titanium > 0) parts.push(`${fmt(r.titanium)} ${m.common.titaniumShort}`);
  if ((r.nexium ?? 0) > 0) parts.push(`${fmt(r.nexium)} ${m.common.nexiumShort}`);
  return parts.length > 0 ? parts.join(' · ') : `0 ${m.common.creditsShort}`;
}

/** Einstufung für die farbliche Hervorhebung. */
export function eventTone(event: GameEvent): 'good' | 'bad' | 'neutral' {
  switch (event.type) {
    case 'COMBAT':
      return (event.role === 'attacker') === event.report.attackerWon ? 'good' : 'bad';
    case 'SPY_REPORT':
      return event.report.success ? 'good' : 'bad';
    case 'ALLY_COMBAT':
      return event.attackerWon ? 'bad' : 'good';
    case 'MISSION_COMPLETED':
      return 'good';
    case 'SPY_INCIDENT':
      return event.success ? 'bad' : 'good';
    case 'SHIPS_DECAYED':
    case 'THREAT_SPOTTED':
      return 'bad';
    default:
      return 'neutral';
  }
}

/**
 * Kampfbericht als Klartext zum Kopieren oder Teilen (0.74.4): Ereigniszeile, Beteiligte, Kräfte, Verluste, Eroberung.
 * Enthält nur, was der Bericht des Spielers schon zeigt (der Angreifer sieht die gegnerische Verteidigung nur als Stufe).
 */
export function combatReportText(i18n: I18n, names: NameSource, event: Extract<GameEvent, { type: 'COMBAT' }>): string {
  const { fmt, fmtPct } = i18n;
  const t = i18n.m.reports;
  const r = event.report;
  const line = (label: string, value: string) => `${label}: ${value}`;
  const b = event.breakdown;
  // Mit Aufschlüsselung (Phase 49) dieselben Zeilen wie im Bericht: Zusammensetzung, Kräfteverhältnis, eigene Verlustquote
  const own = b ? (event.role === 'attacker' ? b.attack : b.defense) : undefined;
  const power = b
    ? [
        line(t.attackPower, `${fmt(r.attackPower)} = ${powerPartsText(i18n, b.attack)}`),
        ...(r.defensePower !== undefined && b.defense ? [line(t.defensePower, `${fmt(r.defensePower)} = ${powerPartsText(i18n, b.defense)}`)] : []),
        line(t.ratio, combatRatioText(i18n, r)),
        ...(own?.lossRate !== undefined ? [line(t.ownLossRate, t.ownLossRateValue(fmtPct(own.lossRate)))] : []),
      ]
    : r.defensePower !== undefined
      ? [line(t.power, t.powerVs(fmt(r.attackPower), fmt(r.defensePower)))]
      : [line(t.attackPower, fmt(r.attackPower)), ...(r.forceTier ? [line(t.ratio, t.forceTier(t.forceTiers[r.forceTier]))] : [])];
  return [
    `T${event.tick} ${describeEvent(i18n, names, event)}`,
    line(t.attacker, r.attackerId === null ? t.cloakedAttacker : empireName(names, r.attackerId)),
    line(t.defender, empireName(names, r.defenderId)),
    ...(r.cloaked ? [line(t.cloaked, event.role === 'attacker' ? t.cloakedOwn : t.cloakedEnemy)] : []),
    ...power,
    line(t.attackerLosses, attackerLossesText(i18n, r)),
    ...(event.survivors
      ? [line(t.fleetReturn, event.returnTick !== undefined ? t.fleetReturnValue(shipList(i18n, event.survivors), fmt(event.returnTick)) : t.fleetNoReturn)]
      : []),
    line(t.defenderLosses, shipList(i18n, r.defenderLosses)),
    line(t.conquered, fmt(r.quadrantsConquered)),
    ...combatExtraRows(i18n, r).map((row) => line(row.label, row.value)),
  ].join('\n');
}

/** Zusammensetzung einer Kampfkraft: Schiffe (+ Grundverteidigung) · Boni (einzeln nur für die eigene Seite) · Zufall. */
export function powerPartsText({ m, fmt, fmtDecimal, fmtSignedPct }: I18n, power: PowerBreakdown): string {
  const t = m.reports;
  const parts = [t.powerShips(fmt(power.ships))];
  if (power.base > 0) parts.push(t.powerBase(fmt(power.base)));
  let bonus = t.powerBonus(fmtSignedPct(power.bonus));
  if (power.parts) bonus += ` (${t.powerParts(fmtSignedPct(power.parts.research), fmtSignedPct(power.parts.scouts))}${power.parts.command ? t.powerCommand(fmtSignedPct(power.parts.command)) : ''})`;
  parts.push(bonus, t.powerLuck(fmtDecimal(power.luck)));
  return parts.join(' · ');
}

/** Kräfteverhältnis: genau für den Verteidiger, als grobe Stufe für den Angreifer (Phase 65). */
export function combatRatioText({ m, fmtDecimal }: I18n, report: CombatReport): string {
  const t = m.reports;
  const defense = report.defensePower;
  if (defense === undefined) return report.forceTier ? t.forceTier(t.forceTiers[report.forceTier]) : '–';
  if (report.attackPower === defense) return t.ratioEqual;
  const ratio = getForceRatio(report.attackPower, defense);
  return t.ratioValue(Number.isFinite(ratio) ? fmtDecimal(ratio) : '∞', report.attackPower > defense);
}

/**
 * Aufklärungsbericht als Klartext zum Kopieren oder Teilen: alle Zeilen des Berichts (auch Flotten unterwegs) und
 * als letzte Zeile der Code für den Kampfrechner, der ihn aus dem Text heraus erkennt.
 */
export function spyReportText(i18n: I18n, view: PlayerView, event: Extract<GameEvent, { type: 'SPY_REPORT' }>): string {
  const { m, fmt, fmtPct, fmtSignedPct } = i18n;
  const t = m.reports;
  const r = event.report;
  const lines = [`T${event.tick} ${describeEvent(i18n, view, event)}`];
  const line = (label: string, value: string) => lines.push(`${label}: ${value}`);
  line(t.target, empireName(view, r.targetId));
  line(t.spies, t.spiesSentLost(fmt(r.spiesSent), fmt(r.spiesLost)));
  if (r.intercepted) line(t.intercepted, t.interceptedValue);
  if (r.sent) line(t.spiesSent, shipList(i18n, r.sent));
  if (r.lost && r.spiesLost > 0) line(t.spiesLost, shipList(i18n, r.lost));
  if (r.returnTick !== undefined) line(t.spiesReturn, t.spiesReturnValue(fmt(r.spiesSent - r.spiesLost), fmt(r.returnTick)));
  if (r.sent && r.spiesLost === r.spiesSent) line(t.spiesReturn, t.spiesNoReturn);
  if (r.stolen) line(t.loot, t.resourcesValue(fmt(r.stolen.credits), fmt(r.stolen.titanium), r.stolen.nexium ? fmt(r.stolen.nexium) : undefined));
  if (r.bunkerBypass) line(t.bunkerBypassRow, t.bunkerBypass(fmtPct(r.bunkerBypass)));
  if (r.theftBonus) line(t.bunkerBypassRow, t.theftBonus(fmtSignedPct(r.theftBonus)));
  if (r.destroyed) line(t.destroyed, shipList(i18n, r.destroyed));
  const intel = r.intel;
  const target = view.empires[r.targetId];
  if (intel) {
    const known = { tick: event.tick, intel };
    const estimate = (n: number) => (isLowerBound(known) ? t.estimateAtLeast(fmt(n)) : t.estimateValue(fmt(n)));
    line(t.reconLevel, t.reconLevels[getIntelLevel(intel)]);
    line(t.resources, t.resourcesValue(fmt(intel.resources.credits), fmt(intel.resources.titanium), intel.resources.nexium === undefined ? undefined : fmt(intel.resources.nexium)));
    line(t.quadrants, fmt(intel.quadrants));
    if (target) {
      line(t.estimatedDefense, estimate(estimateDefense(target, known)));
      line(t.estimatedSpyDefense, estimate(estimateSpyDefense(target, known)));
    }
    line(t.buildings, BUILDING_IDS.map((b) => m.common.countOf(fmt(intel.buildings[b]), m.buildings[b])).join(', '));
    if (hasBuildingLevels(intel.buildingLevels)) line(t.buildingLevels, buildingLevelList(i18n, intel.buildingLevels));
    if (intel.ships) for (const kind of SHIP_KINDS) line(m.common.shipKinds[kind], shipList(i18n, intel.ships, kind));
    else line(t.shipsRow, t.notRevealed);
    if (intel.research) {
      const levels = intel.research;
      const parts = RESEARCH_IDS.filter((id) => (levels[id] ?? 0) > 0).map((id) => researchValueText(i18n, id, levels[id]!));
      line(t.research, parts.length > 0 ? parts.join(', ') : m.common.none);
    } else line(t.research, t.notRevealed);
    if (intel.fleets) {
      if (intel.fleets.length === 0) line(t.fleetsRow, t.noFleets);
      else {
        lines.push(`${t.fleetsRow}:`);
        for (const f of intel.fleets) {
          const other = f.targetId === view.self.id ? t.fleetYou : empireName(view, f.targetId);
          const where = f.phase === 'outbound' ? t.fleetOutbound(other, fmt(f.arrivalTick)) : t.fleetReturning(other, fmt(f.arrivalTick));
          lines.push(`- ${f.mission ? t.fleetSpies(m.missions[f.mission]) : t.fleetAttack} ${where}: ${shipList(i18n, f.ships)}`);
        }
      }
    }
    // 0.99.0: kurzer Code (ein Wort, per Doppelklick ganz markierbar); die lange Form v1 liest der Rechner weiter
    if (target) lines.push(formatIntelCode({ ...intel, race: target.race, tick: event.tick, targetId: target.id }));
  }
  return lines.join('\n');
}

/** Ist eine Flotte aus einem Aufklärungsbericht auf dem Weg zu dir oder einem Verbündeten? */
export function isFleetThreat(view: PlayerView, fleet: { phase: string; targetId: string }): boolean {
  return fleet.phase === 'outbound' && (fleet.targetId === view.self.id || areAllied(view, view.self.id, fleet.targetId));
}

/**
 * Optionale Zeilen des Kampfberichts (Belagerung, Größe, Bergung, Beute, verbrannte Gebäude …) für Tabelle und
 * kopierten Text gemeinsam, damit „Kopieren“ alles enthält, was der Bericht zeigt.
 */
export function combatExtraRows(i18n: I18n, r: CombatReport): { key: string; label: string; value: string }[] {
  const { fmt, fmtPct } = i18n;
  const t = i18n.m.reports;
  const rows: { key: string; label: string; value: string }[] = [];
  const add = (key: string, label: string, value: string) => rows.push({ key, label, value });
  if (r.defenderSiege !== undefined) add('defenderSiege', t.defenderSiege, `${i18n.m.galaxy.siegeLevels[r.defenderSiege]} ${t.siegeValue(fmtPct(SIEGE_LOSS_FACTOR[r.defenderSiege]))}`);
  if (r.defenderSizeFactor !== undefined) add('defenderSize', t.defenderSize, t.siegeValue(fmtPct(r.defenderSizeFactor)));
  if (r.defenderSheltered !== undefined) add('defenderSheltered', t.defenderSheltered, t.shelteredValue(fmt(r.defenderSheltered)));
  if (r.defenderSpyActionsDestroyed !== undefined) add('defenderSpyActionsDestroyed', t.defenderSpyActionsDestroyed, t.spyActionsValue(fmt(r.defenderSpyActionsDestroyed)));
  if (r.attackerRecycled !== undefined) add('attackerRecycled', t.attackerRecycled, t.creditsValue(fmt(r.attackerRecycled)));
  if (r.defenderRecycled !== undefined) add('defenderRecycled', t.defenderRecycled, t.creditsValue(fmt(r.defenderRecycled)));
  if (r.attackerSalvaged !== undefined) add('attackerSalvaged', t.attackerSalvaged, t.titaniumValue(fmt(r.attackerSalvaged)));
  if (r.defenderSalvaged !== undefined) add('defenderSalvaged', t.defenderSalvaged, t.titaniumValue(fmt(r.defenderSalvaged)));
  if (r.attackerRecovered) add('attackerRecovered', t.attackerRecovered, shipList(i18n, r.attackerRecovered));
  if (r.defenderRecovered) add('defenderRecovered', t.defenderRecovered, shipList(i18n, r.defenderRecovered));
  if (r.attackerAssimilated) add('attackerAssimilated', t.attackerAssimilated, shipList(i18n, r.attackerAssimilated));
  if (r.defenderAssimilated) add('defenderAssimilated', t.defenderAssimilated, shipList(i18n, r.defenderAssimilated));
  if (r.plundered) add('plundered', t.plundered, t.resourcesValue(fmt(r.plundered.credits), fmt(r.plundered.titanium), r.plundered.nexium ? fmt(r.plundered.nexium) : undefined));
  if (r.buildingsBurned) {
    const burned = r.buildingsBurned;
    add('buildingsBurned', t.buildingsBurned, BUILDING_IDS.filter((b) => (burned[b] ?? 0) > 0).map((b) => i18n.m.common.countOf(fmt(burned[b]!), i18n.m.buildings[b])).join(', '));
  }
  return rows;
}

/** Spezialschiff einer Rasse mit Name und Fähigkeit (Phase 102); null, wenn die Rasse keins hat. */
export function raceSpecialShip(i18n: I18n, race: RaceId): { name: string; ability: string } | null {
  const id = getSpecialShipType(race);
  return id ? { name: i18n.m.ships[id], ability: abilityText(i18n, id) } : null;
}

/** Fähigkeit eines Spezialschiffs (Phase 92) als Satz, Werte aus game-core; leer bei normalen Schiffen. */
export function abilityText(i18n: I18n, id: ShipTypeId): string {
  const a = SHIPS[id].ability;
  if (!a) return '';
  const { fmt, fmtPct, fmtSignedPct } = i18n;
  const t = i18n.m.raceGuide.abilities;
  switch (a.kind) {
    case 'theftBoost':
      return t.theftBoost(fmtPct(a.bonusPerShip), fmtPct(a.maxBonus));
    case 'homeProduction':
      return t.homeProduction(fmt(a.titanium), fmt(a.nexium));
    case 'fleetCommand':
      return t.fleetCommand(fmtSignedPct(a.bonus), fmt(a.perShips));
    case 'jumpDrive':
      return t.jumpDrive(fmtSignedPct(a.travelFactor - 1), fmt(a.perShips));
    case 'nest':
      return t.nest(fmt(a.intervalTicks), fmt(a.count), i18n.m.ships[a.ship]);
    case 'salvage':
      return t.salvage(fmt(a.shipsPerCarrier), fmtPct(a.maxShare));
    case 'plunder':
      return t.plunder(fmtPct(a.share), fmt(a.cargoPerShip));
    case 'assimilate':
      return t.assimilate(fmtPct(a.sharePerShip), fmtPct(a.maxShare), i18n.m.ships[a.ship]);
    case 'scorch':
      return t.scorch(fmt(a.buildingsPerShip), fmt(a.maxPerBattle), fmtPct(a.minScoreRatio));
    case 'interceptSpy':
      return t.interceptSpy(fmtPct(a.chancePerShip), fmtPct(a.maxChance));
  }
}
