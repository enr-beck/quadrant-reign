import { useId, type ReactNode } from 'react';

/** Farben des aufgefächerten Lichts hinter dem Prisma (CSS-Klassen `world-ray-1` bis `world-ray-5`) */
const RAYS = [1, 2, 3, 4, 5] as const;

/** Vega: großer, ruhiger Stern mit weiten Lichthöfen (langsame Welt) */
function VegaArt({ shade }: { shade: string }) {
  return (
    <>
      <circle className="world-halo" cx="112" cy="50" r="62" opacity="0.35" />
      <circle className="world-halo" cx="112" cy="50" r="47" opacity="0.65" />
      <path className="world-halo" d="M112 -8 V108 M54 50 H170" opacity="0.5" />
      <circle cx="112" cy="50" r="31" fill={`url(#${shade})`} />
    </>
  );
}

/** Altair: kleiner, abgeplatteter Stern mit Bewegungsstreifen (schnelle Welt; der echte Altair dreht sich sehr schnell) */
function AltairArt({ shade }: { shade: string }) {
  return (
    <g transform="rotate(-16 118 48)">
      <path className="world-streak" d="M18 34 H88 M2 48 H82 M30 62 H88 M62 22 H100 M66 74 H100" />
      <ellipse cx="120" cy="48" rx="25" ry="19" fill={`url(#${shade})`} />
      <ellipse className="world-halo" cx="120" cy="48" rx="36" ry="9" opacity="0.8" />
    </g>
  );
}

/** Prisma: ein Lichtstrahl wird in Farben zerlegt (Dev-Welt mit wechselnder Tickzeit) */
function PrismaArt({ shade }: { shade: string }) {
  return (
    <>
      <path className="world-beam" d="M8 66 L82 50" />
      {RAYS.map((n, i) => (
        <path key={n} className={`world-ray world-ray-${n}`} d={`M106 ${44 + i * 3} L172 ${28 + i * 15}`} />
      ))}
      <path className="world-prism" d="M95 14 L127 76 H63 Z" fill={`url(#${shade})`} />
    </>
  );
}

const ART: Readonly<Record<string, (props: { shade: string }) => ReactNode>> = { vega: VegaArt, altair: AltairArt, prisma: PrismaArt };

/**
 * Dezentes Motiv am rechten Rand der Weltkarte (0.110.1), nach Welt-ID aus `deploy/worlds.json`; andere Welten bekommen keins.
 * Eigene Grafik, alle Farben über CSS-Klassen aus den Theme-Variablen, für Screenreader verborgen.
 */
export function WorldArt({ world }: { world: string }) {
  const shade = useId();
  const Art = Object.hasOwn(ART, world) ? ART[world] : undefined;
  if (!Art) return null;
  return (
    <svg className="world-art" viewBox="0 0 160 100" preserveAspectRatio="xMaxYMid slice" aria-hidden="true" focusable="false" data-testid="world-art">
      <defs>
        <radialGradient id={shade} cx="40%" cy="35%" r="75%">
          <stop offset="0" className="world-art-light" />
          <stop offset="1" className="world-art-dark" />
        </radialGradient>
      </defs>
      <Art shade={shade} />
    </svg>
  );
}
