import { createContext, useContext, useEffect, useId, useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode, type Ref } from 'react';
import { createPortal } from 'react-dom';
import { getMaxCount, type CountedAction, type PlayerAction, type Resources } from '@quadrant-reign/game-core';
import type { GameApi } from '../game/useGame';
import { reasonText } from '../game/text';
import { useI18n } from '../i18n/I18nContext';
import { Amount } from './Icon';
import { useCollapsed } from '../game/collapsed';
import type { Messages } from '../i18n/de';
import { routeHash } from '../route';

/** Thema der Hilfe (`#help/<thema>`). */
export type HelpTopicId = keyof Messages['help']['topics'];

/**
 * Kopf eines Panels von außen steuern (Kommandozentrale, Phase 122): eingeklappt gespeichert in der Anordnung,
 * `tools` (z. B. das Zahnrad) im Kopf und `extra` (die Einstellungen) direkt darunter. Gilt nur für das Panel
 * direkt darunter, nicht für verschachtelte.
 */
export interface PanelChromeValue {
  collapsed: boolean;
  onToggle: () => void;
  toggleLabel: string;
  tools?: ReactNode;
  extra?: ReactNode;
}
export const PanelChrome = createContext<PanelChromeValue | null>(null);

/**
 * Mit `collapseId` lässt sich das Panel über die Überschrift einklappen (Zustand je ID gespeichert); `aside` bleibt sichtbar.
 * `forceOpen` zeigt den Inhalt vorübergehend auch eingeklappt (z. B. für eine Rückfrage), ohne den gespeicherten Zustand zu ändern.
 * `help` setzt neben die Überschrift ein „?“, das zum passenden Thema der Hilfe springt.
 */
export function Panel({
  title,
  children,
  aside,
  wide,
  collapseId,
  forceOpen = false,
  help,
  className,
  summary,
}: {
  title: string;
  children: ReactNode;
  aside?: ReactNode;
  wide?: boolean;
  collapseId?: string;
  forceOpen?: boolean;
  help?: HelpTopicId;
  /** Zusätzliche Klasse am Panel, z. B. um es per CSS nur auf schmalen Bildschirmen auszublenden */
  className?: string;
  /** Kurzfassung hinter dem Titel, nur im eingeklappten Zustand (0.97.1; auf schmalen Bildschirmen ausgeblendet) */
  summary?: ReactNode;
}) {
  const { m } = useI18n();
  const chrome = useContext(PanelChrome);
  const [storedCollapsed, storedToggle] = useCollapsed(collapseId);
  const controlled = !collapseId && chrome !== null;
  const collapsed = (controlled ? chrome.collapsed : storedCollapsed) && !forceOpen;
  const toggle = controlled ? chrome.onToggle : storedToggle;
  const classes = ['panel', wide && 'wide', collapsed && 'collapsed', className].filter(Boolean).join(' ');
  return (
    <section className={classes}>
      <header className="panel-head">
        <h2>
          {collapseId || controlled ? (
            <button type="button" className="panel-toggle" aria-expanded={!collapsed} title={controlled ? chrome.toggleLabel : collapsed ? m.common.expand : m.common.collapse} onClick={toggle}>
              {/* Pfeil per CSS (::before), damit der Text der Überschrift unverändert bleibt */}
              <span className="panel-toggle-mark" aria-hidden="true" />
              {title}
            </button>
          ) : (
            title
          )}
        </h2>
        {collapsed && summary && <span className="panel-summary">{summary}</span>}
        {help && (
          <a className="help-link" href={routeHash('help', help)} aria-label={m.help.openTopic(m.help.topics[help].title)} title={m.help.openTopic(m.help.topics[help].title)}>
            ?
          </a>
        )}
        {aside}
        {chrome?.tools}
      </header>
      {chrome?.extra}
      <PanelChrome.Provider value={null}>{!collapsed && children}</PanelChrome.Provider>
    </section>
  );
}

/** So lange nach einem Klick hält ein Knopf seine Bildschirmposition (online inkl. Antwort des Servers). */
const HOLD_POSITION_MS = 2000;
/** Eingaben, mit denen der Spieler selbst scrollt oder weiterklickt: dann wird nicht mehr nachgeführt. */
const RELEASE_EVENTS = ['wheel', 'touchmove', 'keydown', 'pointerdown'] as const;

/** Es hält immer nur der zuletzt geklickte Knopf (ein neuer Klick löst den vorigen Halt). */
let activeHold: { el: HTMLElement; top: number; until: number } | null = null;
/**
 * Ziel des zuletzt gelösten Halts, wenn ihn nur ein Antippen (pointerdown) gelöst hat (0.97.1): Klickt man denselben Knopf
 * gleich wieder, bleibt die ursprüngliche Lage das Ziel. Sonst summieren sich die Rundungsreste von scrollBy (ganze
 * Pixel) bei Zeilen mit gebrochener Höhe über mehrere Klicks auf. Scrollen, Mausrad und Tastatur verwerfen es.
 */
let lastHold: { el: HTMLElement; top: number; until: number } | null = null;

function releaseHold(event?: Event) {
  lastHold = event?.type === 'pointerdown' ? activeHold : null;
  activeHold = null;
  for (const type of RELEASE_EVENTS) window.removeEventListener(type, releaseHold, true);
}

/**
 * Hält einen Knopf nach dem Klick an seiner Stelle auf dem Bildschirm: Wächst oder schrumpft Inhalt darüber
 * (Warteschlange, „Im Bau“), scrollt die Seite um dieselbe Strecke mit. So trifft ein schneller zweiter Klick
 * wieder denselben Knopf statt den, der darüber nachgerückt ist.
 */
function useHoldPosition() {
  const ref = useRef<HTMLButtonElement>(null);
  // Nach jedem Rendern (neuer Spielstand) die Verschiebung ausgleichen, solange der Halt gilt
  useLayoutEffect(() => {
    const h = activeHold;
    if (!h || h.el !== ref.current || !h.el.isConnected) return;
    if (Date.now() > h.until) {
      releaseHold();
      return;
    }
    const delta = h.el.getBoundingClientRect().top - h.top;
    if (delta !== 0) window.scrollBy(0, delta);
  });
  const start = () => {
    const el = ref.current;
    // Erneuter Klick auf denselben Knopf während des Halts: die ursprüngliche Lage bleibt das Ziel (siehe lastHold)
    const previous = activeHold ?? lastHold;
    const keepTop = previous && previous.el === el && Date.now() <= previous.until ? previous.top : null;
    releaseHold();
    if (!el) return;
    activeHold = { el, top: keepTop ?? el.getBoundingClientRect().top, until: Date.now() + HOLD_POSITION_MS };
    for (const type of RELEASE_EVENTS) window.addEventListener(type, releaseHold, { capture: true, passive: true });
  };
  return { ref, start };
}

/**
 * Button, der eine Spieleraktion vorab prüft; gesperrt mit Begründung als Tooltip und Hinweistext.
 * Nach dem Klick bleibt er an seiner Stelle auf dem Bildschirm (`holdPosition`, siehe useHoldPosition).
 */
export function ActionButton({
  game,
  action,
  children,
  showReason = false,
  onDone,
  label,
  className,
  holdPosition = true,
}: {
  game: GameApi;
  action: PlayerAction;
  children: ReactNode;
  showReason?: boolean;
  onDone?: () => void;
  /** Zugänglicher Name, wenn der Knopf nur ein Symbol zeigt */
  label?: string;
  className?: string;
  /** Aus für Knöpfe, deren eigene Zeile sich bewegen soll (Verschieben in der Warteschlange) */
  holdPosition?: boolean;
}) {
  const i18n = useI18n();
  const held = useHoldPosition();
  const result = game.check(action);
  const reason = reasonText(i18n, result);
  return (
    <span className="action">
      <button
        ref={held.ref}
        className={className}
        aria-label={label}
        disabled={!result.ok}
        title={reason || label}
        onClick={() => {
          if (holdPosition) held.start();
          if (game.dispatch(action).ok) onDone?.();
        }}
      >
        {children}
      </button>
      {showReason && reason && <span className="reason">{reason}</span>}
    </span>
  );
}

type ConfirmActionProps = {
  /** Hinweis, was der zweite Klick endgültig auslöst */
  message: ReactNode;
  confirmLabel: ReactNode;
  cancelLabel: ReactNode;
  /** Schließt die Rückfrage (Abbrechen und nach erfolgreicher Aktion) */
  onClose: () => void;
  /** In einer Tabellenzeile neben den Knöpfen statt als eigener Block */
  inline?: boolean;
  className?: string;
} & ({ game: GameApi; action: PlayerAction } | { onConfirm: () => void });

/**
 * Zweiter Schritt einer Rückfrage („erst Knopf, dann Ja/Abbrechen“): Hinweis, endgültiger Knopf und Abbrechen.
 * Bestätigt wird entweder eine Spieleraktion (`game` + `action`, geprüft wie bei ActionButton) oder ein eigener Ablauf (`onConfirm`).
 */
export function ConfirmAction(props: ConfirmActionProps) {
  const { message, confirmLabel, cancelLabel, onClose, inline = false, className } = props;
  const confirm =
    'action' in props ? (
      <ActionButton game={props.game} action={props.action} className="danger" onDone={onClose}>
        {confirmLabel}
      </ActionButton>
    ) : (
      <button type="button" className="danger" onClick={props.onConfirm}>
        {confirmLabel}
      </button>
    );
  const cancel = (
    <button type="button" onClick={onClose}>
      {cancelLabel}
    </button>
  );
  if (inline) {
    return (
      <span className={['confirm-inline', className].filter(Boolean).join(' ')}>
        <span className="notice-inline" role="alert">
          {message}
        </span>
        {confirm}
        {cancel}
      </span>
    );
  }
  return (
    <div className={['confirm-block', className].filter(Boolean).join(' ')}>
      <p className="notice" role="alert">
        {message}
      </p>
      <div className="row">
        {confirm}
        {cancel}
      </div>
    </div>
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

/** Kostenanzeige; nicht bezahlbare Teile werden hervorgehoben. `textOnly`: Beträge als reiner Text (für den Inhalt eines ValueTip-Knopfs). */
export function Cost({ cost, available, textOnly = false }: { cost: Resources; available: Resources; textOnly?: boolean }) {
  const { m } = useI18n();
  // 0 Credits nur zeigen, wenn sonst nichts kostet (Meisterstufen kosten nur Nexium, Phase 145)
  const parts = (['credits', 'titanium', 'nexium'] as const).filter((r) => cost[r] > 0 || (r === 'credits' && cost.titanium <= 0 && cost.nexium <= 0));
  return (
    <span className="cost">
      {parts.map((r, i) => (
        <span key={r} className={cost[r] > available[r] ? 'short' : undefined}>
          {i > 0 && ' · '}
          <Amount resource={r} value={cost[r]} textOnly={textOnly} />
        </span>
      ))}
    </span>
  );
}

export function Meter({ value, max, label }: { value: number; max: number; label: string }) {
  const share = max > 0 ? Math.min(1, value / max) : 0;
  return (
    <span className="meter" role="meter" aria-label={label} aria-valuenow={value} aria-valuemin={0} aria-valuemax={max}>
      <span className={value > max ? 'meter-fill over' : 'meter-fill'} style={{ width: `${share * 100}%` }} />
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
  // Angeheftet: ein Tipp außerhalb schließt ihn. Safari fokussiert angetippte Knöpfe nicht, onBlur allein greift dort nie
  useEffect(() => {
    if (!pinned) return;
    const close = (event: PointerEvent) => {
      const target = event.target as Node | null;
      if (target && (buttonRef.current?.contains(target) || popRef.current?.contains(target))) return;
      setPinned(false);
    };
    document.addEventListener('pointerdown', close);
    return () => document.removeEventListener('pointerdown', close);
  }, [pinned]);
  return (
    <span className="value-tip">
      <button
        ref={buttonRef}
        id={`${id}-button`}
        type="button"
        className={marked ? 'value-tip-button marked' : 'value-tip-button'}
        aria-label={label}
        // Name = sichtbarer Wert, dann das Label (der Verweis auf sich selbst liest aria-label)
        aria-labelledby={`${id}-value ${id}-button`}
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
        <span id={`${id}-value`} className="value-tip-value">
          {children}
        </span>
      </button>
      {/* Am body, damit er nichts vom Wert erbt (z. B. die Farbe gesperrter Tabellenzeilen) */}
      {open &&
        createPortal(
          <span id={id} ref={popRef} className="value-tip-pop" role="tooltip" style={style}>
            {tip}
          </span>,
          document.body,
        )}
    </span>
  );
}
