import type { EmpireId } from '@quadrant-reign/game-core';
import type { GameApi } from '../game/useGame';

/** Kürzel der Allianz am Namen eines Imperiums (Phase 91), mit dem Allianznamen als Hinweis. */
export function AllianceTag({ game, empireId }: { game: GameApi; empireId: EmpireId }) {
  const allianceId = game.view.empires[empireId]?.allianceId;
  const alliance = allianceId === undefined ? undefined : game.view.alliances.find((a) => a.id === allianceId);
  if (!alliance) return null;
  return (
    <span className="tag alliance-tag" title={alliance.name}>
      [{alliance.tag}]
    </span>
  );
}
