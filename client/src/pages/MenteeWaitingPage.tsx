import React, { useEffect, useState } from 'react';
import { Clock, RefreshCw } from 'lucide-react';
import api, { getErrorMessage } from '../services/api';
import { useAuth, useCurrentUser } from '../context/AuthContext';
import { AuthCard } from '../components/AuthCard';
import { errorBoxClass, inputClass, labelClass, noticeBoxClass, primaryButtonClass, smallSecondaryButtonClass } from '../components/ui';
import type { NotificationList, User } from '../types';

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

  const [notice, setNotice] = useState('');

  const isPending = user.mentorLinkStatus === 'pending';

  // Mentor sorğunu rədd edib və ya qrupdan çıxarıbsa, səbəbi burada göstər (bu səhifədə zəng yoxdur)
  useEffect(() => {
    if (isPending) return;
    api
      .get<NotificationList>('/notifications')
      .then(({ data }) => {
        const n = data.items.find((i) => !i.read && (i.type === 'join_rejected' || i.type === 'removed_from_group'));
        if (!n) return;
        setNotice(n.text);
        api.post(`/notifications/${n.id}/read`).catch(() => {});
      })
      .catch(() => {});
  }, [isPending]);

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
            <Clock className="w-6 h-6 text-accent" aria-hidden /> Təsdiq gözlənilir
          </span>
        ) : (
          'Mentorunuza qoşulun'
        )
      }
      subtitle={
        isPending ? (
          <>
            {user.fullName}, qoşulma sorğunuz mentorunuz
            {user.mentorName ? <b className="text-ink"> {user.mentorName}</b> : ''} tərəfindən
            təsdiqləndikdən sonra tapşırıqlarınızı görəcəksiniz.
          </>
        ) : (
          'Hazırda heç bir mentora bağlı deyilsiniz. Mentorunuzdan aldığınız qrup kodunu daxil edin.'
        )
      }
    >
      {isPending && (
        <button type="button" onClick={handleRefresh} disabled={refreshing} className={`-mt-2 mb-6 ${smallSecondaryButtonClass}`}>
          <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin' : ''}`} aria-hidden /> Statusu yoxla
        </button>
      )}

      {notice && <div className={noticeBoxClass} role="status">{notice}</div>}
      {error && <div className={errorBoxClass} role="alert">{error}</div>}

      <form onSubmit={handleJoin} className="space-y-4">
        <div>
          <label htmlFor="code" className={labelClass}>
            {isPending ? 'Kodu səhv daxil etmisinizsə, düzgün kodu yazın' : 'Mentorun qrup kodu'}
          </label>
          <input id="code" type="text" required maxLength={40} autoComplete="off" spellCheck={false} value={code}
            onChange={(e) => setCode(e.target.value.toUpperCase())} placeholder="ELC-7KQ2-X9PA"
            autoCapitalize="characters" className={`${inputClass} font-mono tracking-wide`} />
        </div>
        <button type="submit" disabled={loading} className={`w-full ${primaryButtonClass}`}>
          {loading ? 'Gözləyin...' : 'Qoşulma sorğusu göndər'}
        </button>
      </form>

      <button type="button" onClick={signOut}
        className="mt-5 w-full rounded py-1 text-center text-sm text-muted hover:text-danger-ink transition-colors">
        Çıxış
      </button>
    </AuthCard>
  );
}
