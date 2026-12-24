/**
 * Spanish texts (español) – must match the structure of de.ts (checked by the type checker).
 * The texts are split by area into `es/<area>.ts` and assembled here. News entries stay German/English only.
 */
import type { Messages } from './de.ts';
import { common, races, buildings, ships, research, raceGuide, modifiers, reasons, missions, events, hostileNotice, revengeNotice, threatNotice } from './es/game.ts';
import { online, away, feedback, app, account, settings, notify, status, seasonEnd, newSeason, emblem, update, failure, install, move, moveImport, winter, eggs, achievements } from './es/app.ts';
import { newGame, quests } from './es/start.ts';
import { help, gameplay } from './es/help.ts';
import { chart, overview, queue, inProgress, quadrants, shipyard, market, researchView, ranking, quadrantIntel, galaxy, alliance } from './es/views.ts';
import { chat } from './es/chat.ts';
import { adminChatReports, adminFeedback, adminDetail, admin, adminSeasons, adminHostility, adminSettings } from './es/admin.ts';
import { reports, calculator } from './es/reports.ts';
import { news } from './es/news.ts';
import { legal } from './es/legal.ts';

export const es: Messages = {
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
