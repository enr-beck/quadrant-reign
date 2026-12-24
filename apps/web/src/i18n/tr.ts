/**
 * Turkish texts (Türkçe) – must match the structure of de.ts (checked by the type checker).
 * The texts are split by area into `tr/<area>.ts` and assembled here.
 */
import type { Messages } from './de.ts';
import { common, races, buildings, ships, research, raceGuide, modifiers, reasons, missions, events, hostileNotice, revengeNotice, threatNotice } from './tr/game.ts';
import { online, away, feedback, app, account, settings, notify, status, seasonEnd, newSeason, emblem, update, failure, install, move, moveImport, winter, eggs, achievements } from './tr/app.ts';
import { newGame, quests } from './tr/start.ts';
import { help, gameplay } from './tr/help.ts';
import { chart, overview, queue, inProgress, quadrants, shipyard, market, researchView, ranking, quadrantIntel, galaxy, alliance } from './tr/views.ts';
import { chat } from './tr/chat.ts';
import { adminChatReports, adminFeedback, adminDetail, admin, adminSeasons, adminHostility, adminSettings } from './tr/admin.ts';
import { reports, calculator } from './tr/reports.ts';
import { news } from './tr/news.ts';
import { legal } from './tr/legal.ts';

export const tr: Messages = {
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
