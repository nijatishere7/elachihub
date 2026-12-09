import { useCallback, useEffect, useState } from 'react';
import { Check, Copy, KeyRound, RefreshCw, UserMinus, X } from 'lucide-react';
import api, { getErrorMessage } from '../../services/api';
import { useAuth, useCurrentUser } from '../../context/AuthContext';
import { useFeedback } from '../../context/FeedbackContext';
import { hintClass, iconButtonClass, panelClass, smallPrimaryButtonClass, smallSecondaryButtonClass } from '../../components/ui';
import type { MentorMentees } from '../../types';

/** Mentor üçün: qrup kodu, qoşulma sorğuları və mentilərin idarə olunması */
export function MentorPanel({ onMembersChanged }: { onMembersChanged: () => void }) {
  const user = useCurrentUser();
  const { setUser } = useAuth();
  const { success, error, confirm } = useFeedback();
  const [mentees, setMentees] = useState<MentorMentees>({ pending: [], approved: [] });
  const [busyId, setBusyId] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [rotating, setRotating] = useState(false);
  const [resetCode, setResetCode] = useState<{ name: string; code: string; expiresAt: string } | null>(null);
  const [resetCopied, setResetCopied] = useState(false);

  const load = useCallback(async () => {
    const { data } = await api.get<MentorMentees>('/mentor/mentees');
    setMentees(data);
  }, []);

  useEffect(() => {
    api
      .get<MentorMentees>('/mentor/mentees')
      .then(({ data }) => setMentees(data))
      .catch((err) => error(getErrorMessage(err, 'Mentilər yüklənmədi')));
  }, [error]);

  const act = async (id: string, request: () => Promise<unknown>, okMessage: string) => {
    setBusyId(id);
    try {
      await request();
      success(okMessage);
      await load();
      onMembersChanged();
    } catch (err) {
      error(getErrorMessage(err));
    } finally {
      setBusyId(null);
    }
  };

  const approve = (id: string, name: string) =>
    act(id, () => api.post(`/mentor/mentees/${id}/approve`), `${name} qrupa qəbul edildi`);

  const reject = async (id: string, name: string) => {
    const ok = await confirm({
      title: 'Sorğu rədd edilsin?',
      message: `${name} qrupunuza qoşulmayacaq. İstəsə, yenidən sorğu göndərə bilər.`,
      confirmText: 'Rədd et',
      danger: true,
    });
    if (ok) act(id, () => api.post(`/mentor/mentees/${id}/reject`), 'Sorğu rədd edildi');
  };

  const remove = async (id: string, name: string) => {
    const ok = await confirm({
      title: `${name} qrupdan çıxarılsın?`,
      message: 'Menti artıq tapşırıqlarınızı görməyəcək. Tapşırıq tarixçəsi silinmir.',
      confirmText: 'Çıxar',
      danger: true,
    });
    if (ok) act(id, () => api.delete(`/mentor/mentees/${id}`), `${name} qrupdan çıxarıldı`);
  };

  const issueResetCode = async (id: string, name: string) => {
    const ok = await confirm({
      title: `${name} üçün şifrə sıfırlama kodu yaradılsın?`,
      message: 'Kodu mentiyə özünüz çatdırın. Kod 1 saat ərzində bir dəfə işləyir, mentiyə bildiriş gedəcək. Hazırkı şifrəsi yeni şifrə qoyulana qədər dəyişmir.',
      confirmText: 'Kod yarat',
    });
    if (!ok) return;
    setBusyId(id);
    try {
      const { data } = await api.post<{ code: string; expiresAt: string }>(`/mentor/mentees/${id}/reset-code`);
      setResetCopied(false);
      setResetCode({ name, ...data });
    } catch (err) {
      error(getErrorMessage(err));
    } finally {
      setBusyId(null);
    }
  };

  const copyResetCode = async () => {
    if (!resetCode) return;
    try {
      await navigator.clipboard.writeText(resetCode.code);
      setResetCopied(true);
    } catch {
      error('Kod kopyalanmadı, əl ilə seçib kopyalayın');
    }
  };

  const copyCode = async () => {
    if (!user.inviteCode) return;
    try {
      await navigator.clipboard.writeText(user.inviteCode);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      error('Kod kopyalanmadı, əl ilə seçib kopyalayın');
    }
  };

  const rotateCode = async () => {
    const ok = await confirm({
      title: 'Yeni qrup kodu yaradılsın?',
      message: 'Köhnə kod dərhal etibarsız olacaq. Artıq qoşulmuş mentilərə təsir etmir.',
      confirmText: 'Yeni kod yarat',
    });
    if (!ok) return;
    setRotating(true);
    try {
      const { data } = await api.post<{ inviteCode: string }>('/mentor/invite-code/rotate');
      setUser({ ...user, inviteCode: data.inviteCode });
      success('Yeni qrup kodu yaradıldı');
    } catch (err) {
      error(getErrorMessage(err));
    } finally {
      setRotating(false);
    }
  };

  return (
    <section className={`p-5 sm:p-6 space-y-6 ${panelClass}`} aria-labelledby="group-code-title">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="max-w-prose">
          <h2 id="group-code-title" className="text-lg font-semibold">Qrup kodu</h2>
          <p className={`${hintClass} mt-1`}>Kodu mentilərinizlə paylaşın. Qoşulanlar sizin təsdiqinizdən sonra qrupa daxil olur.</p>
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          <code className="px-3.5 py-2 rounded-lg bg-primary-soft border border-primary-ink/20 font-mono text-base font-semibold tracking-wider text-primary-ink select-all">
            {user.inviteCode ?? '—'}
          </code>
          <button type="button" onClick={copyCode} title="Kodu kopyala" aria-label="Kodu kopyala" className={iconButtonClass}>
            {copied ? <Check className="w-4 h-4 text-primary-ink" /> : <Copy className="w-4 h-4" />}
          </button>
          {/* Köhnə kodu etibarsız edir: kopyalamadan aralı və yazı ilə */}
          <button type="button" onClick={rotateCode} disabled={rotating}
            className={`sm:ml-2 ${smallSecondaryButtonClass}`}>
            <RefreshCw className={`w-3.5 h-3.5 ${rotating ? 'animate-spin' : ''}`} aria-hidden /> Yeni kod
          </button>
          <span className="sr-only" aria-live="polite">{copied ? 'Kod kopyalandı' : ''}</span>
        </div>
      </div>

      {mentees.pending.length > 0 && (
        <div className="rounded-lg bg-accent-soft p-4">
          <h3 className="text-sm font-semibold text-accent-ink">
            Təsdiq gözləyənlər <span className="nums">({mentees.pending.length})</span>
          </h3>
          <ul className="mt-2 divide-y divide-accent/20">
            {mentees.pending.map((m) => (
              <li key={m.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5 text-sm">
                <div className="min-w-0">
                  <span className="block font-medium break-words">{m.fullName}</span>
                  <span className="block text-xs text-muted break-all">{m.email}</span>
                </div>
                <div className="flex gap-2">
                  <button type="button" disabled={busyId === m.id} onClick={() => reject(m.id, m.fullName)} className={smallSecondaryButtonClass}>
                    <X className="w-3.5 h-3.5" aria-hidden /> Rədd et
                  </button>
                  <button type="button" disabled={busyId === m.id} onClick={() => approve(m.id, m.fullName)} className={smallPrimaryButtonClass}>
                    <Check className="w-3.5 h-3.5" aria-hidden /> Təsdiqlə
                  </button>
                </div>
              </li>
            ))}
          </ul>
        </div>
      )}

      <div>
        <h3 className="text-sm font-semibold mb-2">
          Mentilər <span className="nums text-muted font-normal">({mentees.approved.length})</span>
        </h3>
        {mentees.approved.length === 0 ? (
          <p className="text-sm text-muted">Hələ təsdiqlənmiş mentiniz yoxdur.</p>
        ) : (
          <ul className="flex flex-wrap gap-2">
            {mentees.approved.map((m) => (
              <li key={m.id} title={m.email}
                className="inline-flex items-center gap-1 pl-3 pr-1 py-1 rounded-full bg-surface-2 border border-line text-sm">
                {m.fullName}
                <button type="button" disabled={busyId === m.id} onClick={() => issueResetCode(m.id, m.fullName)}
                  title="Şifrə sıfırlama kodu" aria-label={`${m.fullName} üçün şifrə sıfırlama kodu yarat`}
                  className="p-1.5 rounded-full text-muted hover:text-primary-ink hover:bg-primary-soft transition-colors disabled:opacity-50">
                  <KeyRound className="w-3.5 h-3.5" />
                </button>
                <button type="button" disabled={busyId === m.id} onClick={() => remove(m.id, m.fullName)}
                  title="Qrupdan çıxar" aria-label={`${m.fullName} qrupdan çıxar`}
                  className="p-1.5 rounded-full text-muted hover:text-danger-ink hover:bg-danger-soft transition-colors disabled:opacity-50">
                  <UserMinus className="w-3.5 h-3.5" />
                </button>
              </li>
            ))}
          </ul>
        )}

        {resetCode && (
          <div role="status" className="mt-4 p-4 rounded-lg bg-accent-soft border border-accent/40 text-sm space-y-2">
            <div className="flex items-start justify-between gap-2">
              <p className="min-w-0 font-medium text-accent-ink break-words">{resetCode.name} üçün şifrə sıfırlama kodu</p>
              <button type="button" onClick={() => setResetCode(null)} title="Bağla" aria-label="Kodu bağla" className={iconButtonClass}>
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <code className="font-mono text-lg tracking-wider text-ink select-all">{resetCode.code}</code>
              <button type="button" onClick={copyResetCode} className={smallSecondaryButtonClass}>
                {resetCopied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                {resetCopied ? 'Kopyalandı' : 'Kopyala'}
              </button>
            </div>
            <p className="text-muted">
              Kodu mentiyə özünüz göndərin. Menti giriş səhifəsində "Şifrənizi unutmusunuz?" keçidindən istifadə etsin.
              Saat {new Date(resetCode.expiresAt).toLocaleTimeString('az-AZ', { hour: '2-digit', minute: '2-digit' })}-dək, bir dəfə işləyir.
            </p>
          </div>
        )}
      </div>
    </section>
  );
}
