/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** Adresse des Spielservers, z. B. ws://localhost:8787 (optional) */
  readonly VITE_GAME_SERVER_URL?: string;
  /** "true" zeigt beim Online-Start ein Feld für die Serveradresse (nur Tests); sonst gilt immer VITE_GAME_SERVER_URL */
  readonly VITE_SERVER_SELECTION?: string;
  /** Nur im Build für die alte Adresse (GitHub Pages, Phase 138): neue Adresse des Spiels; zeigt statt des Spiels die Umzugsseite */
  readonly VITE_MOVED_TO?: string;
  /** Offizielle Adresse des Spiels (Phase 172); unter jeder anderen zeigt der Build die Umzugsseite. Ohne Angabe überall das Spiel */
  readonly VITE_WEB_URL?: string;
}

/** Version und Build-Kennung dieses Clients (vite.config.ts) */
declare const __APP_VERSION__: string;
declare const __APP_BUILD__: string;

/** Spielanleitung als HTML je Sprache (apps/web/build/gameplayDocs.ts) */
declare module 'virtual:licenses' {
  const licenses: import('./legal/licenses').LicenseGroup[];
  export default licenses;
}

declare module 'virtual:gameplay-docs' {
  const docs: Record<'de' | 'en', string>;
  export default docs;
}
