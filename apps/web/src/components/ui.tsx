import { useId, useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode, type Ref } from 'react';
import { getMaxCount, type CountedAction, type PlayerAction, type Resources } from '@quadrant-reign/game-core';
import type { GameApi } from '../game/useGame';
import { reasonText } from '../game/text';
import { useI18n } from '../i18n/I18nContext';
import { Amount } from './Icon';

export function Panel({ title, children, aside, wide }: { title: string; children: ReactNode; aside?: ReactNode; wide?: boolean }) {
  return (
    <section className={wide ? 'panel wide' : 'panel'}>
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
  label,
  className,
}: {
  game: GameApi;
  action: PlayerAction;
  children: ReactNode;
  showReason?: boolean;
  onDone?: () => void;
  /** Zugänglicher Name, wenn der Knopf nur ein Symbol zeigt */
  label?: string;
  className?: string;
}) {
  const i18n = useI18n();
  const result = game.check(action);
  const reason = reasonText(i18n, result);
  return (
    <span className="action">
      <button
        className={className}
        aria-label={label}
        disabled={!result.ok}
        title={reason || label}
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
  inputRef,
  wide = false,
}: {
  value: number;
  onChange: (value: number) => void;
  min?: number;
  max?: number;
  label: string;
  /** Zugriff auf das Eingabefeld, z. B. um dorthin zu springen */
  inputRef?: Ref<HTMLInputElement>;
  /** Breiteres Feld für Mengen, die groß werden können (Schiffe, Spione, Titanium) */
  wide?: boolean;
}) {
  return (
    <input
      ref={inputRef}
      className={wide ? 'num wide' : 'num'}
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

/**
 * Zahlenfeld mit Button „Max“: setzt die höchste Anzahl, die für die Aktion gerade erlaubt ist.
 * Der Höchstwert kommt aus game-core (Suche über die Validierung), nicht aus eigener Rechnung.
 */
export function CountInput({
  game,
  action,
  value,
  onChange,
  label,
  min = 1,
  wide = false,
}: {
  game: GameApi;
  /** Aktion, deren Höchstanzahl gesucht wird (ihre count wird ignoriert) */
  action: CountedAction;
  value: number;
  onChange: (value: number) => void;
  label: string;
  /** Mindestmenge der Aktion (z. B. am Markt) */
  min?: number;
  /** Breiteres Feld (siehe NumberInput) */
  wide?: boolean;
}) {
  const { m, fmt } = useI18n();
  const max = getMaxCount(game.check, action, min);
  return (
    <span className="count-input">
      <NumberInput label={label} value={value} min={min} wide={wide} onChange={onChange} />
      <button
        type="button"
        className="max"
        aria-label={m.common.maxLabel(label)}
        title={max > 0 ? m.common.maxTitle(fmt(max)) : m.common.maxNone}
        disabled={max < 1}
        onClick={() => onChange(max)}
      >
        {m.common.max}
      </button>
    </span>
  );
}

/**
 * Zahl für Anzeigen: große Werte abgekürzt (12,3 M), die genaue Zahl als Tooltip.
 * Antippen bzw. Klicken schaltet zwischen Kurzform und genauer Zahl um (Smartphone ohne Hover).
 */
export function Num({ value }: { value: number }) {
  const { fmt, fmtShort, m } = useI18n();
  const [exact, setExact] = useState(false);
  const full = fmt(value);
  const short = fmtShort(value);
  if (short === full) return <>{full}</>;
  const toggle = () => setExact((x) => !x);
  return (
    <span
      className="num-short"
      role="button"
      tabIndex={0}
      title={m.common.exactNumber(full)}
      aria-label={full}
      onClick={toggle}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          toggle();
        }
      }}
    >
      {exact ? full : short}
    </span>
  );
}

/** Kostenanzeige; nicht bezahlbare Teile werden hervorgehoben. */
export function Cost({ cost, available }: { cost: Resources; available: Resources }) {
  const { m } = useI18n();
  return (
    <span className="cost">
      <span className={cost.credits > available.credits ? 'short' : undefined}>
        <Amount resource="credits" value={cost.credits} />
      </span>
      {cost.titanium > 0 && (
        <span className={cost.titanium > available.titanium ? 'short' : undefined}>
          {' '}
          · <Amount resource="titanium" value={cost.titanium} />
        </span>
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

/**
 * Info-Knopf (ⓘ): blendet per Klick bzw. Antippen eine kurze Erklärung ein, auch ohne Hover (Smartphone).
 * Steht in einem Absatz; die Erklärung erscheint als eigener Block darunter.
 */
export function InfoButton({ label, children }: { label: string; children: ReactNode }) {
  const [open, setOpen] = useState(false);
  const id = useId();
  return (
    <>
      <button
        type="button"
        className="icon info-button"
        aria-label={label}
        aria-expanded={open}
        aria-controls={id}
        title={label}
        onClick={() => setOpen((o) => !o)}
      >
        ⓘ
      </button>
      {open && (
        <span id={id} className="info-text" role="note">
          {children}
        </span>
      )}
    </>
  );
}

/**
 * Wert mit Erklärung (0.60.4): Der Wert ist ein unauffälliger Knopf; Überfahren mit der Maus, Antippen oder Enter
 * öffnet einen Tooltip darunter. Antippen bzw. Klick hält ihn offen, bis man erneut tippt oder Escape drückt.
 * `marked` unterstreicht den Wert gepunktet (z. B. wenn ein Bonus wirkt).
 * Der Tooltip liegt fest am Bildschirm (position: fixed), weil Panels und Tabellen seitlich scrollen und ihn sonst
 * abschneiden würden; er bleibt mit Abstand `TIP_MARGIN` im sichtbaren Bereich.
 */
const TIP_MARGIN = 8;

/** Lage des Tooltips: unter dem Wert, rechtsbündig, aber nie über den Bildschirmrand. */
export function tipPosition(anchor: { left: number; right: number; bottom: number; top: number }, size: { width: number; height: number }, viewport: { width: number; height: number }) {
  const left = Math.max(TIP_MARGIN, Math.min(anchor.right - size.width, viewport.width - size.width - TIP_MARGIN));
  const below = anchor.bottom + TIP_MARGIN / 2;
  // Passt er unten nicht mehr hin, über den Wert
  const top = below + size.height > viewport.height - TIP_MARGIN && anchor.top - size.height - TIP_MARGIN / 2 >= TIP_MARGIN ? anchor.top - size.height - TIP_MARGIN / 2 : below;
  return { left, top };
}

export function ValueTip({ label, marked, children, tip }: { label: string; marked?: boolean; children: ReactNode; tip: ReactNode }) {
  const [hover, setHover] = useState(false);
  const [pinned, setPinned] = useState(false);
  const id = useId();
  const open = hover || pinned;
  const buttonRef = useRef<HTMLButtonElement>(null);
  const popRef = useRef<HTMLSpanElement>(null);
  const [style, setStyle] = useState<CSSProperties>({ visibility: 'hidden' });
  useLayoutEffect(() => {
    if (!open) return;
    const place = () => {
      const button = buttonRef.current;
      const pop = popRef.current;
      if (!button || !pop) return;
      const { left, top } = tipPosition(button.getBoundingClientRect(), pop.getBoundingClientRect(), { width: window.innerWidth, height: window.innerHeight });
      setStyle({ left, top });
    };
    place();
    window.addEventListener('scroll', place, true);
    window.addEventListener('resize', place);
    return () => {
      window.removeEventListener('scroll', place, true);
      window.removeEventListener('resize', place);
      setStyle({ visibility: 'hidden' });
    };
  }, [open]);
  return (
    <span className="value-tip">
      <button
        ref={buttonRef}
        type="button"
        className={marked ? 'value-tip-button marked' : 'value-tip-button'}
        aria-label={label}
        aria-expanded={open}
        aria-describedby={open ? id : undefined}
        onClick={() => setPinned((p) => !p)}
        // Nur echte Maus: Touch löst ebenfalls pointerenter aus und würde den Tooltip nie wieder schließen
        onPointerEnter={(e) => e.pointerType === 'mouse' && setHover(true)}
        onPointerLeave={(e) => e.pointerType === 'mouse' && setHover(false)}
        onBlur={() => setPinned(false)}
        onKeyDown={(e) => {
          if (e.key === 'Escape') {
            setPinned(false);
            setHover(false);
          }
        }}
      >
        {children}
      </button>
      {open && (
        <span id={id} ref={popRef} className="value-tip-pop" role="tooltip" style={style}>
          {tip}
        </span>
      )}
    </span>
  );
}
