/**
 * Liest einen markierten und kopierten Aufklärungsbericht (angezeigter Text, Deutsch oder Englisch) ein.
 * Grundlage sind die Namen und Formate aus den Sprachdateien – keine Spielregeln.
 * Robuster ist das Austauschformat (`parseIntel` in game-core); das hier ist der Weg für markierten Text.
 */
import {
  BUILDING_IDS,
  RESEARCH_IDS,
  SHIP_TYPE_IDS,
  SHIPS,
  type BuildingId,
  type EmpireId,
  type PlayerView,
  type RaceId,
  type ResearchId,
  type IntelResources,
  type ShipCounts,
} from '@quadrant-reign/game-core';
import type { Messages } from '../i18n/de';
import { LANGUAGES, loadedMessages } from '../i18n/i18n';

/** Namen aller bereits geladenen Sprachen; der Aufrufer lädt vorher alle (`loadMessages`). */
function loadedLanguages(): readonly Messages[] {
  return LANGUAGES.map(loadedMessages).filter((m): m is Messages => m !== undefined);
}

export interface ParsedReportText {
  race?: RaceId;
  /** Ziel, falls ein bekannter Imperiumsname im Text steht */
  targetId?: EmpireId;
  quadrants?: number;
  resources?: IntelResources;
  ships: ShipCounts;
  buildings: Partial<Record<BuildingId, number>>;
  research: Partial<Record<ResearchId, number>>;
  /** Schiffe mehrerer Rassen im Text: die Rasse ist die mit den meisten Schiffstypen */
  raceConflict: boolean;
  /** Im Bericht als „nicht aufgeklärt“ markiert (Basisbericht, Phase 105): Werte unbekannt, nicht 0 */
  unrevealed: { ships: boolean; research: boolean };
}

const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
/** Ganzzahl mit Tausendertrennern beider Sprachen (1.234 / 1,234 / 1 234) */
const NUM = '(\\d[\\d.,\\u00a0\\u202f]*)';
const toInt = (s: string) => Number(s.replace(/\D/g, ''));
/** Ende eines Listeneintrags: Komma, Semikolon, Tab, Zeilenende */
const END = '(?=\\s*(?:[,;\\t\\r\\n]|$))';

/** Anzahl vor „× Name“ (Format von `countOf`), sonst null. */
function countBefore(text: string, names: readonly string[]): number | null {
  for (const name of names) {
    const match = new RegExp(`${NUM}\\s*×\\s*${escape(name)}${END}`, 'u').exec(text);
    if (match) return toInt(match[1]!);
  }
  return null;
}

/** Ein Wert in der Zeile hinter einer Beschriftung („Quadranten⇥240“, „Quadrants: 240“). */
function labeledNumber(text: string, labels: readonly string[]): number | null {
  for (const label of labels) {
    const match = new RegExp(`^[ \\t]*${escape(label)}[ \\t]*:?[ \\t]*${NUM}[ \\t]*$`, 'mu').exec(text);
    if (match) return toInt(match[1]!);
  }
  return null;
}

/** Platzhalter für Zahlen in Textvorlagen (kommen in keinem Namen vor) */
const MARK_A = '#A#';
const MARK_B = '#B#';

const unique = (values: string[]) => [...new Set(values)];

/** Kennzeichen für nicht Aufgeklärtes: der Text vor dem Gedankenstrich („nicht aufgeklärt“), damit auch gekürzte Kopien passen. */
const notRevealedMark = (m: Messages) => m.reports.notRevealed.split(' – ')[0]!.trim();

/** Erkennt die Felder eines angezeigten Aufklärungsberichts; null, wenn nichts davon im Text steht. */
export function parseReportText(text: string, view?: PlayerView): ParsedReportText | null {
  const langs = loadedLanguages();
  const result: ParsedReportText = { ships: {}, buildings: {}, research: {}, raceConflict: false, unrevealed: { ships: false, research: false } };
  let found = false;

  // „nicht aufgeklärt“ in der Zeile der Schiffe bzw. der Forschung (Bericht oder Galaxie-Aufklärung)
  for (const line of text.split(/\r?\n/u)) {
    const m = langs.find((l) => line.includes(notRevealedMark(l)));
    if (!m) continue;
    const label = line.trimStart();
    if (label.startsWith(m.reports.research)) result.unrevealed.research = true;
    else if (label.startsWith(m.reports.shipsRow) || label.startsWith(m.galaxy.shipsLabel)) result.unrevealed.ships = true;
    else continue; // z. B. „mindestens … (Schiffe oder Forschung nicht aufgeklärt)“ bei der geschätzten Verteidigung
    found = true;
  }

  const races = new Map<RaceId, number>();
  for (const id of SHIP_TYPE_IDS) {
    const n = countBefore(text, unique(langs.map((m) => m.ships[id])));
    if (n === null) continue;
    found = true;
    if (n > 0) result.ships[id] = n;
    races.set(SHIPS[id].race, (races.get(SHIPS[id].race) ?? 0) + 1);
  }
  for (const id of BUILDING_IDS) {
    const n = countBefore(text, unique(langs.map((m) => m.buildings[id])));
    if (n === null) continue;
    found = true;
    result.buildings[id] = n;
  }
  for (const id of RESEARCH_IDS) {
    for (const m of langs) {
      // Meisterstufen (Phase 146): „Name (Stufe 10 + M2)“ = Stufe 12
      const masterPattern = escape(m.reports.researchValueMaster(m.research[id].name, MARK_A, MARK_B)).replace(MARK_A, '(\\d+)').replace(MARK_B, '(\\d+)');
      const master = new RegExp(masterPattern, 'u').exec(text);
      if (master) {
        found = true;
        result.research[id] = toInt(master[1]!) + toInt(master[2]!);
        break;
      }
      const pattern = escape(m.reports.researchValue(m.research[id].name, MARK_A)).replace(MARK_A, '(\\d+)');
      const match = new RegExp(pattern, 'u').exec(text);
      if (match) {
        found = true;
        result.research[id] = toInt(match[1]!);
        break;
      }
    }
  }
  const quadrants = labeledNumber(text, unique(langs.map((m) => m.reports.quadrants)));
  if (quadrants !== null) {
    found = true;
    result.quadrants = quadrants;
  }
  for (const m of langs) {
    const pattern = escape(m.reports.resourcesValue(MARK_A, MARK_B)).replace(MARK_A, NUM).replace(MARK_B, NUM);
    const match = new RegExp(pattern, 'iu').exec(text);
    if (match) {
      result.resources = { credits: toInt(match[1]!), titanium: toInt(match[2]!) };
      break;
    }
  }

  // Rasse aus den Schiffsnamen; sonst aus einem bekannten Imperiumsnamen im Text (längster Treffer)
  if (races.size > 0) {
    const sorted = [...races.entries()].sort((a, b) => b[1] - a[1]);
    result.race = sorted[0]![0];
    result.raceConflict = sorted.length > 1;
  }
  if (view) {
    const named = Object.values(view.empires)
      .filter((e) => e.id !== view.playerId && e.name.length > 0 && text.includes(e.name))
      .sort((a, b) => b.name.length - a.name.length)[0];
    if (named && (result.race === undefined || result.race === named.race)) {
      result.targetId = named.id;
      result.race ??= named.race;
    }
  }
  return found ? result : null;
}
