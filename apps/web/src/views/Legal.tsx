import type { ReactNode } from 'react';
import licenses from 'virtual:licenses';
import { useI18n } from '../i18n/I18nContext';
import { useImprint, type ImprintState } from '../legal/imprint';
import type { LegalPageId } from '../route';
import { VersionCredits } from '../components/VersionCredits';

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

/** Lizenztexte der ausgelieferten Bibliotheken (Phase 171), im englischen Original */
function Licenses() {
  return licenses.map(({ license, text, packages }) => (
    <section key={text}>
      <h2>{packages.map((p) => p.name).join(', ')}</h2>
      <p className="dim">
        {packages.map((p) => `${p.name} ${p.version}`).join(' · ')} ({license})
      </p>
      {/* Absätze statt fester Zeilenumbrüche: auf schmalen Bildschirmen sonst zerrissene Zeilen */}
      <div className="license-text" lang="en">
        {text.split(/\n\s*\n/).map((paragraph, i) => (
          <p key={i}>{paragraph}</p>
        ))}
      </div>
    </section>
  ));
}

/**
 * Datenschutzerklärung, Impressum (Phase 138) und Lizenzen (Phase 171): eigene Seiten über dem Spiel wie die Anleitung, vom Startbildschirm
 * und aus dem Spiel erreichbar. `backHref`: Rückweg, im Spiel der zuletzt offene Reiter.
 */
export function Legal({ page, inGame, backHref = '#', settingsMenu }: { page: LegalPageId; inGame: boolean; backHref?: string; settingsMenu?: ReactNode }) {
  const { m } = useI18n();
  const t = m.legal;
  const imprint = useImprint();
  const title = t[page].title;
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
          ) : page === 'licenses' ? (
            <>
              <p>{t.licenses.intro}</p>
              <Licenses />
            </>
          ) : (
            <>
              <h2>{t.imprint.lead}</h2>
              <Operator state={imprint} />
              <p>{t.imprint.note}</p>
            </>
          )}
          {page !== 'licenses' && <p className="dim">{t.updated}</p>}
          <LegalLinks base="" newTab={false} />
        </article>
        <p className="gameplay-foot">{back}</p>
      </main>
    </div>
  );
}

/**
 * Links zu Datenschutz, Impressum und Lizenzen (Startbildschirm, Spiel, Umzugsseite) und die Version dieses Builds.
 * Sie öffnen einen eigenen Tab (Phase 172), damit niemand das Spiel verlässt, und dort die Übersicht: In einer Welt würde
 * der zweite Tab dem ersten die Verbindung nehmen. `base`: Adresse, unter der die Seiten liegen.
 */
export function LegalLinks({ base = '/', newTab = true }: { base?: string; newTab?: boolean }) {
  const { m } = useI18n();
  const tab = newTab ? { target: '_blank', rel: 'noopener' } : {};
  return (
    <nav className="legal-links" aria-label={`${m.legal.privacyLink} · ${m.legal.imprintLink} · ${m.legal.licensesLink}`}>
      <a href={`${base}#privacy`} {...tab}>{m.legal.privacyLink}</a>
      <span aria-hidden="true"> · </span>
      <a href={`${base}#imprint`} {...tab}>{m.legal.imprintLink}</a>
      <span aria-hidden="true"> · </span>
      <a href={`${base}#licenses`} {...tab}>{m.legal.licensesLink}</a>
      <span aria-hidden="true"> · </span>
      <VersionCredits />
    </nav>
  );
}
