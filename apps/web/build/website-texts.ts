/**
 * Texte über das Spiel für die Seite auf softcapgames.com, deutsch und englisch. Zahlen kommen aus den Konstanten,
 * damit sie immer stimmen.
 */
import { RACE_IDS, RESEARCH_IDS } from '@quadrant-reign/game-core';
import type { ContentLanguage } from '../src/i18n/i18n';
import { THEME_IDS, type ThemeId } from '../src/theme/themes';

const races = RACE_IDS.length;
const research = RESEARCH_IDS.length;
const themes = THEME_IDS.length;

export const WEBSITE_ICONS = ['tick', 'races', 'spy', 'research', 'alliance', 'solo'] as const;
export type WebsiteIcon = (typeof WEBSITE_ICONS)[number];
export const WEBSITE_CROPS = ['ranking', 'report', 'research'] as const;
export type WebsiteCrop = (typeof WEBSITE_CROPS)[number];
/** Farbschemas auf der Website, in der Reihenfolge der Collage 18-themes.webp: drei dunkle und ein helles */
export const WEBSITE_THEMES = ['blue', 'imperial', 'terminal', 'light'] as const satisfies readonly ThemeId[];

export interface WebsiteTexts {
  /** Steht auch auf der Startseite der Website. */
  text: string;
  facts: string[];
  /** Beschreibt das erste Bild. */
  alt: string;
  /** Beschreibt die breite Startszene oben auf der Seite. */
  sceneAlt: string;
  /** `icon`: gezeichnetes Symbol, docs/website/icon-<name>.webp (Zeichnungen in screenshots/websiteArt.ts). */
  features: { icon: WebsiteIcon; title: string; text: string }[];
  titles: { screens: string };
  /** Ausschnitte aus dem Spiel (WEBSITE_CROPS in screenshots/website.shots.ts) und Bildunterschrift. */
  screens: [file: WebsiteCrop, caption: string][];
  /** Die Flotten aller Rassen; Namen und Beschreibungen kommen aus dem Spiel. `alt` beschreibt das Bild einer Rasse. */
  gallery: { title: string; text: string; alt: (race: string) => string };
  /** Vier der Farbschemas (WEBSITE_THEMES); ihre Namen kommen aus dem Spiel. */
  looks: { title: string; text: string; alt: (theme: string) => string };
}

export const websiteTexts: Record<ContentLanguage, WebsiteTexts> = {
  de: {
    text: 'Lass ein Weltraumimperium wachsen: Quadranten besiedeln, Flotten bauen, forschen, spionieren, handeln und angreifen. Allein gegen die KI oder online gegen andere.',
    facts: ['Tick-basiertes Strategiespiel', 'Allein oder online', 'Konto nur für das Online-Spiel'],
    alt: 'Startbildschirm im All: ein Planet mit Ring, darunter der Name des Imperiums und die ersten Rassen mit gezeichneten Flotten.',
    sceneAlt: 'Flotte der Terraner über einem hellen Horizont, dahinter ein blauer Planet mit Ring und ein Mond.',
    features: [
      {
        icon: 'tick',
        title: 'Ein Tick nach dem anderen',
        text: 'In jedem Tick produziert dein Imperium, baut und forscht. Allein bestimmst du selbst, wann es weitergeht. Online läuft die Zeit auch ohne dich, und Aufträge warten in der Schlange.',
      },
      {
        icon: 'races',
        title: `${races} Rassen`,
        text: 'Jede hat eigene Stärken und eigene Schiffe, von sparsamen Baumeistern bis zu Meistern der Spionage. Dazu entwirfst du dein Wappen.',
      },
      {
        icon: 'spy',
        title: 'Spionieren, bevor es knallt',
        text: 'Ein Angriff lohnt sich nur, wenn du weißt, was dich erwartet. Berichte zeigen danach, was gut lief und was nicht.',
      },
      {
        icon: 'research',
        title: 'Forschung mit Folgen',
        text: `${research} Forschungen in einem Baum. Welche du vorziehst, entscheidet, ob du handelst, dich verschanzt oder eroberst.`,
      },
      {
        icon: 'alliance',
        title: 'Online mit Allianzen',
        text: 'In den gemeinsamen Welten gibt es Seasons, Allianzen, einen Markt und einen Chat. Für das Konto reichen Name und Passwort.',
      },
      {
        icon: 'solo',
        title: 'Einzelspiel ohne Konto',
        text: 'Gegen die KI spielst du sofort los, der Spielstand bleibt in deinem Browser. Aufträge führen dich am Anfang durch alles Wichtige.',
      },
    ],
    titles: { screens: 'Ein Blick ins Spiel' },
    screens: [
      ['ranking', 'Die Rangliste: Je größer die Fläche, desto mehr Punkte'],
      ['report', 'Der Kampfbericht zeigt, woran es lag'],
      ['research', 'Jede Forschung hat ihre eigene Zeichnung'],
    ],
    gallery: {
      title: `${races} Rassen, ${races} Flotten`,
      text: `Jede Rasse baut ihre eigenen Schiffe, dazu ein Spezialschiff, das keine andere hat. Hier siehst du sie vor ihrer Heimatwelt.`,
      alt: (race) => `Gezeichnete Flotte vor ihrer Heimatwelt, Rasse: ${race}.`,
    },
    looks: {
      title: `${themes} Farbschemas`,
      text: 'Dein Imperium, deine Farben. Diese vier sind dabei, umschalten kannst du jederzeit.',
      alt: (theme) => `Die Kommandozentrale im Farbschema ${theme}.`,
    },
  },
  en: {
    text: 'Grow a space empire: settle quadrants, build fleets, research, spy, trade and attack. Play alone against the AI or online against others.',
    facts: ['Tick-based strategy game', 'Single-player or online', 'Account only for online play'],
    alt: 'Start screen in space: a planet with a ring, below it the name of the empire and the first races with drawings of their fleets.',
    sceneAlt: 'Terran fleet above a bright horizon, behind it a blue planet with a ring and a moon.',
    features: [
      {
        icon: 'tick',
        title: 'One tick after another',
        text: 'In every tick your empire produces, builds and researches. In single-player you decide when to move on. Online, time passes without you too, and orders wait in the queue.',
      },
      {
        icon: 'races',
        title: `${races} races`,
        text: 'Each has its own strengths and its own ships, from thrifty builders to masters of espionage. You design your emblem as well.',
      },
      {
        icon: 'spy',
        title: 'Spy before you strike',
        text: 'An attack only pays off if you know what to expect. Reports show afterwards what went well and what did not.',
      },
      {
        icon: 'research',
        title: 'Research with consequences',
        text: `${research} technologies in one tree. The ones you put first decide whether you trade, dig in or conquer.`,
      },
      {
        icon: 'alliance',
        title: 'Online with alliances',
        text: 'The shared worlds have seasons, alliances, a market and a chat. A name and a password are enough for an account.',
      },
      {
        icon: 'solo',
        title: 'Single-player without an account',
        text: 'Against the AI you start right away, and the game is saved in your browser. Missions guide you through the basics.',
      },
    ],
    titles: { screens: 'A look at the game' },
    screens: [
      ['ranking', 'The ranking: the larger the area, the more points'],
      ['report', 'The battle report shows what made the difference'],
      ['research', 'Every technology has a drawing of its own'],
    ],
    gallery: {
      title: `${races} races, ${races} fleets`,
      text: `Every race builds its own ships, plus a special ship no other race has. Here they are in front of their home worlds.`,
      alt: (race) => `Drawing of a fleet in front of its home world, race: ${race}.`,
    },
    looks: {
      title: `${themes} color themes`,
      text: 'Your empire, your colors. These four are among them, and you can switch at any time.',
      alt: (theme) => `The command center in the theme ${theme}.`,
    },
  },
};
