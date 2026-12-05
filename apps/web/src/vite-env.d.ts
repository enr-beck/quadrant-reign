/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** Adresse des Spielservers, z. B. ws://localhost:8787 (optional) */
  readonly VITE_GAME_SERVER_URL?: string;
}

/** Version und Build-Kennung dieses Clients (vite.config.ts) */
declare const __APP_VERSION__: string;
declare const __APP_BUILD__: string;
