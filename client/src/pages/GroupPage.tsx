import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import api, { getErrorMessage } from '../services/api';
import { useFeedback } from '../context/FeedbackContext';
import { useLayoutContext } from '../layouts/AppLayout';
import { MentorPanel } from '../features/mentor/MentorPanel';
import { hintClass, panelClass } from '../components/ui';
import { PATHS } from '../routes/paths';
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
      <h1 className="sr-only">Qrupum</h1>
      <MentorPanel onMembersChanged={onMembersChanged} />

      <section className={`p-5 sm:p-6 ${panelClass}`} aria-busy={loading}>
        <h2 className="text-lg font-semibold">Mentilərin irəliləyişi</h2>
        <p className={`${hintClass} mt-1 mb-4`}>Qrup və fərdi tapşırıqlar üzrə. Geridə qalanlar yuxarıda göstərilir. Mentinin tapşırıqlarını görmək üçün adına klikləyin.</p>

        {loading ? (
          <div className="space-y-2">
            {[0, 1, 2].map((i) => <div key={i} className="h-12 rounded-lg bg-surface-2 animate-pulse" />)}
          </div>
        ) : sorted.length === 0 ? (
          <p className="text-sm text-muted">Hələ təsdiqlənmiş mentiniz yoxdur. Yuxarıdakı qrup kodunu mentilərinizlə paylaşın.</p>
        ) : (
          <ul className="divide-y divide-line">
            {sorted.map((m) => (
              <li key={m.menteeId} className="py-3 grid grid-cols-1 sm:grid-cols-[minmax(0,14rem)_1fr_19rem] items-center gap-x-6 gap-y-1.5">
                <div className="min-w-0">
                  <Link to={`${PATHS.home}?menti=${m.menteeId}`}
                    className="block truncate rounded text-sm font-medium text-primary-ink underline decoration-primary-ink/30 underline-offset-2 hover:decoration-primary-ink">
                    {m.fullName}
                  </Link>
                  <div className="text-xs text-muted truncate">{m.email}</div>
                </div>
                <div className="flex items-center gap-3">
                  <div className="flex-1 h-2 rounded-full bg-surface-2 overflow-hidden" role="progressbar"
                    aria-valuenow={m.completionRate} aria-valuemin={0} aria-valuemax={100} aria-label={`${m.fullName}: irəliləyiş`}>
                    <div className="h-full rounded-full bg-primary" style={{ width: `${m.completionRate}%` }} />
                  </div>
                  <span className="nums text-sm font-semibold w-10 text-right">{m.completionRate}%</span>
                </div>
                <p className="nums text-sm text-muted sm:text-right">
                  <span className="whitespace-nowrap">{m.doneTasks} / {m.totalTasks} təsdiqlənib</span>
                  {m.awaitingReview > 0 && <span className="text-accent-ink font-medium whitespace-nowrap"> · {m.awaitingReview} yoxlamada</span>}
                  {m.overdueTasks > 0 && <span className="text-danger-ink font-medium whitespace-nowrap"> · {m.overdueTasks} gecikir</span>}
                  {m.lateSubmissions > 0 && <span className="whitespace-nowrap"> · {m.lateSubmissions} gecikmiş təhvil</span>}
                </p>
              </li>
            ))}
          </ul>
        )}
      </section>
    </>
  );
}
