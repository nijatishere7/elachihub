import { useEffect, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useCurrentUser } from '../context/AuthContext';
import { useFeedback } from '../context/FeedbackContext';
import { PATHS } from '../routes/paths';
import type { TaskType } from '../types';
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
      <StatsCards tasks={tasks} user={user} now={now} />

      {user.role === 'mentor' && !loading && menteesProgress.length === 0 && (
        <div className="p-3 rounded-lg border border-sky-500/30 bg-sky-500/10 text-sm text-sky-200">
          Hələ təsdiqlənmiş mentiniz yoxdur. Qrup kodunuzu{' '}
          <Link to={PATHS.group} className="underline hover:text-sky-100">Qrupum</Link> səhifəsində tapa bilərsiniz.
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <TaskCreateForm user={user} mentees={menteesProgress} onCreated={reload} />

        <section className="lg:col-span-2 space-y-4" aria-label="Tapşırıqlar">
          <div className="flex flex-wrap items-center gap-2" role="tablist">
            {TYPE_FILTERS.map(({ value, label }) => (
              <button
                key={value}
                type="button"
                role="tab"
                aria-selected={filter === value}
                onClick={() => setParams(value === 'all' ? {} : { nov: value }, { replace: true })}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium transition ${
                  filter === value
                    ? 'bg-emerald-500 text-slate-950'
                    : 'bg-slate-900 text-slate-300 border border-slate-800 hover:border-slate-700'
                }`}
              >
                {label} <span className="opacity-60">({countOf(value)})</span>
              </button>
            ))}
          </div>

          {loading ? (
            <div className="space-y-3" aria-busy="true">
              {[0, 1, 2].map((i) => (
                <div key={i} className="h-28 bg-slate-900 border border-slate-800 rounded-xl animate-pulse" />
              ))}
            </div>
          ) : visible.length === 0 ? (
            <div className="bg-slate-900 border border-slate-800 rounded-xl p-8 text-center text-sm text-slate-400">
              {filter === 'all' ? 'Hələ tapşırıq yoxdur. İlk tapşırığı soldakı formadan yaradın.' : 'Bu kateqoriyada tapşırıq yoxdur.'}
            </div>
          ) : (
            <div className="space-y-3">
              {visible.map((task) => (
                <TaskCard key={task._id} task={task} user={user} now={now} onChanged={reload} highlighted={task._id === focusId} />
              ))}
            </div>
          )}
        </section>
      </div>
    </>
  );
}
