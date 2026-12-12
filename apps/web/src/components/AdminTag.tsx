import type { EmpireId } from '@quadrant-reign/game-core';
import type { GameApi } from '../game/useGame';
import { useI18n } from '../i18n/I18nContext';

/** Etikett „Admin“ am Namen eines Imperiums, dessen Konto der Server als Admin führt (Phase 86; nur online). */
export function AdminTag({ game, empireId }: { game: GameApi; empireId: EmpireId }) {
  const { m } = useI18n();
  if (!game.online?.adminEmpires.includes(empireId)) return null;
  return (
    <span className="tag admin-tag" title={m.common.adminTagTitle}>
      {m.common.adminTag}
    </span>
  );
}
