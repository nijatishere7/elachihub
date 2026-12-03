import { AlertTriangle, Inbox, Lock } from 'lucide-react';
import type { TaskItem, User } from '../../types';
import { OPEN_STATUSES, effectiveStatus } from './taskMeta';

const URGENT_HOURS = 48;

export function StatsCards({ tasks, user, now }: { tasks: TaskItem[]; user: User; now: number }) {
  const total = tasks.length;
  const done = tasks.filter((t) => effectiveStatus(t, user) === 'done').length;
  const percent = total > 0 ? Math.round((done / total) * 100) : 0;

  const urgent = tasks.filter(
    (t) =>
      (user.role === 'mentor' && t.type !== 'personal'
        ? (t.assignees ?? []).some((a) => OPEN_STATUSES.includes(a.status))
        : OPEN_STATUSES.includes(effectiveStatus(t, user))) &&
      (new Date(t.deadline).getTime() - now) / 3_600_000 <= URGENT_HOURS
  ).length;

  const privateCount = tasks.filter((t) => t.type === 'private').length;
  const awaitingReview = tasks.reduce((n, t) => n + (t.assignees ?? []).filter((a) => a.status === 'submitted').length, 0);

  return (
    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
      <div className="bg-slate-900 border border-slate-800 rounded-xl p-4">
        <div className="flex items-center justify-between text-xs text-slate-400 mb-2">
          <span>Ümumi irəliləyiş</span>
          <span className="text-emerald-400 font-semibold">{percent}%</span>
        </div>
        <div
          className="w-full h-2.5 bg-slate-800 rounded-full overflow-hidden"
          role="progressbar"
          aria-valuenow={percent}
          aria-valuemin={0}
          aria-valuemax={100}
        >
          <div className="h-full bg-emerald-500 transition-all duration-300" style={{ width: `${percent}%` }} />
        </div>
        <p className="text-xs text-slate-400 mt-2">
          {done} / {total} tapşırıq tamamlanıb
        </p>
      </div>

      <div className="bg-slate-900 border border-slate-800 rounded-xl p-4">
        <div className="flex items-center gap-2 text-xs text-amber-400 mb-1">
          <AlertTriangle className="w-4 h-4" />
          <span>Yaxınlaşan / gecikən deadlinelar</span>
        </div>
        <p className="text-2xl font-bold mt-1">{urgent}</p>
        <p className="text-xs text-slate-400 mt-1">{URGENT_HOURS} saat ərzində və ya vaxtı keçmiş</p>
      </div>

      {user.role === 'mentor' ? (
        <div className={`bg-slate-900 border rounded-xl p-4 ${awaitingReview > 0 ? 'border-violet-500/40' : 'border-slate-800'}`}>
          <div className="flex items-center gap-2 text-xs text-violet-300 mb-1">
            <Inbox className="w-4 h-4" />
            <span>Yoxlama gözləyir</span>
          </div>
          <p className="text-2xl font-bold mt-1">{awaitingReview}</p>
          <p className="text-xs text-slate-400 mt-1">Mentilərin təhvil verib təsdiqinizi gözləyən işləri</p>
        </div>
      ) : (
        <div className="bg-slate-900 border border-slate-800 rounded-xl p-4">
          <div className="flex items-center gap-2 text-xs text-sky-400 mb-1">
            <Lock className="w-4 h-4" />
            <span>Fərdi tapşırıqlar</span>
          </div>
          <p className="text-2xl font-bold mt-1">{privateCount}</p>
          <p className="text-xs text-slate-400 mt-1">Mentorunuzun yalnız sizə verdiyi işlər</p>
        </div>
      )}
    </div>
  );
}
