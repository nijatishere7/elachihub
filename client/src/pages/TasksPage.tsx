import { useEffect, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useCurrentUser } from '../context/AuthContext';
import { useFeedback } from '../context/FeedbackContext';
import { PATHS } from '../routes/paths';
import type { TaskType } from '../types';
import { linkClass, panelClass } from '../components/ui';
import { StatsCards } from '../features/tasks/StatsCards';
import { TaskCard } from '../features/tasks/TaskCard';
import { TaskCreateForm } from '../features/tasks/TaskCreateForm';
import { TYPE_FILTERS } from '../features/tasks/taskMeta';
import { useNow, useTaskData } from '../features/tasks/useTaskData';

const isTaskType = (v: string | null): v is TaskType => v === 'group' || v === 'private' || v === 'personal';

export function TasksPage() {
  const user = useCurrentUser();
  const { tasks, menteesProgress, loading, reload } = useTaskData(user.role);
  const now = useNow();

  // Seçilmiş filtr URL-də saxlanılır (?nov=group), səhifə yenilənəndə və ya link paylaşılanda itmir
  const [params, setParams] = useSearchParams();
  const rawFilter = params.get('nov');
  const filter: 'all' | TaskType = isTaskType(rawFilter) ? rawFilter : 'all';
  const visible = filter === 'all' ? tasks : tasks.filter((t) => t.type === filter);

  // Bildirişdən keçid: ?tapsiriq=<id> — siyahını yenilə, karta sürüşdür və bir neçə saniyə vurğula
  const { error } = useFeedback();
  const focusId = params.get('tapsiriq');
  const [readyId, setReadyId] = useState<string | null>(null);
  const handledRef = useRef<string | null>(null);

  useEffect(() => {
    if (!focusId) return;
    let active = true;
    reload().then(() => {
      if (active) setReadyId(focusId);
    });
    return () => {
      active = false;
    };
  }, [focusId, reload]);

  useEffect(() => {
    if (!focusId || readyId !== focusId || handledRef.current === focusId) return;
    handledRef.current = focusId;
    const el = document.getElementById(`task-${focusId}`);
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'center' });
    else if (!tasks.some((t) => t._id === focusId)) error('Bu tapşırıq artıq mövcud deyil');
  }, [focusId, readyId, tasks, error]);

  useEffect(() => {
    if (!focusId) return;
    const timer = setTimeout(() => {
      handledRef.current = null;
      setParams(
        (prev) => {
          const next = new URLSearchParams(prev);
          next.delete('tapsiriq');
          return next;
        },
        { replace: true }
      );
    }, 5000);
    return () => clearTimeout(timer);
  }, [focusId, setParams]);

  const countOf = (value: 'all' | TaskType) =>
    value === 'all' ? tasks.length : tasks.filter((t) => t.type === value).length;

  return (
    <>
      <h1 className="sr-only">Tapşırıqlar</h1>
      <StatsCards tasks={tasks} user={user} now={now} />

      {user.role === 'mentor' && !loading && menteesProgress.length === 0 && (
        <p className="p-3 rounded-lg border border-accent/40 bg-accent-soft text-sm text-accent-ink">
          Hələ təsdiqlənmiş mentiniz yoxdur. Qrup kodunuzu <Link to={PATHS.group} className={linkClass}>Qrupum</Link> səhifəsində tapa bilərsiniz.
        </p>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
        <section className="order-1 lg:order-2 lg:col-span-2 space-y-4" aria-labelledby="task-list-title">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 id="task-list-title" className="text-lg font-semibold">Tapşırıqlar</h2>
            <div className="flex flex-wrap gap-1 p-1 rounded-lg bg-surface-2 border border-line" role="group" aria-label="Növə görə süzgəc">
              {TYPE_FILTERS.map(({ value, label }) => (
                <button
                  key={value}
                  type="button"
                  aria-pressed={filter === value}
                  onClick={() => setParams(value === 'all' ? {} : { nov: value }, { replace: true })}
                  className={`px-3 py-1.5 rounded-md text-sm font-medium transition-colors ${
                    filter === value ? 'bg-raised text-primary-ink shadow-[0_1px_3px_rgb(0_0_0/0.12)]' : 'text-muted hover:text-ink'
                  }`}
                >
                  {label} <span className="nums opacity-70">{countOf(value)}</span>
                </button>
              ))}
            </div>
          </div>

          {loading ? (
            <div className="space-y-3" aria-busy="true">
              {[0, 1, 2].map((i) => (
                <div key={i} className={`h-28 animate-pulse ${panelClass}`} />
              ))}
            </div>
          ) : visible.length === 0 ? (
            <div className={`p-8 text-center text-sm text-muted ${panelClass}`}>
              {filter === 'all'
                ? user.role === 'mentor'
                  ? 'Hələ tapşırıq yoxdur. İlk tapşırığı "Yeni tapşırıq" formundan yaradın.'
                  : 'Hələ tapşırıq yoxdur. Mentorunuz tapşırıq verdikdə burada görünəcək.'
                : 'Bu növdə tapşırıq yoxdur.'}
            </div>
          ) : (
            <div className="space-y-3">
              {visible.map((task) => (
                <TaskCard key={task._id} task={task} user={user} now={now} onChanged={reload} highlighted={task._id === focusId} />
              ))}
            </div>
          )}
        </section>

        <div className="order-2 lg:order-1 lg:sticky lg:top-20">
          <TaskCreateForm user={user} mentees={menteesProgress} onCreated={reload} />
        </div>
      </div>
    </>
  );
}
