import { useId } from 'react';

/** Feste Sternpositionen (einfacher LCG, immer gleich): stabile Screenshots, kein Zufall bei jedem Rendern. */
const STARS = (() => {
  let s = 7;
  const next = () => (s = (s * 1103515245 + 12345) % 2147483648) / 2147483648;
  return Array.from({ length: 70 }, () => ({ x: next() * 640, y: next() * 160, r: 0.5 + next() * 1.1, o: 0.35 + next() * 0.6 }));
})();

/** Kampfschiff-Silhouette, Spitze bei (0, 0), fliegt nach rechts */
const SHIP = 'M0 0 L-26 -8 L-20 -2 L-30 -2 L-30 2 L-20 2 L-26 8 Z';

/**
 * Dekorative Weltraum-Grafik für den Startbildschirm (0.74.4): Sternfeld, Planet mit Ring, Mond, zwei Schiffe.
 * Eigene Grafik; alle Farben kommen über CSS-Klassen aus den Theme-Variablen. Ohne Text, für Screenreader verborgen.
 */
export function StartHero() {
  const shade = useId();
  // Ring: hintere Hälfte vor dem Planeten zeichnen, vordere danach (Planet liegt im Ring)
  const ring = (front: boolean) => `M442 96 A78 14 0 0 ${front ? 0 : 1} 598 96`;
  return (
    <svg className="start-hero" viewBox="0 0 640 160" aria-hidden="true" focusable="false" data-testid="start-hero">
      <defs>
        <radialGradient id={shade} cx="35%" cy="30%" r="75%">
          <stop offset="0" className="start-hero-planet-light" />
          <stop offset="1" className="start-hero-planet-dark" />
        </radialGradient>
      </defs>
      {STARS.map((star, i) => (
        <circle key={i} className="start-hero-star" cx={star.x.toFixed(1)} cy={star.y.toFixed(1)} r={star.r.toFixed(2)} opacity={star.o.toFixed(2)} />
      ))}
      <circle className="start-hero-moon" cx="420" cy="34" r="7" />
      <g transform="rotate(-12 520 96)">
        <path className="start-hero-ring" d={ring(false)} />
        <circle className="start-hero-planet" cx="520" cy="96" r="46" fill={`url(#${shade})`} />
        <path className="start-hero-ring" d={ring(true)} />
      </g>
      <g transform="translate(250 70)">
        <line className="start-hero-trail" x1="-110" y1="0" x2="-34" y2="0" />
        <path className="start-hero-ship" d={SHIP} />
      </g>
      <g transform="translate(196 112) scale(0.65)">
        <line className="start-hero-trail" x1="-110" y1="0" x2="-34" y2="0" />
        <path className="start-hero-ship" d={SHIP} />
      </g>
    </svg>
  );
}
