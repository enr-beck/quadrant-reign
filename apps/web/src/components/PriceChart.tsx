import { getMarketPriceSeries, type MarketView } from '@quadrant-reign/game-core';
import { useI18n } from '../i18n/I18nContext';
import { LineChart } from './LineChart';

/** Kleinste Achsenspanne in Credits, damit ein ruhiger Kurs nicht über die ganze Höhe springt. */
const MIN_PRICE_SPAN = 0.5;
/** … bei teuren Waren (Nexium) als Anteil des Durchschnittspreises. */
const MIN_PRICE_SPAN_SHARE = 0.1;

interface Props {
  market: MarketView;
  /** laufender Tick; zu ihm gehört der letzte Wert */
  lastTick: number;
}

/** Kursverlauf (Preis je Tick aus den Handeln) als Liniendiagramm mit dem Durchschnittspreis als Bezugslinie. */
export function PriceChart({ market, lastTick }: Props) {
  const { m, fmt, fmtPrice } = useI18n();
  const t = m.market.chart;
  const history = getMarketPriceSeries(market);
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
      reference={{ value: market.referencePrice, label: t.base }}
      scale={{ minSpan: Math.max(MIN_PRICE_SPAN, market.referencePrice * MIN_PRICE_SPAN_SHARE) }}
    />
  );
}
