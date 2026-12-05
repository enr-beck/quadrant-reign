import type { ReactNode } from 'react';
import docs from 'virtual:gameplay-docs';
import { useI18n } from '../i18n/I18nContext';

/**
 * Spielanleitung aus docs/gameplay*.md, beim Build in HTML umgewandelt. Der Inhalt stammt aus dem Repository,
 * nicht von Spielern, und darf deshalb als HTML eingesetzt werden.
 */
export default function Gameplay({ inGame, settingsMenu }: { inGame: boolean; settingsMenu?: ReactNode }) {
  const { m, lang } = useI18n();
  const t = m.gameplay;
  const back = (
    <a className="button" href="#">
      {inGame ? t.backToGame : t.backToStart}
    </a>
  );
  return (
    <div className="app gameplay-page">
      <header className="top">
        <span className="logo small">QUADRANT REIGN</span>
        <span className="spacer" />
        <nav className="gameplay-nav" aria-label={t.title}>
          {back}
          {settingsMenu}
        </nav>
      </header>
      <main className="content">
        <article className="panel gameplay-doc" dangerouslySetInnerHTML={{ __html: docs[lang] }} />
        <p className="gameplay-foot">{back}</p>
      </main>
    </div>
  );
}
