import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { RACE_IDS, type RaceId } from '@quadrant-reign/game-core';
import { centerOf, createRotation, discover, onEgg, type Point } from '../game/easterEggs';
import { addFind, FIND_IDS, type FindId } from '../game/finds';
import { browserStorage } from '../game/useGame';
import { dropGifts, type SleighGift } from '../game/winter';
import { useI18n } from '../i18n/I18nContext';
import { useParadeKeys } from '../useParadeKeys';
import { useReducedMotion } from '../useReducedMotion';
import { RaceSquadron } from './ShipArt';
import { Gift } from './WinterGift';

/** So lange bleibt ein Paket liegen, wenn es niemand auspackt, und so lange steht ein Spruch */
const GIFT_LIFETIME_MS = 25_000;
const LINE_MS = 5_000;
/** Funken und Schnipsel: Anzahl und Flugweite */
const SPARKS = 10;
const SPARKS_RADIUS_PX = 46;
/** Halbe Höhe der Flotte: So weit bleibt sie vom Fensterrand weg */
const FLEET_MARGIN_PX = 60;
/** Parade: Abstand der Flotten in Sekunden und ihre Höhen als Anteil des Fensters */
const PARADE_GAP_SECONDS = 0.7;
const PARADE_HEIGHTS = [0.25, 0.5, 0.75] as const;
const LIGHTS = ['var(--light-1)', 'var(--light-2)', 'var(--light-3)', 'var(--light-4)'] as const;

/** Ebene über der ganzen Ansicht für alles, was die Verstecke auslösen (Phase 169), auch die Pakete vom Schlitten. */
export function EggStage() {
  const { m, fmt } = useI18n();
  const reduced = useReducedMotion();
  useParadeKeys();
  const [gifts, setGifts] = useState<readonly SleighGift[]>([]);
  const [line, setLine] = useState<{ id: number; text: string } | null>(null);
  const [sparks, setSparks] = useState<{ id: number; at: Point; colors: readonly string[]; big?: boolean } | null>(null);
  const [fleets, setFleets] = useState<readonly { id: number; race: RaceId; y: number; delay: number }[]>([]);
  const [find, setFind] = useState<{ id: FindId; count: number } | null>(null);
  const nextId = useRef(0);
  const [nextSurprise] = useState(() => createRotation());
  const { surprises } = m.winter;

  useEffect(() => {
    if (!line) return;
    const handle = window.setTimeout(() => setLine(null), LINE_MS);
    return () => window.clearTimeout(handle);
  }, [line]);

  useEffect(() => {
    if (!find) return;
    const handle = window.setTimeout(() => setFind(null), LINE_MS);
    return () => window.clearTimeout(handle);
  }, [find]);

  const unwrap = (at: Point) => {
    setSparks({ id: nextId.current++, at, colors: LIGHTS });
    setLine({ id: nextId.current++, text: nextSurprise(surprises) });
    discover('gift');
  };
  const unwrapRef = useRef(unwrap);
  unwrapRef.current = unwrap;
  useEffect(
    () =>
      onEgg((cue) => {
        if (cue.kind === 'line') setLine({ id: nextId.current++, text: cue.text });
        else if (cue.kind === 'sparks') setSparks({ id: nextId.current++, at: cue.at, colors: cue.colors, big: cue.big });
        else if (cue.kind === 'unwrap') unwrapRef.current(cue.at);
        else if (cue.kind === 'gifts') setGifts((all) => dropGifts(all, cue.from, { width: window.innerWidth, height: window.innerHeight }, cue.count));
        else if (cue.kind === 'fleet') {
          const y = Math.max(FLEET_MARGIN_PX, Math.min(window.innerHeight - FLEET_MARGIN_PX, cue.y));
          setFleets([{ id: nextId.current++, race: cue.race, y, delay: 0 }]);
        } else if (cue.kind === 'parade') {
          setFleets(RACE_IDS.map((race, i) => ({ id: nextId.current++, race, y: window.innerHeight * PARADE_HEIGHTS[i % PARADE_HEIGHTS.length]!, delay: i * PARADE_GAP_SECONDS })));
        } else if (cue.kind === 'find') {
          const count = addFind(browserStorage(), cue.id);
          if (count !== null) setFind({ id: cue.id, count });
        }
      }),
    [],
  );

  const remove = (id: number) => setGifts((all) => all.filter((g) => g.id !== id));
  return (
    <div className="egg-stage" data-testid="egg-stage">
      {!reduced &&
        fleets.map((f) => (
          <div key={f.id} className="egg-fleet" style={{ top: f.y, animationDelay: `${f.delay}s` }} data-testid="egg-fleet" onAnimationEnd={() => setFleets((all) => all.filter((x) => x.id !== f.id))}>
            <RaceSquadron race={f.race} />
          </div>
        ))}
      {gifts.map((g) => (
        <GiftButton
          key={g.id}
          gift={g}
          label={m.winter.openGift}
          onOpen={(element) => {
            unwrap(centerOf(element));
            remove(g.id);
          }}
          onExpire={() => remove(g.id)}
        />
      ))}
      {sparks && (
        <span key={sparks.id} className={sparks.big ? 'egg-sparks big' : 'egg-sparks'} style={{ left: sparks.at.x, top: sparks.at.y }} aria-hidden="true">
          {Array.from({ length: SPARKS }, (_, i) => {
            const angle = (i * 2 * Math.PI) / SPARKS;
            return (
              <i
                key={i}
                style={
                  {
                    '--piece': sparks.colors[i % sparks.colors.length],
                    '--dx': `${Math.cos(angle) * SPARKS_RADIUS_PX}px`,
                    '--dy': `${Math.sin(angle) * SPARKS_RADIUS_PX}px`,
                  } as CSSProperties
                }
              />
            );
          })}
        </span>
      )}
      <div className="egg-texts">
        <p className="egg-find" role="status" data-testid="egg-find">
          {find && m.eggs.album.found(m.eggs.album.names[find.id], fmt(find.count), fmt(FIND_IDS.length))}
        </p>
        <p className="egg-line" role="status" data-testid="egg-line">
          {line?.text}
        </p>
      </div>
    </div>
  );
}

function GiftButton({ gift: g, label, onOpen, onExpire }: { gift: SleighGift; label: string; onOpen: (element: HTMLElement) => void; onExpire: () => void }) {
  const expire = useRef(onExpire);
  expire.current = onExpire;
  useEffect(() => {
    const handle = window.setTimeout(() => expire.current(), GIFT_LIFETIME_MS);
    return () => window.clearTimeout(handle);
  }, [g.id]);
  return (
    <button
      type="button"
      className="winter-gift"
      aria-label={label}
      style={
        {
          left: g.x,
          top: g.y,
          '--dx': `${g.dx}px`,
          '--dy': `${g.dy}px`,
          '--spin': `${g.spin}deg`,
          '--scale': g.scale,
          animationDuration: `${g.seconds}s`,
          animationDelay: `${g.delay}s`,
        } as CSSProperties
      }
      // Schon beim Drücken, damit auch fallende Pakete zu treffen sind; onClick gilt für die Tastatur
      onPointerDown={(e) => onOpen(e.currentTarget)}
      onClick={(e) => onOpen(e.currentTarget)}
    >
      <svg viewBox="-2 -8 24 26" aria-hidden="true">
        <Gift width={20} height={16} light={g.light} />
      </svg>
    </button>
  );
}
