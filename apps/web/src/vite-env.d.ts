/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** Adresse des Spielservers, z. B. ws://localhost:8787 (optional) */
  readonly VITE_GAME_SERVER_URL?: string;
  /** "true" zeigt beim Online-Start ein Feld für die Serveradresse (nur Tests); sonst gilt immer VITE_GAME_SERVER_URL */
  readonly VITE_SERVER_SELECTION?: string;
}

/** Version und Build-Kennung dieses Clients (vite.config.ts) */
declare const __APP_VERSION__: string;
declare const __APP_BUILD__: string;

/** Spielanleitung als HTML je Sprache (apps/web/build/gameplayDocs.ts) */
declare module 'virtual:gameplay-docs' {
  const docs: Record<'de' | 'en', string>;
  export default docs;
}
