import { FIND_IDS, loadFinds } from '../game/finds';
import { browserStorage } from '../game/useGame';
import { useI18n } from '../i18n/I18nContext';
import { Panel } from './ui';

/** Sammelalbum in den Einstellungen (Phase 169): Gefundenes mit Namen, der Rest bleibt ein Geheimnis. */
export function FindsPanel() {
  const { m, fmt } = useI18n();
  const t = m.eggs.album;
  const finds = loadFinds(browserStorage());
  return (
    <Panel title={t.title}>
      <p data-testid="finds-count">{t.count(fmt(finds.length), fmt(FIND_IDS.length))}</p>
      <p className="dim">{finds.length === FIND_IDS.length ? t.complete : t.hint}</p>
      {finds.length > 0 && (
        <ul className="finds" data-testid="finds">
          {finds.map((id) => (
            <li key={id}>{t.names[id]}</li>
          ))}
        </ul>
      )}
    </Panel>
  );
}
