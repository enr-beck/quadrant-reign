import { useState, type PointerEvent } from 'react';
import { useI18n } from '../i18n/I18nContext';
import { niceScale, type ScaleOptions } from './chartScale';
import { useElementWidth } from './useElementWidth';

/** Darstellung des Diagramms – reine Layoutwerte, kein Balancing. */
const HEIGHT = 200;
const PAD_TOP = 12;
const PAD_BOTTOM = 26;
const DEFAULT_WIDTH = 640;
/** Geschätzte Zeichenbreite der Achsenschrift (11 px) für die Ränder */
const CHAR_WIDTH = 6.6;
const LABEL_GAP = 10;
const MIN_PAD_LEFT = 36;
const MIN_PAD_RIGHT = 40;
const TOOLTIP_WIDTH = 140;

export interface LineChartProps {
  /** Werte je Tick, ältester zuerst; der letzte gehört zu `lastTick` */
  values: readonly number[];
  lastTick: number;
  /** Tick je Wert (aufsteigend), wenn die Werte nicht zu aufeinanderfolgenden Ticks gehören (z. B. Messpunkte im Season-Archiv) */
  sampleTicks?: readonly number[];
  /** Formatiert Achsenwerte, Beschriftungen, Tooltip und Tabelle */
  format: (v: number) => string;
  caption: string;
  /** Zugängliche Zusammenfassung des Verlaufs */
  summary: string;
  /** Spaltenüberschrift der Werte in der Tabellenansicht */
  valueHeader: string;
  /** Einheit hinter dem Wert im Tooltip */
  unit?: string;
  /** Gestrichelte Bezugslinie mit Beschriftung */
  reference?: { value: number; label: string };
  /** Kleine Werte oben (Platz 1 oben) */
  invert?: boolean;
  scale?: ScaleOptions;
  className?: string;
}

/** Liniendiagramm über Ticks mit Fadenkreuz, Tooltip, zugänglicher Zusammenfassung und Tabellenansicht. */
export function LineChart({ values, lastTick, sampleTicks, format, caption, summary, valueHeader, unit, reference, invert = false, scale, className }: LineChartProps) {
  const { m, fmt } = useI18n();
  const t = m.chart;
  const [box, width] = useElementWidth<HTMLDivElement>(DEFAULT_WIDTH);
  const [hover, setHover] = useState<number | null>(null);
  // Bis zu tausend Zeilen: erst bauen, wenn jemand die Tabelle aufklappt
  const [tableOpen, setTableOpen] = useState(false);

  const n = values.length;
  const tickAt = (i: number) => (sampleTicks ? sampleTicks[i]! : lastTick - (n - 1) + i);
  const firstTick = tickAt(0);
  const span = tickAt(n - 1) - firstTick;
  const { min, max, ticks } = niceScale(reference ? [...values, reference.value] : values, scale);
  const last = values[n - 1]!;
  const labelWidth = (s: string) => s.length * CHAR_WIDTH + LABEL_GAP;
  const padLeft = Math.max(MIN_PAD_LEFT, ...ticks.map((v) => labelWidth(format(v))));
  const padRight = Math.max(MIN_PAD_RIGHT, labelWidth(format(last)));
  const plotW = width - padLeft - padRight;
  const plotH = HEIGHT - PAD_TOP - PAD_BOTTOM;
  const x = (i: number) => padLeft + (n > 1 ? (sampleTicks && span > 0 ? (tickAt(i) - firstTick) / span : i / (n - 1)) * plotW : plotW);
  const y = (v: number) => {
    const share = (v - min) / (max - min);
    return PAD_TOP + (invert ? share : 1 - share) * plotH;
  };
  const path = values.map((v, i) => `${i === 0 ? 'M' : 'L'}${x(i).toFixed(1)},${y(v).toFixed(1)}`).join(' ');

  const onPointer = (ev: PointerEvent<SVGSVGElement>) => {
    const rect = ev.currentTarget.getBoundingClientRect();
    const px = ((ev.clientX - rect.left) / rect.width) * width;
    const share = (px - padLeft) / plotW;
    let i = n > 1 ? Math.round(share * (n - 1)) : 0;
    if (sampleTicks && n > 1 && span > 0) {
      // nächster Messpunkt zum Tick unter dem Zeiger
      const target = firstTick + share * span;
      i = 0;
      for (let k = 1; k < n; k++) if (Math.abs(tickAt(k) - target) < Math.abs(tickAt(i) - target)) i = k;
    }
    setHover(Math.min(n - 1, Math.max(0, i)));
  };

  return (
    <figure className={`line-chart${className ? ` ${className}` : ''}`}>
      <figcaption className="dim small">{caption}</figcaption>
      <div className="chart-box" ref={box}>
        <svg
          width={width}
          height={HEIGHT}
          viewBox={`0 0 ${width} ${HEIGHT}`}
          role="img"
          aria-label={summary}
          onPointerMove={onPointer}
          onPointerDown={onPointer}
          onPointerLeave={() => setHover(null)}
        >
          {ticks.map((v) => (
            <g key={v} className="grid">
              <line x1={padLeft} x2={padLeft + plotW} y1={y(v)} y2={y(v)} />
              <text x={padLeft - 6} y={y(v)} textAnchor="end" dominantBaseline="middle">
                {format(v)}
              </text>
            </g>
          ))}
          {reference && (
            <>
              <line className="base" x1={padLeft} x2={padLeft + plotW} y1={y(reference.value)} y2={y(reference.value)} />
              <text className="base-label" x={padLeft + 6} y={y(reference.value) - 5}>
                {reference.label}
              </text>
            </>
          )}
          <g className="x-axis">
            <text x={x(0)} y={HEIGHT - 6} textAnchor={n > 1 ? 'start' : 'end'}>
              {t.tick(fmt(firstTick))}
            </text>
            {n > 1 && (
              <text x={x(n - 1)} y={HEIGHT - 6} textAnchor="end">
                {t.tick(fmt(tickAt(n - 1)))}
              </text>
            )}
          </g>
          {n > 1 && <path className="series" d={path} />}
          <circle className="marker" cx={x(n - 1)} cy={y(last)} r={4} />
          {hover === null && (
            <text className="value-label" x={x(n - 1) + 8} y={y(last)} dominantBaseline="middle">
              {format(last)}
            </text>
          )}
          {hover !== null && (
            <g className="crosshair">
              <line x1={x(hover)} x2={x(hover)} y1={PAD_TOP} y2={PAD_TOP + plotH} />
              <circle className="marker" cx={x(hover)} cy={y(values[hover]!)} r={4} />
            </g>
          )}
        </svg>
        {hover !== null && (
          <div
            className="chart-tooltip"
            role="status"
            style={{ left: `${Math.max(0, Math.min(x(hover), width - TOOLTIP_WIDTH))}px`, top: `${PAD_TOP}px` }}
          >
            <strong>{t.tick(fmt(tickAt(hover)))}</strong> {format(values[hover]!)}
            {unit ? ` ${unit}` : ''}
          </div>
        )}
      </div>
      {n < 2 && <p className="dim small">{t.startsNextTick}</p>}
      <details className="chart-table" onToggle={(ev) => setTableOpen(ev.currentTarget.open)}>
        <summary>{t.showTable}</summary>
        <table className="data">
          <thead>
            <tr>
              <th>{t.tickHeader}</th>
              <th className="num">{valueHeader}</th>
            </tr>
          </thead>
          <tbody>
            {tableOpen &&
              values
              .map((v, i) => ({ v, tick: tickAt(i) }))
              .reverse()
              .map(({ v, tick }) => (
                <tr key={tick}>
                  <td data-label={t.tickHeader}>{fmt(tick)}</td>
                  <td className="num" data-label={valueHeader}>{format(v)}</td>
                </tr>
              ))}
          </tbody>
        </table>
      </details>
    </figure>
  );
}
