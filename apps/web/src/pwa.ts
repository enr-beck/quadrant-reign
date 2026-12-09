/**
 * Installierbare App (0.57.2): registriert den beim Build erzeugten Service Worker (`sw.js`). Im Dev-Server und in
 * Browsern ohne Service Worker passiert nichts; das Spiel läuft dann wie bisher.
 */
export function registerServiceWorker(): void {
  if (!import.meta.env.PROD || typeof navigator === 'undefined' || !('serviceWorker' in navigator)) return;
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js').catch(() => {
      // z. B. in privaten Fenstern gesperrt – ohne Offline-Betrieb weiterspielen
    });
  });
}
