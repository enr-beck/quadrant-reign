import type { ReactNode } from 'react';
import type { BuildingId } from '@quadrant-reign/game-core';

/**
 * Zusatzgrafiken für Gebäude (0.90.0, Backlog „Oberfläche grafisch aufpeppen“): je Gebäude eine kleine Szene im
 * 96×64-Raster. Eigene Grafiken; alle Farben kommen über CSS-Klassen (`ba-*`) aus den Theme-Variablen.
 * Rein dekorativ (für Screenreader verborgen): Der Gebäudename steht daneben. Abschaltbar in den Einstellungen.
 */

/** Feste Sterne im Hintergrund, in allen Szenen gleich (auch in ShipArt) */
export const STARS: readonly (readonly [number, number])[] = [
  [7, 7], [19, 13], [33, 5], [46, 11], [61, 6], [72, 15], [85, 5], [91, 19], [53, 18], [26, 21],
];

const GROUND = <path className="ba-ground" d="M0 54H96" />;

const SCENES: Record<BuildingId, ReactNode> = {
  // Landefeld mit Kontrollturm und startbereitem Schiff
  spaceport: (
    <>
      {GROUND}
      <path className="ba-body" d="M18 54h60l-6-5H24z" />
      <path className="ba-body" d="M10 54V27h8v27" />
      <path className="ba-body" d="M7 20h14v7H7z" />
      <path className="ba-light" d="M9 22h3v3H9zM13 22h3v3h-3zM17 22h2v3h-2z" />
      <path className="ba-body" d="M54 10c5 5 7 12 7 21v13H47V31c0-9 2-16 7-21z" />
      <path className="ba-body" d="M47 34l-6 8v7h6M61 34l6 8v7h-6" />
      <circle className="ba-light" cx="54" cy="25" r="2.5" />
      <path className="ba-detail" d="M50 44h8" />
      <circle className="ba-light" cx="28" cy="51.5" r="1" />
      <circle className="ba-light" cx="68" cy="51.5" r="1" />
    </>
  ),
  // Berg mit Stollen, Förderturm und beladener Lore
  titaniumMine: (
    <>
      {GROUND}
      <path className="ba-body" d="M2 54l26-32 13 12 15-16 38 36z" />
      <path className="ba-hole" d="M38 54v-7a6 6 0 0 1 12 0v7z" />
      <path className="ba-detail" d="M68 54l6-24 6 24M71 42h6M70 48h8" />
      <circle className="ba-body" cx="74" cy="30" r="3" />
      <path className="ba-glow" d="M13 46l3-4 3 2 3-3 3 2 2 3z" />
      <path className="ba-body" d="M11 46h18l-2 6H13z" />
      <circle className="ba-body" cx="15" cy="53" r="1.8" />
      <circle className="ba-body" cx="25" cy="53" r="1.8" />
    </>
  ),
  // Andockring im Orbit über dem Planeten, ein Schiff liegt an
  dock: (
    <>
      <path className="ba-body" d="M0 64c18-12 78-12 96 0z" />
      <circle className="ba-ring" cx="44" cy="28" r="16" />
      <path className="ba-detail" d="M44 12v32M28 28h32M32.7 16.7l22.6 22.6M55.3 16.7 32.7 39.3" />
      <circle className="ba-body" cx="44" cy="28" r="5" />
      <circle className="ba-light" cx="44" cy="28" r="1.6" />
      <path className="ba-body" d="M60 28h6M66 24h14l6 4-6 4H66z" />
      <circle className="ba-light" cx="44" cy="12" r="1.2" />
      <circle className="ba-light" cx="28" cy="28" r="1.2" />
      <circle className="ba-light" cx="44" cy="44" r="1.2" />
    </>
  ),
  // Radarschüssel auf Gittermast, Funkwellen, kleine Station
  scoutStation: (
    <>
      {GROUND}
      <path className="ba-detail" d="M30 33l-5 21M30 33l5 21M27 44h6" />
      <path className="ba-body" d="M14 16c2 14 12 21 26 18z" />
      <path className="ba-detail" d="M27 25l-6-6" />
      <circle className="ba-light" cx="20.5" cy="18.5" r="1.8" />
      <path className="ba-signal" d="M44 15a6 6 0 0 1 6 6M44 8a13 13 0 0 1 13 13" />
      <path className="ba-body" d="M54 54V38h30v16" />
      <path className="ba-light" d="M58 42h5v4h-5zM66 42h5v4h-5zM74 42h5v4h-5z" />
      <path className="ba-detail" d="M66 54v-5h6v5" />
    </>
  ),
  // Halle mit Sheddach und Baukran
  constructionHall: (
    <>
      {GROUND}
      <path className="ba-body" d="M8 54V34l12-8v8l12-8v8l12-8v8l12-8v28z" />
      <path className="ba-light" d="M14 37h4v3h-4zM26 37h4v3h-4zM38 37h4v3h-4zM50 37h4v3h-4z" />
      <path className="ba-detail" d="M26 54V44h12v10M32 44v10" />
      <path className="ba-detail" d="M70 54V12M78 54V12M70 54l8-8-8-8 8-8-8-8 8-8" />
      <path className="ba-body" d="M62 10h32v4H62z" />
      <path className="ba-detail" d="M88 14v16" />
      <path className="ba-body" d="M85 30h6v5h-6z" />
      <circle className="ba-light" cx="74" cy="8" r="1.5" />
    </>
  ),
  // Fabrik mit Schloten und leuchtendem Waben-Kern, Tank daneben
  naniteFactory: (
    <>
      {GROUND}
      <path className="ba-body" d="M21 30V17h7v13M33 30v-9h7v9" />
      <circle className="ba-glow" cx="24.5" cy="12" r="1.6" />
      <circle className="ba-glow" cx="28" cy="7" r="1.1" />
      <circle className="ba-glow" cx="37" cy="16" r="1.2" />
      <path className="ba-body" d="M12 54V30h54v24" />
      <path className="ba-glow" d="M39 34l7 4v8l-7 4-7-4v-8z" />
      <path className="ba-detail" d="M39 38l3.5 2v4L39 46l-3.5-2v-4z" />
      <path className="ba-light" d="M16 36h6v3h-6zM56 36h6v3h-6z" />
      <path className="ba-body" d="M71 54V39a7 3 0 0 1 14 0v15" />
      <path className="ba-detail" d="M66 44h5M71 46h14" />
    </>
  ),
  // Halb vergrabener Tresor mit Rundtür, Kisten davor
  resourceBunker: (
    <>
      {GROUND}
      <path className="ba-body" d="M6 54c8-26 76-26 84 0z" />
      <path className="ba-detail" d="M16 46c10-12 54-12 64 0" />
      <circle className="ba-body" cx="48" cy="45" r="8" />
      <circle className="ba-detail" cx="48" cy="45" r="3.5" />
      <path className="ba-detail" d="M48 37v4.5M48 48.5V53M40 45h4.5M51.5 45H56" />
      <circle className="ba-light" cx="34" cy="38" r="1.3" />
      <circle className="ba-light" cx="62" cy="38" r="1.3" />
      <path className="ba-body" d="M76 54v-7h9v7M80 47v-5h8v12" />
    </>
  ),
  // Felsen mit geöffnetem Hangartor, Schiff im Inneren, Befeuerung
  undergroundHangar: (
    <>
      {GROUND}
      <path className="ba-body" d="M2 54l18-24 16 6 16-14 20 10 22 22z" />
      <path className="ba-hole" d="M30 54V45c4-8 32-8 36 0v9z" />
      <path className="ba-glow" d="M41 51l7-5 7 5z" />
      <path className="ba-detail" d="M30 45h-4v9M66 45h4v9" />
      <circle className="ba-light" cx="20" cy="58" r="1" />
      <circle className="ba-light" cx="34" cy="58" r="1" />
      <circle className="ba-light" cx="62" cy="58" r="1" />
      <circle className="ba-light" cx="76" cy="58" r="1" />
    </>
  ),
  // Destillierkolonne, Fackel und Tanks mit Rohrleitung
  refinery: (
    <>
      {GROUND}
      <path className="ba-body" d="M16 54V16a6 3 0 0 1 12 0v38" />
      <path className="ba-detail" d="M16 24h12M16 33h12M16 42h12" />
      <path className="ba-detail" d="M38 54V22" />
      <path className="ba-flame" d="M38 21c-3-3-2-7 0-10 2 3 3 7 0 10z" />
      <path className="ba-detail" d="M28 30h18v10h6" />
      <path className="ba-body" d="M52 54V38a8 4 0 0 1 16 0v16" />
      <path className="ba-body" d="M72 54V42a7 3.5 0 0 1 14 0v12" />
      <path className="ba-glow" d="M56 46h8M76 48h6" />
    </>
  ),
  // Zentrale mit Kuppel, Antennenmast und Schüssel
  intelligenceCenter: (
    <>
      {GROUND}
      <path className="ba-body" d="M26 36a14 14 0 0 1 28 0" />
      <path className="ba-hole" d="M39 23h2v13h-2z" />
      <path className="ba-body" d="M12 54V36h62v18" />
      <path className="ba-light" d="M16 41h5v3h-5zM25 41h5v3h-5zM34 41h5v3h-5zM43 41h5v3h-5zM52 41h5v3h-5zM61 41h5v3h-5z" />
      <path className="ba-detail" d="M36 54v-6h8v6" />
      <path className="ba-detail" d="M68 36V12M64 18h8M65 24h6" />
      <circle className="ba-light" cx="68" cy="10" r="1.6" />
      <path className="ba-body" d="M80 30c1 7 6 10 12 9z" />
      <path className="ba-detail" d="M85 37l-2 17M85 37l4 17" />
    </>
  ),
};

export function BuildingArt({ building }: { building: BuildingId }) {
  return (
    <svg className="building-art" viewBox="0 0 96 64" aria-hidden="true" focusable="false" data-testid="building-art">
      {STARS.map(([x, y]) => (
        <circle key={`${x}-${y}`} className="ba-star" cx={x} cy={y} r="0.8" />
      ))}
      {SCENES[building]}
    </svg>
  );
}
