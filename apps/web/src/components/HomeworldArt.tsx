import type { ReactNode } from 'react';
import type { RaceId } from '@quadrant-reign/game-core';

/**
 * Heimatwelt je Rasse (0.90.6) als Hintergrund der Flottenszene (RaceFleet, Raster 240 × 72): Planet am linken Rand
 * (Mitte 6/40, Radius 40, nur der rechte Teil sichtbar), davor startet die Flotte nach rechts. Motive passend zu den Emblemen.
 * Farben über CSS-Klassen `hw-*` (Rassenfarbe `--race-color`, Glut `--warn`/`--bad`, Nachtseite `--bg`). Rein dekorativ.
 */
const PLANET = <circle className="hw-planet" cx="6" cy="40" r="40" />;
/** beleuchteter Rand rechts */
const RIM = <path className="hw-rim" d="M6 0A40 40 0 0 1 6 80" />;

const WORLDS: Record<RaceId, ReactNode> = {
  // blau-grüne Welt mit Kontinenten, Stadtlichtern und Werftring
  terran: (
    <>
      <ellipse className="hw-line hw-back" cx="8" cy="40" rx="54" ry="9" transform="rotate(-14 8 40)" />
      {PLANET}
      <path className="hw-surface" d="M12 14Q22 9 30 16T32 28Q22 32 14 25zM18 44Q30 41 36 50T30 62Q20 61 16 53zM0 30Q8 29 10 36T2 42z" />
      <circle className="hw-light" cx="24" cy="20" r="0.9" />
      <circle className="hw-light" cx="28" cy="52" r="0.9" />
      <circle className="hw-light" cx="20" cy="49" r="0.9" />
      {RIM}
      <path className="hw-line" d="M-44.4 53.1A54 9-14 0 0 60.4 26.9" />
    </>
  ),
  // Vulkanwelt mit glühenden Rissen und Rauchfahne
  drakonid: (
    <>
      {PLANET}
      <path className="hw-crack" d="M8 4 15 15 11 24 22 34 16 46 26 58 20 72M15 15 26 12M22 34 34 32M16 46 4 52M26 58 38 60" />
      <circle className="hw-lava" cx="34" cy="31" r="2" />
      <path className="hw-smoke" d="M34 29Q38 20 46 18Q52 16 56 10" />
      {RIM}
      <circle className="hw-planet" cx="62" cy="62" r="4" />
    </>
  ),
  // Nachtseite mit Lichterketten der Städte, schmale Sichel, Mond
  nyxari: (
    <>
      {PLANET}
      <path className="hw-night" d="M6 0A40 40 0 0 0 6 80A30 40 0 0 0 6 0z" />
      <path className="hw-dots" d="M4 18 10 22 16 21 20 27M2 40 8 37 14 42 20 40 26 44M6 58 12 56 18 60" />
      {RIM}
      <path className="hw-body" d="M50 2A5 5 0 1 0 50 12A6 6 0 0 1 50 2z" />
    </>
  ),
  // Planet im Gitternetz, Knoten leuchten, Module im Orbit
  collective: (
    <>
      {PLANET}
      <path className="hw-line" d="M6 0A14 40 0 0 1 6 80M6 0A28 40 0 0 1 6 80M-28.6 20H40.6M-34 40H46M-28.6 60H40.6" />
      <circle className="hw-node" cx="20" cy="20" r="1.4" />
      <circle className="hw-node" cx="34" cy="20" r="1.4" />
      <circle className="hw-node" cx="20" cy="40" r="1.4" />
      <circle className="hw-node" cx="34" cy="40" r="1.4" />
      <circle className="hw-node" cx="20" cy="60" r="1.4" />
      <circle className="hw-node" cx="34" cy="60" r="1.4" />
      {RIM}
      <path className="hw-body" d="M52 8H57V13H52zM54 64H58V68H54z" />
    </>
  ),
  // Felswelt mit Abbaugräben, Kratern und Gesteinsbrocken
  korund: (
    <>
      {PLANET}
      <path className="hw-line" d="M4 14Q20 18 34 14M0 24Q20 30 40 24M4 50Q22 56 42 50" />
      <circle className="hw-crater" cx="18" cy="38" r="5" />
      <circle className="hw-crater" cx="32" cy="62" r="3" />
      <circle className="hw-crater" cx="10" cy="64" r="2.5" />
      {RIM}
      <path className="hw-body" d="M54 10 59 8 62 12 59 16 54 15zM58 58 63 56 66 61 62 65 57 63z" />
    </>
  ),
  // Welt mit Lichtringen und leuchtenden Observatorien
  lumen: (
    <>
      <ellipse className="hw-glowline hw-back" cx="6" cy="40" rx="52" ry="7" transform="rotate(12 6 40)" />
      {PLANET}
      <circle className="hw-halo" cx="6" cy="40" r="30" />
      <circle className="hw-node" cx="22" cy="22" r="1.6" />
      <circle className="hw-node" cx="34" cy="44" r="1.6" />
      <circle className="hw-node" cx="16" cy="58" r="1.6" />
      <path className="hw-line" d="M22 22 34 44 16 58" />
      {RIM}
      <path className="hw-glowline" d="M-44.9 29.2A52 7 12 0 0 56.9 50.8" />
    </>
  ),
  // Gasriese mit Wolkenbändern und Sturmauge
  sylph: (
    <>
      {PLANET}
      <path className="hw-band" d="M-24 14Q10 10 34 16M-32 28Q10 22 44 30M-34 46Q10 52 46 44M-28 62Q10 68 40 60" />
      <ellipse className="hw-surface" cx="28" cy="38" rx="7" ry="4" />
      <ellipse className="hw-line" cx="28" cy="38" rx="3.5" ry="2" />
      {RIM}
    </>
  ),
  // Wabenplanet mit Schwarm im Orbit
  chitari: (
    <>
      {PLANET}
      <path className="hw-line" d="M14 14 20 10 26 14V21L20 25 14 21zM26 21 32 17 38 21V28L32 32 26 28zM14 28 20 25 26 28V35L20 39 14 35zM26 42 32 39 38 42V49L32 53 26 49zM14 49 20 46 26 49V56L20 60 14 56z" />
      <circle className="hw-node" cx="32" cy="24" r="1.2" />
      <circle className="hw-node" cx="20" cy="53" r="1.2" />
      {RIM}
      <path className="hw-dots" d="M44 10 47 12M50 8 52 11M46 16 49 17M52 15 54 17M46 64 49 62M52 66 55 64M50 58 53 59" />
    </>
  ),
  // Lavawelt dicht an einer roten Sonne
  pyrarch: (
    <>
      <circle className="hw-sun" cx="52" cy="-4" r="13" />
      <path className="hw-flare" d="M40 4Q36 8 38 12M48 10Q47 14 50 16M60 8Q62 12 66 12" />
      {PLANET}
      <path className="hw-lava" d="M14 8Q24 14 22 24T30 40Q38 48 34 60L30 60Q32 48 26 42T18 24Q20 16 12 10zM0 44Q8 48 14 60L10 62Q6 50 -2 46z" />
      {RIM}
    </>
  ),
  // Welt in einer Sonnenfinsternis: dunkle Scheibe mit Korona
  umbrite: (
    <>
      <circle className="hw-corona" cx="6" cy="40" r="45" />
      <path className="hw-ray" d="M48 18 58 12M50 40H62M48 62 58 68M38 6 44 -2M38 74 44 82" />
      <circle className="hw-eclipse" cx="6" cy="40" r="40" />
      <path className="hw-corona-rim" d="M6 0A40 40 0 0 1 6 80" />
    </>
  ),
};

/** Heimatwelt einer Rasse als Gruppe für die Flottenszene. */
export function Homeworld({ race }: { race: RaceId }) {
  return (
    <g className="homeworld" data-testid="homeworld" data-race={race}>
      {WORLDS[race]}
    </g>
  );
}
