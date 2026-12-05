/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** Adresse des Spielservers, z. B. ws://localhost:8787 (optional) */
  readonly VITE_GAME_SERVER_URL?: string;
}
