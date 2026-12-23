import { Component, type ErrorInfo, type ReactNode } from 'react';
import { createI18n } from '../i18n/i18n';
import { I18nContext } from '../i18n/I18nContext';

/**
 * Fehlergrenze (Phase 167): Wirft eine Ansicht beim Darstellen, erscheint eine Seite mit „Neu laden“ statt einer leeren
 * Seite. React verlangt dafür eine Klassenkomponente.
 */
export class ErrorBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  static override contextType = I18nContext;
  declare context: React.ContextType<typeof I18nContext>;

  override state = { failed: false };

  static getDerivedStateFromError(): { failed: boolean } {
    return { failed: true };
  }

  override componentDidCatch(error: unknown, info: ErrorInfo): void {
    console.error('Darstellungsfehler', error, info.componentStack);
  }

  override render(): ReactNode {
    if (!this.state.failed) return this.props.children;
    const m = (this.context ?? createI18n('de')).m.failure;
    return (
      <main className="error-page panel" role="alert">
        <h1>{m.errorTitle}</h1>
        <p>{m.errorBody}</p>
        <button type="button" className="primary" onClick={() => window.location.reload()}>
          {m.reload}
        </button>
      </main>
    );
  }
}
