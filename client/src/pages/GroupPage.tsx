import { useCallback, useEffect, useState } from 'react';
import api, { getErrorMessage } from '../services/api';
import { useFeedback } from '../context/FeedbackContext';
import { useLayoutContext } from '../layouts/AppLayout';
import { MentorPanel } from '../features/mentor/MentorPanel';
import type { MenteeProgress } from '../types';

/** Mentorun "Qrupum" səhifəsi: qrup kodu, qoşulma sorğuları, mentilərin irəliləyişi */
export function GroupPage() {
  const { error } = useFeedback();
  const { refreshPendingCount } = useLayoutContext();
  const [progress, setProgress] = useState<MenteeProgress[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api
      .get<MenteeProgress[]>('/tasks/mentees-progress')
      .then(({ data }) => setProgress(data))
      .catch((err) => error(getErrorMessage(err, 'İrəliləyiş yüklənmədi')))
      .finally(() => setLoading(false));
  }, [error]);

  const onMembersChanged = useCallback(() => {
    refreshPendingCount();
    api
      .get<MenteeProgress[]>('/tasks/mentees-progress')
      .then(({ data }) => setProgress(data))
      .catch((err) => error(getErrorMessage(err, 'İrəliləyiş yüklənmədi')));
  }, [refreshPendingCount, error]);

  // Ən çox geridə qalanlar yuxarıda
  const sorted = [...progress].sort((a, b) => b.overdueTasks - a.overdueTasks || a.completionRate - b.completionRate);

  return (
    <>
      <MentorPanel onMembersChanged={onMembersChanged} />

      <section className="bg-slate-900 border border-slate-800 rounded-xl p-5">
        <h2 className="text-base font-semibold mb-1">Mentilərin irəliləyişi</h2>
        <p className="text-xs text-slate-400 mb-4">Qrup və fərdi tapşırıqlar üzrə. Geridə qalanlar yuxarıda göstərilir.</p>

        {loading ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {[0, 1, 2].map((i) => <div key={i} className="h-20 rounded-lg bg-slate-800/60 animate-pulse" />)}
          </div>
        ) : sorted.length === 0 ? (
          <p className="text-sm text-slate-400">Hələ təsdiqlənmiş mentiniz yoxdur. Yuxarıdakı qrup kodunu paylaşın.</p>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {sorted.map((m) => (
              <div key={m.menteeId} className={`p-3.5 rounded-lg bg-slate-800/70 border ${m.overdueTasks > 0 ? 'border-rose-500/30' : 'border-slate-700/70'}`}>
                <div className="flex items-center justify-between gap-2">
                  <span className="font-medium text-sm truncate" title={m.email}>{m.fullName}</span>
                  <span className="text-xs font-semibold text-emerald-400">{m.completionRate}%</span>
                </div>
                <div className="w-full h-1.5 bg-slate-700 rounded-full mt-2 overflow-hidden">
                  <div className="h-full bg-emerald-400" style={{ width: `${m.completionRate}%` }} />
                </div>
                <p className="text-xs text-slate-400 mt-1.5">
                  {m.doneTasks} / {m.totalTasks} tapşırıq bitib
                  {m.awaitingReview > 0 && <span className="text-violet-300"> · {m.awaitingReview} yoxlamada</span>}
                  {m.overdueTasks > 0 && <span className="text-rose-400"> · {m.overdueTasks} gecikir</span>}
                </p>
              </div>
            ))}
          </div>
        )}
      </section>
    </>
  );
}
