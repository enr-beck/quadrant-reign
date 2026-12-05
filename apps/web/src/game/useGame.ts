import { useCallback, useEffect, useRef, useState } from 'react';
import {
  advanceTick,
  applyAction,
  runAiTurns,
  validateAction,
  type PlayerAction,
  type ValidationResult,
} from '@star-attack/game-core';
import { clearSession, loadSession, saveSession, type AutoTickSeconds, type LoadResult, type Session } from './persistence';
import { createSession, type NewGameOptions } from './setup';

/** Ein Spielzug: erst ziehen die KI-Imperien, dann wird der Tick berechnet. */
export function nextTurnState(session: Session): Session {
  return { ...session, state: advanceTick(runAiTurns(session.state)) };
}

export interface GameApi {
  session: Session;
  /** Prüft eine Aktion gegen den aktuellen Stand, ohne etwas zu ändern. */
  check: (action: PlayerAction) => ValidationResult;
  /** Prüft und führt eine Aktion aus. */
  dispatch: (action: PlayerAction) => ValidationResult;
  nextTurn: () => void;
  setAutoTick: (seconds: AutoTickSeconds) => void;
}

export interface GameController {
  game: GameApi | null;
  /** Ergebnis des Ladeversuchs beim Start (für Hinweise auf verworfene Spielstände) */
  initialLoad: LoadResult;
  startNewGame: (options: NewGameOptions) => void;
  abandonGame: () => void;
}

function storage(): Storage | null {
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

export function useGame(): GameController {
  const [initialLoad] = useState<LoadResult>(() => {
    const s = storage();
    return s ? loadSession(s) : { status: 'none' };
  });
  const [session, setSession] = useState<Session | null>(() => (initialLoad.status === 'ok' ? initialLoad.session : null));

  // Spiegel des aktuellen Stands, damit Prüfungen in Event-Handlern nie veraltet sind.
  const sessionRef = useRef(session);
  sessionRef.current = session;

  // Speichern nach jeder Änderung
  useEffect(() => {
    const s = storage();
    if (s && session) saveSession(s, session, Date.now());
  }, [session]);

  const nextTurn = useCallback(() => {
    setSession((current) => (current ? nextTurnState(current) : current));
  }, []);

  // Auto-Tick
  const autoTick = session?.autoTickSeconds ?? 0;
  useEffect(() => {
    if (autoTick <= 0) return;
    const handle = window.setInterval(nextTurn, autoTick * 1000);
    return () => window.clearInterval(handle);
  }, [autoTick, nextTurn]);

  const check = useCallback((action: PlayerAction): ValidationResult => {
    const current = sessionRef.current;
    if (!current) return { ok: false, reason: 'UNKNOWN_EMPIRE' };
    return validateAction(current.state, action);
  }, []);

  const dispatch = useCallback((action: PlayerAction): ValidationResult => {
    const current = sessionRef.current;
    if (!current) return { ok: false, reason: 'UNKNOWN_EMPIRE' };
    const result = validateAction(current.state, action);
    if (!result.ok) return result;
    const next = { ...current, state: applyAction(current.state, action) };
    sessionRef.current = next;
    setSession(next);
    return result;
  }, []);

  const setAutoTick = useCallback((seconds: AutoTickSeconds) => {
    setSession((current) => (current ? { ...current, autoTickSeconds: seconds } : current));
  }, []);

  const startNewGame = useCallback((options: NewGameOptions) => {
    setSession(createSession(options));
  }, []);

  const abandonGame = useCallback(() => {
    const s = storage();
    if (s) clearSession(s);
    setSession(null);
  }, []);

  return {
    game: session ? { session, check, dispatch, nextTurn, setAutoTick } : null,
    initialLoad,
    startNewGame,
    abandonGame,
  };
}
