import { useEffect, useRef, useState } from 'react';

/** Breite eines Elements in Pixeln, folgt Größenänderungen (für SVG-Diagramme mit lesbarer Schrift). */
export function useElementWidth<E extends HTMLElement>(initial: number, min = 200) {
  const ref = useRef<E>(null);
  const [width, setWidth] = useState(initial);
  useEffect(() => {
    const el = ref.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(([entry]) => entry && setWidth(Math.max(min, Math.round(entry.contentRect.width))));
    observer.observe(el);
    return () => observer.disconnect();
  }, [min]);
  return [ref, width] as const;
}
