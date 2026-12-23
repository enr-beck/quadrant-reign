import { useCallback, useEffect, useRef, useState } from 'react';
import { useFailedRequest } from './failedRequest';

/** Antwort des Servers, die über die Anfrage-Nummer ihrer Anfrage zugeordnet wird. */
export interface RequestAnswer {
  requestId: number;
}

export interface RequestState<R extends RequestAnswer, A extends unknown[]> {
  /** Anfrage stellen; gibt die Anfrage-Nummer zurück (null ohne Verbindung). */
  run: (...args: A) => number | null;
  /** Nummer der zuletzt gestellten eigenen Anfrage (null vor der ersten oder ohne Verbindung) */
  requestId: number | null;
  /** die zuletzt gestellte Anfrage wartet noch auf die Antwort */
  pending: boolean;
  /** letzte Antwort auf eine eigene Anfrage; bleibt stehen, während eine neue Anfrage läuft */
  result: R | null;
  /** nur die Antwort auf die zuletzt gestellte Anfrage */
  current: R | null;
  /** vergisst die letzte Antwort (z. B. bei einem anderen Imperium) */
  reset: () => void;
}

/**
 * Anfrage an den Server, deren Antwort über die Anfrage-Nummer erkannt wird (Phase 87).
 * `last` ist die letzte Antwort dieser Art, die der Client bekommen hat – auch auf Anfragen anderer Ansichten;
 * es zählt nur die Antwort auf die eigene, zuletzt gestellte Anfrage. `onResult` läuft einmal, wenn sie eintrifft.
 */
export function useRequest<R extends RequestAnswer, A extends unknown[]>(
  send: (...args: A) => number | null,
  last: R | null,
  onResult?: (answer: R) => void,
): RequestState<R, A> {
  const [requestId, setRequestId] = useState<number | null>(null);
  const [result, setResult] = useState<R | null>(null);
  /** Nummer der zuletzt beantworteten eigenen Anfrage */
  const [answered, setAnswered] = useState<number | null>(null);
  const handled = useRef<number | null>(null);
  const onResultRef = useRef(onResult);
  onResultRef.current = onResult;

  useEffect(() => {
    if (requestId === null || !last || last.requestId !== requestId || handled.current === requestId) return;
    handled.current = requestId;
    setAnswered(requestId);
    setResult(last);
    onResultRef.current?.(last);
  }, [last, requestId]);

  // Server gescheitert: keine Antwort mehr, das Formular wird ohne Ergebnis wieder frei (Phase 167)
  useFailedRequest((failed) => {
    if (failed.requestId !== requestId) return;
    handled.current = requestId;
    setAnswered(requestId);
  });

  const run = useCallback(
    (...args: A) => {
      const id = send(...args);
      setRequestId(id);
      return id;
    },
    [send],
  );
  const reset = useCallback(() => setResult(null), []);

  const current = result !== null && requestId !== null && result.requestId === requestId ? result : null;
  return { run, requestId, pending: requestId !== null && answered !== requestId, result, current, reset };
}
