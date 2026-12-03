import React, { useState } from 'react';
import api, { getErrorMessage } from '../services/api';
import { useAuth, useCurrentUser } from '../context/AuthContext';
import { useFeedback } from '../context/FeedbackContext';
import { ChangePasswordForm } from '../components/ChangePasswordForm';
import { inputClass, labelClass } from '../components/ui';
import type { User } from '../types';

export function ProfilePage() {
  const user = useCurrentUser();
  const { success } = useFeedback();

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
      <section className="bg-slate-900 border border-slate-800 rounded-xl p-5 h-fit">
        <h2 className="text-base font-semibold mb-4">Hesab məlumatları</h2>
        <dl className="space-y-3 text-sm">
          <Row label="Ad soyad" value={user.fullName} />
          <Row label="E-poçt" value={user.email} />
          <Row label="Rol" value={user.role === 'mentor' ? 'Mentor' : 'Menti'} />
          {user.role === 'mentee' && <Row label="Mentor" value={user.mentorName ?? '—'} />}
          {user.role === 'mentor' && <Row label="Qrup kodu" value={user.inviteCode ?? '—'} mono />}
        </dl>
        <p className="mt-4 text-xs text-slate-500">
          Ad və ya e-poçtu dəyişmək üçün proqram koordinatoruna müraciət edin.
        </p>
      </section>

      <section className="bg-slate-900 border border-slate-800 rounded-xl p-5">
        <h2 className="text-base font-semibold mb-1">Şifrəni dəyiş</h2>
        <p className="text-xs text-slate-400 mb-4">Şifrə dəyişdikdə digər cihazlardakı sessiyalar bağlanır.</p>
        <ChangePasswordForm onDone={() => success('Şifrə dəyişdirildi')} />
      </section>

      {user.role === 'mentee' && <ChangeMentorSection user={user} />}
    </div>
  );
}

function Row({ label, value, mono }: { label: string; value: string; mono?: boolean }) {
  return (
    <div className="flex justify-between gap-4 border-b border-slate-800/70 pb-2">
      <dt className="text-slate-400">{label}</dt>
      <dd className={`text-slate-100 text-right break-all ${mono ? 'font-mono tracking-wider text-emerald-300' : ''}`}>{value}</dd>
    </div>
  );
}

/** Menti başqa mentora keçmək istəyirsə: yeni kodu daxil edir, yeni mentor təsdiqləyənə qədər gözləyir */
function ChangeMentorSection({ user }: { user: User }) {
  const { setUser } = useAuth();
  const { error, confirm } = useFeedback();
  const [code, setCode] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const ok = await confirm({
      title: 'Mentoru dəyişmək istəyirsiniz?',
      message: `Hazırkı mentorunuzun${user.mentorName ? ` (${user.mentorName})` : ''} tapşırıqlarına girişiniz dərhal bağlanacaq. Yeni mentor təsdiqləyənə qədər gözləmə rejimində olacaqsınız.`,
      confirmText: 'Bəli, dəyiş',
      danger: true,
    });
    if (!ok) return;

    setLoading(true);
    try {
      const { data } = await api.post<User>('/auth/join-mentor', { code });
      setUser(data); // status "pending" olur, qoruyucu gözləmə səhifəsinə yönləndirir
    } catch (err) {
      error(getErrorMessage(err));
      setLoading(false);
    }
  };

  return (
    <section className="bg-slate-900 border border-slate-800 rounded-xl p-5 lg:col-span-2">
      <h2 className="text-base font-semibold mb-1">Başqa mentora keçid</h2>
      <p className="text-xs text-slate-400 mb-4">Yalnız koordinatorla razılaşdırıldıqda istifadə edin.</p>
      <form onSubmit={handleSubmit} className="flex flex-wrap items-end gap-3">
        <div className="flex-1 min-w-56">
          <label htmlFor="new-mentor-code" className={labelClass}>Yeni mentorun qrup kodu</label>
          <input id="new-mentor-code" type="text" required maxLength={40} autoComplete="off" spellCheck={false}
            value={code} onChange={(e) => setCode(e.target.value.toUpperCase())} placeholder="Məs: ELC-7KQ2-X9PA"
            className={`${inputClass} uppercase tracking-wide`} />
        </div>
        <button type="submit" disabled={loading}
          className="px-4 py-2.5 rounded-lg bg-slate-800 border border-slate-700 hover:border-amber-500/50 hover:text-amber-300 text-sm transition disabled:opacity-50">
          {loading ? 'Gözləyin...' : 'Qoşulma sorğusu göndər'}
        </button>
      </form>
    </section>
  );
}
