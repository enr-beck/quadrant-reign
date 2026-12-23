import { useI18n } from '../i18n/I18nContext';
import type { WorldEntry } from '../game/worlds';
import { OVERVIEW_HREF } from '../mode';

/**
 * Weltauswahl im Spiel (Phase 153): am Desktop neben der Tick-Anzeige, auf dem Smartphone im Menü. Seit Phase 165 stehen
 * hier alle Welten und das Einzelspiel; jede hat ihre eigene Seite, ein Wechsel lädt sie (`onGo` mit ihrem Pfad). Die letzte
 * Option führt auf die Übersicht.
 */
export function WorldSwitch({
  worlds,
  current,
  solo,
  onGo,
}: {
  worlds: readonly WorldEntry[];
  /** Pfad der offenen Welt bzw. des Einzelspiels */
  current: string;
  /** Pfad des Einzelspiels; null, wenn es keins gibt */
  solo: string | null;
  onGo: (path: string) => void;
}) {
  const { m } = useI18n();
  return (
    <label className="world-switch">
      <span className="sr-only">{m.app.world}</span>
      <select
        aria-label={m.app.world}
        value={current}
        onChange={(e) => {
          if (e.target.value !== current) onGo(e.target.value);
        }}
      >
        {worlds.map((world) => (
          <option key={world.id} value={world.webPath}>
            {m.app.worldOption(world.name)}
          </option>
        ))}
        {solo !== null && <option value={solo}>{m.newGame.local}</option>}
        <option value={OVERVIEW_HREF}>{m.app.toWorlds}</option>
      </select>
    </label>
  );
}
