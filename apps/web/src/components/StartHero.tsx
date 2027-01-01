import { useId } from 'react';

/** Breite der Szene: bis zu dieser Fensterbreite wird nichts vergrößert, schmalere Fenster zeigen die Mitte */
const WIDTH = 2560;

/** Feste Sternpositionen (einfacher LCG, immer gleich): stabile Screenshots, kein Zufall bei jedem Rendern. */
const STARS = (() => {
  let s = 7;
  const next = () => (s = (s * 1103515245 + 12345) % 2147483648) / 2147483648;
  return Array.from({ length: 200 }, () => ({ x: next() * WIDTH, y: next() * 330, r: 0.7 + next() * 1.6, o: 0.4 + next() * 0.6 })).filter(
    // Hinter Schriftzug und Knöpfen bleibt der Himmel leer
    (star) => Math.abs(star.x - WIDTH / 2) > 270 || star.y < 110,
  );
})();

/** Kampfschiffe (Spitze bei 0/0, fliegen nach rechts): Ort und Größe */
const SHIPS = [
  { x: 950, y: 250, scale: 1.5 },
  { x: 860, y: 205, scale: 1 },
  { x: 865, y: 300, scale: 1 },
  { x: 780, y: 255, scale: 0.8 },
];

/** Ring in zwei Hälften: hintere vor dem Planeten zeichnen, vordere danach (Planet liegt im Ring) */
const ring = (front: boolean) => `M-195 0A195 35 0 0 ${front ? 0 : 1} 195 0`;

/**
 * Startszene (0.74.4, seit Phase 176 über die ganze Fensterbreite): heller Himmel mit Planet, Mond und Flotte, unten
 * vom Horizont begrenzt. Darunter scheint der Seitenhintergrund durch. Wo Planet, Mond und Flotte stehen, legt styles.css
 * je Fensterbreite fest, damit sie dem Schriftzug ausweichen. Eigene Grafik; alle Farben kommen über CSS-Klassen aus den
 * Theme-Variablen. Ohne Text, für Screenreader verborgen.
 */
export function StartHero() {
  const sky = useId();
  const shade = useId();
  return (
    <svg className="start-hero" viewBox={`0 0 ${WIDTH} 430`} preserveAspectRatio="xMidYMax slice" aria-hidden="true" focusable="false" data-testid="start-hero">
      <defs>
        <linearGradient id={sky} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" className="start-hero-sky-top" />
          <stop offset="1" className="start-hero-sky-bottom" />
        </linearGradient>
        <radialGradient id={shade} cx="32%" cy="28%" r="80%">
          <stop offset="0" className="start-hero-planet-glow" />
          <stop offset="0.4" className="start-hero-planet-light" />
          <stop offset="1" className="start-hero-planet-dark" />
        </radialGradient>
      </defs>
      <path d={`M0 0H${WIDTH}V425Q${WIDTH / 2} 275 0 425Z`} fill={`url(#${sky})`} />
      {STARS.map((star, i) => (
        <circle key={i} className="start-hero-star" cx={star.x.toFixed(1)} cy={star.y.toFixed(1)} r={star.r.toFixed(2)} opacity={star.o.toFixed(2)} />
      ))}
      <circle className="start-hero-moon" r="17" />
      <g className="start-hero-world">
        <path className="start-hero-ring" d={ring(false)} opacity="0.55" />
        <circle r="108" fill={`url(#${shade})`} />
        <path className="start-hero-ring" d={ring(true)} />
      </g>
      <g className="start-hero-fleet">
        {SHIPS.map((ship) => (
          <g key={`${ship.x}-${ship.y}`} transform={`translate(${ship.x} ${ship.y}) scale(${ship.scale})`}>
            <path className="start-hero-trail" d="M-62 0H-36" />
            <path className="start-hero-ship" d="M0 0L-26-10-22-3H-34V3H-22L-26 10Z" />
          </g>
        ))}
      </g>
      <path className="start-hero-horizon" d={`M0 425Q${WIDTH / 2} 275 ${WIDTH} 425`} />
    </svg>
  );
}
