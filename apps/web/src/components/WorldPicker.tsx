import type { PublicSeason } from '@quadrant-reign/game-core';
import { useWorldSeasons } from '../game/useWorlds';
import type { WorldEntry } from '../game/worlds';
import { useI18n } from '../i18n/I18nContext';

/**
 * Weltauswahl im Online-Bereich der Startseite (Phase 153): je Welt Name, Tempo, Spielerzahl und Ende der laufenden
 * Season, in der Reihenfolge des Servers. Die gewählte Welt bestimmt, wohin Anmelden und Fortsetzen verbinden.
 */
export function WorldPicker({
  worlds,
  selected,
  currentUrl,
  onSelect,
  disabled = false,
}: {
  worlds: readonly WorldEntry[];
  selected: WorldEntry;
  /** Welt der gespeicherten Anmeldung („deine Welt“), sonst null */
  currentUrl: string | null;
  onSelect: (world: WorldEntry) => void;
  disabled?: boolean;
}) {
  const { m, fmt, fmtDateTime } = useI18n();
  const t = m.newGame.worlds;
  const s = m.newGame.seasons;
  const infos = useWorldSeasons(worlds);

  const tickLength = (seconds: number | null) =>
    seconds === null ? s.unknown : seconds >= 60 && seconds % 60 === 0 ? s.everyMinutes(fmt(seconds / 60)) : s.everySeconds(fmt(seconds));
  const date = (ms: number) => fmtDateTime(new Date(ms).toISOString());
  // Phase 153: vor der Eröffnung statt Spielern und Ende den Termin
  const details = (season: PublicSeason) =>
    season.opensAt !== undefined
      ? [t.tickEvery(tickLength(season.tickSeconds)), t.opensAt(date(season.opensAt))]
      : [
          t.tickEvery(tickLength(season.tickSeconds)),
          t.playersCount(fmt(season.humans)),
          season.endedAt !== null ? t.ended : season.plannedEndAt !== null ? t.endsAt(date(season.plannedEndAt)) : null,
        ];
  const selectedInfo = infos[selected.url];
  const selectedOpensAt = selectedInfo?.ok ? selectedInfo.current.opensAt : undefined;

  return (
    <fieldset className="world-picker" disabled={disabled}>
      <legend>{t.title}</legend>
      <p className="dim small">{t.intro}</p>
      <div className="world-cards">
        {worlds.map((w) => {
          const info = infos[w.url];
          const lines = info === undefined ? [t.loading] : info.ok ? details(info.current).filter((l): l is string => l !== null) : [t.failed];
          const checked = w.url === selected.url;
          return (
            <label key={w.id} className={checked ? 'world-card selected' : 'world-card'} data-testid="world-card" data-world={w.id}>
              <input type="radio" name="world" value={w.id} checked={checked} onChange={() => onSelect(w)} />
              <span className="world-name">
                <strong>{w.name}</strong>
                {currentUrl !== null && w.url === currentUrl && <span className="badge">{t.current}</span>}
              </span>
              {lines.map((line) => (
                <span key={line} className="dim small">
                  {line}
                </span>
              ))}
            </label>
          );
        })}
      </div>
      {selectedOpensAt !== undefined && (
        <p className="notice" role="status" data-testid="world-not-open">
          {t.notOpen(selected.name, date(selectedOpensAt))}
        </p>
      )}
    </fieldset>
  );
}
