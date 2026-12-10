import { useEffect, useId, useRef, useState, type ReactNode } from 'react';
import { useI18n } from '../i18n/I18nContext';
import { IconText } from './Icon';

/**
 * Menü rechts in der Navigation: Sprache, Theme, Konto/Admin und Partie verlassen bzw. neues Spiel.
 * Klappt beim Klick auf; schließt bei Klick außerhalb, mit Escape und über `close` (an den Inhalt übergeben).
 */
export function AppMenu({ badge, children }: { badge?: ReactNode; children: (close: () => void) => ReactNode }) {
  const { m } = useI18n();
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const panelId = useId();

  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('pointerdown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('pointerdown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  return (
    <div className="app-menu" ref={ref}>
      <button type="button" className={open ? 'nav-icon-button active' : 'nav-icon-button'} title={m.app.menu} aria-expanded={open} aria-controls={panelId} onClick={() => setOpen((o) => !o)}>
        <IconText name="menu" textClass="nav-label">{m.app.menu}</IconText>
        {badge}
      </button>
      {open && (
        <div className="app-menu-panel" id={panelId}>
          {children(() => setOpen(false))}
        </div>
      )}
    </div>
  );
}
