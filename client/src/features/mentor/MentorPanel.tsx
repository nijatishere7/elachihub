import { useCallback, useEffect, useState } from 'react';
import { Check, Copy, RefreshCw, X } from 'lucide-react';
import api, { getErrorMessage } from '../../services/api';
import { useAuth, useCurrentUser } from '../../context/AuthContext';
import { useFeedback } from '../../context/FeedbackContext';
import { hintClass, iconButtonClass, panelClass, smallPrimaryButtonClass, smallSecondaryButtonClass } from '../../components/ui';
import type { MentorMentees } from '../../types';

/** Mentor üçün: qrup kodu və qoşulma sorğuları (mentilərin idarəsi MenteeRow-dadır) */
export function MentorPanel({ onMembersChanged }: { onMembersChanged: () => void }) {
  const user = useCurrentUser();
  const { setUser } = useAuth();
  const { success, error, confirm } = useFeedback();
  const [mentees, setMentees] = useState<MentorMentees>({ pending: [], approved: [] });
  const [busyId, setBusyId] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [rotating, setRotating] = useState(false);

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
        {/* Telefonda: kod + kopyala bir sətirdə, "Yeni kod" altda tam endə */}
        <div className="flex flex-wrap items-center gap-1.5 w-full sm:w-auto">
          <code className="flex-1 sm:flex-none text-center px-3.5 py-2 rounded-lg bg-primary-soft border border-primary-ink/20 font-mono text-base font-semibold tracking-wider text-primary-ink select-all">
            {user.inviteCode ?? '—'}
          </code>
          <button type="button" onClick={copyCode} title="Kodu kopyala" aria-label="Kodu kopyala" className={iconButtonClass}>
            {copied ? <Check className="w-4 h-4 text-primary-ink" /> : <Copy className="w-4 h-4" />}
          </button>
          {/* Köhnə kodu etibarsız edir: kopyalamadan aralı və yazı ilə */}
          <button type="button" onClick={rotateCode} disabled={rotating}
            className={`w-full sm:w-auto sm:ml-2 ${smallSecondaryButtonClass}`}>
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
    </section>
  );
}
