import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App';
import { listenForInstall, registerServiceWorker } from './pwa';
import { applySettings, initialSettings } from './useSettings';
import './styles.css';

const root = document.getElementById('root');
if (!root) throw new Error('#root fehlt in index.html');

// Vor dem ersten Rendern, damit nichts kurz in falscher Sprache oder Farbe erscheint
applySettings(initialSettings());
registerServiceWorker();
listenForInstall();

createRoot(root).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
