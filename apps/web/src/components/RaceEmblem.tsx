import type { ReactNode } from 'react';
import type { RaceId } from '@quadrant-reign/game-core';
import { useI18n } from '../i18n/I18nContext';

/**
 * Emblem je Rasse (0.90.5): kleines Symbol im Raster −24…24, in der Rassenfarbe (`--race-color` über die Klasse `race-<id>`).
 * Formensprache wie die Schiffsrümpfe in ShipArt. Anders als die Zusatzgrafiken immer sichtbar, weil es klein ist und die Rasse
 * auf einen Blick erkennbar macht; der Name steht daneben, daher dekorativ (aria-hidden), außer es wird ein `title` gewünscht.
 * Klassen: `re-body` Fläche mit Umriss, `re-detail` Linie, `re-glow` volle Fläche, `re-shade` dunkle Scheibe.
 */
/** Ab dieser Größe und darunter kräftigere Linien, damit das Emblem in Tabellen lesbar bleibt (reine Darstellung). */
const SMALL_EMBLEM_PX = 24;

const EMBLEMS: Record<RaceId, ReactNode> = {
  // Schild mit doppeltem Winkel und Stern
  terran: (
    <>
      <path className="re-body" d="M0-20 16-14V2Q16 14 0 21-16 14-16 2V-14z" />
      <path className="re-detail" d="M-9 0 0 8 9 0M-9 6 0 14 9 6" />
      <path className="re-glow" d="M0-15 1.8-10.5 6.5-10.3 2.8-7.4 4.1-2.9 0-5.5-4.1-2.9-2.8-7.4-6.5-10.3-1.8-10.5z" />
    </>
  ),
  // drei Krallenspuren im Ring
  drakonid: (
    <>
      <circle className="re-detail" cx="0" cy="0" r="21" />
      <path className="re-body" d="M-13-17Q-3-2-11 17Q-7-1-13-17zM-2-19Q8-2 0 19Q4-1-2-19zM9-17Q19-2 11 17Q15-1 9-17z" />
    </>
  ),
  // Mondsichel mit Dolch
  nyxari: (
    <>
      <path className="re-body" d="M6-17A18 18 0 1 0 6 17A20 20 0 0 1 6-17z" />
      <path className="re-glow" d="M8-15 10.5 3 8 6 5.5 3z" />
      <path className="re-detail" d="M3.5 6H12.5M8 6V13" />
      <circle className="re-glow" cx="8" cy="15.5" r="1.6" />
    </>
  ),
  // Würfel aus 3 × 3 Modulen
  collective: (
    <>
      <path className="re-body" d="M0-18 16-9 0 0-16-9zM-16-9 0 0V18L-16 9zM16-9V9L0 18V0z" />
      <path
        className="re-detail"
        d="M-5.3-15 10.7-6M-10.7-12 5.3-3M5.3-15-10.7-6M10.7-12-5.3-3M-5.3-3V15M-10.7-6V12M-16-3 0 6M-16 3 0 12M5.3-3V15M10.7-6V12M16-3 0 6M16 3 0 12"
      />
      <circle className="re-glow" cx="0" cy="-9" r="2" />
    </>
  ),
  // Kristall auf genieteter Panzerplatte
  korund: (
    <>
      <path className="re-body" d="M-21-2H21V12L15 18H-15L-21 12z" />
      <circle className="re-glow" cx="-16" cy="8" r="1.4" />
      <circle className="re-glow" cx="16" cy="8" r="1.4" />
      <path className="re-body" d="M0-21 9-14V8L0 15-9 8V-14z" />
      <path className="re-detail" d="M-9-14 0-8 9-14M0-8V15" />
    </>
  ),
  // Kristall mit Strahlenkranz
  lumen: (
    <>
      <path className="re-detail" d="M0-14V-21M0 14V21M-14 0H-21M14 0H21M-10-10-15-15M10-10 15-15M-10 10-15 15M10 10 15 15" />
      <circle className="re-detail" cx="0" cy="0" r="11" />
      <path className="re-body" d="M0-15 7 0 0 15-7 0z" />
      <circle className="re-glow" cx="0" cy="0" r="3" />
    </>
  ),
  // Feder im Wind
  sylph: (
    <>
      <path className="re-body" d="M15-20Q-11-15-12 15Q10 9 15-20z" />
      <path className="re-detail" d="M-16 20 13-17M-5 6-10 1M-1 0-5-6M4-7 1-12M-4 9 3 8M0 3 7 2M4-4 10-5M-21-2Q-17-8-10-8M-21 6Q-18 2-14 2" />
    </>
  ),
  // Wabe mit Fühlern und Mandibeln
  chitari: (
    <>
      <path className="re-detail" d="M-4-12Q-8-20-15-20M4-12Q8-20 15-20" />
      <path className="re-body" d="M0-12 10.4-6V6L0 12-10.4 6V-6z" />
      <path className="re-detail" d="M0-6 5.2-3V3L0 6-5.2 3V-3z" />
      <path className="re-body" d="M-6 9Q-15 16-5 22Q-9 16-2 12zM6 9Q15 16 5 22Q9 16 2 12z" />
    </>
  ),
  // Flammenkrone
  pyrarch: (
    <>
      <path className="re-body" d="M-11-12Q-4-2-6 10H-15Q-18-2-11-12zM11-12Q4-2 6 10H15Q18-2 11-12z" />
      <path className="re-body" d="M0-21Q10-8 6 10H-6Q-10-8 0-21z" />
      <path className="re-glow" d="M0-7Q4 1 2 9H-2Q-4 1 0-7z" />
      <path className="re-body" d="M-17 10H17V17H-17z" />
    </>
  ),
  // Finsternis mit Korona
  umbrite: (
    <>
      <circle className="re-corona" cx="0" cy="0" r="18" />
      <circle className="re-detail re-dashed" cx="0" cy="0" r="21" />
      <circle className="re-shade" cx="3" cy="-3" r="15" />
      <path className="re-detail" d="M-6 6 3-3 12 6" />
    </>
  ),
};

/** Emblem der Rasse; `title` macht es zu einem beschrifteten Bild (sonst dekorativ neben dem Namen). */
export function RaceEmblem({ race, size = 20, title }: { race: RaceId; size?: number; title?: string }) {
  return (
    <svg
      className={`race-emblem race-${race}${size <= SMALL_EMBLEM_PX ? ' small' : ''}`}
      width={size}
      height={size}
      viewBox="-24 -24 48 48"
      data-testid="race-emblem"
      data-race={race}
      {...(title ? { role: 'img', 'aria-label': title } : { 'aria-hidden': true })}
    >
      {title && <title>{title}</title>}
      {EMBLEMS[race]}
    </svg>
  );
}

/** Rassenname in der Rassenfarbe mit Emblem davor (Tabellen wie Rangliste und Galaxie). */
export function RaceLabel({ race }: { race: RaceId }) {
  const { m } = useI18n();
  return (
    <span className={`race-name race-label race-${race}`}>
      <RaceEmblem race={race} />
      {m.races[race].name}
    </span>
  );
}
