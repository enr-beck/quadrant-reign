import { useEffect, useState } from 'react';
import { Panel } from '../components/ui';
import type { GameApi } from '../game/useGame';
import { useI18n } from '../i18n/I18nContext';
import { loadedNewsEntries, loadNewsEntries, type Language } from '../i18n/i18n';
import type { NewsEntries } from '../i18n/de/newsEntries';
import { NEWS } from '../news';
import { routeHash } from '../route';
import type { Navigate } from '../tabs';

/** Versionen je Seite (nur Darstellung, kein Balancing). */
export const NEWS_PAGE_SIZE = 10;

/** Seite (ab 0), auf der eine Version steht; unbekannte Versionen landen auf der ersten Seite. */
function pageOf(version: string | undefined): number {
  const index = version ? NEWS.findIndex((n) => n.version === version) : -1;
  return index < 0 ? 0 : Math.floor(index / NEWS_PAGE_SIZE);
}

/**
 * Einträge der Neuigkeiten in der Sprache `lang`; sie sind ein eigenes Bündel und werden erst hier geladen.
 * `'failed'` nach einem Ladefehler, `retry` versucht es erneut.
 */
function useNewsEntries(lang: Language): { entries: NewsEntries | undefined; failed: boolean; retry: () => void } {
  const [, setLoaded] = useState(0);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const entries = loadedNewsEntries(lang);
  useEffect(() => {
    if (loadedNewsEntries(lang)) return;
    let active = true;
    setFailed(false);
    loadNewsEntries(lang).then(
      () => {
        if (active) setLoaded((n) => n + 1);
      },
      () => {
        if (active) setFailed(true);
      },
    );
    return () => {
      active = false;
    };
  }, [lang, attempt]);
  return { entries, failed: failed && !entries, retry: () => setAttempt((n) => n + 1) };
}

/** Neuigkeiten, neueste zuerst, je Seite zehn Versionen; `sub` ist eine Version aus der Adresse (`#news/0.20.0`), zu der gesprungen wird. */
export function News({ navigate, sub }: { game?: GameApi; navigate: Navigate; sub?: string }) {
  const { m, fmt, fmtDateTime, lang } = useI18n();
  const t = m.news;
  const { entries, failed, retry } = useNewsEntries(lang);
  const pages = Math.max(1, Math.ceil(NEWS.length / NEWS_PAGE_SIZE));
  const [page, setPage] = useState(() => pageOf(sub));
  // Aufgeklappt (0.90.1): die neueste Version und das Sprungziel aus der Adresse; ältere Versionen nur als Kopfzeile
  const [expanded, setExpanded] = useState<ReadonlySet<string>>(() => new Set([NEWS[0]?.version, sub].filter((v): v is string => !!v)));
  const toggle = (version: string) =>
    setExpanded((prev) => {
      const next = new Set(prev);
      if (!next.delete(version)) next.add(version);
      return next;
    });
  useEffect(() => {
    if (!sub) return;
    setPage(pageOf(sub));
    setExpanded((prev) => (prev.has(sub) ? prev : new Set(prev).add(sub)));
  }, [sub]);
  useEffect(() => {
    if (sub) document.getElementById(`news-${sub}`)?.scrollIntoView({ block: 'start' });
  }, [sub, page, entries]);

  const goTo = (next: number) => {
    setPage(next);
    // Sprungziel aus der Adresse verwerfen, sonst springt die Ansicht beim Zurückblättern wieder dorthin
    if (sub) navigate('news');
    window.scrollTo({ top: 0 });
  };
  const start = page * NEWS_PAGE_SIZE;
  const shown = NEWS.slice(start, start + NEWS_PAGE_SIZE);
  // Älteste bis neueste Version der Seite (die Liste steht neueste zuerst)
  const allOpen = shown.every((n) => expanded.has(n.version));
  const setAll = (open: boolean) =>
    setExpanded((prev) => {
      const next = new Set(prev);
      for (const n of shown) {
        if (open) next.add(n.version);
        else next.delete(n.version);
      }
      return next;
    });
  const oldest = shown[shown.length - 1]?.version;
  const newest = shown[0]?.version;
  const pager = (
    <nav className="pager" aria-label={t.pager.label}>
      <button type="button" onClick={() => goTo(page - 1)} disabled={page === 0}>
        {t.pager.previous}
      </button>
      <span className="dim pager-info">
        {t.pager.page(fmt(page + 1), fmt(pages))}
        {oldest && newest && <span className="pager-range">{t.pager.range(oldest, newest)}</span>}
      </span>
      <button type="button" onClick={() => goTo(page + 1)} disabled={page >= pages - 1}>
        {t.pager.next}
      </button>
    </nav>
  );

  return (
    <div className="grid news">
      <Panel title={m.app.tabs.news}>
        <p className="dim">{t.intro}</p>
        {entries && (
          <p>
            <button type="button" onClick={() => setAll(!allOpen)}>
              {allOpen ? t.collapseAll : t.expandAll}
            </button>
          </p>
        )}
        {pages > 1 && pager}
        {!entries && !failed && (
          <p className="dim" role="status">
            {t.loading}
          </p>
        )}
        {failed && (
          <p className="notice" role="alert">
            {t.loadFailed}{' '}
            <button type="button" onClick={retry}>
              {t.retry}
            </button>
          </p>
        )}
      </Panel>
      {entries && shown.map(({ version, published }, i) => {
        const entry = entries[version];
        const open = expanded.has(version);
        return (
          <section key={version} className={open ? 'panel news-entry' : 'panel news-entry collapsed'} aria-labelledby={`news-${version}`}>
            <header className="panel-head">
              <h2 id={`news-${version}`}>
                <button type="button" className="panel-toggle" aria-expanded={open} title={open ? m.common.collapse : m.common.expand} onClick={() => toggle(version)}>
                  {/* Pfeil per CSS (::before) wie in Panel, kein zusätzliches Zeichen */}
                  <span className="panel-toggle-mark" aria-hidden="true" />
                  {entry.title}
                </button>
              </h2>
              <span className="dim">
                <a href={routeHash('news', version)}>{t.version(version)}</a>
                {' · '}
                <time dateTime={published}>{fmtDateTime(published)}</time>
                {start + i === 0 && <span className="badge">{t.latest}</span>}
              </span>
            </header>
            {open && (
              <ul>
                {entry.items.map((item) => (
                  <li key={item.text} className="news-item">
                    <span className={`news-kind ${item.kind}`}>{t.kinds[item.kind]}</span> {item.text}
                    {item.values && (
                      <ul className="news-values" aria-label={t.values.label}>
                        {item.values.map((v) => (
                          <li key={v.label} className="news-value">
                            <span className="news-value-label">{v.label}</span>{' '}
                            <span className="news-value-change">
                              <span className="sr-only">{t.values.before} </span>
                              <span className="news-value-before">{v.before}</span>
                              <span className="news-value-arrow" aria-hidden="true">
                                {' → '}
                              </span>
                              <span className="sr-only">, {t.values.after} </span>
                              <span className="news-value-after">{v.after}</span>
                            </span>
                          </li>
                        ))}
                      </ul>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </section>
        );
      })}
      {entries && pages > 1 && <div className="panel news-pager-bottom">{pager}</div>}
    </div>
  );
}
