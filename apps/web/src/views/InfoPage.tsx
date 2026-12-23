import type { ReactNode } from 'react';
import { useI18n } from '../i18n/I18nContext';

/**
 * Eigene Seite ohne laufendes Spiel (Hilfe, Neuigkeiten; 0.63.1): Kopfzeile wie die Anleitung mit Rückweg zum
 * Startbildschirm und Einstellungsmenü. Im Spiel sind dieselben Inhalte normale Reiter.
 */
export function InfoPage({ title, settingsMenu, children }: { title: string; settingsMenu?: ReactNode; children: ReactNode }) {
  const { m } = useI18n();
  const back = (
    <a className="button" href="#">
      {m.gameplay.backToStart}
    </a>
  );
  return (
    <div className="app gameplay-page info-page">
      <header className="top">
        <span className="logo small">QUADRANT REIGN</span>
        <span className="spacer" />
        <nav className="gameplay-nav" aria-label={title}>
          {back}
          {settingsMenu}
        </nav>
      </header>
      <main className="content">
        <h1 className="sr-only">{title}</h1>
        {children}
        <p className="gameplay-foot">{back}</p>
      </main>
    </div>
  );
}
