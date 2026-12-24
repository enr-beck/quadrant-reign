/**
 * Polish texts – must match the structure of de.ts (checked by the type checker).
 * The texts are split by area into `pl/<area>.ts` and assembled here.
 * News entries (newsEntries.ts) stay German/English only.
 */
import type { Messages } from './de.ts';
import { common, races, buildings, ships, research, raceGuide, modifiers, reasons, missions, events, hostileNotice, revengeNotice, threatNotice } from './pl/game.ts';
import { online, away, feedback, app, account, settings, notify, status, seasonEnd, newSeason, emblem, update, failure, install, move, moveImport, winter, eggs, achievements } from './pl/app.ts';
import { newGame, quests } from './pl/start.ts';
import { help, gameplay } from './pl/help.ts';
import { chart, overview, queue, inProgress, quadrants, shipyard, market, researchView, ranking, quadrantIntel, galaxy, alliance } from './pl/views.ts';
import { chat } from './pl/chat.ts';
import { adminChatReports, adminFeedback, adminDetail, admin, adminSeasons, adminHostility, adminSettings } from './pl/admin.ts';
import { reports, calculator } from './pl/reports.ts';
import { news } from './pl/news.ts';
import { legal } from './pl/legal.ts';

export const pl: Messages = {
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
