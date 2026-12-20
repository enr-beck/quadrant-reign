import { useI18n } from '../i18n/I18nContext';
import { useWorldEmpires } from '../game/useWorlds';
import type { WorldEntry } from '../game/worlds';

/** Wert der letzten Option: zurück zur Weltauswahl der Startseite (z. B. um in einer neuen Welt zu gründen) */
const PICKER = '#picker';

/**
 * Weltauswahl im Spielmenü (Phase 153): die laufende Welt und alle weiteren Welten, in denen das Konto ein Imperium hat.
 * Eine andere Welt wechselt sofort mit derselben Anmeldung; die letzte Option führt zur Weltauswahl der Startseite.
 * Die Imperien werden erst beim Öffnen des Menüs abgefragt (das Menü zeigt seinen Inhalt nur, solange es offen ist).
 */
export function WorldSwitch({
  worlds,
  current,
  session,
  onSwitch,
  onPicker,
}: {
  worlds: readonly WorldEntry[];
  current: WorldEntry;
  session: string | null;
  onSwitch: (url: string) => void;
  onPicker: () => void;
}) {
  const { m } = useI18n();
  const empires = useWorldEmpires(worlds, session);
  const choices = worlds.filter((w) => w.url === current.url || Boolean(empires[w.url]));
  return (
    <label className="world-switch">
      <span className="sr-only">{m.app.world}</span>
      <select
        aria-label={m.app.world}
        value={current.url}
        onChange={(e) => {
          if (e.target.value === PICKER) onPicker();
          else if (e.target.value !== current.url) onSwitch(e.target.value);
        }}
      >
        {choices.map((world) => (
          <option key={world.url} value={world.url}>
            {m.app.worldOption(world.name)}
          </option>
        ))}
        <option value={PICKER}>{m.app.otherWorld}</option>
      </select>
    </label>
  );
}
