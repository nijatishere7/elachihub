import { AlertTriangle, Clock, Inbox } from 'lucide-react';
import type { TaskItem, User } from '../../types';
import { panelClass } from '../../components/ui';
import { OPEN_STATUSES, effectiveStatus, type FocusSection } from './taskMeta';

const URGENT_HOURS = 48;
const countButton = 'inline-flex items-center gap-1.5 rounded font-medium underline underline-offset-2 aria-pressed:decoration-2';

/** Bir sətirlik vəziyyət zolağı: irəliləyiş, gecikən və yaxınlaşan son tarixlər, (mentor) yoxlama gözləyənlər */
export function StatsCards({ tasks, user, now, archivedCount = 0, section, onSection }: {
  tasks: TaskItem[];
  user: User;
  now: number;
  archivedCount?: number;
  section: FocusSection | null;
  onSection: (s: FocusSection | null) => void;
}) {
  // Sayğac düyməsi: həmin bölməni tək göstərir, yenidən basanda hamısına qayıdır
  const toggle = (s: FocusSection) => () => onSection(section === s ? null : s);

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
          <button type="button" onClick={toggle('overdue')} aria-pressed={section === 'overdue'} className={`${countButton} text-danger-ink decoration-danger-ink/30 hover:decoration-danger-ink`}>
            <AlertTriangle className="w-4 h-4" aria-hidden />
            <span className="nums">{overdue}</span> tapşırıq gecikir
          </button>
        )}
        <span className={`inline-flex items-center gap-1.5 ${dueSoon > 0 ? 'text-accent-ink font-medium' : 'text-muted'}`}>
          <Clock className="w-4 h-4" aria-hidden />
          <span className="nums">{dueSoon}</span> tapşırığın son tarixi {URGENT_HOURS} saat ərzindədir
        </span>
        {/* Mentor: yoxlama növbəsi (ən köhnə təhvil birinci) */}
        {user.role === 'mentor' &&
          (awaitingReview > 0 ? (
            <button type="button" onClick={toggle('review')} aria-pressed={section === 'review'} className={`${countButton} text-accent-ink decoration-accent-ink/30 hover:decoration-accent-ink`}>
              <Inbox className="w-4 h-4" aria-hidden />
              <span className="nums">{awaitingReview}</span> iş yoxlamanızı gözləyir
            </button>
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
