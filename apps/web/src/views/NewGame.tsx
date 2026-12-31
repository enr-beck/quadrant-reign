import { useState, type ReactNode } from 'react';
import { RACE_IDS, type Emblem, type RaceId } from '@quadrant-reign/game-core';
import { EmblemEditor, randomEmblem } from '../components/EmblemEditor';
import { RacePicker } from '../components/RacePicker';
import { SeasonOverview } from '../components/SeasonOverview';
import { StartHero } from '../components/StartHero';
import { StudioLogo } from '../components/StudioLogo';
import { SantaHat } from '../components/SantaHat';
import type { LoadResult } from '../game/persistence';
import { cycleRaces, MAX_OPPONENTS, MIN_OPPONENTS, OPPONENT_RACE_MODES, type NewGameOptions, type OpponentRaceMode } from '../game/setup';
import type { WorldEntry } from '../game/worlds';
import { useI18n } from '../i18n/I18nContext';
import { OVERVIEW_HREF } from '../mode';
import { GAMEPLAY_HASH, routeHash } from '../route';
import type { Site } from '../site';
import { LegalLinks } from './Legal';
import { OnlineStart, type OnlineJoinProps } from './OnlineStart';
import { WorldSelect } from './WorldSelect';

/** Einzelspiel: Imperium, Rasse und Gegner wählen. */
function SoloStart({ onStart, loadStatus }: { onStart: (o: NewGameOptions) => void; loadStatus: LoadResult['status'] }) {
  const i18n = useI18n();
  const t = i18n.m.newGame;
  const [playerName, setPlayerName] = useState('');
  const [race, setRace] = useState<RaceId>('terran');
  const [emblem, setEmblem] = useState<Emblem>(randomEmblem);
  const [opponents, setOpponents] = useState(3);
  const [raceMode, setRaceMode] = useState<OpponentRaceMode>('cycle');
  /** Gewählte Rassen je Gegner (nur bei „Selbst wählen“); ungesetzte Plätze reihum */
  const [customRaces, setCustomRaces] = useState<RaceId[]>([]);
  const shownRaces = cycleRaces(race, opponents).map((fallback, i) => customRaces[i] ?? fallback);
  const [seed, setSeed] = useState('');
  const hint = loadStatus === 'incompatible' ? t.incompatible : loadStatus === 'corrupt' ? t.corrupt : null;
  return (
    <>
      <h2 className="start-title">{t.local}</h2>
      {hint && <p className="notice">{hint}</p>}
      <form
        onSubmit={(ev) => {
          ev.preventDefault();
          const parsed = Number.parseInt(seed, 10);
          onStart({
            playerName: playerName.trim() || t.defaultName,
            race,
            emblem,
            opponents,
            raceMode,
            opponentRaces: raceMode === 'custom' ? shownRaces : undefined,
            // Zufälliger Seed im Frontend ist erlaubt; der Kern bleibt deterministisch.
            seed: Number.isFinite(parsed) ? parsed : Math.floor(Math.random() * 2 ** 32),
          });
        }}
      >
        <label className="field">
          <span>{t.name}</span>
          <input value={playerName} placeholder={t.defaultName} maxLength={40} onChange={(e) => setPlayerName(e.target.value)} />
        </label>
        <RacePicker race={race} onChange={setRace} />
        <EmblemEditor value={emblem} onChange={setEmblem} />
        <div className="row">
          <label className="field">
            <span>{t.opponents}</span>
            <select value={opponents} onChange={(e) => setOpponents(Number(e.target.value))}>
              {Array.from({ length: MAX_OPPONENTS - MIN_OPPONENTS + 1 }, (_, i) => MIN_OPPONENTS + i).map((n) => (
                <option key={n} value={n}>
                  {n}
                </option>
              ))}
            </select>
          </label>
          <label className="field">
            <span>{t.raceMode}</span>
            <select value={raceMode} onChange={(e) => setRaceMode(e.target.value as OpponentRaceMode)}>
              {OPPONENT_RACE_MODES.map((mode) => (
                <option key={mode} value={mode}>
                  {t.raceModes[mode]}
                </option>
              ))}
            </select>
          </label>
          <label className="field">
            <span>{t.seed}</span>
            <input value={seed} inputMode="numeric" placeholder={t.seedPlaceholder} onChange={(e) => setSeed(e.target.value)} />
          </label>
        </div>
        {raceMode === 'custom' && (
          <fieldset className="opponent-races">
            <legend>{t.opponentRacesLabel}</legend>
            {shownRaces.map((r, i) => (
              <label key={i} className="field">
                <span>{t.opponentRace(i18n.fmt(i + 1))}</span>
                <select
                  value={r}
                  onChange={(e) => {
                    const next = [...shownRaces];
                    next[i] = e.target.value as RaceId;
                    setCustomRaces(next);
                  }}
                >
                  {RACE_IDS.map((id) => (
                    <option key={id} value={id}>
                      {i18n.m.races[id].name}
                    </option>
                  ))}
                </select>
              </label>
            ))}
          </fieldset>
        )}
        <button className="primary big" type="submit">
          {t.start}
        </button>
      </form>
    </>
  );
}

/**
 * Seite ohne laufendes Spiel. Was sie zeigt, bestimmt der Bereich (Phase 165): unter `/` die Weltauswahl, in einer Welt die
 * Anmeldung bzw. das Gründen dort, unter `/solo/` ein neues Einzelspiel.
 */
export function NewGame({
  site,
  onStart,
  loadStatus,
  online,
  loginUrl,
  onEnter,
  settingsMenu,
  newsNew = false,
}: {
  site: Site;
  onStart: (o: NewGameOptions) => void;
  loadStatus: LoadResult['status'];
  online: OnlineJoinProps;
  /** Server für Anmeldung und Registrierung */
  loginUrl: string;
  /** aus der Übersicht auf die Seite einer Welt wechseln */
  onEnter: (world: WorldEntry) => void;
  /** Auswahl von Sprache und Theme (oben rechts) */
  settingsMenu?: ReactNode;
  /** ungelesene Neuigkeiten: „Neu“ am Link */
  newsNew?: boolean;
}) {
  const i18n = useI18n();
  const t = i18n.m.newGame;
  const { mode, worlds, world, solo } = site;
  const overview = mode.kind === 'overview';

  return (
    <main className="newgame">
      {settingsMenu && <div className="newgame-settings">{settingsMenu}</div>}
      <StartHero />
      <h1 className="logo">
        <span className="hat-spot">
          <SantaHat />
        </span>
        QUADRANT REIGN
      </h1>
      <p className="tagline">{t.tagline}</p>
      <p className="guide-link">
        {!overview && (
          <a className="button" href={OVERVIEW_HREF}>
            {i18n.m.app.toWorlds}
          </a>
        )}
        <a className="button" href={GAMEPLAY_HASH}>
          {i18n.m.gameplay.link}
        </a>
        {/* Hilfe und Neuigkeiten auch vor dem ersten Spiel (eigene Seiten, 0.63.1) */}
        <a className="button" href={routeHash('help')}>
          {i18n.m.app.tabs.help}
        </a>
        <a className="button" href={routeHash('news')}>
          {i18n.m.app.tabs.news}
          {newsNew && (
            <span className="badge" title={i18n.m.news.newHint}>
              {i18n.m.news.newBadge}
            </span>
          )}
        </a>
        {overview && online.savedRecord?.session && (
          <a className="button" href={routeHash('account')}>
            {i18n.m.app.tabs.account}
          </a>
        )}
      </p>
      {overview && (
        <section className="intro" aria-labelledby="intro-title">
          <h2 id="intro-title">{t.intro.title}</h2>
          <ol>
            {t.intro.steps.map((step) => (
              <li key={step}>{step}</li>
            ))}
          </ol>
          <p className="intro-goal">{t.intro.goal}</p>
          <a className="intro-more" href={routeHash('help', 'basics')}>
            {t.intro.more} →
          </a>
        </section>
      )}

      {overview && <WorldSelect worlds={worlds} solo={solo} loginUrl={loginUrl} online={online} onEnter={onEnter} />}
      {mode.kind === 'solo' && <SoloStart onStart={onStart} loadStatus={loadStatus} />}
      {world && (
        <>
          <h2 className="start-title">{i18n.m.app.worldOption(world.name)}</h2>
          <OnlineStart online={online} world={world} url={loginUrl} />
          {/* Phase 88: laufende und beendete Seasons der Welt, ohne Anmeldung */}
          <SeasonOverview serverUrl={world.url} title={t.worlds.seasonsOf(world.name)} />
        </>
      )}
      <LegalLinks />
      <StudioLogo />
    </main>
  );
}
