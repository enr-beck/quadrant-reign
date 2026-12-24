import { useId, type ReactNode } from 'react';
import type { Emblem as EmblemData } from '@quadrant-reign/game-core';

/**
 * Imperiums-Wappen (Phase 67): zeichnet ein Wappen aus den Indizes des Kerns.
 * Die Palette sind Spielerdaten (jedes Imperium hat seine Farben), keine Theme-Farben; der Rand nimmt die Themefarbe.
 * Eigene Formen und Symbole im 64er-Raster, keine Nachbildung realer Flaggen oder Wappen.
 */
export const EMBLEM_PALETTE: readonly string[] = [
  '#c62828', // Rot
  '#ef6c00', // Orange
  '#f9c80e', // Gold
  '#7cb342', // Hellgrün
  '#1b7a3e', // Dunkelgrün
  '#26a69a', // Türkis
  '#4fc3f7', // Himmelblau
  '#1e3a8a', // Marineblau
  '#7e57c2', // Violett
  '#d81b60', // Magenta
  '#f2f2f2', // Weiß
  '#1a1a1a', // Schwarz
  // 0.99.0: vier weitere Farben, hinten angehängt (gespeicherte Wappen verweisen auf die Indizes)
  '#f48fb1', // Rosa
  '#7b1e3a', // Bordeaux
  '#6d4c2f', // Braun
  '#b39ddb', // Lavendel
];

/**
 * Reihenfolge der Farbfelder im Editor (0.99.0): als Farbkreis, ähnliche Töne nebeneinander, Weiß und Schwarz am Ende.
 * Nur Darstellung; die Indizes der Palette bleiben unverändert.
 */
export const EMBLEM_SWATCH_ORDER: readonly number[] = [12, 9, 13, 0, 1, 14, 2, 3, 4, 5, 6, 7, 8, 15, 10, 11];

/** Umrisse der Grundformen (auch Ausschnitt für Muster). */
export const EMBLEM_SHAPES: readonly string[] = [
  'M8 5h48v27c0 14-11 23-24 28C19 55 8 46 8 32z', // Schild
  'M32 4a28 28 0 1 0 0 56a28 28 0 1 0 0-56z', // Kreis
  'M32 4 56 18v28L32 60 8 46V18z', // Sechseck
  'M32 3 61 32 32 61 3 32z', // Raute
  'M10 4h44v55L32 49 10 59z', // Banner
];

/** Muster in der Musterfarbe; Index 0 = einfarbig. */
const PATTERNS: readonly ((color: string) => ReactNode)[] = [
  () => null,
  (c) => <rect x="0" y="32" width="64" height="32" fill={c} />, // waagerecht geteilt
  (c) => <rect x="32" y="0" width="32" height="64" fill={c} />, // senkrecht geteilt
  (c) => <path d="M64 0V64H0z" fill={c} />, // schräg geteilt
  (c) => <path d="M27 0h10v27h27v10H37v27H27V37H0V27h27z" fill={c} />, // Kreuz
  (c) => <path d="M0 46 32 26 64 46V58L32 38 0 58z" fill={c} />, // Sparren
  (c) => <circle cx="32" cy="32" r="19" fill="none" stroke={c} strokeWidth="6" />, // Ring
];

function starPoints(cx: number, cy: number, outer: number, inner: number, spikes: number): string {
  const points: string[] = [];
  for (let i = 0; i < spikes * 2; i++) {
    const r = i % 2 === 0 ? outer : inner;
    const a = (Math.PI * i) / spikes - Math.PI / 2;
    points.push(`${(cx + r * Math.cos(a)).toFixed(1)},${(cy + r * Math.sin(a)).toFixed(1)}`);
  }
  return points.join(' ');
}
const STAR = starPoints(32, 33, 13, 5.5, 5);

/** Symbole in der Symbolfarbe. */
const SYMBOLS: readonly ((color: string) => ReactNode)[] = [
  (c) => <circle cx="32" cy="32" r="10" fill={c} />, // Planet
  (c) => <polygon points={STAR} fill={c} />, // Stern
  (c) => <path d="M37 21a7 7 0 1 1 0 14a7 7 0 1 1 0-14zM31 31 17 47l17-11z" fill={c} />, // Komet
  (c) => ( // Ringplanet
    <g fill="none" stroke={c}>
      <circle cx="32" cy="32" r="8" fill={c} stroke="none" />
      <ellipse cx="32" cy="32" rx="16" ry="5" strokeWidth="2.5" transform="rotate(-20 32 32)" />
    </g>
  ),
  (c) => <path d="M32 40 18 24c-3 6-2 12 3 16-4 0-6-1-8-3 2 7 9 10 19 8zM32 40 46 24c3 6 2 12-3 16 4 0 6-1 8-3-2 7-9 10-19 8z" fill={c} />, // Flügel
  (c) => <path d="M19 42V25l7 8 6-11 6 11 7-8v17z" fill={c} />, // Krone
  (c) => ( // Auge
    <g fill={c}>
      <path d="M16 32c4-7 10-10 16-10s12 3 16 10c-4 7-10 10-16 10s-12-3-16-10zm16-6a6 6 0 1 0 0 12a6 6 0 1 0 0-12z" fillRule="evenodd" />
      <circle cx="32" cy="32" r="3" />
    </g>
  ),
  (c) => ( // Klaue
    <g fill="none" stroke={c} strokeWidth="3.5" strokeLinecap="round">
      <path d="M22 20c4 7 4 16-2 24" />
      <path d="M32 18c4 8 4 18-2 27" />
      <path d="M42 20c4 7 4 16-2 24" />
    </g>
  ),
  (c) => ( // Zahnrad
    <g stroke={c}>
      <circle cx="32" cy="32" r="11" fill="none" strokeWidth="6" strokeDasharray="4.3 4.3" />
      <circle cx="32" cy="32" r="8" fill="none" strokeWidth="4" />
    </g>
  ),
  (c) => <path d="M36 16 23 35h8l-4 14 14-20h-8z" fill={c} />, // Blitz
  // Mond: Sichel aus Außenbogen (r 13) und Innenbogen (r 12 > halbe Sehne, sonst skaliert SVG ihn zum selben Halbkreis)
  (c) => <path d="M38 20.5A13 13 0 1 0 38 43.5A12 12 0 0 1 38 20.5z" fill={c} />,
  (c) => <path d="M23 27l8-8 10 3 4 9-5 11-11 2-8-8zm8 2a2 2 0 1 0 0 .1zm6 7a2.5 2.5 0 1 0 0 .1z" fill={c} fillRule="evenodd" />, // Asteroid
];

const color = (index: number): string => EMBLEM_PALETTE[index] ?? EMBLEM_PALETTE[0]!;

/** Die Farben eines Wappens: Feld, Muster, Symbol */
export const emblemColors = (emblem: EmblemData): string[] => emblem.colors.map(color);

/** Wappen als SVG; bei 16 px und kleiner ohne Muster (nur Form und Symbol). */
export function Emblem({ emblem, size = 24, label }: { emblem: EmblemData; size?: number; label?: string }) {
  const clipId = useId();
  const shape = EMBLEM_SHAPES[emblem.shape] ?? EMBLEM_SHAPES[0]!;
  const [field, pattern, symbol] = emblem.colors;
  const showPattern = size > 16;
  return (
    <svg
      className="emblem"
      width={size}
      height={size}
      viewBox="0 0 64 64"
      role={label ? 'img' : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
    >
      <defs>
        <clipPath id={clipId}>
          <path d={shape} />
        </clipPath>
      </defs>
      <g clipPath={`url(#${clipId})`}>
        <path d={shape} fill={color(field)} />
        {showPattern && PATTERNS[emblem.pattern]?.(color(pattern))}
      </g>
      {SYMBOLS[emblem.symbol]?.(color(symbol))}
      <path className="emblem-outline" d={shape} />
    </svg>
  );
}
