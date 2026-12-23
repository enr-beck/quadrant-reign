import { useRef, useState } from 'react';
import {
  getBookLevels,
  getOrderExpiryTick,
  getOrderReserve,
  getPriceBand,
  getSystemTradeQuote,
  MARKET_FEE,
  MARKET_MAX_OPEN_ORDERS,
  MARKET_MIN_ORDER,
  MARKET_ORDER_LIFETIME_TICKS,
  oppositeSide,
  planOrder,
  type MarketBookLevel,
  type MarketView,
  type PlayerAction,
  type TradeGood,
  type TradeSide,
} from '@quadrant-reign/game-core';
import { PriceChart } from '../components/PriceChart';
import { ActionButton, CountInput, InfoButton, Num, Panel } from '../components/ui';
import { centsText, parseCents } from '../game/marketForm';
import { nonZeroResourcesText } from '../game/text';
import type { GameApi } from '../game/useGame';
import { useI18n } from '../i18n/I18nContext';

const SIDES: readonly TradeSide[] = ['buy', 'sell'];
const GOODS: readonly TradeGood[] = ['titanium', 'nexium'];
/** Vorgabe im Mengenfeld: ein Vielfaches der Mindestmenge (Darstellung, kein Balancing). */
const DEFAULT_COUNT_FACTOR = 10;
/** Darstellung: so viele Preiszeilen je Liste – reine Layoutgröße, kein Balancing. */
const BOOK_VISIBLE_LEVELS = 10;

/** Eingabe des Formulars; der Preis als Text, damit Zwischenstände wie „4,“ beim Tippen erhalten bleiben. */
interface OrderForm {
  side: TradeSide;
  count: number;
  price: string;
  keepRest: boolean;
}

function OrderPanel({ game, good, form, setForm }: { game: GameApi; good: TradeGood; form: OrderForm; setForm: (f: OrderForm) => void }) {
  const i18n = useI18n();
  const { m, fmt, fmtPrice } = i18n;
  const t = m.market;
  const { playerId } = game.view;
  const market = game.view.markets[good];
  const goodName = m.common[good];
  const priceCents = parseCents(form.price);
  const band = getPriceBand(market.referencePrice);
  const action: PlayerAction = { type: 'PLACE_ORDER', empireId: playerId, good, side: form.side, count: form.count, priceCents, keepRest: form.keepRest };
  // „Max“ rechnet mit Rest als Angebot: die größte Menge, die ganz gedeckt ist
  const maxAction = { ...action, keepRest: true } as const;
  const valid = Number.isFinite(priceCents) && form.count > 0;
  const plan = valid ? planOrder(market.offers, form.side, form.count, priceCents) : null;

  return (
    <Panel title={t.trade}>
      <div className="market-form">
        <span className="filters" role="group" aria-label={t.sideLabel}>
          {SIDES.map((side) => (
            <button
              key={side}
              type="button"
              className={form.side === side ? 'active' : undefined}
              aria-pressed={form.side === side}
              onClick={() => setForm({ ...form, side })}
            >
              {t.side[side]}
            </button>
          ))}
        </span>
        <div className="field">
          <span>{t.amount(goodName)}</span>
          <CountInput
            wide
            game={game}
            action={maxAction}
            min={MARKET_MIN_ORDER[good]}
            label={t.amount(goodName)}
            value={form.count}
            onChange={(count) => setForm({ ...form, count })}
          />
        </div>
        <label className="field">
          <span>{t.limit[form.side](goodName)}</span>
          <input
            className="num price-input"
            type="text"
            inputMode="decimal"
            aria-label={t.limit[form.side](goodName)}
            value={form.price}
            onChange={(e) => setForm({ ...form, price: e.target.value })}
          />
        </label>
        <p className="dim small">{t.band(fmtPrice(band.minCents / 100), fmtPrice(band.maxCents / 100))}</p>
        <button
          type="button"
          className={form.keepRest ? 'toggle active' : 'toggle'}
          aria-pressed={form.keepRest}
          onClick={() => setForm({ ...form, keepRest: !form.keepRest })}
        >
          <span aria-hidden="true">{form.keepRest ? '☑' : '☐'}</span> {t.keepRest}
        </button>
        {plan && (
          <ul className="market-preview" data-testid="market-preview">
            <li>
              {plan.amount === 0
                ? t.preview.none
                : t.preview[form.side](fmt(plan.amount), goodName, fmt(plan.credits), fmt(plan.fee))}
            </li>
            {plan.rest > 0 && (
              <li>
                {form.keepRest
                  ? t.preview.rest(
                      fmt(plan.rest),
                      goodName,
                      fmtPrice(priceCents / 100),
                      nonZeroResourcesText(i18n, getOrderReserve(good, { side: form.side, priceCents, remaining: plan.rest })),
                    )
                  : t.preview.dropped(fmt(plan.rest), goodName)}
              </li>
            )}
          </ul>
        )}
        <ActionButton game={game} showReason action={action}>
          {t.submit[form.side]}
        </ActionButton>
      </div>
    </Panel>
  );
}

/** Notausgang (Phase 48): sofort mit dem System handeln, zum Rand des Preisbands. */
function SystemTradePanel({ game, good }: { game: GameApi; good: TradeGood }) {
  const { m, fmt, fmtPrice } = useI18n();
  const t = m.market.system;
  const { playerId } = game.view;
  const market = game.view.markets[good];
  const goodName = m.common[good];
  const [side, setSide] = useState<TradeSide>('sell');
  const [count, setCount] = useState(MARKET_MIN_ORDER[good] * DEFAULT_COUNT_FACTOR);
  const action = { type: 'SYSTEM_TRADE', empireId: playerId, good, side, count } as const satisfies PlayerAction;
  const price = (s: TradeSide) => fmtPrice(getSystemTradeQuote(good, market.referencePrice, s, 1).priceCents / 100);
  const quote = getSystemTradeQuote(good, market.referencePrice, side, count);

  return (
    <Panel title={t.title} wide>
      <p className="small">{t.intro(price('sell'), price('buy'), goodName)}</p>
      <div className="market-form">
        <span className="filters" role="group" aria-label={`${t.title}: ${m.market.sideLabel}`}>
          {SIDES.map((s) => (
            <button key={s} type="button" className={side === s ? 'active' : undefined} aria-pressed={side === s} onClick={() => setSide(s)}>
              {m.market.side[s]}
            </button>
          ))}
        </span>
        <div className="field">
          <span>{m.market.amount(goodName)}</span>
          <CountInput wide game={game} action={action} label={`${t.title}: ${m.market.amount(goodName)}`} value={count} onChange={setCount} />
        </div>
        {count > 0 && (
          <p className="market-preview" data-testid="system-preview">
            {t.preview[side](fmt(count), goodName, fmt(quote.credits))}
          </p>
        )}
        <ActionButton game={game} showReason action={action}>
          {t.submit[side]}
        </ActionButton>
      </div>
      <p className="dim small">{t.note}</p>
    </Panel>
  );
}

function BookPanel({ market, side, onTake }: { market: MarketView; side: TradeSide; onTake: (side: TradeSide, level: MarketBookLevel) => void }) {
  const { m, fmt, fmtPrice } = useI18n();
  const t = m.market;
  const levels = getBookLevels(market.offers, side);
  const shown = levels.slice(0, BOOK_VISIBLE_LEVELS);
  return (
    <Panel title={t.book[side]}>
      {levels.length === 0 ? (
        <p className="dim">{t.bookEmpty[side]}</p>
      ) : (
        <table className="data" data-testid={`book-${side}`}>
          <thead>
            <tr>
              <th className="num">{t.priceHeader}</th>
              <th className="num">{t.amountHeader}</th>
              <th className="num">{t.offersHeader}</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {shown.map((level) => (
              <tr key={level.priceCents}>
                <td className="num" data-label={t.priceHeader}>{fmtPrice(level.priceCents / 100)}</td>
                <td className="num" data-label={t.amountHeader}><Num value={level.amount} /></td>
                <td className="num" data-label={t.offersHeader}>{fmt(level.offers)}</td>
                <td className="actions">
                  <button type="button" aria-label={t.takeLabel(side, fmtPrice(level.priceCents / 100))} onClick={() => onTake(side, level)}>
                    {t.take}
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      {levels.length > shown.length && <p className="dim small">{t.bookMore(fmt(levels.length - shown.length))}</p>}
    </Panel>
  );
}

function OwnOrdersPanel({ game, good }: { game: GameApi; good: TradeGood }) {
  const i18n = useI18n();
  const { m, fmt, fmtPrice } = i18n;
  const t = m.market;
  const orders = game.view.markets[good].ownOrders;
  return (
    <Panel title={t.own} wide>
      {orders.length === 0 ? (
        <p className="dim">{t.ownEmpty}</p>
      ) : (
        <table className="data" data-testid="own-orders">
          <thead>
            <tr>
              <th>{t.kindHeader}</th>
              <th className="num">{t.priceHeader}</th>
              <th className="num">{t.remainingHeader}</th>
              <th className="num">{t.reservedHeader}</th>
              <th>{t.expiresHeader}</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {orders.map((order) => {
              const price = fmtPrice(order.priceCents / 100);
              return (
                <tr key={order.id}>
                  <td data-label={t.kindHeader}>{t.ownSide[order.side]}</td>
                  <td className="num" data-label={t.priceHeader}>{price}</td>
                  <td className="num" data-label={t.remainingHeader}><Num value={order.remaining} /></td>
                  <td className="num" data-label={t.reservedHeader}>{nonZeroResourcesText(i18n, getOrderReserve(good, order))}</td>
                  <td data-label={t.expiresHeader}>{t.expiresAt(fmt(getOrderExpiryTick(order)))}</td>
                  <td className="actions">
                    <ActionButton game={game} action={{ type: 'CANCEL_ORDER', empireId: game.view.playerId, good, orderId: order.id }} label={t.cancelLabel(order.side, price)}>
                      {t.cancel}
                    </ActionButton>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      )}
    </Panel>
  );
}

export function Market({ game }: { game: GameApi }) {
  const { m, fmt, fmtPrice, fmtPct } = useI18n();
  const t = m.market;
  const { tick } = game.view;
  const [good, setGood] = useState<TradeGood>('titanium');
  const market = game.view.markets[good];
  const goodName = m.common[good];
  // Preisfeld in der Schreibweise der Sprache (4,00 bzw. 4.00)
  const decimalComma = fmtPrice(1.5).includes(',');
  const initialForm = (g: TradeGood): OrderForm => ({
    side: 'buy',
    count: MARKET_MIN_ORDER[g] * DEFAULT_COUNT_FACTOR,
    price: centsText(Math.round(game.view.markets[g].referencePrice * 100), decimalComma),
    keepRest: true,
  });
  const [form, setForm] = useState<OrderForm>(() => initialForm('titanium'));
  const selectGood = (g: TradeGood) => {
    setGood(g);
    setForm(initialForm(g));
  };
  const formRef = useRef<HTMLDivElement>(null);

  const take = (side: TradeSide, level: MarketBookLevel) => {
    // Verkaufsangebote annehmen heißt kaufen und umgekehrt
    setForm({ ...form, side: oppositeSide(side), count: level.amount, price: centsText(level.priceCents, decimalComma) });
    formRef.current?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  };

  return (
    <div className="grid two">
      <Panel help="market" title={m.app.tabs.market} wide>
        <span className="filters" role="group" aria-label={t.goodLabel}>
          {GOODS.map((g) => (
            <button key={g} type="button" className={good === g ? 'active' : undefined} aria-pressed={good === g} onClick={() => selectGood(g)}>
              {m.common[g]}
            </button>
          ))}
        </span>
        <p className="market-price">
          {t.reference(goodName)} <strong data-testid="market-price">{fmtPrice(market.referencePrice)} {m.common.creditsShort}</strong>{' '}
          <InfoButton label={t.infoLabel}>{t.info}</InfoButton>
        </p>
        <PriceChart key={good} market={market} lastTick={tick} />
        <p className="dim small">
          {t.note(fmtPct(MARKET_FEE), fmt(MARKET_MAX_OPEN_ORDERS), fmt(MARKET_MIN_ORDER[good]), goodName, fmt(MARKET_ORDER_LIFETIME_TICKS))}
        </p>
      </Panel>
      <div ref={formRef}>
        <OrderPanel game={game} good={good} form={form} setForm={setForm} />
      </div>
      {(['sell', 'buy'] as const).map((side) => (
        <BookPanel key={side} market={market} side={side} onTake={take} />
      ))}
      <OwnOrdersPanel game={game} good={good} />
      <SystemTradePanel key={good} game={game} good={good} />
    </div>
  );
}
