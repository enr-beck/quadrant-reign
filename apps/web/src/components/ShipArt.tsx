import type { ReactNode } from 'react';
import { SHIPS, type RaceId, type ShipTypeId } from '@quadrant-reign/game-core';
import { STARS } from './BuildingArt';

/**
 * Zusatzgrafiken für Schiffe (0.90.0, Backlog „Oberfläche grafisch aufpeppen“): Baukasten aus Rumpf je Rasse × Rolle.
 * Jede Rasse hat eine eigene Formensprache (Rumpf in einem gemeinsamen Raster, Bug bei x = +40, Heck bei x = −38),
 * die Rolle bestimmt Größe und Anbauten (Rotte, Schildbogen, Sensorkegel, Störring, Triebwerke).
 * Farben über CSS-Klassen (`ba-*`, Umriss in der Rassenfarbe `--race-<id>`). Rein dekorativ, Name steht daneben.
 * Spezialschiffe bekommen später eigene Einzelgrafiken (Schritt 2) und haben hier noch keine.
 */

/** Darstellungsrolle eines Schiffs: nur für das Bild, keine Spielregel (die Werte stehen in game-core). */
type ShipRole = 'fighter' | 'guard' | 'cruiser' | 'capital' | 'spyAttack' | 'spyDefense';

const ROLE: Record<ShipTypeId, ShipRole | 'special'> = {
  terranPatrolFighter: 'fighter',
  terranEscortFrigate: 'guard',
  terranLineCruiser: 'cruiser',
  terranBattlecruiser: 'capital',
  terranNightjar: 'spyAttack',
  terranSignalWarden: 'spyDefense',
  terranSalvageCarrier: 'special',
  drakonidClawFighter: 'fighter',
  drakonidScaleFrigate: 'guard',
  drakonidFlameCruiser: 'cruiser',
  drakonidWyrmDreadnought: 'capital',
  drakonidMistStalker: 'spyAttack',
  drakonidHoardWard: 'spyDefense',
  drakonidHoardRaider: 'special',
  nyxariLightGlider: 'fighter',
  nyxariPrismFrigate: 'guard',
  nyxariSpectralCruiser: 'cruiser',
  nyxariStarArk: 'capital',
  nyxariWhisperScout: 'spyAttack',
  nyxariVeilKeeper: 'spyDefense',
  nyxariShadowCourier: 'special',
  collectiveBlastDrone: 'fighter',
  collectiveGuardDrone: 'guard',
  collectiveMonolith: 'cruiser',
  collectiveConstructColossus: 'capital',
  collectiveProbeNode: 'spyAttack',
  collectiveCloakNode: 'spyDefense',
  collectiveAssimilator: 'special',
  korundDrillCutter: 'fighter',
  korundBastionFrigate: 'guard',
  korundCrystalCruiser: 'cruiser',
  korundMountainFortress: 'capital',
  korundTremorProbe: 'spyDefense',
  korundDeepDriller: 'special',
  lumenLightSeeker: 'fighter',
  lumenArchivistFrigate: 'guard',
  lumenRefractorCruiser: 'cruiser',
  lumenLightCathedral: 'capital',
  lumenGlimmerProbe: 'spyAttack',
  lumenGuidingStar: 'special',
  sylphGustFighter: 'fighter',
  sylphWindShield: 'guard',
  sylphCycloneFrigate: 'cruiser',
  sylphHurricaneDreadnought: 'capital',
  sylphWhisperwing: 'spyAttack',
  sylphCalmWarden: 'spyDefense',
  sylphJumpCorvette: 'special',
  chitariCarapaceDrone: 'guard',
  chitariBladewing: 'fighter',
  chitariBroodCruiser: 'cruiser',
  chitariHiveQueen: 'capital',
  chitariFeeler: 'spyAttack',
  chitariNestGuard: 'spyDefense',
  chitariNestShip: 'special',
  pyrarchHeatShield: 'guard',
  pyrarchSparkFighter: 'fighter',
  pyrarchEmberBreaker: 'cruiser',
  pyrarchFireColossus: 'capital',
  pyrarchSmoketongue: 'spyAttack',
  pyrarchAshWatch: 'spyDefense',
  pyrarchEmberBomber: 'special',
  umbriteDuskBlade: 'fighter',
  umbriteTwilightScreen: 'guard',
  umbriteNightReaver: 'cruiser',
  umbriteDarkThrone: 'capital',
  umbriteListener: 'spyAttack',
  umbriteMirage: 'spyDefense',
  umbriteInterceptorNet: 'special',
};

/** Rumpf je Rasse im lokalen Raster (Bug rechts bei x ≈ +40, Heck bei x ≈ −38, Höhe etwa ±24). */
const HULLS: Record<RaceId, ReactNode> = {
  // kantig, militärisch, symmetrisch
  terran: (
    <>
      <path className="ba-body" d="M40 0 10-8H-10L-22-20H-30L-26-8-36-6V6L-26 8-30 20H-22L-10 8H10z" />
      <path className="ba-detail" d="M10-8 18 0 10 8M-10-8V8" />
      <circle className="ba-light" cx="15" cy="0" r="2" />
    </>
  ),
  // Klauen- und Hakenformen, Kiefer am Bug
  drakonid: (
    <>
      <path className="ba-body" d="M42-6Q20-18-10-14L-30-24-24-8-38-4V4L-24 8-30 24-10 14Q20 18 42 6L28 0z" />
      <path className="ba-detail" d="M-8-10Q6-7 12 0 6 7-8 10M-18-8Q-10 0-18 8" />
      <circle className="ba-light" cx="22" cy="-6" r="1.8" />
    </>
  ),
  // schlank, Dolchform, dunkle Fensterschlitze
  nyxari: (
    <>
      <path className="ba-body" d="M42 0-8-7-30-14-24-3-38 0-24 3-30 14-8 7z" />
      <path className="ba-detail" d="M30 0H-20" />
      <path className="ba-hole" d="M4-3H18L20 0 18 3H4z" />
    </>
  ),
  // Würfel und Module, Drohnen-Bauweise
  collective: (
    <>
      <path className="ba-body" d="M-14-14H14V14H-14z" />
      <path className="ba-body" d="M14-8H30V8H14zM-30-10H-14V10H-30zM-6-24H6V-14H-6zM-6 14H6V24H-6z" />
      <path className="ba-detail" d="M0-14V14M-14 0H14" />
      <circle className="ba-glow" cx="24" cy="0" r="2.5" />
    </>
  ),
  // klobig, schwere Panzerplatten
  korund: (
    <>
      <path className="ba-body" d="M38-6 30-18-20-20-36-13V13L-20 20 30 18 38 6z" />
      <path className="ba-detail" d="M18-18V18M2-19V19M-14-19V19" />
      <circle className="ba-light" cx="28" cy="0" r="2" />
      <circle className="ba-detail" cx="-6" cy="-13" r="1" />
      <circle className="ba-detail" cx="-6" cy="13" r="1" />
    </>
  ),
  // rund und kristallin, leuchtender Kern
  lumen: (
    <>
      <path className="ba-body" d="M40 0 14-9V9zM-4-13-12-26-18-11zM-4 13-12 26-18 11zM-14-8-36 0-14 8z" />
      <circle className="ba-body" cx="0" cy="0" r="15" />
      <circle className="ba-glow" cx="0" cy="0" r="6" />
      <path className="ba-detail" d="M-15 0H-9M9 0H15M0-15V-9M0 9V15" />
    </>
  ),
  // dünn, große Flügel bzw. Segel
  sylph: (
    <>
      <path className="ba-body" d="M10-2Q-4-28-28-26-14-12-12-2zM10 2Q-4 28-28 26-14 12-12 2z" />
      <path className="ba-body" d="M42 0-32-4V4z" />
      <path className="ba-detail" d="M2-6-18-22M2 6-18 22M-6-4-24-18M-6 4-24 18" />
      <circle className="ba-light" cx="24" cy="0" r="1.6" />
    </>
  ),
  // insektenartig: Kopf, Brust, Hinterleib, Fühler und Beine
  chitari: (
    <>
      <path className="ba-detail" d="M34-5Q42-16 48-14M34 5Q42 16 48 14M8-9 0-22M14-8 20-21M8 9 0 22M14 8 20 21M-10-11-18-22M-10 11-18 22" />
      <ellipse className="ba-body" cx="-16" cy="0" rx="18" ry="12" />
      <ellipse className="ba-body" cx="10" cy="0" rx="10" ry="9" />
      <ellipse className="ba-body" cx="29" cy="0" rx="8" ry="6.5" />
      <path className="ba-detail" d="M-22-11Q-18 0-22 11M-12-12Q-8 0-12 12" />
      <circle className="ba-light" cx="32" cy="-2.5" r="1.5" />
      <circle className="ba-light" cx="32" cy="2.5" r="1.5" />
    </>
  ),
  // Flammenform mit großem Triebwerksfeuer
  pyrarch: (
    <>
      <path className="ba-flame" d="M-32-7Q-46-5-52 0-46 5-32 7z" />
      <path className="ba-body" d="M40 0Q20-10 0-12-14-23-24-17-16-10-30-8L-34 0-30 8Q-16 10-24 17-14 23 0 12 20 10 40 0z" />
      <path className="ba-detail" d="M24 0Q8-5-12-4M24 0Q8 5-12 4" />
      <circle className="ba-light" cx="14" cy="0" r="2" />
    </>
  ),
  // facettiert wie ein Tarnkappenflugzeug, kaum Licht
  umbrite: (
    <>
      <path className="ba-body" d="M40 0 0-20-18-22-30-10-24 0-30 10-18 22 0 20z" />
      <path className="ba-detail" d="M40 0-18-22M40 0-18 22M0-20-6 0 0 20" />
      <circle className="ba-light" cx="20" cy="0" r="1.2" />
    </>
  ),
};

/** Größe je Rolle (Faktor auf das lokale Raster) */
const SCALE: Record<ShipRole, number> = {
  fighter: 0.36,
  guard: 0.52,
  cruiser: 0.72,
  capital: 0.92,
  spyAttack: 0.5,
  spyDefense: 0.5,
};

/** Triebwerk: Glut am Heck und Abgasstrahl; Großkampfschiffe haben drei. */
function Engines({ role }: { role: ShipRole }) {
  const ys = role === 'capital' ? [-6, 0, 6] : [0];
  return (
    <>
      {ys.map((y) => (
        <g key={y}>
          <path className="ba-trail" d={`M-40 ${y}H-52`} />
          <circle className="ba-light" cx="-38" cy={y} r="2.4" />
        </g>
      ))}
    </>
  );
}

/** Anbau je Rolle, im selben lokalen Raster wie der Rumpf */
function RoleMark({ role }: { role: ShipRole }) {
  switch (role) {
    case 'guard':
      // Schildbogen vor dem Bug
      return <path className="ba-signal" d="M48-26A34 34 0 0 1 48 26" />;
    case 'spyAttack':
      // Sensorkegel nach vorn
      return (
        <>
          <path className="ba-scan" d="M42 0 66-14V14z" />
          <circle className="ba-glow" cx="42" cy="0" r="3" />
        </>
      );
    case 'spyDefense':
      // Störring um das Schiff
      return <ellipse className="ba-signal ba-dashed" cx="0" cy="0" rx="52" ry="34" />;
    default:
      return null;
  }
}

function Ship({ race, role, x, y, scale }: { race: RaceId; role: ShipRole; x: number; y: number; scale: number }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${scale})`}>
      <Engines role={role} />
      {HULLS[race]}
      <RoleMark role={role} />
    </g>
  );
}

/** Bild eines Schiffs oder `null` für Spezialschiffe (noch ohne eigene Grafik). */
export function ShipArt({ ship }: { ship: ShipTypeId }) {
  const role = ROLE[ship];
  if (role === 'special') return null;
  const race = SHIPS[ship].race;
  const scale = SCALE[role];
  return (
    <svg className={`ship-art race-${race}`} viewBox="0 0 96 64" aria-hidden="true" focusable="false" data-testid="ship-art">
      {STARS.map(([x, y]) => (
        <circle key={`${x}-${y}`} className="ba-star" cx={x} cy={y} r="0.8" />
      ))}
      {role === 'fighter' ? (
        // Jäger fliegen als Rotte
        <>
          <Ship race={race} role={role} x={42} y={44} scale={scale} />
          <Ship race={race} role={role} x={58} y={22} scale={scale} />
        </>
      ) : (
        <Ship race={race} role={role} x={role === 'spyAttack' ? 40 : 48} y={32} scale={scale} />
      )}
    </svg>
  );
}
