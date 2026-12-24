import { useEffect, useRef, useState } from 'react';
import { discover } from '../game/easterEggs';
import { useI18n } from '../i18n/I18nContext';
import { CURRENT_BUILD } from '../update';

/** So viele Klicks auf die Versionsnummer öffnen den Abspann, jeder höchstens so lange nach dem letzten */
const CLICKS = 7;
const PAUSE_MS = 1_500;

/** Versionsnummer in der Fußzeile; siebenmal angeklickt läuft der Abspann (Phase 169). */
export function VersionCredits() {
  const { m } = useI18n();
  const t = m.eggs.credits;
  const dialogRef = useRef<HTMLDialogElement>(null);
  const clicks = useRef({ count: 0, at: 0 });
  const [open, setOpen] = useState(false);
  useEffect(() => {
    if (open) dialogRef.current?.showModal();
  }, [open]);
  const click = () => {
    const now = Date.now();
    const count = now - clicks.current.at <= PAUSE_MS ? clicks.current.count + 1 : 1;
    clicks.current = { count: count % CLICKS, at: now };
    if (count < CLICKS) return;
    setOpen(true);
    discover('credits');
  };
  return (
    <>
      <span className="legal-version" onClick={click}>
        {m.legal.versionLabel(CURRENT_BUILD.version)}
      </span>
      {open && (
        <dialog ref={dialogRef} className="credits-dialog" aria-labelledby="credits-title" data-testid="credits" onClose={() => setOpen(false)}>
          <div className="credits-space">
            <div className="credits-roll">
              <h2 id="credits-title">Quadrant Reign</h2>
              {t.lines.map((line) => (
                <p key={line}>{line}</p>
              ))}
              <p className="credits-thanks">{t.thanks}</p>
            </div>
          </div>
          <form method="dialog">
            <button type="submit">{m.common.close}</button>
          </form>
        </dialog>
      )}
    </>
  );
}
