import { useId, useState } from 'react';
import type { SeasonSeries } from '@quadrant-reign/game-core';
import { LineChart } from '../../../components/LineChart';
import { Panel } from '../../../components/ui';
import { useI18n } from '../../../i18n/I18nContext';

type Metric = 'points' | 'rank';
const METRICS: readonly Metric[] = ['points', 'rank'];

/** Verlauf eines der besten Imperien (Auswahl) als Punkte oder Platz. */
export function SeasonHistory({ series }: { series: readonly SeasonSeries[] }) {
  const { m, fmt } = useI18n();
  const t = m.adminSeasons;
  const id = useId();
  const [empireId, setEmpireId] = useState(series[0]?.empireId ?? '');
  const [metric, setMetric] = useState<Metric>('points');
  const selected = series.find((s) => s.empireId === empireId) ?? series[0];
  const samples = selected?.samples ?? [];
  const values = samples.map((p) => p[metric]);
  const ticks = samples.map((p) => p.tick);
  const format = (v: number) => fmt(Math.round(v));
  return (
    <Panel
      title={t.historyTitle}
      wide
      aside={
        <span className="filters metric-switch" role="group" aria-label={t.metricLabel}>
          {METRICS.map((mt) => (
            <button key={mt} className={mt === metric ? 'active' : undefined} aria-pressed={mt === metric} onClick={() => setMetric(mt)}>
              {t.metrics[mt]}
            </button>
          ))}
        </span>
      }
    >
      {series.length > 0 && (
        <div className="field season-empire">
          <label htmlFor={id}>
            <span>{t.historyEmpire}</span>
          </label>
          <select id={id} value={selected?.empireId ?? ''} onChange={(ev) => setEmpireId(ev.target.value)}>
            {series.map((s) => (
              <option key={s.empireId} value={s.empireId}>
                {s.name}
              </option>
            ))}
          </select>
        </div>
      )}
      {selected && values.length >= 2 ? (
        <LineChart
          className="season-chart"
          values={values}
          sampleTicks={ticks}
          lastTick={ticks[ticks.length - 1]!}
          format={format}
          caption={t.historyCaption(selected.name, fmt(values.length))}
          summary={t.historySummary(selected.name, t.metrics[metric], fmt(ticks[0]!), fmt(ticks[ticks.length - 1]!), format(values[0]!), format(values[values.length - 1]!))}
          valueHeader={t.metrics[metric]}
          invert={metric === 'rank'}
          scale={metric === 'rank' ? { integer: true, floor: 1 } : { integer: true, floor: 0 }}
        />
      ) : (
        <p className="dim">{t.noHistory}</p>
      )}
    </Panel>
  );
}
