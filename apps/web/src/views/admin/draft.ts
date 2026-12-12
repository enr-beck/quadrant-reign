import type { AdminEmpire, AdminEmpireChanges, BuildingId, ShipTypeId } from '@quadrant-reign/game-core';

export type Field = 'credits' | 'titanium' | 'nexium' | 'quadrants' | `building:${BuildingId}` | `ship:${ShipTypeId}`;

/** Aktueller Wert eines Felds im Imperium. */
export function currentValue(e: AdminEmpire, field: Field): number {
  if (field === 'credits' || field === 'titanium' || field === 'nexium') return e.resources[field];
  if (field === 'quadrants') return e.quadrants;
  const [kind, id] = field.split(':') as ['building' | 'ship', string];
  return kind === 'building' ? (e.buildings[id as BuildingId] ?? 0) : (e.ships[id as ShipTypeId] ?? 0);
}

/** Eingabe eines Felds: `1597` setzt den Wert, `+1000` oder `-50` ändert ihn; null bei anderer Eingabe. */
export function parseAdminInput(text: string): { kind: 'set' | 'add'; value: number } | null {
  const match = /^([+\-\u2212])?\s*(\d+)$/.exec(text.trim());
  if (!match) return null;
  const n = Number(match[2]);
  if (!match[1]) return { kind: 'set', value: n };
  return { kind: 'add', value: match[1] === '+' ? n : -n };
}

/** Gesetzte Werte und Zuschläge für ADMIN_SET_EMPIRE. */
export interface AdminDraftChanges {
  changes: AdminEmpireChanges;
  deltas: AdminEmpireChanges;
}

function put(target: AdminEmpireChanges, field: Field, value: number): void {
  if (field === 'credits' || field === 'titanium' || field === 'nexium' || field === 'quadrants') target[field] = value;
  else {
    const [kind, id] = field.split(':') as ['building' | 'ship', string];
    if (kind === 'building') target.buildings = { ...target.buildings, [id]: value };
    else target.ships = { ...target.ships, [id]: value };
  }
}

/**
 * Geänderte Felder: neue Werte als changes, Zuschläge als deltas (rechnet der Server mit dem Wert beim Anwenden).
 * Unveränderte Werte und Zuschläge von 0 fallen weg; null, wenn eine Eingabe ungültig ist.
 */
export function adminChanges(e: AdminEmpire, draft: Partial<Record<Field, string>>): AdminDraftChanges | null {
  const result: AdminDraftChanges = { changes: {}, deltas: {} };
  for (const [field, text] of Object.entries(draft) as [Field, string][]) {
    const parsed = parseAdminInput(text);
    if (!parsed) return null;
    if (parsed.kind === 'set' ? parsed.value === currentValue(e, field) : parsed.value === 0) continue;
    put(parsed.kind === 'set' ? result.changes : result.deltas, field, parsed.value);
  }
  return result;
}

export const isEmpty = (c: AdminEmpireChanges) => Object.keys(c).length === 0;
