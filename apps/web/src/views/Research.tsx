import { getResearchCost, RESEARCH, RESEARCH_DURATION_TICKS, RESEARCH_IDS, type ResearchId } from '@quadrant-reign/game-core';
import { ActionButton, Cost, Meter, Panel } from '../components/ui';
import type { GameApi } from '../game/useGame';
import { useI18n } from '../i18n/I18nContext';
import type { I18n } from '../i18n/i18n';

/** Prozentwerte als Prozent, absolute Werte (Ticks, Kapazität) als Zahl. */
const ABSOLUTE_EFFECT: ReadonlySet<ResearchId> = new Set(['modularShipyards', 'extendedCapacity']);

function effectText({ m, fmt, fmtPct }: I18n, id: ResearchId): string {
  const v = RESEARCH[id].effectPerLevel;
  return m.research[id].effect(ABSOLUTE_EFFECT.has(id) ? fmt(v) : fmtPct(v));
}

export function Research({ game }: { game: GameApi }) {
  const i18n = useI18n();
  const { m, fmt } = i18n;
  const t = m.researchView;
  const { playerId, self: e } = game.view;
  const cost = getResearchCost(e);
  const active = e.activeResearch;

  return (
    <div className="grid">
      <Panel
        title={t.title}
        aside={
          <span className="dim">
            {t.next} <Cost cost={{ credits: cost, titanium: 0 }} available={e.resources} /> · {t.duration(fmt(RESEARCH_DURATION_TICKS))}
          </span>
        }
      >
        {active && (
          <p className="active-research">
            {t.running} <strong>{m.research[active.research].name}</strong> – {m.common.ticksLeft(fmt(active.ticksLeft))}{' '}
            <Meter value={RESEARCH_DURATION_TICKS - active.ticksLeft} max={RESEARCH_DURATION_TICKS} label={t.progressLabel} />
          </p>
        )}
        <table className="data">
          <thead>
            <tr>
              <th>{t.technology}</th>
              <th>{t.effect}</th>
              <th className="num">{t.level}</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {RESEARCH_IDS.map((id) => (
              <tr key={id} className={active?.research === id ? 'highlight' : undefined}>
                <td>{m.research[id].name}</td>
                <td className="dim" data-label={t.effect}>{effectText(i18n, id)}</td>
                <td className="num" data-label={t.level}>{fmt(e.research[id])}</td>
                <td className="actions">
                  <ActionButton game={game} action={{ type: 'START_RESEARCH', empireId: playerId, research: id }}>
                    {t.start}
                  </ActionButton>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        <p className="dim small">{t.note}</p>
      </Panel>
    </div>
  );
}
