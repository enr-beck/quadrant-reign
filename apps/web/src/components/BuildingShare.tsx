import { getBuildingEffectCapInfo, getBuildingLandShare, type BuildingId, type Empire } from '@quadrant-reign/game-core';
import { useI18n } from '../i18n/I18nContext';
import { ValueTip } from './ui';

/**
 * Bebauter Anteil einer Einrichtung an allen Quadranten (Kommandozentrale, Einrichtungen). Der Tooltip zeigt den Anteil genauer
 * und bei Prozent-Einrichtungen, ab wie vielen Gebäuden die volle Wirkung erreicht ist und wie viele noch fehlen.
 */
export function BuildingShare({ empire, building }: { empire: Empire; building: BuildingId }) {
  const { m, fmt, fmtPct, fmtPctExact } = useI18n();
  const t = m.quadrants;
  const share = getBuildingLandShare(empire, building);
  const cap = getBuildingEffectCapInfo(empire, building);
  const tip = (
    <>
      <span className="line">{t.shareExact(fmtPctExact(share), fmt(empire.buildings[building]), fmt(empire.quadrants))}</span>
      {cap && (
        <>
          <span className="line">{t.shareCap(fmtPct(cap.share), fmt(cap.buildings))}</span>
          <span className="line">{cap.missing > 0 ? t.shareCapMissing(fmt(cap.missing)) : t.shareCapReached}</span>
        </>
      )}
    </>
  );
  return (
    <ValueTip label={t.shareLabel(m.buildings[building], fmtPct(share))} tip={tip}>
      {fmtPct(share)}
    </ValueTip>
  );
}
