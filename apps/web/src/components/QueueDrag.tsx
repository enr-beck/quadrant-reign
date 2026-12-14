import { useRef, useState, type KeyboardEvent, type PointerEvent } from 'react';

/** Abstand zum Fensterrand (px), ab dem beim Ziehen mitgescrollt wird, und Schrittweite je Bewegung */
const SCROLL_EDGE = 48;
const SCROLL_STEP = 12;

interface DragState {
  entryId: number;
  from: number;
  /** Lücke zwischen den Einträgen (0 = vor dem ersten, count = hinter dem letzten), über der der Zeiger steht */
  gap: number;
}

/** Zielposition aus der Lücke: nach unten zählt der gezogene Eintrag selbst nicht mit. */
function targetOf(drag: DragState): number {
  return drag.gap > drag.from ? drag.gap - 1 : drag.gap;
}

/**
 * Drag & Drop für eine Warteschlangen-Liste (Phase 126) mit Pointer-Events (Maus, Stift und Touch).
 * Nur der Griff startet das Ziehen (touch-action: none am Griff), damit die Seite auf dem Smartphone weiter scrollt.
 * Beim Loslassen ruft `onMove(entryId, ziel)` genau einmal auf: ein Zug ist eine Aktion (QUEUE_MOVE mit direction 'to').
 * Pfeiltasten auf dem Griff verschieben um eine Position (Tastatur und Screenreader).
 */
export function useQueueDrag(count: number, onMove: (entryId: number, to: number) => void) {
  const listRef = useRef<HTMLOListElement>(null);
  const dragRef = useRef<DragState | null>(null);
  const [drag, setDragState] = useState<DragState | null>(null);
  const setDrag = (next: DragState | null) => {
    dragRef.current = next;
    setDragState(next);
  };

  const gapAt = (clientY: number): number => {
    const items = listRef.current ? Array.from(listRef.current.children) : [];
    const index = items.findIndex((item) => {
      const rect = item.getBoundingClientRect();
      return clientY < rect.top + rect.height / 2;
    });
    return index < 0 ? items.length : index;
  };

  function handleProps(entryId: number, index: number, label: string) {
    return {
      type: 'button' as const,
      className: 'icon queue-drag',
      'aria-label': label,
      title: label,
      onPointerDown: (event: PointerEvent<HTMLButtonElement>) => {
        if (event.button !== 0) return;
        event.preventDefault();
        try {
          event.currentTarget.setPointerCapture(event.pointerId);
        } catch {
          // ohne aktiven Zeiger (z. B. synthetische Ereignisse) läuft das Ziehen ohne Capture weiter
        }
        setDrag({ entryId, from: index, gap: index });
      },
      onPointerMove: (event: PointerEvent<HTMLButtonElement>) => {
        const current = dragRef.current;
        if (!current || current.entryId !== entryId) return;
        if (event.clientY < SCROLL_EDGE) window.scrollBy(0, -SCROLL_STEP);
        else if (event.clientY > window.innerHeight - SCROLL_EDGE) window.scrollBy(0, SCROLL_STEP);
        const gap = gapAt(event.clientY);
        if (gap !== current.gap) setDrag({ ...current, gap });
      },
      onPointerUp: (event: PointerEvent<HTMLButtonElement>) => {
        const current = dragRef.current;
        if (!current || current.entryId !== entryId) return;
        const finished = { ...current, gap: gapAt(event.clientY) };
        setDrag(null);
        const to = targetOf(finished);
        if (to !== finished.from) onMove(entryId, to);
      },
      onPointerCancel: () => setDrag(null),
      onKeyDown: (event: KeyboardEvent<HTMLButtonElement>) => {
        const to = event.key === 'ArrowUp' ? index - 1 : event.key === 'ArrowDown' ? index + 1 : null;
        if (to === null) return;
        event.preventDefault();
        if (to >= 0 && to < count) onMove(entryId, to);
      },
    };
  }

  /** Klassen je Eintrag: der gezogene wird gedimmt, die Einfügemarke steht vor bzw. hinter dem Ziel. */
  function itemClass(index: number): string | undefined {
    if (!drag) return undefined;
    if (index === drag.from) return 'queue-dragging';
    if (targetOf(drag) === drag.from) return undefined;
    if (drag.gap === index) return 'queue-drop-before';
    if (drag.gap === count && index === count - 1) return 'queue-drop-after';
    return undefined;
  }

  return { listRef, handleProps, itemClass, dragging: drag !== null };
}
