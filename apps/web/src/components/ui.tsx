import type { ReactNode } from 'react';
import type { PlayerAction, Resources } from '@quadrant-reign/game-core';
import type { GameApi } from '../game/useGame';
import { fmt, reasonText } from '../game/text';

export function Panel({ title, children, aside }: { title: string; children: ReactNode; aside?: ReactNode }) {
  return (
    <section className="panel">
      <header className="panel-head">
        <h2>{title}</h2>
        {aside}
      </header>
      {children}
    </section>
  );
}

/** Button, der eine Spieleraktion vorab prüft; gesperrt mit Begründung als Tooltip und Hinweistext. */
export function ActionButton({
  game,
  action,
  children,
  showReason = false,
  onDone,
}: {
  game: GameApi;
  action: PlayerAction;
  children: ReactNode;
  showReason?: boolean;
  onDone?: () => void;
}) {
  const result = game.check(action);
  const reason = reasonText(result);
  return (
    <span className="action">
      <button
        disabled={!result.ok}
        title={reason || undefined}
        onClick={() => {
          if (game.dispatch(action).ok) onDone?.();
        }}
      >
        {children}
      </button>
      {showReason && reason && <span className="reason">{reason}</span>}
    </span>
  );
}

export function NumberInput({
  value,
  onChange,
  min = 0,
  max,
  label,
}: {
  value: number;
  onChange: (value: number) => void;
  min?: number;
  max?: number;
  label: string;
}) {
  return (
    <input
      className="num"
      type="number"
      aria-label={label}
      min={min}
      max={max}
      step={1}
      value={value}
      onChange={(e) => {
        const n = Math.floor(Number(e.target.value));
        onChange(Number.isFinite(n) ? Math.max(min, max === undefined ? n : Math.min(max, n)) : min);
      }}
    />
  );
}

/** Kostenanzeige; nicht bezahlbare Teile werden hervorgehoben. */
export function Cost({ cost, available }: { cost: Resources; available: Resources }) {
  return (
    <span className="cost">
      <span className={cost.credits > available.credits ? 'short' : undefined}>{fmt(cost.credits)} Cr</span>
      {cost.titanium > 0 && (
        <span className={cost.titanium > available.titanium ? 'short' : undefined}> · {fmt(cost.titanium)} Ti</span>
      )}
    </span>
  );
}

export function Meter({ value, max, label }: { value: number; max: number; label: string }) {
  const share = max > 0 ? Math.min(1, value / max) : 0;
  return (
    <span className="meter" role="meter" aria-label={label} aria-valuenow={value} aria-valuemin={0} aria-valuemax={max}>
      <span className="meter-fill" style={{ width: `${share * 100}%` }} />
    </span>
  );
}
