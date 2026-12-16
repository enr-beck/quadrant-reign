import type { ReactNode } from 'react';
import { useI18n } from '../i18n/I18nContext';
import { useImprint, type ImprintState } from '../legal/imprint';
import type { LegalPageId } from '../route';
import { CURRENT_BUILD } from '../update';

/** Name, Anschrift und E-Mail des Betreibers aus `imprint.json`; fehlt die Datei, ein Hinweis statt leerer Zeilen. */
function Operator({ state }: { state: ImprintState }) {
  const { m } = useI18n();
  const t = m.legal;
  if (state.status === 'loading') return <p className="dim">{t.loading}</p>;
  if (state.status === 'missing')
    return (
      <p className="legal-missing" role="note">
        {t.missing}
      </p>
    );
  const { name, address, email } = state.imprint;
  return (
    <address className="legal-operator" data-testid="legal-operator">
      {name}
      {address.map((line) => (
        <span key={line}>
          <br />
          {line}
        </span>
      ))}
      <br />
      {t.emailLabel}: <a href={`mailto:${email}`}>{email}</a>
    </address>
  );
}

/**
 * Datenschutzerklärung und Impressum (Phase 138): eigene Seiten über dem Spiel wie die Anleitung, vom Startbildschirm
 * und aus dem Spiel erreichbar. `backHref`: Rückweg, im Spiel der zuletzt offene Reiter.
 */
export function Legal({ page, inGame, backHref = '#', settingsMenu }: { page: LegalPageId; inGame: boolean; backHref?: string; settingsMenu?: ReactNode }) {
  const { m } = useI18n();
  const t = m.legal;
  const imprint = useImprint();
  const title = page === 'privacy' ? t.privacy.title : t.imprint.title;
  const back = (
    <a className="button" href={backHref}>
      {inGame ? t.backToGame : t.backToStart}
    </a>
  );
  return (
    <div className="app gameplay-page legal-page">
      <header className="top">
        <span className="logo small">QUADRANT REIGN</span>
        <span className="spacer" />
        <nav className="gameplay-nav" aria-label={title}>
          {back}
          {settingsMenu}
        </nav>
      </header>
      <main className="content">
        <article className="panel legal-doc" data-testid={`legal-${page}`}>
          <h1>{title}</h1>
          {page === 'privacy' ? (
            <>
              <p>{t.privacy.intro}</p>
              <h2>{t.privacy.controllerTitle}</h2>
              <p>{t.privacy.controllerIntro}</p>
              <Operator state={imprint} />
              {t.privacy.sections.map((section) => (
                <section key={section.title}>
                  <h2>{section.title}</h2>
                  {section.paragraphs.map((p) => (
                    <p key={p}>{p}</p>
                  ))}
                </section>
              ))}
            </>
          ) : (
            <>
              <h2>{t.imprint.lead}</h2>
              <Operator state={imprint} />
              <p>{t.imprint.note}</p>
            </>
          )}
          <p className="dim">{t.updated}</p>
          <LegalLinks />
        </article>
        <p className="gameplay-foot">{back}</p>
      </main>
    </div>
  );
}

/**
 * Links zu Datenschutz und Impressum (Startbildschirm, Spiel, Umzugsseite) und die Version dieses Builds.
 * `base`: Adresse der Seiten, sonst diese Seite.
 */
export function LegalLinks({ base = '' }: { base?: string }) {
  const { m } = useI18n();
  return (
    <nav className="legal-links" aria-label={`${m.legal.privacyLink} · ${m.legal.imprintLink}`}>
      <a href={`${base}#privacy`}>{m.legal.privacyLink}</a>
      <span aria-hidden="true"> · </span>
      <a href={`${base}#imprint`}>{m.legal.imprintLink}</a>
      <span aria-hidden="true"> · </span>
      <span className="legal-version">{m.legal.versionLabel(CURRENT_BUILD.version)}</span>
    </nav>
  );
}
