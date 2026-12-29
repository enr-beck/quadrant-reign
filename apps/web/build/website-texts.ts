/**
 * Texte über das Spiel für die Seite auf softcapgames.com, deutsch und englisch. Zahlen kommen aus den Konstanten,
 * damit sie immer stimmen.
 */
import { RACE_IDS, RESEARCH_IDS } from '@quadrant-reign/game-core';
import type { ContentLanguage } from '../src/i18n/i18n';
import { THEME_IDS } from '../src/theme/themes';

const races = RACE_IDS.length;
const research = RESEARCH_IDS.length;
const themes = THEME_IDS.length;

export interface WebsiteTexts {
  /** Steht auch auf der Startseite der Website. */
  text: string;
  facts: string[];
  /** Beschreibt das erste Bild. */
  alt: string;
  features: { title: string; text: string }[];
  /** Bilder vom Smartphone: Datei in docs/screenshots/<sprache> und Bildunterschrift. */
  screens: [file: string, caption: string][];
  gallery: { title: string; text: string; pictures: [file: string, caption: string][] };
}

export const websiteTexts: Record<ContentLanguage, WebsiteTexts> = {
  de: {
    text: 'Lass ein Weltraumimperium wachsen: Quadranten besiedeln, Flotten bauen, forschen, spionieren, handeln und angreifen. Allein gegen die KI oder online gegen andere.',
    facts: ['Tick-basiertes Strategiespiel', 'Allein oder online', 'Konto nur für das Online-Spiel'],
    alt: 'Startbildschirm im All: ein Planet mit Ring, darunter der Name des Imperiums und die ersten Rassen mit gezeichneten Flotten.',
    features: [
      {
        title: 'Ein Tick nach dem anderen',
        text: 'In jedem Tick produziert dein Imperium, baut und forscht. Allein bestimmst du selbst, wann es weitergeht. Online läuft die Zeit auch ohne dich, und Aufträge warten in der Schlange.',
      },
      {
        title: `${races} Rassen`,
        text: 'Jede hat eigene Stärken und eigene Schiffe, von sparsamen Baumeistern bis zu Meistern der Spionage. Dazu entwirfst du dein Wappen.',
      },
      {
        title: 'Spionieren, bevor es knallt',
        text: 'Ein Angriff lohnt sich nur, wenn du weißt, was dich erwartet. Berichte zeigen danach, was gut lief und was nicht.',
      },
      {
        title: 'Forschung mit Folgen',
        text: `${research} Forschungen in einem Baum. Welche du vorziehst, entscheidet, ob du handelst, dich verschanzt oder eroberst.`,
      },
      {
        title: 'Online mit Allianzen',
        text: 'In den gemeinsamen Welten gibt es Seasons, Allianzen, einen Markt und einen Chat. Für das Konto reichen Name und Passwort.',
      },
      {
        title: 'Einzelspiel ohne Konto',
        text: 'Gegen die KI spielst du sofort los, der Spielstand bleibt in deinem Browser. Aufträge führen dich am Anfang durch alles Wichtige.',
      },
    ],
    screens: [
      ['12-mobile-command-center', 'Die Kommandozentrale auf dem Smartphone'],
      ['13-mobile-market', 'Der Markt für unterwegs'],
    ],
    gallery: {
      title: 'Ein Blick ins Imperium',
      text: `Tabellen, Kurven und Berichte, wie es sich für ein Browsergame gehört. Die Oberfläche gibt es in ${themes} Farbschemas.`,
      pictures: [
        ['09-ranking', 'Rangliste mit allen Imperien'],
        ['18-themes', `Vier von ${themes} Farbschemas`],
        ['15-emblem', 'Das eigene Wappen entwerfen'],
        ['21-chat', 'Chat, auch nur für die Allianz'],
      ],
    },
  },
  en: {
    text: 'Grow a space empire: settle quadrants, build fleets, research, spy, trade and attack. Play alone against the AI or online against others.',
    facts: ['Tick-based strategy game', 'Single-player or online', 'Account only for online play'],
    alt: 'Start screen in space: a planet with a ring, below it the name of the empire and the first races with drawings of their fleets.',
    features: [
      {
        title: 'One tick after another',
        text: 'In every tick your empire produces, builds and researches. In single-player you decide when to move on. Online, time passes without you too, and orders wait in the queue.',
      },
      {
        title: `${races} races`,
        text: 'Each has its own strengths and its own ships, from thrifty builders to masters of espionage. You design your emblem as well.',
      },
      {
        title: 'Spy before you strike',
        text: 'An attack only pays off if you know what to expect. Reports show afterwards what went well and what did not.',
      },
      {
        title: 'Research with consequences',
        text: `${research} technologies in one tree. The ones you put first decide whether you trade, dig in or conquer.`,
      },
      {
        title: 'Online with alliances',
        text: 'The shared worlds have seasons, alliances, a market and a chat. A name and a password are enough for an account.',
      },
      {
        title: 'Single-player without an account',
        text: 'Against the AI you start right away, and the game is saved in your browser. Missions guide you through the basics.',
      },
    ],
    screens: [
      ['12-mobile-command-center', 'The command center on a smartphone'],
      ['13-mobile-market', 'The market on the go'],
    ],
    gallery: {
      title: 'A look inside the empire',
      text: `Tables, charts and reports, just as a browser game should have them. The interface comes in ${themes} color themes.`,
      pictures: [
        ['09-ranking', 'Ranking with all empires'],
        ['18-themes', `Four of ${themes} color themes`],
        ['15-emblem', 'Design your own emblem'],
        ['21-chat', 'Chat, also just for the alliance'],
      ],
    },
  },
};
