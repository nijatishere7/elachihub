import { AlertTriangle, Clock, Inbox } from 'lucide-react';
import type { TaskItem, User } from '../../types';
import { panelClass } from '../../components/ui';
import { OPEN_STATUSES, effectiveStatus } from './taskMeta';

const URGENT_HOURS = 48;

/** Bir sətirlik vəziyyət zolağı: irəliləyiş, gecikən və yaxınlaşan son tarixlər, (mentor) yoxlama gözləyənlər */
export function StatsCards({ tasks, user, now, archivedCount = 0 }: { tasks: TaskItem[]; user: User; now: number; archivedCount?: number }) {
  // Arxivdəkilər hamısı tamamlanmış işdir: irəliləyişə daxildir
  const total = tasks.length + archivedCount;
  const done = tasks.filter((t) => effectiveStatus(t, user) === 'done').length + archivedCount;
  const percent = total > 0 ? Math.round((done / total) * 100) : 0;

  const hoursLeft = tasks
    .filter((t) =>
      user.role === 'mentor' && t.type !== 'personal'
        ? (t.assignees ?? []).some((a) => OPEN_STATUSES.includes(a.status))
        : OPEN_STATUSES.includes(effectiveStatus(t, user))
    )
    .map((t) => (new Date(t.deadline).getTime() - now) / 3_600_000);
  const overdue = hoursLeft.filter((h) => h < 0).length;
  const dueSoon = hoursLeft.filter((h) => h >= 0 && h <= URGENT_HOURS).length;

  const awaitingReview = tasks.reduce((n, t) => n + (t.assignees ?? []).filter((a) => a.status === 'submitted').length, 0);

  return (
    <section aria-label="Ümumi vəziyyət" className={`px-5 py-4 flex flex-col md:flex-row md:items-center gap-x-8 gap-y-3 ${panelClass}`}>
      <div className="flex-1 min-w-0">
        <div className="flex items-baseline justify-between gap-3 text-sm">
          <span className="font-medium">Ümumi irəliləyiş</span>
          <span className="nums text-muted">
            <b className="text-ink font-semibold">{done}</b> / {total} tamamlanıb · {percent}%
          </span>
        </div>
        <div className="mt-2 h-2 rounded-full bg-surface-2 overflow-hidden" role="progressbar"
          aria-valuenow={percent} aria-valuemin={0} aria-valuemax={100} aria-label="Ümumi irəliləyiş">
          <div className="h-full rounded-full bg-primary transition-[width] duration-500 ease-out" style={{ width: `${percent}%` }} />
        </div>
      </div>

      <div className="flex flex-wrap gap-x-6 gap-y-2 text-sm">
        {overdue > 0 && (
          <span className="inline-flex items-center gap-1.5 text-danger-ink font-medium">
            <AlertTriangle className="w-4 h-4" aria-hidden />
            <span className="nums">{overdue}</span> tapşırıq gecikir
          </span>
        )}
        <span className={`inline-flex items-center gap-1.5 ${dueSoon > 0 ? 'text-accent-ink font-medium' : 'text-muted'}`}>
          <Clock className="w-4 h-4" aria-hidden />
          <span className="nums">{dueSoon}</span> tapşırığın son tarixi {URGENT_HOURS} saat ərzindədir
        </span>
        {/* Mentor: yoxlama növbəsinə keçid (siyahıda ən yuxarıdakı qrup) */}
        {user.role === 'mentor' &&
          (awaitingReview > 0 ? (
            <a href="#bucket-review" className="inline-flex items-center gap-1.5 rounded text-accent-ink font-medium underline decoration-accent-ink/30 underline-offset-2 hover:decoration-accent-ink">
              <Inbox className="w-4 h-4" aria-hidden />
              <span className="nums">{awaitingReview}</span> iş yoxlamanızı gözləyir
            </a>
          ) : (
            <span className="inline-flex items-center gap-1.5 text-muted">
              <Inbox className="w-4 h-4" aria-hidden />
              <span className="nums">0</span> iş yoxlamanızı gözləyir
            </span>
          ))}
      </div>
    </section>
  );
}
