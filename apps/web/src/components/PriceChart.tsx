import { useI18n } from '../i18n/I18nContext';
import { LineChart } from './LineChart';

/** Kleinste Achsenspanne in Credits, damit ein ruhiger Kurs nicht über die ganze Höhe springt. */
const MIN_PRICE_SPAN = 0.5;

interface Props {
  /** Schlusskurse, ältester zuerst; der letzte gehört zu `lastTick` */
  history: readonly number[];
  lastTick: number;
  basePrice: number;
}

/** Kursverlauf als Liniendiagramm mit Grundkurs. */
export function PriceChart({ history, lastTick, basePrice }: Props) {
  const { m, fmt, fmtPrice } = useI18n();
  const t = m.market.chart;
  const n = history.length;
  return (
    <LineChart
      className="price-chart"
      values={history}
      lastTick={lastTick}
      format={fmtPrice}
      caption={t.caption(fmt(n))}
      summary={t.summary(fmt(lastTick - (n - 1)), fmt(lastTick), fmtPrice(Math.min(...history)), fmtPrice(Math.max(...history)), fmtPrice(history[n - 1]!))}
      valueHeader={t.priceHeader}
      unit={m.common.creditsShort}
      reference={{ value: basePrice, label: t.base }}
      scale={{ minSpan: MIN_PRICE_SPAN }}
    />
  );
}
