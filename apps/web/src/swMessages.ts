/**
 * Nachrichten zwischen Seite und Service Worker. Eigene Datei ohne weitere Abhängigkeiten, damit sie sowohl der
 * Client (src/pwa.ts) als auch das Build-Plugin (build/serviceWorker.ts) importieren kann.
 */

/** Client → wartender Service Worker: jetzt übernehmen („Jetzt neu laden“ im Hinweis auf eine neue Version). */
export const SKIP_WAITING_MESSAGE = 'SKIP_WAITING';
