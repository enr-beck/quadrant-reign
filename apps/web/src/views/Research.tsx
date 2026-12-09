import {
  getMissingRequirements,
  getResearchCost,
  getResearchDuration,
  isResearchMaxed,
  RESEARCH,
  RESEARCH_IDS,
  RESEARCH_TIERS,
  type ResearchId,
  type ResearchTier,
} from '@quadrant-reign/game-core';
import { InProgress } from '../components/InProgress';
import { QueuePanel } from '../components/QueuePanel';
import { ActionButton, Cost, Panel } from '../components/ui';
import type { GameApi } from '../game/useGame';
import { useI18n } from '../i18n/I18nContext';
import type { I18n } from '../i18n/i18n';

/** Prozentwerte als Prozent, absolute Werte (Ticks, Kapazität) als Zahl. */
const ABSOLUTE_EFFECT: ReadonlySet<ResearchId> = new Set([
  'modularShipyards',
  'extendedCapacity',
  'dockExtension',
  'hyperdrive',
  'rapidDeployment',
  'operationsReserve',
  'pioneerProgram',
]);

const TIERS = Object.keys(RESEARCH_TIERS).map(Number) as ResearchTier[];

/** Eine Forschung je Ebene, um die (rassenabhängige) Dauer der Ebene anzuzeigen. */
const TIER_SAMPLE = Object.fromEntries(TIERS.map((tier) => [tier, RESEARCH_IDS.find((id) => RESEARCH[id].tier === tier)!])) as Record<
  ResearchTier,
  ResearchId
>;

function effectText({ m, fmtDecimal, fmtPct }: I18n, id: ResearchId): string {
  const v = RESEARCH[id].effectPerLevel;
  return m.research[id].effect(ABSOLUTE_EFFECT.has(id) ? fmtDecimal(v) : fmtPct(v));
}

export function Research({ game }: { game: GameApi }) {
  const i18n = useI18n();
  const { m, fmt } = i18n;
  const t = m.researchView;
  const { playerId, self: e } = game.view;
  const active = e.activeResearch;

  return (
    <div className="grid">
      <Panel title={m.app.tabs.research}>
        <InProgress
          game={game}
          items={
            active
              ? [
                  {
                    key: active.research,
                    label: m.inProgress.researchLevel(m.research[active.research].name, fmt(e.research[active.research] + 1)),
                    ticksLeft: active.ticksLeft,
                    totalTicks: getResearchDuration(e, active.research),
                  },
                ]
              : []
          }
          empty={t.idle}
        />
        <p className="dim small">{t.note}</p>
      </Panel>
      <QueuePanel game={game} kind="research" />
      {TIERS.map((tier) => (
        <Panel key={tier} title={t.tier(fmt(tier))} aside={<span className="dim">{t.tierInfo(fmt(getResearchDuration(e, TIER_SAMPLE[tier])))}</span>}>
          <table className="data">
            <thead>
              <tr>
                <th>{t.technology}</th>
                <th>{t.effect}</th>
                <th className="num">{t.level}</th>
                <th>{t.cost}</th>
                <th>{t.requires}</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {RESEARCH_IDS.filter((id) => RESEARCH[id].tier === tier).map((id) => {
                const def = RESEARCH[id];
                const missing = getMissingRequirements(e, id);
                const className = active?.research === id ? 'highlight' : missing.length > 0 ? 'locked' : undefined;
                return (
                  <tr key={id} className={className}>
                    <td>{m.research[id].name}</td>
                    <td className="dim" data-label={t.effect}>{effectText(i18n, id)}</td>
                    <td className="num" data-label={t.level}>{t.levelOf(fmt(e.research[id]), fmt(def.maxLevel))}</td>
                    <td data-label={t.cost}>
                      {isResearchMaxed(e, id) ? (
                        <span className="dim">{t.maxed}</span>
                      ) : (
                        <Cost cost={{ credits: getResearchCost(e, id), titanium: 0 }} available={e.resources} />
                      )}
                    </td>
                    <td data-label={t.requires}>
                      {def.requires.length === 0
                        ? '–'
                        : def.requires.map((r, i) => (
                            <span key={r.research} className={missing.includes(r) ? 'bad' : 'dim'}>
                              {i > 0 && ', '}
                              {t.requirement(m.research[r.research].name, fmt(r.level))}
                            </span>
                          ))}
                    </td>
                    <td className="actions">
                      <ActionButton game={game} action={{ type: 'START_RESEARCH', empireId: playerId, research: id }}>
                        {t.start}
                      </ActionButton>
                      <ActionButton game={game} action={{ type: 'QUEUE_ADD', empireId: playerId, order: { kind: 'research', research: id } }}>
                        {m.queue.add}
                      </ActionButton>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </Panel>
      ))}
    </div>
  );
}
