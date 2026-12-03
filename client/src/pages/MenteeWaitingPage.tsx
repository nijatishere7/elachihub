import React, { useEffect, useState } from 'react';
import { Clock, RefreshCw } from 'lucide-react';
import api, { getErrorMessage } from '../services/api';
import { useAuth, useCurrentUser } from '../context/AuthContext';
import { AuthCard } from '../components/AuthCard';
import { errorBoxClass, inputClass, labelClass, primaryButtonClass } from '../components/ui';
import type { User } from '../types';

const POLL_MS = 30_000;

/**
 * Mentorun təsdiqini gözləyən və ya mentoru olmayan menti üçün.
 * Mentor təsdiqlədikdə (30 saniyədə bir yoxlanılır) istifadəçi avtomatik əsas səhifəyə keçir.
 */
export function MenteeWaitingPage() {
  const user = useCurrentUser();
  const { setUser, refresh, signOut } = useAuth();
  const [code, setCode] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);

  const isPending = user.mentorLinkStatus === 'pending';

  useEffect(() => {
    if (!isPending) return;
    const timer = setInterval(() => {
      refresh().catch(() => {
        /* növbəti cəhddə yenidən yoxlanılacaq */
      });
    }, POLL_MS);
    return () => clearInterval(timer);
  }, [isPending, refresh]);

  const handleJoin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const { data } = await api.post<User>('/auth/join-mentor', { code });
      setUser(data);
      setCode('');
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  const handleRefresh = async () => {
    setRefreshing(true);
    setError('');
    try {
      await refresh();
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setRefreshing(false);
    }
  };

  return (
    <AuthCard
      title={
        isPending ? (
          <span className="inline-flex items-center gap-2">
            <Clock className="w-6 h-6 text-amber-400" /> Təsdiq gözlənilir
          </span>
        ) : (
          'Mentorunuza qoşulun'
        )
      }
      subtitle={
        isPending ? (
          <>
            Salam, {user.fullName}! Qoşulma sorğunuz mentorunuz
            {user.mentorName ? <b className="text-slate-200"> {user.mentorName}</b> : ''} tərəfindən
            təsdiqləndikdən sonra tapşırıqlarınızı görəcəksiniz.
          </>
        ) : (
          'Hazırda heç bir mentora bağlı deyilsiniz. Mentorunuzdan aldığınız qrup kodunu daxil edin.'
        )
      }
    >
      {isPending && (
        <button
          type="button"
          onClick={handleRefresh}
          disabled={refreshing}
          className="-mt-2 mb-5 inline-flex items-center gap-1.5 text-xs px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 transition disabled:opacity-50"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin' : ''}`} /> Statusu yoxla
        </button>
      )}

      {error && <div className={errorBoxClass}>{error}</div>}

      <form onSubmit={handleJoin} className="space-y-3">
        <div>
          <label htmlFor="code" className={labelClass}>
            {isPending ? 'Kodu səhv daxil etmisinizsə, düzgün kodu yazın' : 'Mentorun qrup kodu'}
          </label>
          <input id="code" type="text" required maxLength={40} autoComplete="off" spellCheck={false} value={code}
            onChange={(e) => setCode(e.target.value.toUpperCase())} placeholder="Məs: ELC-7KQ2-X9PA"
            className={`${inputClass} uppercase tracking-wide`} />
        </div>
        <button type="submit" disabled={loading} className={primaryButtonClass}>
          {loading ? 'Gözləyin...' : 'Qoşulma sorğusu göndər'}
        </button>
      </form>

      <button type="button" onClick={signOut}
        className="mt-5 w-full text-center text-xs text-slate-400 hover:text-rose-300 transition">
        Çıxış
      </button>
    </AuthCard>
  );
}
