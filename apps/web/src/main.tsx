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
