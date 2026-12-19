/**
 * Was-wäre-wenn ohne Code-Änderung (Phase 132): `--set ai.collective.annexBudgetShare=0.5` ändert einzelne Werte der
 * Balancing-Objekte aus game-core nur für einen Lauf. Einfache Zahlenkonstanten (export const X = 3) sind schreibgeschützte
 * Exporte und lassen sich so nicht ändern; sie ziehen bei Bedarf in ein Objekt um.
 *
 * Gesetzt wird per Kopie entlang des Pfads (wie withSpecialSetup): Der Eintrag unter der Wurzel (z. B. AI_PROFILES.collective)
 * wird durch eine Kopie mit dem neuen Wert ersetzt und danach wiederhergestellt, damit geteilte Unterobjekte anderer
 * Einträge unberührt bleiben.
 */
import {
  AI_MARKET_REQUOTE,
  AI_PROFILES,
  AI_PURSUIT,
  AI_REBUILD,
  AI_RECON,
  AI_SPY_MISSION_THRESHOLDS,
  AI_STRATEGIES,
  AI_UPGRADE,
  BUILDING_UPGRADE_NEXIUM,
  BUILDINGS,
  COMBAT_FORCE_TIERS,
  MARKET_START_PRICE,
  RACES,
  RESEARCH,
  RESEARCH_TIER_SLOTS,
  RESEARCH_TIERS,
  SHIPS,
  SIEGE_LOSS_FACTOR,
  SPY_LOSS_MIN_FACTOR,
  SPY_MISSION_FACTORS,
  STARTING_BUILDINGS,
} from '@quadrant-reign/game-core';

/** Setzbare Wurzeln: Kurzname im Pfad → Balancing-Objekt aus packages/game-core/src/constants/. */
export const SET_ROOTS: Readonly<Record<string, object>> = {
  ai: AI_PROFILES,
  aiSpy: AI_SPY_MISSION_THRESHOLDS,
  // Phase 133: z. B. strategies.attack.factors.attackChancePerTick=1.5
  strategies: AI_STRATEGIES,
  ships: SHIPS,
  buildings: BUILDINGS,
  startBuildings: STARTING_BUILDINGS,
  races: RACES,
  research: RESEARCH,
  researchTiers: RESEARCH_TIERS,
  researchSlots: RESEARCH_TIER_SLOTS,
  spyFactors: SPY_MISSION_FACTORS,
  // Phase 150: 1 = volle Verlustraten unabhängig vom Kräfteverhältnis, z. B. spyLossMin.theft=1
  spyLossMin: SPY_LOSS_MIN_FACTOR,
  siegeLoss: SIEGE_LOSS_FACTOR,
  combatTiers: COMBAT_FORCE_TIERS,
  marketStart: MARKET_START_PRICE,
  // Phase 142: z. B. aiRequote.minAgeTicks=40
  aiRequote: AI_MARKET_REQUOTE,
  // Phase 144: z. B. aiRebuild.enabled=false, aiRecon.leadTicks=8
  aiRebuild: AI_REBUILD,
  aiRecon: AI_RECON,
  // Phase 149: z. B. aiPursuit.enabled=false, aiPursuit.minGrowth=1.2
  aiPursuit: AI_PURSUIT,
  // Phase 146: z. B. aiUpgrade.enabled=false, upgradeNexium.scoutStation.2=150
  aiUpgrade: AI_UPGRADE,
  upgradeNexium: BUILDING_UPGRADE_NEXIUM,
};

/** Höchstzahl Vorschläge bei unbekanntem Pfad */
const SUGGESTIONS = 3;

export interface SetEntry {
  path: string;
  value: number | boolean;
}

type Mutable = Record<string, unknown>;
const isObject = (v: unknown): v is Mutable => typeof v === 'object' && v !== null;

/** Alle setzbaren Pfade (Zahlen und Wahrheitswerte) unter den Wurzeln, für Vorschläge. */
export function settablePaths(): string[] {
  const out: string[] = [];
  const walk = (value: unknown, path: string) => {
    if (typeof value === 'number' || typeof value === 'boolean') out.push(path);
    else if (isObject(value)) for (const [k, v] of Object.entries(value)) walk(v, `${path}.${k}`);
  };
  for (const [name, root] of Object.entries(SET_ROOTS)) walk(root, name);
  return out;
}

/** Editierdistanz (Levenshtein) für die Vorschläge. */
function distance(a: string, b: string): number {
  let prev = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    const row = [i];
    for (let j = 1; j <= b.length; j++) row[j] = Math.min(prev[j]! + 1, row[j - 1]! + 1, prev[j - 1]! + (a[i - 1] === b[j - 1] ? 0 : 1));
    prev = row;
  }
  return prev[b.length]!;
}

/** Höchstzahl gelisteter Schlüssel unter dem längsten gültigen Teilpfad */
const LISTED_KEYS = 12;

/** Fehlertext mit Vorschlägen: Schlüssel unter dem längsten gültigen Teilpfad und die ähnlichsten Pfade darunter. */
function unknownPath(path: string): string {
  const parts = path.split('.');
  let prefix = '';
  for (let n = parts.length - 1; n >= 1 && !prefix; n--) {
    const candidate = parts.slice(0, n).join('.');
    if (isObject(read(candidate))) prefix = candidate;
  }
  const pool = settablePaths().filter((p) => !prefix || p.startsWith(`${prefix}.`));
  const close = pool
    .map((p) => ({ p, d: distance(path.toLowerCase(), p.toLowerCase()) }))
    .sort((x, y) => x.d - y.d || (x.p < y.p ? -1 : 1))
    .slice(0, SUGGESTIONS)
    .map((x) => x.p);
  const keys = prefix ? Object.keys(read(prefix) as Mutable) : Object.keys(SET_ROOTS);
  const listed = `${keys.slice(0, LISTED_KEYS).join(', ')}${keys.length > LISTED_KEYS ? ', …' : ''}`;
  return `Unbekannter Pfad „${path}“; gültig ${prefix ? `unter ${prefix}` : 'als Wurzel'}: ${listed}; meintest du: ${close.join(', ')}?`;
}

/** Aktueller Wert unter einem Pfad (undefined, wenn es ihn nicht gibt). */
function read(path: string): unknown {
  const [rootName = '', ...keys] = path.split('.');
  let value: unknown = SET_ROOTS[rootName];
  if (value === undefined) return undefined;
  for (const k of keys) {
    if (!isObject(value) || !Object.prototype.hasOwnProperty.call(value, k)) return undefined;
    value = value[k];
  }
  return value;
}

/** Liest „pfad=wert,pfad=wert“ und prüft jeden Pfad: muss existieren, Wert vom selben Typ (Zahl bzw. true/false). */
export function parseSetList(text: string): SetEntry[] | string {
  const entries: SetEntry[] = [];
  for (const part of text.split(',').map((p) => p.trim())) {
    const eq = part.indexOf('=');
    if (eq <= 0) return `Erwartet pfad=wert: „${part}“`;
    const path = part.slice(0, eq).trim();
    const raw = part.slice(eq + 1).trim();
    if (path.split('.').length < 2) return unknownPath(path);
    const current = read(path);
    if (current === undefined) return unknownPath(path);
    if (typeof current === 'number') {
      const value = Number(raw);
      if (raw === '' || !Number.isFinite(value)) return `„${path}“ ist eine Zahl (bisher ${current}), nicht „${raw}“`;
      entries.push({ path, value });
    } else if (typeof current === 'boolean') {
      if (raw !== 'true' && raw !== 'false') return `„${path}“ ist true/false (bisher ${current}), nicht „${raw}“`;
      entries.push({ path, value: raw === 'true' });
    } else return `„${path}“ ist kein einzelner Wert (Zahl oder true/false); tiefer gehen, z. B. ${settablePaths().find((p) => p.startsWith(`${path}.`)) ?? path}`;
    if (entries.filter((e) => e.path === path).length > 1) return `Pfad „${path}“ doppelt`;
  }
  return entries;
}

/** Einheitliche Schreibweise für meta.options und compare. */
export const formatSetList = (entries: readonly SetEntry[]) => entries.map((e) => `${e.path}=${e.value}`).join(',');

/** Kopie von `obj` mit `value` unter `keys` (Kopien entlang des Pfads, Original unverändert). */
function copyWith(obj: unknown, keys: readonly string[], value: unknown): unknown {
  const [k, ...rest] = keys;
  const copy: Mutable = Array.isArray(obj) ? ([...obj] as unknown as Mutable) : { ...(obj as Mutable) };
  copy[k!] = rest.length > 0 ? copyWith((obj as Mutable)[k!], rest, value) : value;
  return copy;
}

/** Führt `run` mit den gesetzten Werten aus und stellt danach alles wieder her. */
export function withSettings<T>(entries: readonly SetEntry[], run: () => T): T {
  const saved: { root: Mutable; key: string; value: unknown }[] = [];
  for (const { path, value } of entries) {
    const [rootName = '', key = '', ...rest] = path.split('.');
    const root = SET_ROOTS[rootName] as Mutable;
    if (!saved.some((s) => s.root === root && s.key === key)) saved.push({ root, key, value: root[key] });
    root[key] = rest.length > 0 ? copyWith(root[key], rest, value) : value;
  }
  try {
    return run();
  } finally {
    for (const s of saved.reverse()) s.root[s.key] = s.value;
  }
}

/** Teil des Dateinamens: letzter Pfadteil und Wert je Eintrag, z. B. set-annexBudgetShare0.5. */
export function setNamePart(text: string): string {
  const entries = parseSetList(text);
  if (typeof entries === 'string') return 'set';
  return `set-${entries.map((e) => `${e.path.split('.').at(-1)}${e.value}`).join('-')}`;
}
