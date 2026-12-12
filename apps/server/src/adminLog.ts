/**
 * Änderungsprotokoll der Spielleitung: die letzten Admin-Eingriffe, fortlaufend nummeriert.
 * Kein Teil des Spielstands (Admin ist Serverbetrieb), aber mit der Partie gespeichert.
 */
import type { AdminFieldChange, AdminLogEntry } from '@quadrant-reign/game-core';

/** Standard für die Zahl gespeicherter Einträge (Serverkonfiguration ADMIN_LOG_SIZE). */
export const DEFAULT_ADMIN_LOG_SIZE = 200;

const copy = (e: AdminLogEntry): AdminLogEntry => ({ ...e, fields: e.fields.map((f) => ({ ...f })) });

export class AdminLog {
  private readonly log: AdminLogEntry[];
  private nextId: number;

  constructor(
    private readonly max: number,
    entries: readonly AdminLogEntry[] = [],
  ) {
    this.log = max > 0 ? entries.slice(-max).map(copy) : [];
    this.nextId = entries.reduce((top, e) => Math.max(top, e.id), 0) + 1;
  }

  /** Hängt einen Eintrag an; der älteste fällt weg, wenn das Protokoll voll ist. */
  add(entry: Omit<AdminLogEntry, 'id'>): AdminLogEntry {
    const full: AdminLogEntry = { id: this.nextId++, ...entry };
    if (this.max > 0) {
      this.log.push(full);
      if (this.log.length > this.max) this.log.splice(0, this.log.length - this.max);
    }
    return copy(full);
  }

  /** Alle Einträge, älteste zuerst. */
  entries(): AdminLogEntry[] {
    return this.log.map(copy);
  }

  /** Ersetzt den Namen eines Imperiums in allen Einträgen (Konto gelöscht, die KI übernimmt). */
  rename(empireId: string, name: string): void {
    for (let i = 0; i < this.log.length; i++) {
      const e = this.log[i]!;
      if (e.adminId === empireId || e.targetId === empireId) {
        this.log[i] = { ...e, adminName: e.adminId === empireId ? name : e.adminName, targetName: e.targetId === empireId ? name : e.targetName };
      }
    }
  }
}

const isInt = (v: unknown): v is number => typeof v === 'number' && Number.isSafeInteger(v);
const isNum = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);
const isStr = (v: unknown): v is string => typeof v === 'string';

function checkField(raw: unknown): AdminFieldChange | null {
  if (typeof raw !== 'object' || raw === null) return null;
  const f = raw as Record<string, unknown>;
  if (!isNum(f.before) || !isNum(f.after)) return null;
  if (f.field === 'credits' || f.field === 'titanium' || f.field === 'nexium' || f.field === 'quadrants') {
    return { field: f.field, before: f.before, after: f.after };
  }
  if ((f.field === 'building' || f.field === 'ship') && isStr(f.id)) {
    return { field: f.field, id: f.id, before: f.before, after: f.after } as AdminFieldChange;
  }
  return null;
}

/** Liest das Protokoll aus einer Speicherdatei; ungültige Einträge fallen weg (fehlend = leer). */
export function checkAdminLog(value: unknown): AdminLogEntry[] {
  if (!Array.isArray(value)) return [];
  const entries: AdminLogEntry[] = [];
  for (const raw of value as unknown[]) {
    if (typeof raw !== 'object' || raw === null) continue;
    const e = raw as Record<string, unknown>;
    if (
      !isInt(e.id) ||
      !isNum(e.at) ||
      !isInt(e.tick) ||
      !isStr(e.adminId) ||
      !isStr(e.adminName) ||
      !isStr(e.targetId) ||
      !isStr(e.targetName) ||
      !Array.isArray(e.fields)
    ) {
      continue;
    }
    const fields = (e.fields as unknown[]).map(checkField);
    if (fields.some((f) => f === null)) continue;
    entries.push({
      id: e.id,
      at: e.at,
      tick: e.tick,
      adminId: e.adminId,
      adminName: e.adminName,
      targetId: e.targetId,
      targetName: e.targetName,
      fields: fields as AdminFieldChange[],
    });
  }
  return entries;
}
