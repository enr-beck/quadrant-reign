import type { WebsiteIcon } from '../build/website-texts';

/**
 * Zeichnungen nur für die Seite auf softcapgames.com, ohne Text und damit für alle Sprachen gleich. Die Farben sind fest:
 * Die Website hat keine Themes, ihr Grund (`#142c56`) schließt unten an die Startszene an.
 */
export const SCENE = { width: 2560, height: 760 };
const GROUND = '#142c56';
/** Mitte des Planeten. Alles Wichtige steht rechts: Schmale Fenster schneiden die Szene links ab, dort steht sonst der Text. */
const PLANET = { x: 2215, y: 285 };

/** Feste Sternpositionen (einfacher LCG wie in StartHero): gleiche Datei bei jedem Lauf */
function stars(): string {
  let s = 7;
  const next = () => (s = (s * 1103515245 + 12345) % 2147483648) / 2147483648;
  return Array.from({ length: 260 }, () => ({ x: next() * SCENE.width, y: next() * 560, r: 0.7 + next() * 1.6, o: 0.4 + next() * 0.6 }))
    .map(({ x, y, r, o }) => `<circle cx="${x.toFixed(0)}" cy="${y.toFixed(0)}" r="${r.toFixed(1)}" fill="#eaf6ff" opacity="${o.toFixed(2)}"/>`)
    .join('');
}

/** Ring in zwei Hälften: hintere vor dem Planeten zeichnen, vordere danach */
const ring = (front: boolean) => `M-390 0A390 70 0 0 ${front ? 0 : 1} 390 0`;
const horizon = `M0 690Q${SCENE.width * 0.6} 590 ${SCENE.width} 680`;

/** Himmel, Mond, Planet und Horizont; die Flotte legt website.shots.ts darüber. */
export const sceneSvg = () => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${SCENE.width} ${SCENE.height}" width="${SCENE.width}" height="${SCENE.height}"><defs>
<linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#0c1d45"/><stop offset=".55" stop-color="#1a4a86"/><stop offset="1" stop-color="#3f9dcb"/></linearGradient>
<radialGradient id="glow"><stop offset="0" stop-color="#8fe3ff" stop-opacity=".55"/><stop offset="1" stop-color="#8fe3ff" stop-opacity="0"/></radialGradient>
<radialGradient id="nebula"><stop offset="0" stop-color="#8b6cf0" stop-opacity=".45"/><stop offset="1" stop-color="#8b6cf0" stop-opacity="0"/></radialGradient>
<radialGradient id="planet" cx="32%" cy="28%" r="80%"><stop offset="0" stop-color="#d6f6ff"/><stop offset=".35" stop-color="#6fd3ff"/><stop offset=".75" stop-color="#2272b0"/><stop offset="1" stop-color="#12386b"/></radialGradient>
<linearGradient id="ground" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2a76a8"/><stop offset=".3" stop-color="#17406f"/><stop offset="1" stop-color="${GROUND}"/></linearGradient></defs>
<rect width="${SCENE.width}" height="${SCENE.height}" fill="url(#sky)"/><ellipse cx="1450" cy="270" rx="640" ry="260" fill="url(#nebula)"/><circle cx="${PLANET.x}" cy="${PLANET.y}" r="395" fill="url(#glow)"/>
${stars()}<circle cx="1950" cy="105" r="26" fill="#d5e6f7"/><circle cx="1942" cy="99" r="6" fill="#a9c3de"/><circle cx="1958" cy="113" r="4" fill="#a9c3de"/>
<g transform="translate(${PLANET.x} ${PLANET.y}) scale(.82) rotate(-12)" fill="none" stroke-linecap="round"><path d="${ring(false)}" stroke="#a8e6ff" stroke-width="12" opacity=".7"/><circle r="215" fill="url(#planet)"/><g stroke="#eafaff" stroke-width="9" opacity=".3"><path d="M-195 -70Q-60 -40 120 -95M-205 30Q-40 70 150 20M-150 135Q0 165 130 110"/></g><path d="${ring(true)}" stroke="#d9f5ff" stroke-width="12"/></g>
<path d="${horizon}V${SCENE.height}H0Z" fill="url(#ground)"/><path d="${horizon}" fill="none" stroke="#bff0ff" stroke-width="4"/></svg>`;

/** Ort der Flotte in der Szene und ihre Farben: helle Umrisse statt der Rassenfarbe, ohne Heimatwelt und eigenen Himmel */
export const FLEET_STYLE = `.website-shot .race-fleet { position: absolute; left: 1925px; top: 468px; width: 600px; max-width: none; border: 0; background: none; overflow: visible; }
.website-shot .race-fleet .ba-body { fill: #2b69a6; stroke: #f2fbff; }
.website-shot .race-fleet .ba-detail { stroke: #f2fbff; }
.website-shot .race-fleet :is(.homeworld, .ba-star) { display: none; }`;

/** Ein Symbol je Text der Seite, 40 x 40 */
const ICONS: Record<WebsiteIcon, string> = {
  tick: '<circle cx="20" cy="20" r="15"/><path d="M20 10v10l7 5"/>',
  races: '<path d="M4 20L16 15 34 20 16 25ZM16 15l-6-8M16 25l-6 8"/>',
  spy: '<path d="M3 20Q20 4 37 20Q20 36 3 20Z"/><circle cx="20" cy="20" r="6"/>',
  research: '<path d="M20 32V22M20 22L9 14M20 22L31 14"/><circle cx="9" cy="10" r="4"/><circle cx="31" cy="10" r="4"/><circle cx="20" cy="35" r="3"/>',
  alliance: '<circle cx="20" cy="9" r="5"/><circle cx="9" cy="30" r="5"/><circle cx="31" cy="30" r="5"/><path d="M17.5 14L11.5 25M22.5 14L28.5 25M14 30H26"/>',
  solo: '<rect x="5" y="7" width="30" height="21" rx="3"/><path d="M14 34H26M17 13L25 17.5 17 22Z"/>',
};
export const iconSvg = (icon: WebsiteIcon) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 40 40" width="40" height="40" fill="none" stroke="#8fe3ff" stroke-width="2" stroke-linejoin="round" stroke-linecap="round">${ICONS[icon]}</svg>`;
