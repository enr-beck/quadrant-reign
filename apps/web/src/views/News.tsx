import { useEffect } from 'react';
import { Panel } from '../components/ui';
import type { GameApi } from '../game/useGame';
import { useI18n } from '../i18n/I18nContext';
import { NEWS } from '../news';
import { routeHash } from '../route';
import type { Navigate } from '../tabs';

/** Neuigkeiten; `sub` ist eine Version aus der Adresse (`#news/0.20.0`), zu der gesprungen wird. */
export function News({ sub }: { game?: GameApi; navigate: Navigate; sub?: string }) {
  const { m, fmtDateTime } = useI18n();
  const t = m.news;
  useEffect(() => {
    if (sub) document.getElementById(`news-${sub}`)?.scrollIntoView({ block: 'start' });
  }, [sub]);
  return (
    <div className="grid news">
      <Panel title={m.app.tabs.news}>
        <p className="dim">{t.intro}</p>
      </Panel>
      {NEWS.map(({ version, published }, i) => {
        const entry = t.entries[version];
        return (
          <section key={version} className="panel news-entry" aria-labelledby={`news-${version}`}>
            <header className="panel-head">
              <h2 id={`news-${version}`}>{entry.title}</h2>
              <span className="dim">
                <a href={routeHash('news', version)}>{t.version(version)}</a>
                {' · '}
                <time dateTime={published}>{fmtDateTime(published)}</time>
                {i === 0 && <span className="badge">{t.latest}</span>}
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
    </div>
  );
}
