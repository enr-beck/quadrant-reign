import { createContext, useContext, useEffect, useLayoutEffect, useState } from 'react';
import { NO_WINTER, winterDecor, type WinterDecor } from './game/winter';

/** So oft prüft die Seite das Datum: Der Schmuck wechselt auch, wenn das Spiel über Mitternacht offen bleibt. */
const DATE_CHECK_MS = 60_000;

const same = (a: WinterDecor, b: WinterDecor) => a.snow === b.snow && a.festive === b.festive && a.greeting === b.greeting;

/** Schmuck des heutigen Tages; winter.css hängt an `data-winter="snow festive"` am `<html>`. */
export function useWinterDecor(enabled: boolean): WinterDecor {
  const [decor, setDecor] = useState(() => winterDecor(new Date()));
  useEffect(() => {
    if (!enabled) return;
    const check = () => {
      const next = winterDecor(new Date());
      setDecor((last) => (same(last, next) ? last : next));
    };
    check();
    const handle = window.setInterval(check, DATE_CHECK_MS);
    return () => window.clearInterval(handle);
  }, [enabled]);
  const shown = enabled ? decor : NO_WINTER;
  const attribute = [shown.snow && 'snow', shown.festive && 'festive'].filter(Boolean).join(' ');
  useLayoutEffect(() => {
    if (!attribute) return;
    const { dataset } = document.documentElement;
    dataset.winter = attribute;
    return () => {
      delete dataset.winter;
    };
  }, [attribute]);
  return shown;
}

export const WinterContext = createContext<WinterDecor>(NO_WINTER);
export const useWinter = () => useContext(WinterContext);
