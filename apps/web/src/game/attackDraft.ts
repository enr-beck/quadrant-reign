/**
 * Übergabe einer Flotte vom Kampfrechner an das Angriffsformular der Galaxie (nur UI-Zustand im Speicher).
 * Der Rechner legt den Entwurf ab und öffnet `#galaxy/attack-<Ziel>`; das Formular übernimmt ihn einmal.
 */
import type { EmpireId, ShipCounts } from '@quadrant-reign/game-core';

let draft: { targetId: EmpireId; ships: ShipCounts } | null = null;

export function setAttackDraft(targetId: EmpireId, ships: ShipCounts): void {
  draft = { targetId, ships: { ...ships } };
}

/** Entwurf für dieses Ziel (null, wenn keiner da ist). Ohne Verwerfen, da React Initialisierer doppelt aufrufen kann. */
export function peekAttackDraft(targetId: EmpireId): ShipCounts | null {
  return draft && draft.targetId === targetId ? draft.ships : null;
}

/** Verwirft den Entwurf, sobald das Formular ihn übernommen hat. */
export function clearAttackDraft(): void {
  draft = null;
}

/** Unterziel der Galaxie für ein geöffnetes Angriffsformular (ohne „/“, damit die Adresse lesbar bleibt). */
export const attackSub = (targetId: EmpireId) => `attack-${targetId}`;

/** Ziel aus dem Unterziel `attack-<Ziel>` (sonst null). */
export function parseAttackSub(sub: string | undefined): EmpireId | null {
  const match = sub === undefined ? null : /^attack-([A-Za-z0-9_-]{1,64})$/.exec(sub);
  return match ? match[1]! : null;
}

/** Unterziel der Galaxie für ein geöffnetes Spionageformular (Phase 66, z. B. aus der Aufklärungsübersicht). */
export const spySub = (targetId: EmpireId) => `spy-${targetId}`;

/** Ziel aus dem Unterziel `spy-<Ziel>` (sonst null). */
export function parseSpySub(sub: string | undefined): EmpireId | null {
  const match = sub === undefined ? null : /^spy-([A-Za-z0-9_-]{1,64})$/.exec(sub);
  return match ? match[1]! : null;
}

/** Unterziel der Galaxie, das ein Imperium hervorhebt (Phase 106, z. B. aus der Ranglisten-Karte). */
export const empireSub = (targetId: EmpireId) => `empire-${targetId}`;

/** Ziel aus dem Unterziel `empire-<Ziel>` (sonst null). */
export function parseEmpireSub(sub: string | undefined): EmpireId | null {
  const match = sub === undefined ? null : /^empire-([A-Za-z0-9_-]{1,64})$/.exec(sub);
  return match ? match[1]! : null;
}
