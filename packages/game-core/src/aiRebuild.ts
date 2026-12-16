/**
 * Erinnerung der KI an Angriffe auf sich (Phase 144): Der Bericht des Verteidigers zeigt die genaue Angriffskraft. Die KI
 * merkt sich die stärkste der letzten AI_REBUILD.memoryTicks; daraus plant sie ihre Abwehr (aiRebuildPlan in ai.ts).
 */
import { AI_REBUILD } from './constants';
import type { AiRebuild, Empire } from './types';

/** Gemerkter Angriff, solange er nicht älter als AI_REBUILD.memoryTicks ist; sonst null. */
export function getAiRebuild(empire: Pick<Empire, 'aiRebuild'>, tick: number): AiRebuild | null {
  const memory = empire.aiRebuild;
  return memory && tick - memory.tick <= AI_REBUILD.memoryTicks ? memory : null;
}

/**
 * Merkt sich einen Angriff auf ein KI-Imperium: Der stärkere von gemerktem (noch gültigem) und neuem Angriff bleibt; ein
 * neuer, mindestens gleich starker Angriff erneuert die Frist. Abgewehrte Angriffe nur mit AI_REBUILD.onRepelled. Für
 * Spieler und ohne AI_REBUILD.enabled unverändert.
 */
export function recordAiRebuild(empire: Empire, attackPower: number, tick: number, attackerWon = true): Empire {
  if (!empire.isAI || !AI_REBUILD.enabled || attackPower <= 0 || (!attackerWon && !AI_REBUILD.onRepelled)) return empire;
  const old = getAiRebuild(empire, tick);
  if (old && old.attackPower > attackPower) return empire;
  return { ...empire, aiRebuild: { tick, attackPower } };
}
