/**
 * Anfragen, die der Server mit SERVER_ERROR statt mit ihrer Antwort beendet hat (Phase 167): Wer auf eine Antwort
 * wartet, wird darüber wieder frei. Den Hinweis „Unerwarteter Fehler im Server“ zeigt schon die Statusleiste.
 */
import { useEffect, useRef } from 'react';
import type { ProtocolErrorCode } from '@quadrant-reign/game-core';

export interface FailedRequest {
  requestId: number;
  code: ProtocolErrorCode;
}

const listeners = new Set<(failed: FailedRequest) => void>();

/** Meldet eine gescheiterte Anfrage an alle wartenden Ansichten. */
export function failRequest(failed: FailedRequest): void {
  for (const listener of [...listeners]) listener(failed);
}

/** Ruft `onFail` für jede gescheiterte Anfrage auf; die Ansicht vergleicht die Nummer mit ihrer eigenen. */
export function useFailedRequest(onFail: (failed: FailedRequest) => void): void {
  const onFailRef = useRef(onFail);
  onFailRef.current = onFail;
  useEffect(() => {
    const listener = (failed: FailedRequest) => onFailRef.current(failed);
    listeners.add(listener);
    return () => void listeners.delete(listener);
  }, []);
}
