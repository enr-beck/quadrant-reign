import { useEffect, useState, useSyncExternalStore } from 'react';
import { useI18n } from '../i18n/I18nContext';
import {
  installEnvironment,
  installMode,
  isStoragePersisted,
  promptInstall,
  requestPersistentStorage,
  subscribeInstall,
  type InstallMode,
} from '../pwa';
import { Panel } from './ui';

function useInstallMode(): InstallMode {
  return useSyncExternalStore(subscribeInstall, () => installMode(installEnvironment()), () => 'menu');
}

/** Einstellungen → App (0.60.2): installieren (eigener Knopf, Anleitung für iOS) und dauerhafter Speicher. */
export function InstallPanel() {
  const { m } = useI18n();
  const t = m.install;
  const mode = useInstallMode();
  const [persisted, setPersisted] = useState<boolean | null>(null);
  const [denied, setDenied] = useState(false);

  useEffect(() => {
    let active = true;
    void isStoragePersisted().then((value) => active && setPersisted(value));
    return () => {
      active = false;
    };
  }, [mode]);

  const persist = async () => {
    const granted = await requestPersistentStorage();
    setPersisted(granted);
    setDenied(!granted);
  };

  return (
    <Panel title={t.title}>
      <div className="install-panel" data-mode={mode}>
        <p className="dim">{t.intro}</p>
        {mode === 'installed' && <p className="good">{installEnvironment().standalone ? t.installed : t.installDone}</p>}
        {mode === 'prompt' && (
          <p>
            <button type="button" className="primary" onClick={() => void promptInstall()}>
              {t.install}
            </button>
          </p>
        )}
        {mode === 'ios' && <p>{t.iosSteps}</p>}
        {mode === 'menu' && <p className="dim">{t.browserMenu}</p>}
        <p className="dim small">{t.shortcutsHint}</p>
        {persisted !== null && (
          <>
            <h3>{t.storageTitle}</h3>
            <p className={persisted ? 'good' : undefined}>{persisted ? t.storagePersisted : t.storageNotPersisted}</p>
            {!persisted && (
              <p>
                <button type="button" onClick={() => void persist()}>
                  {t.storageRequest}
                </button>
              </p>
            )}
            {denied && !persisted && <p className="dim small">{t.storageDenied}</p>}
          </>
        )}
      </div>
    </Panel>
  );
}
