import { useEffect, useState, type MouseEvent } from 'react';
import { centerOf, createRotation, discover, showEgg } from '../game/easterEggs';
import type { FindId } from '../game/finds';
import { browserStorage } from '../game/useGame';
import { dismissGreeting, isGreetingDismissed, type Greeting } from '../game/winter';
import { useI18n } from '../i18n/I18nContext';
import { useReducedMotion } from '../useReducedMotion';
import { useWinter } from '../useWinter';
import { Gift, type Light } from './WinterGift';

const SCENE = { width: 400, height: 180 };

/** Feste Sternpositionen (einfacher LCG wie in StartHero): kein Zufall bei jedem Rendern */
const STARS = (() => {
  let s = 11;
  const next = () => (s = (s * 1103515245 + 12345) % 2147483648) / 2147483648;
  return Array.from({ length: 45 }, () => ({ x: next() * SCENE.width, y: next() * 120, r: 0.5 + next(), o: 0.3 + next() * 0.6 }));
})();

const BAUBLES: readonly [number, number, Light][] = [
  [196, 66, 1], [211, 71, 2], [190, 86, 4], [206, 90, 1], [221, 87, 3], [184, 108, 2], [201, 112, 4], [218, 109, 1], [230, 107, 2],
];

const GIFTS: readonly { x: number; y: number; width: number; height: number; light: Light }[] = [
  { x: 150, y: 122, width: 20, height: 16, light: 1 },
  { x: 243, y: 120, width: 24, height: 18, light: 4 },
  { x: 232, y: 128, width: 14, height: 11, light: 2 },
];
/** Flocken in der Schneekuppel nach dem Schütteln: x, y, Versatz in Sekunden */
const FLAKES = Array.from({ length: 16 }, (_, i) => ({ x: 142 + ((i * 53) % 128), y: 46 + ((i * 29) % 34), delay: ((i * 7) % 16) / 12 }));
const DOME = 'M126 134A80 92 0 0 1 286 134';
/** So lange laufen Baum, Kuppel und Rakete nach einem Klick (wie die Animationen in winter.css) */
const TREE_MS = 3_000;
const SHAKE_MS = 5_200;
const LAUNCH_MS = 3_400;

interface Firework {
  x: number;
  y: number;
  radius: number;
  light: Light;
  /** Versatz der Animation in Sekunden */
  delay: number;
}
const FIREWORKS: readonly Firework[] = [
  { x: 110, y: 62, radius: 42, light: 1, delay: -1.6 },
  { x: 215, y: 48, radius: 36, light: 2, delay: -0.9 },
  { x: 306, y: 72, radius: 46, light: 4, delay: -1.3 },
  { x: 168, y: 104, radius: 26, light: 3, delay: -1.9 },
];
const RAYS = 14;
const LIGHTS: readonly Light[] = [1, 2, 3, 4];
/** Eigene Raketen platzen in diesem Teil des Himmels, nach so vielen Sekunden Aufstieg, höchstens so viele zugleich */
const SKY = { top: 24, bottom: 112 };
const RISE_SECONDS = 0.4;
const MAX_ROCKETS = 14;
/** Jede so vielte eigene Rakete löst das große Finale aus */
const FINALE_ROCKETS = 10;

/** Schalter, der nach `ms` von selbst wieder ausgeht; solange er an ist, ändert ein weiterer Klick nichts */
function useTimed(ms: number): [boolean, () => void] {
  const [on, setOn] = useState(false);
  useEffect(() => {
    if (!on) return;
    const handle = window.setTimeout(() => setOn(false), ms);
    return () => window.clearTimeout(handle);
  }, [on, ms]);
  return [on, () => setOn(true)];
}

function ChristmasScene() {
  const { m } = useI18n();
  const reduced = useReducedMotion();
  const [lit, light] = useTimed(TREE_MS);
  const [shaken, shake] = useTimed(SHAKE_MS);
  const [launched, launch] = useTimed(LAUNCH_MS);
  /** So oft wurde jede Kugel angeklickt: Jeder Klick gibt ihr die nächste Farbe */
  const [turns, setTurns] = useState<readonly number[]>(() => BAUBLES.map(() => 0));
  const [opened, setOpened] = useState<readonly number[]>([]);
  const [nextLine] = useState(() => createRotation());
  const callSleigh = () => {
    showEgg(reduced ? { kind: 'line', text: nextLine(m.eggs.hat) } : { kind: 'sleigh' });
    discover('moon');
  };
  /** Zu jedem anklickbaren Teil gehört ein Eintrag im Sammelalbum */
  const finding = (id: FindId, act: () => void) => () => {
    act();
    discover(id);
  };
  const unwrap = (index: number) => (event: MouseEvent<SVGRectElement>) => {
    setOpened((all) => [...all, index]);
    showEgg({ kind: 'unwrap', at: centerOf(event.currentTarget) });
  };
  return (
    <>
      <path className="winter-white-shade" d="M342 26A15 15 0 1 0 350 50 18 18 0 0 1 342 26z" />
      <ellipse className="winter-white" cx="205" cy="330" rx="560" ry="202" />
      <ellipse className="winter-white-shade" cx="170" cy="345" rx="600" ry="190" opacity="0.55" />
      <g className={lit ? 'winter-lit' : undefined} data-testid="winter-tree">
        <path className="winter-tree-dark" d="M200 128h12v12h-12z" />
        <path className="winter-tree" d="M206 40 226 74H217L234 98H224L244 128H168L188 98H178L195 74H186z" />
        <path className="winter-tree-dark" d="M206 40 226 74H217L234 98H224L244 128H214Q222 84 206 40z" />
        <path className="winter-white" d="M206 40 214 54 207 51 199 54zM189 74h10l7 4 7-4h11l-7-10H195zM180 98l10-10q8 7 16 1 9 6 18-1l9 10h-9l-8 4-10-3-10 4-8-5z" opacity="0.9" />
        {BAUBLES.map(([x, y, first], i) => (
          <circle key={`${x}-${y}`} className={`winter-bauble winter-light-${LIGHTS[(first - 1 + turns[i]!) % LIGHTS.length]}`} cx={x} cy={y} r="3" />
        ))}
        <path className="winter-tree-star winter-light-2" d="M206 26l3.4 7.6 8.2.8-6.2 5.5 1.8 8.1-7.2-4.2-7.2 4.2 1.8-8.1-6.2-5.5 8.2-.8z" />
      </g>
      <g className={shaken ? 'winter-shaken' : undefined} data-testid="winter-dome">
        {FLAKES.map((f, i) => (
          <circle key={i} className="winter-flake" cx={f.x} cy={f.y} r="1.6" style={{ animationDelay: `${f.delay}s` }} />
        ))}
        <path className="winter-dome" d={DOME} />
        <path className="winter-glint" d="M144 92Q154 66 176 54" />
      </g>
      {GIFTS.map((g, i) => !opened.includes(i) && <Gift key={g.x} {...g} />)}
      <g className={launched ? 'winter-launched' : undefined} data-testid="winter-rocket">
        <path className="winter-flame winter-light-2" d="M54 147H70L62 172z" />
        <path className="winter-rocket" d="M52 146V112L62 96 72 112V146zM52 134 42 148V130zM72 134 82 148V130z" />
        <path className="winter-white" d="M62 96 70 109Q66 107 62 110 57 107 54 109z" />
        <circle className="winter-light-2" cx="62" cy="119" r="4" />
      </g>
      <g className="winter-hits">
        <circle data-testid="hit-moon" cx="340" cy="40" r="22" onClick={callSleigh} />
        <rect data-testid="hit-rocket" x="38" y="92" width="48" height="58" onClick={finding('rocket', launch)} />
        <path data-testid="hit-dome" d={`${DOME}z`} onClick={finding('dome', shake)} />
        {GIFTS.map((g, i) => !opened.includes(i) && <rect key={g.x} data-testid="hit-gift" x={g.x - 1} y={g.y - 8} width={g.width + 2} height={g.height + 10} onClick={unwrap(i)} />)}
        {BAUBLES.map(([x, y], i) => (
          <circle key={`${x}-${y}`} data-testid="hit-bauble" cx={x} cy={y} r="7.5" onClick={finding('tree', () => setTurns((all) => all.map((n, at) => (at === i ? n + 1 : n))))} />
        ))}
        <circle data-testid="hit-star" cx="206" cy="38" r="14" onClick={finding('tree', light)} />
      </g>
    </>
  );
}

function Burst({ x, y, radius, light, delay, once = false, onEnd }: Firework & { once?: boolean; onEnd?: () => void }) {
  return (
    <g className={`winter-firework winter-light-${light}${once ? ' once' : ''}`} style={{ animationDelay: `${delay}s` }} data-testid={once ? 'own-firework' : undefined} onAnimationEnd={onEnd}>
      {Array.from({ length: RAYS }, (_, i) => {
        const angle = (i * 2 * Math.PI) / RAYS;
        const at = (share: number) => [(x + Math.cos(angle) * radius * share).toFixed(1), (y + Math.sin(angle) * radius * share).toFixed(1)] as const;
        const [cx, cy] = at(1);
        return (
          <g key={i}>
            <path d={`M${at(0.35).join(' ')}L${at(0.85).join(' ')}`} />
            <circle cx={cx} cy={cy} r="1.8" />
          </g>
        );
      })}
    </g>
  );
}

/** Feuerwerk; `rockets` sind die eigenen Raketen des Spielers */
function FireworksScene({ rockets, onBurnt }: { rockets: readonly OwnRocket[]; onBurnt: (id: number) => void }) {
  return (
    <>
      {FIREWORKS.map((f) => (
        <Burst key={f.x} {...f} />
      ))}
      {rockets.map(({ id, ...f }) => (
        <g key={id}>
          <path className="winter-trail" pathLength="1" d={`M${f.x} 150V${f.y}`} style={{ animationDelay: `${f.delay - RISE_SECONDS}s` }} />
          <Burst {...f} once onEnd={() => onBurnt(id)} />
        </g>
      ))}
      <ellipse className="winter-white" cx="205" cy="330" rx="560" ry="190" />
    </>
  );
}

type OwnRocket = Firework & { id: number };

/** Eigene Raketen: Jeder Klick in den Himmel startet eine, jede zehnte das Finale */
function useRockets() {
  const { m } = useI18n();
  const [state, setState] = useState<{ fired: number; nextId: number; rockets: readonly OwnRocket[] }>({ fired: 0, nextId: 0, rockets: [] });
  const fire = (event: MouseEvent<SVGSVGElement>) => {
    const matrix = event.currentTarget.getScreenCTM();
    if (!matrix) return;
    const at = new DOMPoint(event.clientX, event.clientY).matrixTransform(matrix.inverse());
    discover('fireworks');
    const fired = state.fired + 1;
    const light = LIGHTS[fired % LIGHTS.length]!;
    const added: Firework[] = [{ x: Math.round(at.x), y: Math.round(Math.max(SKY.top, Math.min(SKY.bottom, at.y))), radius: 34, light, delay: RISE_SECONDS }];
    if (fired % FINALE_ROCKETS === 0) {
      added.push(...FIREWORKS.map((f, i) => ({ ...f, x: SCENE.width - f.x, delay: RISE_SECONDS + (i + 1) * 0.35 })));
      showEgg({ kind: 'line', text: m.eggs.finale });
    }
    const rockets = [...state.rockets, ...added.map((f, i) => ({ ...f, id: state.nextId + i }))].slice(-MAX_ROCKETS);
    setState({ fired, nextId: state.nextId + added.length, rockets });
  };
  const burnt = (id: number) => setState((s) => ({ ...s, rockets: s.rockets.filter((r) => r.id !== id) }));
  return { rockets: state.rockets, fire, burnt };
}

/** Grußkarte in der Kommandozentrale (Phase 162) zu Weihnachten und zum Jahreswechsel, bis der Spieler sie schließt. */
export function HolidayGreeting({ name }: { name: string }) {
  const { greeting } = useWinter();
  return greeting && <GreetingCard key={greeting} greeting={greeting} name={name} />;
}

function GreetingCard({ greeting, name }: { greeting: Greeting; name: string }) {
  const { m } = useI18n();
  const t = m.winter;
  const { rockets, fire, burnt } = useRockets();
  const newYear = greeting === 'newYear';
  const [dismissed, setDismissed] = useState(() => isGreetingDismissed(browserStorage(), greeting, new Date()));
  if (dismissed) return null;
  const dismiss = () => {
    dismissGreeting(browserStorage(), greeting, new Date());
    setDismissed(true);
  };
  return (
    <section className="holiday-greeting" aria-labelledby="holiday-greeting-title" data-testid="holiday-greeting">
      <div className="holiday-greeting-text">
        <h2 id="holiday-greeting-title">{t.greetings[greeting].title(name)}</h2>
        <p>{t.greetings[greeting].text}</p>
        <button type="button" onClick={dismiss}>
          {t.dismiss}
        </button>
      </div>
      <svg viewBox={`0 0 ${SCENE.width} ${SCENE.height}`} preserveAspectRatio="xMidYMax meet" aria-hidden="true" className={newYear ? 'winter-sky' : undefined} onClick={newYear ? fire : undefined}>
        {STARS.map((star, i) => (
          <circle key={i} className="winter-star" cx={star.x.toFixed(1)} cy={star.y.toFixed(1)} r={star.r.toFixed(2)} opacity={star.o.toFixed(2)} />
        ))}
        {newYear ? <FireworksScene rockets={rockets} onBurnt={burnt} /> : <ChristmasScene />}
      </svg>
    </section>
  );
}
