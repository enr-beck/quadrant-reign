import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App';
import { ErrorBoundary } from './components/ErrorBoundary';
import { browserStorage } from './game/useGame';
import { belongsToOverview, modeFromPath, startTarget } from './mode';
import { loadSite } from './site';
import { I18nContext } from './i18n/I18nContext';
import { createI18n, loadMessagesWithFallback } from './i18n/i18n';
import { officialTarget } from './move/address';
import { ImportPage } from './move/ImportPage';
import { MovePage } from './move/MovePage';
import { importFromHash } from './move/transfer';
import { listenForInstall, registerServiceWorker, setupInstalledApp } from './pwa';
import { applySettings, initialSettings } from './useSettings';
import './styles.css';
import './race-ui.css';
import './winter.css';
import './eggs.css';

const root = document.getElementById('root');
if (!root) throw new Error('#root fehlt in index.html');

// Vor dem ersten Rendern, damit nichts kurz in falscher Sprache oder Farbe erscheint
const settings = initialSettings();
applySettings(settings);
listenForInstall();
setupInstalledApp();

// Ansichten laden als eigene Chunks nach (0.90.0). Wurde inzwischen eine neue Version veröffentlicht, gibt es die
// Dateien der alten nicht mehr: dann neu laden statt einer leeren Ansicht. Höchstens einmal pro Minute, damit ein
// dauerhaft fehlender Chunk (z. B. offline ohne Service Worker) keine Endlosschleife auslöst.
const RELOAD_KEY = 'quadrant-reign-chunk-reload';
const RELOAD_PAUSE_MS = 60_000;
window.addEventListener('vite:preloadError', (event) => {
  const last = Number(sessionStorage.getItem(RELOAD_KEY) ?? 0);
  if (Date.now() - last < RELOAD_PAUSE_MS) return;
  try {
    sessionStorage.setItem(RELOAD_KEY, String(Date.now()));
  } catch {
    return; // Zeitpunkt nicht merkbar: nicht neu laden, sonst droht eine Endlosschleife (Fehlerseite greift)
  }
  event.preventDefault();
  window.location.reload();
});

// Phase 138: Ein Build für die alte Adresse (VITE_MOVED_TO) zeigt nur die Umzugsseite; die neue Adresse übernimmt
// mitgebrachte Daten (#import=…), bevor das Spiel den Speicher liest.
// Phase 172: Dasselbe zeigt der normale Build unter jeder anderen als der offiziellen Adresse (VITE_WEB_URL).
// Im Dev-Server (Browser-Tests) zusätzlich per ?movedTo=…, weil er die Umgebung nur beim Start liest; im Build entfällt das.
const movedTo =
  import.meta.env.VITE_MOVED_TO?.trim() ||
  (import.meta.env.DEV ? new URLSearchParams(window.location.search).get('movedTo') : null) ||
  officialTarget(import.meta.env.VITE_WEB_URL, window.location);
const imported = movedTo ? null : importFromHash(window.location.hash);

// Phase 165: Ein Build für alle Bereiche; der Pfad entscheidet zwischen Übersicht, Welt und Einzelspiel
const mode = modeFromPath(window.location.pathname);
const site = movedTo || imported ? null : loadSite(mode);

/** Von der Übersicht in die zuletzt gespielte Welt bzw. ins Einzelspiel; ein Reiter in der Adresse geht mit. */
async function redirectFromOverview(): Promise<boolean> {
  if (!site || mode.kind !== 'overview' || belongsToOverview(window.location.hash)) return false;
  const target = await startTarget(browserStorage(), async () => (await site).worlds);
  if (target) window.location.replace(target + window.location.hash);
  return target !== null;
}

async function start(container: HTMLElement): Promise<void> {
  if (await redirectFromOverview()) return;
  registerServiceWorker();
  // Nur die Texte der gewählten Sprache laden (eigenes Bündel); misslingt das, ersatzweise eine andere Sprache
  const [language, loaded] = await Promise.all([loadMessagesWithFallback(settings.language), site]);
  createRoot(container).render(
    <StrictMode>
      {movedTo || imported ? (
        <I18nContext.Provider value={createI18n(language)}>
          {movedTo ? <MovePage target={movedTo} /> : <ImportPage encoded={imported!} />}
        </I18nContext.Provider>
      ) : (
        <I18nContext.Provider value={createI18n(language)}>
          <ErrorBoundary>
            <App site={loaded!} />
          </ErrorBoundary>
        </I18nContext.Provider>
      )}
    </StrictMode>,
  );
}

start(root).catch((error: unknown) => console.error('Das Spiel konnte nicht starten', error));
