import { useEffect, useState } from 'react';
import { Panel } from '../components/ui';
import type { GameApi } from '../game/useGame';
import { useI18n } from '../i18n/I18nContext';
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

/** Neuigkeiten, neueste zuerst, je Seite zehn Versionen; `sub` ist eine Version aus der Adresse (`#news/0.20.0`), zu der gesprungen wird. */
export function News({ navigate, sub }: { game?: GameApi; navigate: Navigate; sub?: string }) {
  const { m, fmt, fmtDateTime } = useI18n();
  const t = m.news;
  const pages = Math.max(1, Math.ceil(NEWS.length / NEWS_PAGE_SIZE));
  const [page, setPage] = useState(() => pageOf(sub));
  useEffect(() => {
    if (!sub) return;
    setPage(pageOf(sub));
  }, [sub]);
  useEffect(() => {
    if (sub) document.getElementById(`news-${sub}`)?.scrollIntoView({ block: 'start' });
  }, [sub, page]);

  const goTo = (next: number) => {
    setPage(next);
    // Sprungziel aus der Adresse verwerfen, sonst springt die Ansicht beim Zurückblättern wieder dorthin
    if (sub) navigate('news');
    window.scrollTo({ top: 0 });
  };
  const pager = (
    <nav className="pager" aria-label={t.pager.label}>
      <button type="button" onClick={() => goTo(page - 1)} disabled={page === 0}>
        {t.pager.previous}
      </button>
      <span className="dim">{t.pager.page(fmt(page + 1), fmt(pages))}</span>
      <button type="button" onClick={() => goTo(page + 1)} disabled={page >= pages - 1}>
        {t.pager.next}
      </button>
    </nav>
  );
  const start = page * NEWS_PAGE_SIZE;

  return (
    <div className="grid news">
      <Panel title={m.app.tabs.news}>
        <p className="dim">{t.intro}</p>
        {pages > 1 && pager}
      </Panel>
      {NEWS.slice(start, start + NEWS_PAGE_SIZE).map(({ version, published }, i) => {
        const entry = t.entries[version];
        return (
          <section key={version} className="panel news-entry" aria-labelledby={`news-${version}`}>
            <header className="panel-head">
              <h2 id={`news-${version}`}>{entry.title}</h2>
              <span className="dim">
                <a href={routeHash('news', version)}>{t.version(version)}</a>
                {' · '}
                <time dateTime={published}>{fmtDateTime(published)}</time>
                {start + i === 0 && <span className="badge">{t.latest}</span>}
              </span>
            </header>
            <ul>
              {entry.items.map((item) => (
                <li key={item.text} className="news-item">
                  <span className={`news-kind ${item.kind}`}>{t.kinds[item.kind]}</span> {item.text}
                </li>
              ))}
            </ul>
          </section>
        );
      })}
      {pages > 1 && <div className="panel news-pager-bottom">{pager}</div>}
    </div>
  );
}
