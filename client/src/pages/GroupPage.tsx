import { useCallback, useEffect, useState } from 'react';
import api, { getErrorMessage } from '../services/api';
import { useFeedback } from '../context/FeedbackContext';
import { useLayoutContext } from '../layouts/AppLayout';
import { MentorPanel } from '../features/mentor/MentorPanel';
import { MenteeRow } from '../features/mentor/MenteeRow';
import { hintClass, panelClass } from '../components/ui';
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

      {/* Telefonda menti kartları birbaşa səhifədə: kart içində kart ikiqat boşluq yaradırdı */}
      <section className={`max-sm:border-0 max-sm:bg-transparent max-sm:rounded-none sm:p-6 ${panelClass}`} aria-busy={loading}>
        <h2 className="text-lg font-semibold">
          Mentilər {!loading && <span className="nums text-muted font-normal">({sorted.length})</span>}
        </h2>
        <p className={`${hintClass} mt-1 mb-4`}>
          İrəliləyiş qrup və fərdi tapşırıqlar üzrədir, geridə qalanlar yuxarıdadır. Mentinin tapşırıqlarına baxmaq üçün kartına toxunun.
        </p>

        {loading ? (
          <div className="space-y-2">
            {[0, 1, 2].map((i) => <div key={i} className="h-12 rounded-lg bg-surface-2 animate-pulse" />)}
          </div>
        ) : sorted.length === 0 ? (
          <p className="text-sm text-muted">Hələ təsdiqlənmiş mentiniz yoxdur. Yuxarıdakı qrup kodunu mentilərinizlə paylaşın.</p>
        ) : (
          <ul className="space-y-2">
            {sorted.map((m) => (
              <MenteeRow key={m.menteeId} mentee={m} onRemoved={onMembersChanged} />
            ))}
          </ul>
        )}
      </section>
    </>
  );
}
