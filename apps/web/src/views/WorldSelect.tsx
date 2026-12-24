import { useEffect, useState } from 'react';
import { PROTOCOL_VERSION } from '@quadrant-reign/game-core';
import { SeasonOverview } from '../components/SeasonOverview';
import { WorldPicker } from '../components/WorldPicker';
import { useWorldSeasons } from '../game/useWorlds';
import { defaultWorld, worldForUrl, type WorldEntry } from '../game/worlds';
import { useI18n } from '../i18n/I18nContext';
import { OnlineStart, type OnlineJoinProps } from './OnlineStart';

/** Fehler, bei denen die Anmeldung in der Welt selbst noch gelingen kann (ihre Oberfläche passt immer zu ihrem Server) */
const LOGIN_ELSEWHERE: ReadonlySet<string> = new Set(['PROTOCOL_MISMATCH', 'CONNECTION_FAILED']);

/**
 * Übersicht unter `/` (Phase 165): Welt oder Einzelspiel wählen und mit der gespeicherten oder einer neuen Anmeldung auf
 * die Seite der Welt wechseln (`onEnter`). Die Anmeldung läuft über den gemeinsamen Spielserver (`loginUrl`), die
 * Sitzung gilt in allen Welten. Spricht dieser Server ein anderes Protokoll, führt ein Verweis zur Anmeldung in die Welt.
 */
export function WorldSelect({
  worlds,
  solo,
  loginUrl,
  online,
  onEnter,
}: {
  worlds: readonly WorldEntry[];
  solo: string | null;
  loginUrl: string;
  online: OnlineJoinProps;
  onEnter: (world: WorldEntry) => void;
}) {
  const { m } = useI18n();
  const t = m.newGame.worlds;
  const savedWorld = worldForUrl(worlds, online.savedRecord?.url);
  const infos = useWorldSeasons(worlds);
  const [chosen, setChosen] = useState<string | null>(null);
  const soloSelected = solo !== null && (chosen === 'solo' || worlds.length === 0);
  const world = soloSelected ? null : (worlds.find((w) => w.id === chosen) ?? savedWorld ?? defaultWorld(worlds, infos));
  const loginInfo = infos[worldForUrl(worlds, loginUrl)?.url ?? ''];
  const mismatch = loginInfo?.ok === true && loginInfo.protocol !== null && loginInfo.protocol !== PROTOCOL_VERSION;
  const elsewhere = mismatch || (online.error !== null && LOGIN_ELSEWHERE.has(online.error));

  // Nach dem Anmelden oder Registrieren gleich in die gewählte Welt
  const [entering, setEntering] = useState<WorldEntry | null>(null);
  const authenticated = online.phase === 'authenticated';
  useEffect(() => {
    if (authenticated && entering) onEnter(entering);
    // nur beim Abschluss der Anmeldung
  }, [authenticated, entering]);

  return (
    <>
      {worlds.length === 0 && (
        <p className="notice" role="status">
          {m.online.CONNECTION_FAILED}
        </p>
      )}
      <WorldPicker
        worlds={worlds}
        infos={infos}
        selected={world}
        currentUrl={savedWorld?.url ?? null}
        onSelect={(w) => setChosen(w.id)}
        solo={solo === null ? null : { selected: soloSelected, onSelect: () => setChosen('solo') }}
        disabled={online.phase === 'connecting'}
      />
      {soloSelected && (
        <p>
          <a className="button primary big" href={solo}>
            {t.soloOpen}
          </a>
        </p>
      )}
      {world && (
        <>
          {elsewhere && !online.savedRecord?.session && (
            <div className="resume" data-testid="login-elsewhere">
              <span>{t.loginElsewhere}</span>
              <a className="button primary" href={world.webPath}>
                {t.loginIn(world.name)}
              </a>
            </div>
          )}
          <OnlineStart
            online={{
              ...online,
              // Gegründet wird erst in der Welt; hier zählt nur, ob eine Anmeldung gespeichert ist
              phase: online.phase === 'connecting' || (authenticated && entering) ? 'connecting' : 'idle',
              onJoin: (request) => {
                setEntering(world);
                online.onJoin(request);
              },
              // Ein Imperium ohne Konto gehört zu seiner Welt
              onResume: () => onEnter(online.savedRecord?.session ? world : (savedWorld ?? world)),
            }}
            world={world}
            url={loginUrl}
            form={!mismatch}
          />
          <SeasonOverview key={world.url} serverUrl={world.url} title={t.seasonsOf(world.name)} />
        </>
      )}
    </>
  );
}
