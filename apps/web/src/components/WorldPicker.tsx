import { isOpeningUnannounced, type PublicSeason } from '@quadrant-reign/game-core';
import type { SeasonsInfoOutcome } from '../game/seasonsInfo';
import type { WorldEntry } from '../game/worlds';
import { useI18n } from '../i18n/I18nContext';
import { useDecorations } from '../useSettings';
import { WorldArt } from './WorldArt';

/**
 * Weltauswahl der Übersicht (Phase 153, seit Phase 165 samt Einzelspiel): je Welt Name, Tempo, Spielerzahl und Ende der laufenden
 * Season sowie die Version ihres Servers (Phase 157), in der Reihenfolge des Servers. Die gewählte Welt bestimmt, wohin Anmelden und Fortsetzen verbinden.
 */
export function WorldPicker({
  worlds,
  infos,
  selected,
  currentUrl,
  onSelect,
  solo = null,
  disabled = false,
}: {
  worlds: readonly WorldEntry[];
  /** Season-Übersicht je Adresse (`useWorldSeasons`); fehlt, solange die Welt nicht geantwortet hat */
  infos: Readonly<Record<string, SeasonsInfoOutcome>>;
  selected: WorldEntry | null;
  /** Welt der gespeicherten Anmeldung („deine Welt“), sonst null */
  currentUrl: string | null;
  onSelect: (world: WorldEntry) => void;
  /** Einzelspiel als weitere Karte (Phase 165); null ohne */
  solo?: { selected: boolean; onSelect: () => void } | null;
  disabled?: boolean;
}) {
  const { m, fmt, fmtDateTime } = useI18n();
  const t = m.newGame.worlds;
  const s = m.newGame.seasons;
  const decorations = useDecorations();

  const tickLength = (seconds: number | null) =>
    seconds === null ? s.unknown : seconds >= 60 && seconds % 60 === 0 ? s.everyMinutes(fmt(seconds / 60)) : s.everySeconds(fmt(seconds));
  const date = (ms: number) => fmtDateTime(new Date(ms).toISOString());
  // Phase 153: vor der Eröffnung statt Spielern und Ende den Termin, ohne Datum „Termin folgt“ (Phase 175)
  const details = (season: PublicSeason) =>
    season.opensAt !== undefined
      ? [t.tickEvery(tickLength(season.tickSeconds)), isOpeningUnannounced(season.opensAt) ? t.opensUnannounced : t.opensAt(date(season.opensAt))]
      : [
          t.tickEvery(tickLength(season.tickSeconds)),
          t.playersCount(fmt(season.humans)),
          season.endedAt !== null ? t.ended : season.plannedEndAt !== null ? t.endsAt(date(season.plannedEndAt)) : null,
        ];
  const selectedInfo = selected ? infos[selected.url] : undefined;
  const selectedOpensAt = selectedInfo?.ok ? selectedInfo.current.opensAt : undefined;

  return (
    <fieldset className="world-picker" disabled={disabled}>
      <legend>{t.title}</legend>
      <p className="dim small">{t.intro}</p>
      <div className="world-cards">
        {worlds.map((w) => {
          const info = infos[w.url];
          const lines = info === undefined ? [t.loading] : info.ok ? details(info.current).filter((l): l is string => l !== null) : [t.failed];
          // Phase 157: Welten können auf verschiedenen Versionen laufen
          if (info?.ok && info.serverVersion !== null) lines.push(t.version(info.serverVersion));
          const checked = w.url === selected?.url;
          return (
            <label key={w.id} className={checked ? 'world-card selected' : 'world-card'} data-testid="world-card" data-world={w.id}>
              <input type="radio" name="world" value={w.id} checked={checked} onChange={() => onSelect(w)} />
              {decorations && <WorldArt world={w.id} />}
              <span className="world-name">
                <strong>{w.name}</strong>
                {currentUrl !== null && w.url === currentUrl && <span className="badge">{t.current}</span>}
              </span>
              {lines.map((line) => (
                <span key={line} className="dim small">
                  {line}
                </span>
              ))}
              {t.notes[w.id] !== undefined && <span className="small world-note">{t.notes[w.id]}</span>}
            </label>
          );
        })}
        {solo && (
          <label className={solo.selected ? 'world-card selected' : 'world-card'} data-testid="solo-card">
            <input type="radio" name="world" value="solo" checked={solo.selected} onChange={solo.onSelect} />
            <span className="world-name">
              <strong>{m.newGame.local}</strong>
            </span>
            <span className="dim small">{t.soloIntro}</span>
          </label>
        )}
      </div>
      {selected && selectedOpensAt !== undefined && (
        <p className="notice" role="status" data-testid="world-not-open">
          {isOpeningUnannounced(selectedOpensAt) ? t.notOpenUnannounced(selected.name) : t.notOpen(selected.name, date(selectedOpensAt))}
        </p>
      )}
    </fieldset>
  );
}
