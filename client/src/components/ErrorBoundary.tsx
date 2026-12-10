import { Component, type ErrorInfo, type ReactNode } from 'react';
import { panelClass, primaryButtonClass } from './ui';
import { reportError } from '../services/errorReport';

interface State {
  hasError: boolean;
}

/** Gözlənilməz xəta baş verərsə boş ekran əvəzinə səliqəli mesaj göstərir */
export class ErrorBoundary extends Component<{ children: ReactNode }, State> {
  state: State = { hasError: false };

  static getDerivedStateFromError(): State {
    return { hasError: true };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('ƏlaçıHub xətası:', error, info.componentStack);
    reportError(error);
  }

  render() {
    if (!this.state.hasError) return this.props.children;
    return (
      <div className="min-h-dvh bg-ground text-ink flex items-center justify-center p-4">
        <div className={`max-w-md text-center p-8 ${panelClass}`}>
          <h1 className="text-lg font-semibold">Gözlənilməz xəta baş verdi</h1>
          <p className="mt-2 text-sm text-muted">
            Səhifəni yeniləyin. Problem təkrarlanarsa, proqram koordinatoruna bildirin.
          </p>
          <button type="button" onClick={() => window.location.assign('/')} className={`mt-5 ${primaryButtonClass}`}>
            Əsas səhifəyə qayıdın
          </button>
        </div>
      </div>
    );
  }
}
