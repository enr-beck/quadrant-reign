import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App';
import { loadMessagesWithFallback } from './i18n/i18n';
import { listenForInstall, registerServiceWorker } from './pwa';
import { applySettings, initialSettings } from './useSettings';
import './styles.css';

const root = document.getElementById('root');
if (!root) throw new Error('#root fehlt in index.html');

// Vor dem ersten Rendern, damit nichts kurz in falscher Sprache oder Farbe erscheint
const settings = initialSettings();
applySettings(settings);
registerServiceWorker();
listenForInstall();

// Ansichten laden als eigene Chunks nach (0.90.0). Wurde inzwischen eine neue Version veröffentlicht, gibt es die
// Dateien der alten nicht mehr: dann neu laden statt einer leeren Ansicht. Höchstens einmal pro Minute, damit ein
// dauerhaft fehlender Chunk (z. B. offline ohne Service Worker) keine Endlosschleife auslöst.
const RELOAD_KEY = 'quadrant-reign-chunk-reload';
const RELOAD_PAUSE_MS = 60_000;
window.addEventListener('vite:preloadError', (event) => {
  const last = Number(sessionStorage.getItem(RELOAD_KEY) ?? 0);
  if (Date.now() - last < RELOAD_PAUSE_MS) return;
  sessionStorage.setItem(RELOAD_KEY, String(Date.now()));
  event.preventDefault();
  window.location.reload();
});

// Nur die Texte der gewählten Sprache laden (eigenes Bündel); misslingt das, ersatzweise eine andere Sprache
loadMessagesWithFallback(settings.language).then(
  () =>
    createRoot(root).render(
      <StrictMode>
        <App />
      </StrictMode>,
    ),
  (error: unknown) => console.error('Sprachdateien konnten nicht geladen werden', error),
);
