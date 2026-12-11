import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { Check, ChevronRight, Copy, KeyRound, MoreHorizontal, UserMinus, X } from 'lucide-react';
import api, { getErrorMessage } from '../../services/api';
import { useFeedback } from '../../context/FeedbackContext';
import { iconButtonClass, smallSecondaryButtonClass } from '../../components/ui';
import { PATHS } from '../../routes/paths';
import type { MenteeProgress } from '../../types';

const menuItem = 'w-full flex items-center gap-2.5 px-3 py-2.5 rounded-lg text-left text-sm hover:bg-surface-2 transition-colors';

/** Qrupum: bir menti kartı. Kartın özü mentinin tapşırıqlarına aparır, idarəetmə "⋯" menyusundadır */
export function MenteeRow({ mentee: m, onRemoved }: { mentee: MenteeProgress; onRemoved: () => void }) {
  const { success, error, confirm } = useFeedback();
  const [menuOpen, setMenuOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [resetCode, setResetCode] = useState<{ code: string; expiresAt: string } | null>(null);
  const [copied, setCopied] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const menuId = `mentee-menu-${m.menteeId}`;

  // Menyu: açılanda ilk bənd fokuslanır; kənara klik və ya Escape ilə bağlanır
  useEffect(() => {
    if (!menuOpen) return;
    menuRef.current?.querySelector<HTMLButtonElement>('[data-item]')?.focus();
    const onPointer = (e: PointerEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) setMenuOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      setMenuOpen(false);
      triggerRef.current?.focus();
    };
    document.addEventListener('pointerdown', onPointer);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('pointerdown', onPointer);
      document.removeEventListener('keydown', onKey);
    };
  }, [menuOpen]);

  const remove = async () => {
    setMenuOpen(false);
    const ok = await confirm({
      title: `${m.fullName} qrupdan çıxarılsın?`,
      message: 'Menti artıq tapşırıqlarınızı görməyəcək. Tapşırıq tarixçəsi silinmir.',
      confirmText: 'Çıxar',
      danger: true,
    });
    if (!ok) return;
    setBusy(true);
    try {
      await api.delete(`/mentor/mentees/${m.menteeId}`);
      success(`${m.fullName} qrupdan çıxarıldı`);
      onRemoved();
    } catch (err) {
      error(getErrorMessage(err));
      setBusy(false);
    }
  };

  const issueResetCode = async () => {
    setMenuOpen(false);
    const ok = await confirm({
      title: `${m.fullName} üçün şifrə sıfırlama kodu yaradılsın?`,
      message: 'Kodu mentiyə özünüz çatdırın. Kod 1 saat ərzində bir dəfə işləyir, mentiyə bildiriş gedəcək. Hazırkı şifrəsi yeni şifrə qoyulana qədər dəyişmir.',
      confirmText: 'Kod yarat',
    });
    if (!ok) return;
    setBusy(true);
    try {
      const { data } = await api.post<{ code: string; expiresAt: string }>(`/mentor/mentees/${m.menteeId}/reset-code`);
      setCopied(false);
      setResetCode(data);
    } catch (err) {
      error(getErrorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  const copyResetCode = async () => {
    if (!resetCode) return;
    try {
      await navigator.clipboard.writeText(resetCode.code);
      setCopied(true);
    } catch {
      error('Kod kopyalanmadı, əl ilə seçib kopyalayın');
    }
  };

  return (
    <li className="rounded-lg border border-line transition-colors hover:border-primary-ink/40 hover:bg-surface-2/50 focus-within:border-primary-ink/40">
      <div className="flex items-start">
        <Link to={`${PATHS.home}?menti=${m.menteeId}`}
          className="flex-1 min-w-0 rounded-lg p-3 sm:p-4 grid grid-cols-1 sm:grid-cols-[minmax(0,14rem)_1fr_19rem] items-center gap-x-6 gap-y-2">
          <span className="flex items-center gap-1 min-w-0 text-sm font-semibold text-primary-ink">
            <span className="truncate">{m.fullName}</span>
            <ChevronRight className="w-4 h-4 shrink-0" aria-hidden />
            <span className="sr-only">: tapşırıqlarına bax</span>
          </span>
          <span className="flex items-center gap-3">
            <span className="flex-1 h-2 rounded-full bg-surface-2 overflow-hidden" role="progressbar"
              aria-valuenow={m.completionRate} aria-valuemin={0} aria-valuemax={100} aria-label={`${m.fullName}: irəliləyiş`}>
              <span className="block h-full rounded-full bg-primary" style={{ width: `${m.completionRate}%` }} />
            </span>
            <span className="nums text-sm font-semibold w-10 text-right text-ink">{m.completionRate}%</span>
          </span>
          <span className="nums text-sm text-muted sm:text-right">
            <span className="whitespace-nowrap">{m.doneTasks} / {m.totalTasks} təsdiqlənib</span>
            {/* Boşluq span-dan kənardadır: dar ekranda sətir "·"-dan əvvəl bölünür, mətn kəsilmir */}
            {m.awaitingReview > 0 && <> <span className="text-accent-ink font-medium whitespace-nowrap">· {m.awaitingReview} yoxlamada</span></>}
            {m.overdueTasks > 0 && <> <span className="text-danger-ink font-medium whitespace-nowrap">· {m.overdueTasks} gecikir</span></>}
            {m.lateSubmissions > 0 && <> <span className="whitespace-nowrap">· {m.lateSubmissions} gecikmiş təhvil</span></>}
          </span>
        </Link>

        <div ref={menuRef} className="relative shrink-0 p-1.5 sm:p-2.5">
          <button ref={triggerRef} type="button" disabled={busy} onClick={() => setMenuOpen((v) => !v)}
            aria-expanded={menuOpen} aria-controls={menuId} aria-label={`${m.fullName}: əməliyyatlar`} className={iconButtonClass}>
            <MoreHorizontal className="w-4 h-4" />
          </button>
          {menuOpen && (
            <div id={menuId}
              className="absolute right-1.5 sm:right-2.5 top-full z-20 w-60 p-1 bg-surface border border-line rounded-xl shadow-[0_16px_40px_-12px_rgb(0_0_0/0.3)]">
              <button type="button" data-item onClick={issueResetCode} className={`${menuItem} text-ink`}>
                <KeyRound className="w-4 h-4 text-muted" aria-hidden /> Şifrə sıfırlama kodu
              </button>
              <button type="button" data-item onClick={remove} className={`${menuItem} text-danger-ink hover:bg-danger-soft`}>
                <UserMinus className="w-4 h-4" aria-hidden /> Qrupdan çıxar
              </button>
            </div>
          )}
        </div>
      </div>

      {resetCode && (
        <div role="status" className="mx-3 mb-3 sm:mx-4 sm:mb-4 p-4 rounded-lg bg-accent-soft border border-accent/40 text-sm space-y-2">
          <div className="flex items-start justify-between gap-2">
            <p className="min-w-0 font-medium text-accent-ink break-words">{m.fullName} üçün şifrə sıfırlama kodu</p>
            <button type="button" onClick={() => setResetCode(null)} title="Bağla" aria-label="Kodu bağla" className={iconButtonClass}>
              <X className="w-4 h-4" />
            </button>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <code className="font-mono text-lg tracking-wider text-ink select-all">{resetCode.code}</code>
            <button type="button" onClick={copyResetCode} className={smallSecondaryButtonClass}>
              {copied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
              {copied ? 'Kopyalandı' : 'Kopyala'}
            </button>
          </div>
          <p className="text-muted">
            Kodu mentiyə özünüz göndərin. Menti giriş səhifəsində "Şifrənizi unutmusunuz?" keçidindən istifadə etsin.
            Saat {new Date(resetCode.expiresAt).toLocaleTimeString('az-AZ', { hour: '2-digit', minute: '2-digit' })}-dək, bir dəfə işləyir.
          </p>
        </div>
      )}
    </li>
  );
}
