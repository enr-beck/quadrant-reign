import type { ReactNode } from 'react';
import { useWideScreen } from '../useSettings';
import { AppMenu } from './AppMenu';

/**
 * Einstellungen im Kopf der Startseite, der Infoseiten und der Spielanleitung (0.90.0): auf großen Bildschirmen offen
 * nebeneinander, bis 720 px Breite eingeklappt in ein Menü wie im Spiel (Burger-Symbol mit „Menü“), damit sie keine
 * Zeilen über dem Inhalt belegen.
 */
export function HeaderMenu({ children }: { children: ReactNode }) {
  const wide = useWideScreen();
  if (wide) return <>{children}</>;
  return <AppMenu>{() => children}</AppMenu>;
}
