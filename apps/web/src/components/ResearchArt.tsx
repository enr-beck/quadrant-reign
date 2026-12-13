import type { ReactNode } from 'react';
import type { ResearchId } from '@quadrant-reign/game-core';
import { STARS } from './BuildingArt';

/**
 * Zusatzgrafiken für Forschungen (0.90.1): je Forschung eine kleine Szene im 96×64-Raster, im Stil von
 * BuildingArt/ShipArt. Eigene Grafiken; alle Farben kommen über CSS-Klassen (`ba-*`) aus den Theme-Variablen.
 * Rein dekorativ (für Screenreader verborgen): Der Forschungsname steht daneben. Abschaltbar in den Einstellungen.
 */

const GROUND = <path className="ba-ground" d="M0 54H96" />;
const PLANET = <path className="ba-body" d="M0 64c18-12 78-12 96 0z" />;

/** Kleine Spionagesonde (Raute) um den Mittelpunkt x/y */
const probe = (x: number, y: number, ghost = false) => (
  <path key={`p${x}-${y}`} className={ghost ? 'ba-wreck ba-ghost' : 'ba-body'} d={`M${x - 4} ${y}l3-3h3l3 3-3 3h-3z`} />
);

/** Kleines Schiff mit Bug nach rechts um den Mittelpunkt x/y */
const miniShip = (x: number, y: number, ghost = false) => (
  <path key={`s${x}-${y}`} className={ghost ? 'ba-wreck ba-ghost' : 'ba-body'} d={`M${x - 6} ${y - 3}h8l4 3-4 3h-8l-1-3z`} />
);

/** Satellit des Verteidigungsgürtels */
const satellite = (x: number, y: number) => (
  <g key={`d${x}-${y}`}>
    <path className="ba-detail" d={`M${x - 5} ${y}h10`} />
    <path className="ba-body" d={`M${x - 2} ${y - 2}h4v4h-4z`} />
  </g>
);

/** Markierungsfahne auf neu erschlossenem Gebiet (Fußpunkt x/y) */
const beacon = (x: number, y: number) => (
  <g key={`b${x}-${y}`}>
    <path className="ba-detail" d={`M${x} ${y}v-11`} />
    <path className="ba-glow" d={`M${x} ${y - 11}h7l-2 2.5 2 2.5h-7z`} />
    <circle className="ba-light" cx={x} cy={y} r="1.2" />
  </g>
);

/** Landekapsel (Mittelpunkt oben x/y) mit Abgasspur darüber */
const pod = (x: number, y: number) => (
  <g key={`k${x}-${y}`}>
    <path className="ba-trail" d={`M${x} ${y - 9}v6`} />
    <path className="ba-body" d={`M${x - 5} ${y}h10l-2 6h-6z`} />
  </g>
);

const SCENES: Record<ResearchId, ReactNode> = {
  // Steigende Einnahmen: Balken mit Pfeil nach oben und ein Münzstapel
  economicDevelopment: (
    <>
      {GROUND}
      <path className="ba-body" d="M12 54V42h9v12zM26 54V34h9v20zM40 54V26h9v28z" />
      <path className="ba-signal" d="M10 36l14-8 10 2 18-14M46 16h6v6" />
      <path className="ba-body" d="M65 50V38a9 3 0 0 1 18 0v12a9 3 0 0 1-18 0z" />
      <path className="ba-detail" d="M65 42a9 3 0 0 0 18 0M65 46a9 3 0 0 0 18 0" />
      <ellipse className="ba-light" cx="74" cy="38" rx="9" ry="3" />
    </>
  ),
  // Bohrturm, dessen Schacht durch die Gesteinsschichten bis zu leuchtendem Erz reicht
  deepDrilling: (
    <>
      <path className="ba-ground" d="M0 30H96" />
      <path className="ba-detail ba-dashed" d="M0 40H40M56 40H96M0 50H40M56 50H96" />
      <path className="ba-detail" d="M40 30 48 8l8 22M43 22h10M45 15h6" />
      <circle className="ba-light" cx="48" cy="8" r="1.4" />
      <path className="ba-hole" d="M46 30h4v24h-4z" />
      <path className="ba-body" d="M44 54l4 6 4-6z" />
      <path className="ba-glow" d="M60 58l4-4 5 2 3 4-6 2zM22 57l5-3 4 3-3 4-5-1z" />
      <path className="ba-body" d="M64 30v-8h16v8" />
      <path className="ba-light" d="M67 24h3v3h-3zM73 24h3v3h-3z" />
    </>
  ),
  // Geschützturm feuert einen Strahl auf ein Ziel
  weaponTech: (
    <>
      {GROUND}
      <path className="ba-body" d="M26 41l26-14 2 4-26 14z" />
      <path className="ba-body" d="M10 54V44a12 8 0 0 1 24 0v10z" />
      <path className="ba-detail" d="M14 49h16" />
      <circle className="ba-light" cx="22" cy="44" r="1.5" />
      <path className="ba-trail" d="M56 28 80 16" />
      <path className="ba-flame" d="M84 8l2 5 5 1-4 3 1 5-4-3-4 3 1-5-4-3 5-1z" />
    </>
  ),
  // Planet mit einem Ring aus Abwehrsatelliten
  defenseBelt: (
    <>
      <ellipse className="ba-detail ba-dashed" cx="48" cy="34" rx="36" ry="12" />
      <circle className="ba-body" cx="48" cy="34" r="13" />
      <path className="ba-detail" d="M37 30c6 3 16 3 22-2M38 40c6 2 14 2 20-1" />
      {satellite(12, 34)}
      {satellite(84, 34)}
      {satellite(30, 44.4)}
      {satellite(66, 44.4)}
      {satellite(30, 23.6)}
      {satellite(66, 23.6)}
    </>
  ),
  // Fähre setzt Siedlungsmodule neben der Fahne des neuen Quadranten ab
  settlementLogistics: (
    <>
      {GROUND}
      <path className="ba-body" d="M12 54v-8h10v8zM24 54v-8h10v8zM18 46v-8h10v8z" />
      <path className="ba-detail" d="M12 50h10M24 50h10M18 42h10" />
      <path className="ba-trail ba-dashed" d="M53 30v20" />
      <path className="ba-body" d="M44 14h18l6 5-6 5H44l-3-5z" />
      <path className="ba-detail" d="M50 24l-3 6M58 24l3 6" />
      <circle className="ba-light" cx="62" cy="19" r="1.5" />
      <path className="ba-detail" d="M78 54V20" />
      <path className="ba-glow" d="M78 20h12l-3 4 3 4H78z" />
    </>
  ),
  // Schiff in einer doppelten Schildblase, ein Treffer prallt außen ab
  reinforcedShields: (
    <>
      <ellipse className="ba-detail ba-dashed" cx="48" cy="32" rx="36" ry="25" />
      <ellipse className="ba-signal" cx="48" cy="32" rx="30" ry="20" />
      <path className="ba-body" d="M32 32l9-7h21l6 7-6 7H41z" />
      <path className="ba-detail" d="M41 25v14M54 27v10" />
      <circle className="ba-light" cx="62" cy="32" r="1.5" />
      <path className="ba-trail" d="M2 6l14 10" />
      <path className="ba-flame" d="M19 14l1.5 3 3 .5-2.5 2 .5 3-2.5-1.5-2.5 1.5.5-3-2.5-2 3-.5z" />
    </>
  ),
  // Portalkran setzt ein Modul in die Lücke eines Schiffsrumpfs
  modularShipyards: (
    <>
      {GROUND}
      <path className="ba-detail" d="M12 54V12M84 54V12M12 12h72M12 18h72" />
      <circle className="ba-light" cx="12" cy="12" r="1.3" />
      <circle className="ba-light" cx="84" cy="12" r="1.3" />
      <path className="ba-detail" d="M50 18v8" />
      <path className="ba-detail ba-dashed" d="M42 38h18M42 46h18" />
      <path className="ba-body" d="M22 46h20v-8H28z" />
      <path className="ba-body" d="M60 38h10l8 4-8 4H60z" />
      <path className="ba-body" d="M44 26h12v8H44z" />
      <path className="ba-light" d="M48 29h4v2h-4z" />
    </>
  ),
  // Quadrantenraster voller Schiffe, daneben ein zusätzlicher Stellplatz
  extendedCapacity: (
    <>
      <path className="ba-body" d="M12 16h54v36H12z" />
      <path className="ba-detail" d="M30 16v36M48 16v36M12 34h54" />
      <path className="ba-detail ba-dashed" d="M66 16h18v36H66M66 34h18" />
      {miniShip(21, 25)}
      {miniShip(39, 25)}
      {miniShip(57, 25)}
      {miniShip(21, 43)}
      {miniShip(39, 43)}
      {miniShip(57, 43)}
      {miniShip(75, 25, true)}
      {miniShip(75, 43, true)}
    </>
  ),
  // Andockring mit Ausleger, an dessen Ende ein zweiter Ring entsteht
  dockExtension: (
    <>
      {PLANET}
      <path className="ba-body" d="M46 24h22v4H46z" />
      <circle className="ba-ring" cx="34" cy="26" r="12" />
      <path className="ba-detail" d="M34 14v24M22 26h24" />
      <circle className="ba-body" cx="34" cy="26" r="4" />
      <circle className="ba-light" cx="34" cy="26" r="1.4" />
      <circle className="ba-detail ba-dashed" cx="78" cy="26" r="10" />
      <path className="ba-detail ba-dashed" d="M78 16v20M68 26h20" />
      <circle className="ba-light" cx="68" cy="26" r="1.2" />
    </>
  ),
  // Schiff verschwimmt zur Hälfte im Tarnfeld
  cloakingFields: (
    <>
      <path className="ba-wreck ba-ghost" d="M42 24h20l8 8-8 8H42" />
      <path className="ba-body" d="M14 32l10-8h18v16H24z" />
      <path className="ba-detail" d="M30 24v16" />
      <circle className="ba-light" cx="20" cy="32" r="1.4" />
      <path className="ba-signal ba-dashed" d="M46 18c4 4 4 24 0 28M56 16c4 5 4 27 0 32M66 18c3 4 3 24 0 28" />
    </>
  ),
  // Gitterkuppel über der Basis fängt eine Sonde ab
  defenseGrid: (
    <>
      {GROUND}
      <path className="ba-detail ba-dashed" d="M24 54a24 24 0 0 1 48 0M48 18v36M22.5 28.5 48 54l25.5-25.5" />
      <path className="ba-signal" d="M12 54a36 36 0 0 1 72 0" />
      <path className="ba-body" d="M38 54v-8h20v8" />
      <circle className="ba-light" cx="48" cy="50" r="1.4" />
      {probe(82, 16, true)}
      <path className="ba-flame" d="M75 23l1.5 3 3 .5-2.5 2 .5 3-2.5-1.5-2.5 1.5.5-3-2.5-2 3-.5z" />
    </>
  ),
  // Lupe über einer gestrichelten Signalspur
  traceAnalysis: (
    <>
      <path className="ba-trail ba-dashed" d="M6 50c12-4 16-16 28-18s20 6 30-4" />
      <circle className="ba-light" cx="14" cy="47" r="1.4" />
      <circle className="ba-light" cx="30" cy="34" r="1.4" />
      <path className="ba-ring" d="M71 35l12 12" />
      <circle className="ba-body" cx="62" cy="26" r="13" />
      <circle className="ba-detail" cx="62" cy="26" r="9" />
      <path className="ba-signal" d="M54 27l3-4 3 6 3-8 3 6 3-2" />
    </>
  ),
  // Uhr, von der in einem Takt mehrere Sonden ausschwärmen
  rapidDeployment: (
    <>
      <circle className="ba-body" cx="28" cy="32" r="16" />
      <path className="ba-detail" d="M28 18v2M28 44v2M14 32h2M40 32h2" />
      <path className="ba-detail" d="M28 22v10l7 5" />
      <circle className="ba-light" cx="28" cy="32" r="1.6" />
      <path className="ba-trail" d="M50 20h12M50 32h18M50 44h12" />
      {probe(68, 20)}
      {probe(74, 32)}
      {probe(68, 44)}
    </>
  ),
  // Regal mit eingelagerten Sonden, eine startet
  operationsReserve: (
    <>
      {GROUND}
      <path className="ba-body" d="M14 54V18h36v36" />
      <path className="ba-detail" d="M14 30h36M14 42h36" />
      {probe(22, 24)}
      {probe(32, 24)}
      {probe(42, 24)}
      {probe(22, 36)}
      {probe(32, 36)}
      {probe(42, 36)}
      {probe(22, 48)}
      {probe(32, 48)}
      {probe(42, 48, true)}
      <path className="ba-trail" d="M54 42c8-4 14-12 17-20" />
      {probe(74, 17)}
    </>
  ),
  // Schiff im Sprung: Geschwindigkeitsstreifen und Sprungring vor dem Bug
  hyperdrive: (
    <>
      <path className="ba-trail" d="M4 22h26M2 32h22M4 42h26" />
      <ellipse className="ba-signal" cx="82" cy="32" rx="5" ry="16" />
      <path className="ba-flame" d="M34 32l-7-3.5v7z" />
      <path className="ba-body" d="M38 26h24l12 6-12 6H38l-4-6z" />
      <path className="ba-detail" d="M46 26v12" />
      <circle className="ba-light" cx="64" cy="32" r="1.5" />
    </>
  ),
  // Mutterschiff schickt Pioniere zu neuen Markierungen auf dem Planeten
  pioneerProgram: (
    <>
      {PLANET}
      <path className="ba-signal ba-dashed" d="M32 22l6 22M32 22l26 22M32 22l44 24" />
      <path className="ba-body" d="M8 18h18l6 4-6 4H8l-3-4z" />
      <circle className="ba-light" cx="26" cy="22" r="1.3" />
      {beacon(38, 55)}
      {beacon(58, 55)}
      {beacon(76, 57)}
    </>
  ),
  // Verwaltungsgebäude mit Säulen, daneben eine Quadrantenkarte und sinkende Kosten
  colonialAdministration: (
    <>
      {GROUND}
      <path className="ba-body" d="M16 54V30h36v24" />
      <path className="ba-detail" d="M22 34v20M30 34v20M38 34v20M46 34v20" />
      <path className="ba-body" d="M12 30l22-11 22 11z" />
      <circle className="ba-light" cx="34" cy="26" r="1.5" />
      <path className="ba-body" d="M62 16h24v22H62z" />
      <path className="ba-glow" d="M70 27h8v11h-8z" />
      <path className="ba-detail" d="M70 16v22M78 16v22M62 27h24" />
      <path className="ba-signal" d="M74 42v10M70 48l4 4 4-4" />
    </>
  ),
  // Festungsmauer mit Zinnen, Turm, Tor und Geschütz
  planetaryBulwarks: (
    <>
      {GROUND}
      <path className="ba-body" d="M10 38v-4h6v4zM22 38v-4h6v4zM68 38v-4h6v4zM80 38v-4h6v4z" />
      <path className="ba-body" d="M10 54V38h76v16" />
      <path className="ba-detail" d="M56 26l10-6" />
      <path className="ba-body" d="M40 54V22h16v32" />
      <path className="ba-body" d="M38 22h20l-3-5H41z" />
      <path className="ba-hole" d="M44 54v-8a4 4 0 0 1 8 0v8z" />
      <path className="ba-light" d="M46 27h4v4h-4z" />
    </>
  ),
  // Bergungsschlepper zieht Wrackteile mit einem Traktorstrahl heran
  salvageTeams: (
    <>
      <path className="ba-scan" d="M58 30 36 24v20l22-8z" />
      <path className="ba-wreck" d="M10 36l8-6h10l-2 6 4 4-8 4H14z" />
      <path className="ba-wreck" d="M34 18l4-1 1 4-4 1zM30 50l3 1-1 3-3-1z" />
      <path className="ba-glow" d="M44 33l3-2 2 3-3 2z" />
      <path className="ba-detail" d="M58 30l-3-2M58 36l-3 2" />
      <path className="ba-body" d="M58 28h18l8 5-8 5H58z" />
      <circle className="ba-light" cx="77" cy="33" r="1.4" />
    </>
  ),
  // Großer Träger im Orbit, Jäger fliegen in die Hangars
  carrierDocks: (
    <>
      {PLANET}
      <path className="ba-signal ba-dashed" d="M27 18v14M43 14v18" />
      <path className="ba-body" d="M10 32h60l14 6-14 6H10l-4-6z" />
      <path className="ba-hole" d="M22 36h8v4h-8zM38 36h8v4h-8zM54 36h8v4h-8z" />
      <path className="ba-body" d="M60 26h8v6h-8z" />
      <circle className="ba-light" cx="64" cy="29" r="1.2" />
      <path className="ba-body" d="M24 14l6 2-6 2zM40 10l6 2-6 2z" />
    </>
  ),
  // Landekapseln gehen über einem feindlichen Stützpunkt nieder, die eigene Fahne weht
  invasionDoctrine: (
    <>
      {GROUND}
      {pod(18, 18)}
      {pod(34, 28)}
      {pod(50, 18)}
      <path className="ba-body" d="M60 54a12 10 0 0 1 24 0z" />
      <path className="ba-light" d="M66 49h3v3h-3zM75 49h3v3h-3z" />
      <path className="ba-detail" d="M72 44V26" />
      <path className="ba-glow" d="M72 26h10l-3 3 3 3H72z" />
    </>
  ),
  // Reaktorröhre mit leuchtendem Nexium-Kristall, Leitungen zu einem Tank
  nexiumSynthesis: (
    <>
      {GROUND}
      <path className="ba-detail" d="M14 50h16M66 50h10" />
      <path className="ba-body" d="M30 54v-8h36v8" />
      <path className="ba-hole" d="M36 46V20h24v26z" />
      <path className="ba-glow" d="M48 23l7 11-7 11-7-11z" />
      <path className="ba-detail" d="M41 34h14M48 23v22" />
      <path className="ba-body" d="M34 20h28v-4H34z" />
      <path className="ba-signal" d="M26 28c-4 4 4 6 0 10M70 28c4 4-4 6 0 10" />
      <path className="ba-body" d="M76 54V36a4 4 0 0 1 8 0v18z" />
      <circle className="ba-light" cx="80" cy="44" r="1.4" />
    </>
  ),
  // Bauplan eines einzigartigen Schiffs auf dem Reißbrett, mit Stern markiert
  specialProjects: (
    <>
      <path className="ba-body" d="M10 10h76v44H10z" />
      <path className="ba-detail ba-dashed" d="M10 21h76M10 32h76M10 43h76M29 10v44M48 10v44M67 10v44" />
      <path className="ba-signal" d="M18 32l12-9h30l14 9-14 9H30zM40 23l6-8h10l-2 8M40 41l6 8h10l-2-8" />
      <path className="ba-light" d="M78 12l1.8 3.8 4.2.6-3 2.9.7 4.2-3.7-2-3.7 2 .7-4.2-3-2.9 4.2-.6z" />
    </>
  ),
};

export function ResearchArt({ research }: { research: ResearchId }) {
  return (
    <svg className="research-art" viewBox="0 0 96 64" aria-hidden="true" focusable="false" data-testid="research-art">
      {STARS.map(([x, y]) => (
        <circle key={`${x}-${y}`} className="ba-star" cx={x} cy={y} r="0.8" />
      ))}
      {SCENES[research]}
    </svg>
  );
}
