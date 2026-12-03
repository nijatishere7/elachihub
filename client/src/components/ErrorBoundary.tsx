import { Component, type ErrorInfo, type ReactNode } from 'react';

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
  }

  render() {
    if (!this.state.hasError) return this.props.children;
    return (
      <div className="min-h-screen bg-slate-950 text-slate-100 flex items-center justify-center p-4">
        <div className="max-w-md text-center bg-slate-900 border border-slate-800 rounded-2xl p-8">
          <h1 className="text-lg font-semibold">Gözlənilməz xəta baş verdi</h1>
          <p className="mt-2 text-sm text-slate-400">
            Səhifəni yeniləyin. Problem təkrarlanarsa, proqram koordinatoruna bildirin.
          </p>
          <button
            type="button"
            onClick={() => window.location.assign('/')}
            className="mt-5 px-4 py-2 rounded-lg bg-emerald-500 text-slate-950 text-sm font-semibold"
          >
            Əsas səhifəyə qayıt
          </button>
        </div>
      </div>
    );
  }
}
