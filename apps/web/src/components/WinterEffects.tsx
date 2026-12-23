import { useEffect, useRef, useState } from 'react';
import { browserStorage } from '../game/useGame';
import { claimSleighFlight } from '../game/winter';
import { useWinter } from '../useWinter';

/** Bewegungen nur, wenn das Gerät sie nicht reduziert haben möchte */
const REDUCED_MOTION = '(prefers-reduced-motion: reduce)';
const FRAME_MS = 33;
/** Eine Flocke je so viele Quadratpixel, höchstens MAX_FLAKES */
const AREA_PER_FLAKE = 9000;
const MAX_FLAKES = 130;
/** Anteil großer Flocken, die als Kristall gezeichnet werden */
const CRYSTAL_FROM = 0.86;
/** Der Schlitten wartet nach dem Laden etwas und schaut dann jede Minute, ob er wieder fliegen darf */
const SLEIGH_FIRST_MS = 20_000;
const SLEIGH_CHECK_MS = 60_000;

interface Flake {
  x: number;
  y: number;
  radius: number;
  speed: number;
  phase: number;
  crystal: boolean;
  alpha: number;
}

function useReducedMotion(): boolean {
  const [reduced, setReduced] = useState(() => window.matchMedia(REDUCED_MOTION).matches);
  useEffect(() => {
    const query = window.matchMedia(REDUCED_MOTION);
    const update = () => setReduced(query.matches);
    query.addEventListener('change', update);
    return () => query.removeEventListener('change', update);
  }, []);
  return reduced;
}

function newFlake(width: number, height: number): Flake {
  const size = Math.random();
  return {
    x: Math.random() * width,
    y: Math.random() * height,
    radius: 0.9 + size * 2.2,
    speed: 12 + size * 30,
    phase: Math.random() * 2 * Math.PI,
    crystal: size > CRYSTAL_FROM,
    alpha: 0.35 + size * 0.5,
  };
}

/** Leiser Schneefall hinter den Panels. Die Farbe kommt als `color` aus winter.css (je Theme). */
function Snowfall() {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = ref.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;
    let width = 0;
    let height = 0;
    let flakes: Flake[] = [];
    const resize = () => {
      const ratio = Math.min(window.devicePixelRatio || 1, 2);
      const sameWidth = width === window.innerWidth;
      width = window.innerWidth;
      height = window.innerHeight;
      canvas.width = width * ratio;
      canvas.height = height * ratio;
      ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
      // Auf dem Smartphone ändert schon die ein- und ausfahrende Adressleiste die Höhe: Flocken dann behalten
      if (sameWidth && flakes.length > 0) return;
      const count = Math.min(MAX_FLAKES, Math.round((width * height) / AREA_PER_FLAKE));
      flakes = Array.from({ length: count }, () => newFlake(width, height));
    };
    const draw = (seconds: number) => {
      ctx.clearRect(0, 0, width, height);
      ctx.fillStyle = ctx.strokeStyle = getComputedStyle(canvas).color;
      ctx.lineWidth = 1;
      for (const f of flakes) {
        f.y += f.speed * seconds;
        f.phase += seconds * 0.8;
        f.x += Math.sin(f.phase) * 8 * seconds;
        if (f.y > height + 8) {
          f.y = -8;
          f.x = Math.random() * width;
        }
        ctx.globalAlpha = f.alpha;
        ctx.beginPath();
        if (f.crystal) {
          for (let arm = 0; arm < 3; arm++) {
            const angle = f.phase * 0.3 + (arm * Math.PI) / 3;
            const dx = Math.cos(angle) * f.radius * 2;
            const dy = Math.sin(angle) * f.radius * 2;
            ctx.moveTo(f.x - dx, f.y - dy);
            ctx.lineTo(f.x + dx, f.y + dy);
          }
          ctx.stroke();
        } else {
          ctx.arc(f.x, f.y, f.radius, 0, 2 * Math.PI);
          ctx.fill();
        }
      }
    };
    let last = performance.now();
    // In Hintergrund-Tabs ruft der Browser requestAnimationFrame nicht auf, der Schnee kostet dort nichts
    const loop = (now: number) => {
      if (now - last >= FRAME_MS) {
        draw(Math.min((now - last) / 1000, 0.1));
        last = now;
      }
      frame = requestAnimationFrame(loop);
    };
    resize();
    let frame = requestAnimationFrame(loop);
    window.addEventListener('resize', resize);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener('resize', resize);
    };
  }, []);
  return <canvas ref={ref} className="winter-snow" data-testid="winter-snow" aria-hidden="true" />;
}

/** Rentier, Nase bei (41, 3); das vorderste hat eine rote Nase */
function Reindeer({ x, y, lead = false }: { x: number; y: number; lead?: boolean }) {
  return (
    <g className="winter-deer" transform={`translate(${x} ${y})`}>
      <path className="body" d="M0 14C4 9 15 11 21 9L27-1C28-4 33-5 35-2L41 2C41 5 37 5 34 4L29 14C28 18 26 20 23 20H7C3 20 1 18 0 14z" />
      <path className="legs" d="M4 18-3 25-9 23M8 19 3 29-3 30M24 18 33 22 31 28M21 19 27 27 34 27M0 13-3 10" />
      <path className="antlers" d="M30-3C29-9 25-11 23-15M28-9 23-9M32-3C34-9 33-12 34-16M33-10 38-13" />
      {lead && <circle className="winter-light-1" cx="41" cy="3" r="2.8" />}
    </g>
  );
}

/** Schlitten, der ab und zu durchs Bild fliegt (höchstens alle zehn Minuten); fängt keine Klicks ab. */
function Sleigh() {
  const [flying, setFlying] = useState(false);
  useEffect(() => {
    const start = () => {
      if (!document.hidden && claimSleighFlight(browserStorage(), Date.now())) setFlying(true);
    };
    let interval: number | undefined;
    const first = window.setTimeout(() => {
      start();
      interval = window.setInterval(start, SLEIGH_CHECK_MS);
    }, SLEIGH_FIRST_MS);
    return () => {
      window.clearTimeout(first);
      window.clearInterval(interval);
    };
  }, []);
  if (!flying) return null;
  return (
    <svg className="winter-sleigh" viewBox="0 0 330 90" data-testid="winter-sleigh" aria-hidden="true" onAnimationEnd={() => setFlying(false)}>
      <path className="winter-rein" strokeWidth="1.3" d="M92 48Q135 62 170 46T285 34" />
      <path className="winter-red-dark" d="M14 36C12 60 24 66 40 66H76C92 66 98 54 96 42 90 44 88 50 80 50H44C32 50 30 34 14 36z" />
      <path className="winter-red" d="M14 36C12 52 24 58 40 58H76C88 58 96 52 96 42 90 44 88 50 80 50H44C32 50 30 34 14 36z" />
      <path className="winter-rein" strokeWidth="3" strokeLinecap="round" d="M16 76H92Q106 76 106 64M34 66V76M76 66V76" />
      <path className="winter-red-dark" d="M24 42C16 22 26 12 34 12L32 6H42L41 12C52 16 56 34 50 50H40C32 50 30 44 24 42z" />
      <path className="winter-rein" strokeWidth="2.5" d="M32 12H42" />
      <path className="winter-red" d="M54 50C52 34 58 28 66 28S80 36 79 50z" />
      <path className="winter-white" d="M58 24Q66 40 75 24 74 38 66 39 58 38 58 24z" />
      <circle className="winter-face" cx="67" cy="22" r="6" />
      <path className="winter-red" d="M59 19C60 8 68 5 74 7L70 11 75 18z" />
      <rect className="winter-white" x="58" y="16" width="18" height="4.5" rx="2.2" />
      <circle className="winter-white" cx="76" cy="8" r="3" />
      <path className="winter-red" d="M70 33 88 40 86 45 70 42z" />
      <circle className="winter-white" cx="88" cy="43" r="3.4" />
      <Reindeer x={140} y={36} />
      <Reindeer x={200} y={32} />
      <Reindeer x={260} y={28} lead />
    </svg>
  );
}

/** Bewegte Wintereffekte über alle Ansichten (Phase 162); bei reduzierter Bewegung bleibt nur der ruhige Schmuck. */
export function WinterEffects() {
  const { snow, festive } = useWinter();
  const reduced = useReducedMotion();
  if (reduced) return null;
  return (
    <>
      {snow && <Snowfall />}
      {festive && <Sleigh />}
    </>
  );
}

/** Lichterkette unter dem Menü; nimmt keinen Platz ein */
export function WinterLights() {
  if (!useWinter().festive) return null;
  return (
    <div className="winter-lights" data-testid="winter-lights" aria-hidden="true">
      <i className="wire" />
      <i className="bulbs" />
      <i className="bulbs alternate" />
    </div>
  );
}

/** Weihnachtsmütze; das Elternelement legt über CSS fest, wo sie sitzt */
export function SantaHat() {
  if (!useWinter().festive) return null;
  return (
    <svg className="santa-hat" viewBox="0 0 44 36" data-testid="santa-hat" aria-hidden="true">
      <path className="winter-red" d="M6 28C8 12 20 2 32 5 39 7 41 14 40 20 36 15 33 15 32 17L36 28z" />
      <path className="winter-red-dark" d="M32 17C33 15 36 15 40 20 41 14 39 7 32 5 35 9 34 13 32 17zM22 28C22 20 26 17 32 17L36 28z" />
      <circle className="winter-white" cx="40" cy="22" r="4.5" />
      <path className="winter-white-shade" d="M36 24a4.5 4.5 0 0 0 8-2 6 6 0 0 1-8 2z" />
      <rect className="winter-white" x="2" y="26" width="38" height="8" rx="4" />
      <path className="winter-white-shade" d="M3 31a4 4 0 0 0 3 3H36a4 4 0 0 0 4-3Q22 34 3 31z" />
    </svg>
  );
}
