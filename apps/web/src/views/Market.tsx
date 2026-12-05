import { useState } from 'react';
import {
  getTradeQuote,
  MARKET_BASE_PRICE,
  MARKET_FEE,
  MARKET_MAX_PRICE,
  MARKET_MIN_PRICE,
  MARKET_RECOVERY_PER_TICK,
  type TradeSide,
} from '@quadrant-reign/game-core';
import { PriceChart } from '../components/PriceChart';
import { ActionButton, Cost, CountInput, Panel } from '../components/ui';
import type { GameApi } from '../game/useGame';
import { useI18n } from '../i18n/I18nContext';

const SIDES: readonly TradeSide[] = ['buy', 'sell'];

function TradePanel({ game, side }: { game: GameApi; side: TradeSide }) {
  const { m, fmt, fmtPrice } = useI18n();
  const t = m.market;
  const { playerId, self: e, market } = game.view;
  const [count, setCount] = useState(1_000);
  const action = { type: 'TRADE', empireId: playerId, side, count } as const;
  const quote = getTradeQuote(market, side, count);

  return (
    <Panel title={t.sideTitle[side]}>
      <div className="inline">
        <CountInput game={game} action={action} label={t.amount[side]} value={count} onChange={setCount} />
        <span className="trade-quote" data-testid={`quote-${side}`}>
          {quote === null ? (
            <span className="dim">–</span>
          ) : side === 'buy' ? (
            <>
              {t.pay} <Cost cost={{ credits: quote.credits, titanium: 0 }} available={e.resources} />
            </>
          ) : (
            <>
              {t.receive} <strong>{fmt(quote.credits)} {m.common.creditsShort}</strong>
            </>
          )}
          {quote !== null && <span className="dim"> · {t.priceAfter(fmtPrice(quote.priceAfter))}</span>}
        </span>
        <ActionButton game={game} showReason action={action}>
          {t.submit[side]}
        </ActionButton>
      </div>
    </Panel>
  );
}

export function Market({ game }: { game: GameApi }) {
  const { m, fmtPrice, fmtPct, fmtSignedPct } = useI18n();
  const t = m.market;
  const { price, history } = game.view.market;
  const deviation = (price - MARKET_BASE_PRICE) / MARKET_BASE_PRICE;

  return (
    <div className="grid">
      <Panel title={m.app.tabs.market}>
        <p className="market-price">
          {t.price}{' '}
          <strong data-testid="market-price">{fmtPrice(price)} {m.common.creditsShort}</strong>{' '}
          <span className="dim">
            ({t.deviation(fmtSignedPct(deviation), fmtPrice(MARKET_BASE_PRICE))})
          </span>
        </p>
        <PriceChart history={history} lastTick={game.view.tick} basePrice={MARKET_BASE_PRICE} />
        <p className="dim small">
          {t.note(fmtPct(MARKET_FEE), fmtPct(MARKET_RECOVERY_PER_TICK), fmtPrice(MARKET_MIN_PRICE), fmtPrice(MARKET_MAX_PRICE))}
        </p>
      </Panel>
      {SIDES.map((side) => (
        <TradePanel key={side} game={game} side={side} />
      ))}
    </div>
  );
}
