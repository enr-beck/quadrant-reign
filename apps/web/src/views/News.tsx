import { Panel } from '../components/ui';
import type { GameApi } from '../game/useGame';
import { useI18n } from '../i18n/I18nContext';
import { NEWS } from '../news';
import type { Navigate } from '../tabs';

export function News(_props: { game: GameApi; navigate: Navigate }) {
  const { m, fmtDate } = useI18n();
  const t = m.news;
  return (
    <div className="grid news">
      <Panel title={m.app.tabs.news}>
        <p className="dim">{t.intro}</p>
      </Panel>
      {NEWS.map(({ version, date }, i) => {
        const entry = t.entries[version];
        return (
          <section key={version} className="panel news-entry" aria-labelledby={`news-${version}`}>
            <header className="panel-head">
              <h2 id={`news-${version}`}>{entry.title}</h2>
              <span className="dim">
                {t.version(version, fmtDate(date))}
                {i === 0 && <span className="badge">{t.latest}</span>}
              </span>
            </header>
            <ul>
              {entry.items.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
          </section>
        );
      })}
    </div>
  );
}
