import { describe, expect, it } from 'vitest';
import { HANDLERS } from '../src/handlers';

describe('Verteiltabelle der Client-Nachrichten', () => {
  it('prüft Beitritt und Admin-Recht je Nachrichtentyp an einer Stelle', () => {
    const needs = Object.fromEntries(Object.entries(HANDLERS).map(([type, handler]) => [type, handler.needs ?? 'none']));
    expect(needs).toEqual({
      AUTH: 'none',
      LOGOUT: 'none',
      CHANGE_PASSWORD: 'none',
      DELETE_ACCOUNT: 'none',
      EXPORT_DATA: 'none',
      PUSH_SUBSCRIBE: 'none',
      PUSH_UNSUBSCRIBE: 'none',
      JOIN: 'none',
      FEEDBACK: 'none',
      // Phase 88: öffentliche Season-Übersicht der Startseite
      SEASONS_INFO_QUERY: 'none',
      ACTION: 'joined',
      CHAT_SEND: 'joined',
      CHAT_ROOM: 'joined',
      CHAT_OLDER: 'joined',
      CHAT_REACT: 'joined',
      CHAT_BLOCK: 'joined',
      CHAT_REPORT: 'joined',
      REPORTS_QUERY: 'joined',
      ADMIN_ACTION: 'admin',
      ADMIN_CHAT_REPORT_DONE: 'admin',
      ADMIN_FEEDBACK_READ: 'admin',
      ADMIN_HOSTILE_QUERY: 'admin',
      ADMIN_EMPIRE_QUERY: 'admin',
      ADMIN_SEASONS_QUERY: 'admin',
      ADMIN_SEASON_QUERY: 'admin',
      ADMIN_SEASON_ARCHIVE: 'admin',
      ADMIN_SEASON_NEW: 'admin',
      ACCOUNT_SEASONS_QUERY: 'none',
      ACHIEVEMENTS_QUERY: 'none',
      ADMIN_SEASON_SCHEDULE: 'admin',
      ADMIN_WORLD_OPENING: 'admin',
      ADMIN_SETTINGS_QUERY: 'admin',
      ADMIN_SETTING_SET: 'admin',
      ADMIN_RESET_PASSWORD: 'admin',
    });
  });
});
