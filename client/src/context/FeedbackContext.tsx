import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { AlertTriangle, CheckCircle2, X, XCircle } from 'lucide-react';
import { dangerButtonClass, primaryButtonClass, secondaryButtonClass } from '../components/ui';

/**
 * Bütün tətbiq üçün istifadəçiyə geri bildiriş:
 *  - toast: ekranın küncündə qısa bildirişlər (uğur / xəta)
 *  - confirm: window.confirm əvəzinə səliqəli təsdiq pəncərəsi (Promise qaytarır)
 */

type ToastKind = 'success' | 'error';
interface Toast {
  id: number;
  kind: ToastKind;
  text: string;
}

interface ConfirmOptions {
  title: string;
  message?: string;
  confirmText?: string;
  danger?: boolean;
}

interface FeedbackContextValue {
  success: (text: string) => void;
  error: (text: string) => void;
  confirm: (options: ConfirmOptions) => Promise<boolean>;
}

const FeedbackContext = createContext<FeedbackContextValue | null>(null);

export function FeedbackProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([]);
  const [dialog, setDialog] = useState<(ConfirmOptions & { resolve: (ok: boolean) => void }) | null>(null);
  const nextId = useRef(1);

  const dismiss = useCallback((id: number) => setToasts((list) => list.filter((t) => t.id !== id)), []);

  const push = useCallback(
    (kind: ToastKind, text: string) => {
      const id = nextId.current++;
      // Eyni mesaj təkrar gəlirsə, köhnəsini əvəz et; ekranda ən çox 4 bildiriş
      setToasts((list) => [...list.filter((t) => t.text !== text).slice(-3), { id, kind, text }]);
      setTimeout(() => dismiss(id), kind === 'error' ? 6000 : 3000);
    },
    [dismiss]
  );

  const confirm = useCallback(
    (options: ConfirmOptions) => new Promise<boolean>((resolve) => setDialog({ ...options, resolve })),
    []
  );

  const closeDialog = useCallback(
    (ok: boolean) => {
      dialog?.resolve(ok);
      setDialog(null);
    },
    [dialog]
  );

  const value = useMemo(
    () => ({
      success: (text: string) => push('success', text),
      error: (text: string) => push('error', text),
      confirm,
    }),
    [push, confirm]
  );

  return (
    <FeedbackContext.Provider value={value}>
      {children}

      <div className="fixed bottom-[calc(1rem+env(safe-area-inset-bottom))] right-[max(1rem,env(safe-area-inset-right))] z-50 flex flex-col gap-2 w-[min(24rem,calc(100vw-2rem))]" aria-live="polite">
        {toasts.map((t) => (
          <div
            key={t.id}
            role={t.kind === 'error' ? 'alert' : 'status'}
            className={`flex items-start gap-2.5 p-3 rounded-xl border text-sm shadow-[0_8px_24px_-8px_rgb(0_0_0/0.25)] ${
              t.kind === 'error' ? 'bg-danger-soft border-danger/30 text-danger-ink' : 'bg-surface border-line text-ink'
            }`}
          >
            {t.kind === 'error' ? (
              <XCircle className="w-4 h-4 mt-0.5 shrink-0" aria-hidden />
            ) : (
              <CheckCircle2 className="w-4 h-4 mt-0.5 shrink-0 text-primary-ink" aria-hidden />
            )}
            <span className="min-w-0 flex-1 break-words">{t.text}</span>
            <button type="button" onClick={() => dismiss(t.id)} aria-label="Bağla" className="rounded opacity-70 hover:opacity-100">
              <X className="w-4 h-4" />
            </button>
          </div>
        ))}
      </div>

      {dialog && <ConfirmDialog {...dialog} onClose={closeDialog} />}
    </FeedbackContext.Provider>
  );
}

/** Native <dialog>: fokus tələsi, Escape və fokusun geri qaytarılması brauzer tərəfindən təmin olunur */
function ConfirmDialog({
  title,
  message,
  confirmText = 'Təsdiqlə',
  danger,
  onClose,
}: ConfirmOptions & { onClose: (ok: boolean) => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  // Açan elementi render zamanı tuturuq (StrictMode effekti iki dəfə işlədir, o vaxt fokus artıq dialoqdadır)
  const opener = useRef(document.activeElement as HTMLElement | null);

  useEffect(() => {
    // Dialog DOM-dan silinəndə brauzer fokusu qaytarmır, ona görə özümüz qaytarırıq
    const target = opener.current;
    if (ref.current && !ref.current.open) ref.current.showModal();
    return () => target?.focus();
  }, []);

  return (
    <dialog
      ref={ref}
      aria-labelledby="confirm-title"
      aria-describedby={message ? 'confirm-message' : undefined}
      onCancel={(e) => {
        e.preventDefault();
        onClose(false);
      }}
      onMouseDown={(e) => e.target === e.currentTarget && onClose(false)}
      className="m-auto w-[min(24rem,calc(100vw-2rem))] max-h-[calc(100dvh-2rem)] overflow-y-auto rounded-xl border border-line bg-surface p-6 text-ink shadow-[0_24px_48px_-12px_rgb(0_0_0/0.35)] backdrop:bg-black/40"
    >
      <div className="flex items-start gap-3">
        {danger && <AlertTriangle className="w-5 h-5 mt-0.5 shrink-0 text-danger-ink" aria-hidden />}
        <div className="min-w-0 flex-1">
          <h2 id="confirm-title" className="font-semibold text-base break-words">{title}</h2>
          {message && <p id="confirm-message" className="mt-1.5 text-sm text-muted break-words">{message}</p>}
        </div>
      </div>
      <div className="mt-6 flex justify-end gap-2">
        <button type="button" onClick={() => onClose(false)} className={secondaryButtonClass}>
          Ləğv et
        </button>
        <button type="button" onClick={() => onClose(true)} className={danger ? dangerButtonClass : primaryButtonClass}>
          {confirmText}
        </button>
      </div>
    </dialog>
  );
}

// eslint-disable-next-line react-refresh/only-export-components
export function useFeedback(): FeedbackContextValue {
  const ctx = useContext(FeedbackContext);
  if (!ctx) throw new Error('useFeedback FeedbackProvider daxilində istifadə olunmalıdır');
  return ctx;
}
