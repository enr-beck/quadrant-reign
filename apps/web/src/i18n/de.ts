/**
 * Deutsche Texte. Diese Datei legt die Struktur fest (Typ `Messages`); jede weitere Sprache
 * muss sie vollständig erfüllen – fehlende Texte meldet der Typecheck.
 * Zahlen kommen bereits formatiert als Text an (Formatierung je Sprache in i18n.ts).
 *
 * Die Texte stehen nach Bereichen getrennt in `de/<bereich>.ts`; hier werden sie
 * in fester Reihenfolge zusammengesetzt. Neue Abschnitte im passenden Bereich anlegen
 * und hier sowie in en.ts eintragen.
 */
import { common, races, buildings, ships, research, raceGuide, modifiers, reasons, missions, events, hostileNotice, revengeNotice, threatNotice } from './de/game.ts';
import { online, away, feedback, app, account, settings, notify, status, seasonEnd, newSeason, emblem, update, failure, install, move, moveImport, winter, eggs, achievements } from './de/app.ts';
import { newGame, quests } from './de/start.ts';
import { help, gameplay } from './de/help.ts';
import { chart, overview, queue, inProgress, quadrants, shipyard, market, researchView, ranking, quadrantIntel, galaxy, alliance } from './de/views.ts';
import { chat } from './de/chat.ts';
import { adminChatReports, adminFeedback, adminDetail, admin, adminSeasons, adminHostility, adminSettings } from './de/admin.ts';
import { reports, calculator } from './de/reports.ts';
import { news } from './de/news.ts';
import { legal } from './de/legal.ts';

export type { HelpValues } from './de/help.ts';

export const de = {
  common,
  races,
  buildings,
  ships,
  research,
  raceGuide,
  modifiers,
  reasons,
  online,
  missions,
  events,
  hostileNotice,
  revengeNotice,
  threatNotice,
  away,
  feedback,
  app,
  account,
  settings,
  notify,
  status,
  seasonEnd,
  newSeason,
  emblem,
  newGame,
  quests,
  help,
  chart,
  overview,
  queue,
  inProgress,
  quadrants,
  shipyard,
  market,
  researchView,
  ranking,
  quadrantIntel,
  galaxy,
  alliance,
  gameplay,
  chat,
  adminChatReports,
  adminFeedback,
  adminDetail,
  admin,
  adminSeasons,
  adminHostility,
  adminSettings,
  update,
  failure,
  install,
  move,
  moveImport,
  winter,
  eggs,
  achievements,
  legal,
  news,
  reports,
  calculator,
};

export type Messages = typeof de;
