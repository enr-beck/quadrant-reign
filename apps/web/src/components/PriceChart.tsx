import { useEffect, useRef, useState, type PointerEvent } from 'react';
import { useI18n } from '../i18n/I18nContext';

/** Darstellung des Diagramms – reine Layoutwerte, kein Balancing. */
const HEIGHT = 200;
const PAD = { top: 12, right: 52, bottom: 26, left: 44 };
const DEFAULT_WIDTH = 640;
const Y_STEPS = [0.05, 0.1, 0.2, 0.25, 0.5, 1, 2, 5];
const MAX_Y_TICKS = 5;
const MIN_Y_SPAN = 0.5;

interface Props {
  /** Schlusskurse, ältester zuerst; der letzte gehört zu `lastTick` */
  history: readonly number[];
  lastTick: number;
  basePrice: number;
}

/** Wertebereich mit runden Teilstrichen, der Verlauf und Grundkurs enthält. */
function yScale(values: readonly number[]) {
  let lo = Math.min(...values);
  let hi = Math.max(...values);
  if (hi - lo < MIN_Y_SPAN) {
    const mid = (hi + lo) / 2;
    lo = mid - MIN_Y_SPAN / 2;
    hi = mid + MIN_Y_SPAN / 2;
  }
  const step = Y_STEPS.find((s) => Math.ceil(hi / s) - Math.floor(lo / s) <= MAX_Y_TICKS) ?? Y_STEPS.at(-1)!;
  const min = Math.floor(lo / step) * step;
  const max = Math.ceil(hi / step) * step;
  const ticks: number[] = [];
  for (let v = min; v <= max + step / 2; v += step) ticks.push(Math.round(v / step) * step);
  return { min, max, ticks };
}

/** Kursverlauf als Liniendiagramm mit Grundkurs, Fadenkreuz und Tabellenansicht. */
export function PriceChart({ history, lastTick, basePrice }: Props) {
  const { m, fmt, fmtPrice } = useI18n();
  const t = m.market.chart;
  const box = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(DEFAULT_WIDTH);
  const [hover, setHover] = useState<number | null>(null);

  useEffect(() => {
    const el = box.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(([entry]) => entry && setWidth(Math.max(200, Math.round(entry.contentRect.width))));
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const n = history.length;
  const firstTick = lastTick - (n - 1);
  const { min, max, ticks } = yScale([...history, basePrice]);
  const plotW = width - PAD.left - PAD.right;
  const plotH = HEIGHT - PAD.top - PAD.bottom;
  const x = (i: number) => PAD.left + (n > 1 ? (i / (n - 1)) * plotW : plotW);
  const y = (v: number) => PAD.top + (1 - (v - min) / (max - min)) * plotH;
  const path = history.map((v, i) => `${i === 0 ? 'M' : 'L'}${x(i).toFixed(1)},${y(v).toFixed(1)}`).join(' ');
  const last = history[n - 1]!;
  const low = Math.min(...history);
  const high = Math.max(...history);

  const onPointer = (ev: PointerEvent<SVGSVGElement>) => {
    const rect = ev.currentTarget.getBoundingClientRect();
    const px = ((ev.clientX - rect.left) / rect.width) * width;
    const i = n > 1 ? Math.round(((px - PAD.left) / plotW) * (n - 1)) : 0;
    setHover(Math.min(n - 1, Math.max(0, i)));
  };

  return (
    <figure className="price-chart">
      <figcaption className="dim small">
        {t.caption(fmt(n))}
      </figcaption>
      <div className="chart-box" ref={box}>
        <svg
          width={width}
          height={HEIGHT}
          viewBox={`0 0 ${width} ${HEIGHT}`}
          role="img"
          aria-label={t.summary(fmt(firstTick), fmt(lastTick), fmtPrice(low), fmtPrice(high), fmtPrice(last))}
          onPointerMove={onPointer}
          onPointerDown={onPointer}
          onPointerLeave={() => setHover(null)}
        >
          {ticks.map((v) => (
            <g key={v} className="grid">
              <line x1={PAD.left} x2={PAD.left + plotW} y1={y(v)} y2={y(v)} />
              <text x={PAD.left - 6} y={y(v)} textAnchor="end" dominantBaseline="middle">
                {fmtPrice(v)}
              </text>
            </g>
          ))}
          <line className="base" x1={PAD.left} x2={PAD.left + plotW} y1={y(basePrice)} y2={y(basePrice)} />
          <text className="base-label" x={PAD.left + 6} y={y(basePrice) - 5}>
            {t.base}
          </text>
          <g className="x-axis">
            <text x={x(0)} y={HEIGHT - 6} textAnchor={n > 1 ? 'start' : 'end'}>
              {t.tick(fmt(firstTick))}
            </text>
            {n > 1 && (
              <text x={x(n - 1)} y={HEIGHT - 6} textAnchor="end">
                {t.tick(fmt(lastTick))}
              </text>
            )}
          </g>
          {n > 1 && <path className="series" d={path} />}
          <circle className="marker" cx={x(n - 1)} cy={y(last)} r={4} />
          {hover === null && (
            <text className="value-label" x={x(n - 1) + 8} y={y(last)} dominantBaseline="middle">
              {fmtPrice(last)}
            </text>
          )}
          {hover !== null && (
            <g className="crosshair">
              <line x1={x(hover)} x2={x(hover)} y1={PAD.top} y2={PAD.top + plotH} />
              <circle className="marker" cx={x(hover)} cy={y(history[hover]!)} r={4} />
            </g>
          )}
        </svg>
        {hover !== null && (
          <div
            className="chart-tooltip"
            role="status"
            style={{ left: `${Math.min(x(hover), width - 120)}px`, top: `${PAD.top}px` }}
          >
            <strong>{t.tick(fmt(firstTick + hover))}</strong> {fmtPrice(history[hover]!)} {m.common.creditsShort}
          </div>
        )}
      </div>
      {n < 2 && <p className="dim small">{t.startsNextTick}</p>}
      <details className="chart-table">
        <summary>{t.showTable}</summary>
        <table className="data">
          <thead>
            <tr>
              <th>{t.tickHeader}</th>
              <th className="num">{t.priceHeader}</th>
            </tr>
          </thead>
          <tbody>
            {history
              .map((v, i) => ({ v, tick: firstTick + i }))
              .reverse()
              .map(({ v, tick }) => (
                <tr key={tick}>
                  <td data-label={t.tickHeader}>{fmt(tick)}</td>
                  <td className="num" data-label={t.priceHeader}>{fmtPrice(v)}</td>
                </tr>
              ))}
          </tbody>
        </table>
      </details>
    </figure>
  );
}
