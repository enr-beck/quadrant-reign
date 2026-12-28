/**
 * English texts – must match the structure of de.ts (checked by the type checker).
 * The texts are split by area into `en/<area>.ts` and assembled here.
 */
import type { Messages } from './de.ts';
import { common, races, buildings, ships, research, raceGuide, modifiers, reasons, missions, events, hostileNotice, revengeNotice, threatNotice } from './en/game.ts';
import { online, away, feedback, app, account, settings, notify, status, seasonEnd, newSeason, emblem, update, failure, install, move, moveImport, winter, eggs, achievements } from './en/app.ts';
import { newGame, quests } from './en/start.ts';
import { help, gameplay } from './en/help.ts';
import { chart, overview, queue, inProgress, quadrants, shipyard, market, researchView, ranking, quadrantIntel, galaxy, alliance } from './en/views.ts';
import { chat } from './en/chat.ts';
import { adminChatReports, adminFeedback, adminDetail, admin, adminSeasons, adminHostility, adminSettings } from './en/admin.ts';
import { reports, calculator } from './en/reports.ts';
import { news } from './en/news.ts';
import { legal } from './en/legal.ts';

export const en: Messages = {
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
