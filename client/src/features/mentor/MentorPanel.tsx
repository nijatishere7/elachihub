import { useCallback, useEffect, useState } from 'react';
import { Check, Copy, RefreshCw, UserMinus, UserPlus, X } from 'lucide-react';
import api, { getErrorMessage } from '../../services/api';
import { useAuth, useCurrentUser } from '../../context/AuthContext';
import { useFeedback } from '../../context/FeedbackContext';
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
      message: `${name} qrupunuza qoşulmayacaq. O, istəsə yenidən sorğu göndərə bilər.`,
      confirmText: 'Rədd et',
      danger: true,
    });
    if (ok) act(id, () => api.post(`/mentor/mentees/${id}/reject`), 'Sorğu rədd edildi');
  };

  const remove = async (id: string, name: string) => {
    const ok = await confirm({
      title: `${name} qrupdan çıxarılsın?`,
      message: 'O, artıq tapşırıqlarınızı görməyəcək. Tapşırıq tarixçəsi silinmir.',
      confirmText: 'Çıxar',
      danger: true,
    });
    if (ok) act(id, () => api.delete(`/mentor/mentees/${id}`), `${name} qrupdan çıxarıldı`);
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
    <section className="bg-slate-900 border border-slate-800 rounded-xl p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-semibold">Qrup kodu</h2>
          <p className="text-xs text-slate-400 mt-0.5">
            Kodu mentilərinizlə paylaşın. Qoşulanlar sizin təsdiqinizdən sonra qrupa daxil olur.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <code className="px-3 py-1.5 rounded-lg bg-slate-800 border border-slate-700 text-sm tracking-wider text-emerald-300 select-all">
            {user.inviteCode ?? '—'}
          </code>
          <button type="button" onClick={copyCode} title="Kodu kopyala" aria-label="Kodu kopyala"
            className="p-2 rounded-lg bg-slate-800 hover:bg-emerald-500/20 text-slate-300 hover:text-emerald-300 transition">
            {copied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
          </button>
          <button type="button" onClick={rotateCode} disabled={rotating}
            title="Yeni kod yarat (köhnəsi etibarsız olur)" aria-label="Yeni kod yarat"
            className="p-2 rounded-lg bg-slate-800 hover:bg-amber-500/20 text-slate-300 hover:text-amber-300 transition disabled:opacity-50">
            <RefreshCw className={`w-4 h-4 ${rotating ? 'animate-spin' : ''}`} />
          </button>
        </div>
      </div>

      {mentees.pending.length > 0 && (
        <div className="rounded-lg border border-amber-500/30 bg-amber-500/5 p-3 space-y-2">
          <h3 className="text-sm font-medium text-amber-300 flex items-center gap-1.5">
            <UserPlus className="w-4 h-4" /> Təsdiq gözləyənlər ({mentees.pending.length})
          </h3>
          {mentees.pending.map((m) => (
            <div key={m.id} className="flex flex-wrap items-center justify-between gap-2 text-sm">
              <div>
                <span className="font-medium">{m.fullName}</span>
                <span className="text-xs text-slate-400 ml-2">{m.email}</span>
              </div>
              <div className="flex gap-2">
                <button type="button" disabled={busyId === m.id} onClick={() => approve(m.id, m.fullName)}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-500 text-slate-950 text-xs font-semibold disabled:opacity-50">
                  <Check className="w-3.5 h-3.5" /> Təsdiqlə
                </button>
                <button type="button" disabled={busyId === m.id} onClick={() => reject(m.id, m.fullName)}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-rose-500/20 hover:text-rose-300 text-xs disabled:opacity-50">
                  <X className="w-3.5 h-3.5" /> Rədd et
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      <div>
        <h3 className="text-sm font-medium text-slate-300 mb-2">Mentilər ({mentees.approved.length})</h3>
        {mentees.approved.length === 0 ? (
          <p className="text-sm text-slate-400">Hələ təsdiqlənmiş mentiniz yoxdur.</p>
        ) : (
          <div className="flex flex-wrap gap-2">
            {mentees.approved.map((m) => (
              <span key={m.id} title={m.email}
                className="inline-flex items-center gap-1.5 pl-3 pr-1 py-1 rounded-full bg-slate-800 border border-slate-700 text-xs">
                {m.fullName}
                <button type="button" disabled={busyId === m.id} onClick={() => remove(m.id, m.fullName)}
                  title="Qrupdan çıxar" aria-label={`${m.fullName} qrupdan çıxar`}
                  className="p-1 rounded-full text-slate-500 hover:text-rose-300 hover:bg-rose-500/15 transition disabled:opacity-50">
                  <UserMinus className="w-3.5 h-3.5" />
                </button>
              </span>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
