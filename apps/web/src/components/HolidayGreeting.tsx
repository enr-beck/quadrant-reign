import { useState } from 'react';
import { browserStorage } from '../game/useGame';
import { dismissGreeting, isGreetingDismissed, type Greeting } from '../game/winter';
import { useI18n } from '../i18n/I18nContext';
import { useWinter } from '../useWinter';

const SCENE = { width: 400, height: 180 };

/** Feste Sternpositionen (einfacher LCG wie in StartHero): kein Zufall bei jedem Rendern */
const STARS = (() => {
  let s = 11;
  const next = () => (s = (s * 1103515245 + 12345) % 2147483648) / 2147483648;
  return Array.from({ length: 45 }, () => ({ x: next() * SCENE.width, y: next() * 120, r: 0.5 + next(), o: 0.3 + next() * 0.6 }));
})();

/** Farbe 1–4 wie die Lichterkette */
type Light = 1 | 2 | 3 | 4;

const BAUBLES: readonly [number, number, Light][] = [
  [196, 66, 1], [211, 71, 2], [190, 86, 4], [206, 90, 1], [221, 87, 3], [184, 108, 2], [201, 112, 4], [218, 109, 1], [230, 107, 2],
];

/** x, y, Radius, Farbe, Versatz der Animation in Sekunden */
const FIREWORKS: readonly [number, number, number, Light, number][] = [
  [110, 62, 42, 1, 1.6], [215, 48, 36, 2, 0.9], [306, 72, 46, 4, 1.3], [168, 104, 26, 3, 1.9],
];
const RAYS = 14;

function Gift({ x, y, width, height, light }: { x: number; y: number; width: number; height: number; light: Light }) {
  const mid = width / 2;
  return (
    <g transform={`translate(${x} ${y})`}>
      <rect className={`winter-light-${light}`} width={width} height={height} />
      <path className="winter-ribbon" d={`M${mid} 0V${height}M0 ${height * 0.4}H${width}M${mid} 0q-7-8-8-2t8 2q7-8 8-2t-8 2`} />
    </g>
  );
}

function ChristmasScene() {
  return (
    <>
      <path className="winter-white-shade" d="M342 26A15 15 0 1 0 350 50 18 18 0 0 1 342 26z" />
      <ellipse className="winter-white" cx="205" cy="330" rx="560" ry="202" />
      <ellipse className="winter-white-shade" cx="170" cy="345" rx="600" ry="190" opacity="0.55" />
      <path className="winter-tree-dark" d="M200 128h12v12h-12z" />
      <path className="winter-tree" d="M206 40 226 74H217L234 98H224L244 128H168L188 98H178L195 74H186z" />
      <path className="winter-tree-dark" d="M206 40 226 74H217L234 98H224L244 128H214Q222 84 206 40z" />
      <path className="winter-white" d="M206 40 214 54 207 51 199 54zM189 74h10l7 4 7-4h11l-7-10H195zM180 98l10-10q8 7 16 1 9 6 18-1l9 10h-9l-8 4-10-3-10 4-8-5z" opacity="0.9" />
      {BAUBLES.map(([x, y, light]) => (
        <circle key={`${x}-${y}`} className={`winter-light-${light}`} cx={x} cy={y} r="3" />
      ))}
      <path className="winter-light-2" d="M206 26l3.4 7.6 8.2.8-6.2 5.5 1.8 8.1-7.2-4.2-7.2 4.2 1.8-8.1-6.2-5.5 8.2-.8z" />
      <path className="winter-dome" d="M126 134A80 92 0 0 1 286 134" />
      <path className="winter-glint" d="M144 92Q154 66 176 54" />
      <Gift x={150} y={122} width={20} height={16} light={1} />
      <Gift x={243} y={120} width={24} height={18} light={4} />
      <Gift x={232} y={128} width={14} height={11} light={2} />
      <path className="winter-rocket" d="M52 146V112L62 96 72 112V146zM52 134 42 148V130zM72 134 82 148V130z" />
      <path className="winter-white" d="M62 96 70 109Q66 107 62 110 57 107 54 109z" />
      <circle className="winter-light-2" cx="62" cy="119" r="4" />
    </>
  );
}

function FireworksScene() {
  return (
    <>
      {FIREWORKS.map(([x, y, radius, light, delay]) => (
        <g key={x} className={`winter-firework winter-light-${light}`} style={{ animationDelay: `-${delay}s` }}>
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
      ))}
      <ellipse className="winter-white" cx="205" cy="330" rx="560" ry="190" />
    </>
  );
}

/** Grußkarte in der Kommandozentrale (Phase 162) zu Weihnachten und zum Jahreswechsel, bis der Spieler sie schließt. */
export function HolidayGreeting({ name }: { name: string }) {
  const { greeting } = useWinter();
  return greeting && <GreetingCard key={greeting} greeting={greeting} name={name} />;
}

function GreetingCard({ greeting, name }: { greeting: Greeting; name: string }) {
  const { m } = useI18n();
  const t = m.winter;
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
      <svg viewBox={`0 0 ${SCENE.width} ${SCENE.height}`} preserveAspectRatio="xMidYMax meet" aria-hidden="true">
        {STARS.map((star, i) => (
          <circle key={i} className="winter-star" cx={star.x.toFixed(1)} cy={star.y.toFixed(1)} r={star.r.toFixed(2)} opacity={star.o.toFixed(2)} />
        ))}
        {greeting === 'christmas' ? <ChristmasScene /> : <FireworksScene />}
      </svg>
    </section>
  );
}
