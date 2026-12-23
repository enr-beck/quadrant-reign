/**
 * Speichern des Spielstands im laufenden Server (Phase 166): Ein Fehler (volle Platte, fehlende Rechte …) beendet den
 * Server nicht. Er steht im Log und in /health, und der Stand wird in wachsendem Abstand erneut geschrieben, bis es klappt.
 * Jeder Versuch schreibt den dann aktuellen Stand; auch jede weitere Speicherung versucht es wieder.
 * Ticks, neue Imperien, Kontolöschungen und Season-Wechsel speichern sofort, Spieleraktionen gebündelt (Phase 167).
 */

/** Letzte erfolgreiche Speicherung (für /health) */
export interface SaveStats {
  at: number;
  ms: number;
  bytes: number;
}

/** Andauernder Fehler beim Speichern (für /health): nur der Fehlercode, keine Pfade */
export interface SaveFailure {
  /** erster Fehlschlag seit der letzten erfolgreichen Speicherung (ms seit 1970) */
  since: number;
  attempts: number;
  code: string;
}

/** Wartezeit bis zum ersten erneuten Versuch; danach jeweils doppelt so lang, höchstens SAVE_RETRY_MAX_MS */
export const SAVE_RETRY_MS = 5_000;
export const SAVE_RETRY_MAX_MS = 60_000;
/** Spieleraktionen werden gebündelt: So viel Fortschritt fehlt nach einem Absturz höchstens (Phase 167, entschieden von der Spielleitung) */
export const SAVE_BUNDLE_MS = 5_000;

export interface SaverOptions {
  /** schreibt den aktuellen Stand und gibt die Größe in Bytes zurück; darf werfen */
  write: () => number;
  /** langsamer als so viele ms: Warnung im Log */
  warnMs: number;
  log: (message: string) => void;
  now?: () => number;
}

export class Saver {
  private lastSave: SaveStats | null = null;
  private failure: SaveFailure | null = null;
  private timer: ReturnType<typeof setTimeout> | null = null;
  private delay = SAVE_RETRY_MS;
  /** ausstehende gebündelte Speicherung (saveSoon) */
  private bundle: ReturnType<typeof setTimeout> | null = null;

  constructor(private readonly options: SaverOptions) {}

  /** Speichert und wirft bei einem Fehler: nur für den Start, dort soll der Server abbrechen. */
  saveOrThrow(): void {
    const { warnMs, log } = this.options;
    const started = performance.now();
    const bytes = this.options.write();
    const ms = performance.now() - started;
    this.lastSave = { at: this.now(), ms: Math.round(ms * 10) / 10, bytes };
    if (ms > warnMs) log(`WARNUNG: Speichern dauerte ${Math.round(ms)} ms (${Math.round(bytes / 1024)} KB, Grenze SAVE_WARN_MS=${warnMs})`);
  }

  /** Speichert; bei einem Fehler wird es später erneut versucht. Gibt an, ob der Stand jetzt gesichert ist. */
  save(): boolean {
    return this.attempt(false);
  }

  /** Speichert nach höchstens SAVE_BUNDLE_MS; weitere Aufrufe bis dahin und eine sofortige Speicherung sind damit erledigt. */
  saveSoon(): void {
    this.bundle ??= setTimeout(() => this.attempt(false), SAVE_BUNDLE_MS);
  }

  /** Beim Beenden: steht noch ein Stand aus, ein letzter Versuch, danach keine weiteren. Gibt an, ob alles gesichert ist. */
  close(): boolean {
    const saved = (this.failure === null && this.bundle === null) || this.attempt(true);
    if (this.timer) clearTimeout(this.timer);
    this.timer = null;
    return saved;
  }

  status(): { lastSave: SaveStats | null; saveFailure: SaveFailure | null } {
    return { lastSave: this.lastSave, saveFailure: this.failure ? { ...this.failure } : null };
  }

  private now(): number {
    return (this.options.now ?? Date.now)();
  }

  private attempt(retry: boolean): boolean {
    const { log } = this.options;
    if (this.bundle) clearTimeout(this.bundle);
    this.bundle = null;
    try {
      this.saveOrThrow();
    } catch (error) {
      const code = (error as NodeJS.ErrnoException | null)?.code ?? 'UNKNOWN';
      const first = this.failure === null;
      this.failure = { since: this.failure?.since ?? this.now(), attempts: (this.failure?.attempts ?? 0) + 1, code };
      // Fehlschläge durch weitere Änderungen nur zählen, damit das Log nicht vollläuft
      if (first || retry) log(`FEHLER beim Speichern des Spielstands (Versuch ${this.failure.attempts}, läuft weiter): ${String(error)}`);
      this.planRetry();
      return false;
    }
    if (this.failure) {
      log(`Spielstand wieder gespeichert nach ${this.failure.attempts} Fehlversuchen seit ${new Date(this.failure.since).toISOString()}`);
      this.failure = null;
    }
    if (this.timer) clearTimeout(this.timer);
    this.timer = null;
    this.delay = SAVE_RETRY_MS;
    return true;
  }

  private planRetry(): void {
    if (this.timer) return;
    this.timer = setTimeout(() => {
      this.timer = null;
      this.attempt(true);
    }, this.delay);
    this.delay = Math.min(SAVE_RETRY_MAX_MS, this.delay * 2);
  }
}
