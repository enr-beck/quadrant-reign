import { defineConfig } from 'vitest/config';

/**
 * Alle Unit-Tests in einem Lauf (`npm test`): Vitest verteilt die Dateien der drei Workspaces gemeinsam auf die
 * Prozessorkerne, statt die Workspaces nacheinander zu testen. Jeder Workspace behält seine eigene Konfiguration;
 * einzelne Workspaces weiter mit `npm test -w <workspace>`.
 */
export default defineConfig({
  test: {
    projects: ['packages/game-core', 'apps/server', 'apps/web'],
  },
});
