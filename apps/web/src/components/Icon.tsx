import type { ReactNode } from 'react';
import { useI18n } from '../i18n/I18nContext';
import { Num } from './ui';

/**
 * Eigene Strich-Icons (0.63.3, Backlog „Icons statt Textwüste“, Prio 1): 24er-Raster, Strichfarbe `currentColor`,
 * damit sie in jedem Theme die Textfarbe übernehmen. Keine Texte hier: Namen kommen aus de.ts/en.ts.
 */
const PATHS = {
  credits: ['M5 6.5c0-1.4 3.1-2.5 7-2.5s7 1.1 7 2.5S15.9 9 12 9 5 7.9 5 6.5z', 'M5 6.5v5.5c0 1.4 3.1 2.5 7 2.5s7-1.1 7-2.5V6.5', 'M5 12v5.5C5 18.9 8.1 20 12 20s7-1.1 7-2.5V12'],
  titanium: ['M2.5 18 6.5 8h11l4 10z', 'M6.5 8 9 13h6l2.5-5', 'M9 13 7.5 18', 'M15 13l1.5 5'],
  tick: ['M12 3a9 9 0 1 0 0 18a9 9 0 1 0 0-18', 'M12 7v5l3.5 2'],
  quadrants: ['M4 4h16v16H4z', 'M12 4v16', 'M4 12h16'],
  capacity: ['M12 3 20.5 7.5v9L12 21l-8.5-4.5v-9z', 'M3.5 7.5 12 12l8.5-4.5', 'M12 12v9'],
  protection: ['M12 3 20 6v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z', 'M8.5 12l2.5 2.5 4.5-4.5'],
  attack: ['M3.5 3.5h3.5l10 10-3.5 3.5-10-10z', 'M12 20l8-8', 'M17.5 17.5l3 3'],
  defense: ['M12 3 20 6v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z'],
  spyAttack: ['M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z', 'M12 9a3 3 0 1 0 0 6a3 3 0 1 0 0-6'],
  spyDefense: ['M4 4l16 16', 'M9.9 5.8A9.6 9.6 0 0 1 12 5.5c6 0 9.5 6.5 9.5 6.5a17 17 0 0 1-2.6 3.4', 'M6.4 7.3C3.9 9 2.5 12 2.5 12S6 18.5 12 18.5c1.6 0 3-.4 4.2-1.1'],
  buildTime: ['M7 3h10v3.5L12 12l5 5.5V21H7v-3.5l5-5.5-5-5.5z'],
  empire: ['M12 6a6 6 0 1 0 0 12a6 6 0 1 0 0-12', 'M17.3 8.5c2.6-.9 4.3-.9 4.6 0 .5 1.6-4.1 4.8-10.3 7.1S1.6 18.8 1.1 17.2c-.3-.9 1-2.2 3.4-3.5'],
  military: ['M12 4a8 8 0 1 0 0 16a8 8 0 1 0 0-16', 'M12 1.5V7', 'M12 17v5.5', 'M1.5 12H7', 'M17 12h5.5'],
  trade: ['M4 8h15', 'M15.5 4.5 19 8l-3.5 3.5', 'M20 16H5', 'M8.5 12.5 5 16l3.5 3.5'],
  community: ['M9 5a3.2 3.2 0 1 0 0 6.4a3.2 3.2 0 1 0 0-6.4', 'M2.5 20c0-3.6 2.9-6.3 6.5-6.3s6.5 2.7 6.5 6.3', 'M16.5 6.5a2.6 2.6 0 1 1 0 5.2', 'M17.5 14c2.4.4 4 2.6 4 5.5'],
  info: ['M12 3a9 9 0 1 0 0 18a9 9 0 1 0 0-18', 'M9.4 9.3a2.7 2.7 0 1 1 3.8 2.5c-.7.3-1.2 1-1.2 1.8v.6', 'M12 17.2v.3'],
  feedback: ['M4 4.5h16v11H10l-6 4.5z', 'M8 8.5h8', 'M8 11.5h5'],
  menu: ['M4 6.5h16', 'M4 12h16', 'M4 17.5h16'],
  // Ereignisarten (0.63.4)
  build: ['M13.5 3.5l7 7-2.5 2.5-7-7z', 'M12.3 9.7 4.5 17.5a1.5 1.5 0 0 0 2 2l7.8-7.8'],
  ship: ['M12 2.5c3 2.5 4.5 6 4.5 10v3h-9v-3c0-4 1.5-7.5 4.5-10z', 'M7.5 12.5 4.5 16v3l3-1.5', 'M16.5 12.5l3 3.5v3l-3-1.5', 'M12 8.5a1.5 1.5 0 1 0 0 3a1.5 1.5 0 1 0 0-3', 'M10.5 18.5 12 21.5l1.5-3'],
  research: ['M9 3h6', 'M10 3v6l-5.5 9.5A1.6 1.6 0 0 0 5.9 21h12.2a1.6 1.6 0 0 0 1.4-2.5L14 9V3', 'M7.5 15h9'],
  mission: ['M5 21V3.5', 'M5 4h12l-2.5 4 2.5 4H5'],
  admin: ['M15 3.5a4.5 4.5 0 0 0-4.2 6.1L3.9 16.5a2.1 2.1 0 0 0 3 3l6.9-6.9A4.5 4.5 0 0 0 19.9 8L17 10.9l-2.8-.9-.9-2.8z'],
  success: ['M5 12.5l4.5 4.5L19 7.5'],
  failure: ['M6.5 6.5l11 11', 'M17.5 6.5l-11 11'],
} as const satisfies Record<string, readonly string[]>;

export type IconName = keyof typeof PATHS;

/**
 * Icon als Inline-SVG. Mit `label` trägt es einen zugänglichen Namen (unsichtbarer Text, bleibt im Textinhalt,
 * z. B. „204 Cr“), ohne ist es reine Verzierung neben sichtbarem Text. `title` zeigt beim Überfahren einen Hinweis.
 */
export function Icon({ name, label, title }: { name: IconName; label?: string; title?: string }) {
  const svg = (
    <svg className="qr-icon" viewBox="0 0 24 24" width="1em" height="1em" aria-hidden="true" focusable="false">
      {PATHS[name].map((d) => (
        <path key={d} d={d} />
      ))}
    </svg>
  );
  if (label === undefined) return title ? <span className="icon-glyph" title={title}>{svg}</span> : svg;
  return (
    <span className="icon-glyph" title={title ?? label}>
      {svg}
      <span className="sr-only">{label}</span>
    </span>
  );
}

/** Icon vor einem sichtbaren Text (Navigation, Kopfzeilen); der Text bleibt der zugängliche Name. */
export function IconText({ name, children, textClass }: { name: IconName; children: ReactNode; textClass?: string }) {
  return (
    <span className="icon-text">
      <Icon name={name} />
      <span className={textClass}>{children}</span>
    </span>
  );
}

/** Menge einer Ressource: Zahl (lange Zahlen abgekürzt, mit `exact` immer ausgeschrieben) und Ressourcen-Icon statt „Cr“/„Ti“. */
export function Amount({ resource, value, exact = false }: { resource: 'credits' | 'titanium'; value: number; exact?: boolean }) {
  const { m, fmt } = useI18n();
  const short = resource === 'credits' ? m.common.creditsShort : m.common.titaniumShort;
  return (
    <span className="amount">
      {exact ? fmt(value) : <Num value={value} />} <Icon name={resource} label={short} title={m.common[resource]} />
    </span>
  );
}
