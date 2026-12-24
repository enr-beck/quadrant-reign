import { RACE_IDS, type RaceId } from '@quadrant-reign/game-core';
import { plannedRaceBonuses, raceBonuses, raceSpecialShip } from '../game/text';
import { useI18n } from '../i18n/I18nContext';
import { useIllustrations } from '../useSettings';
import { RaceEmblem } from './RaceEmblem';
import { RaceFleet } from './ShipArt';

/** Auswahl der Rasse mit Beschreibung, Boni und Spezialschiff. */
export function RacePicker({ race, onChange }: { race: RaceId; onChange: (race: RaceId) => void }) {
  const i18n = useI18n();
  const illustrations = useIllustrations();
  const specialLine = (id: RaceId) => {
    const special = raceSpecialShip(i18n, id);
    return special ? i18n.m.raceGuide.specialShipLine(special.name, special.ability) : null;
  };
  return (
    <fieldset className={illustrations ? 'races with-patterns' : 'races'}>
      <legend>{i18n.m.newGame.race}</legend>
      {RACE_IDS.map((id) => (
        <label key={id} className={`race race-${id}${id === race ? ' selected' : ''}`} data-testid="race-card">
          <input type="radio" name="race" value={id} checked={id === race} onChange={() => onChange(id)} />
          <span className="race-title">
            <RaceEmblem race={id} size={32} />
            <strong>{i18n.m.races[id].name}</strong>
          </span>
          {illustrations && <RaceFleet race={id} />}
          <em>{i18n.m.races[id].description}</em>
          <ul>
            {raceBonuses(i18n, id).map((b) => (
              <li key={b.key} className={b.drawback ? 'drawback' : undefined}>
                {b.drawback ? i18n.m.raceGuide.drawback(b.text) : b.text}
              </li>
            ))}
            {plannedRaceBonuses(i18n, id).map((text) => (
              <li key={text} className="planned">
                {i18n.m.raceGuide.plannedItem(text)}
              </li>
            ))}
            {specialLine(id) && <li className="special-ship">{specialLine(id)}</li>}
          </ul>
        </label>
      ))}
    </fieldset>
  );
}
