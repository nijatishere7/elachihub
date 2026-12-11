import type { Comment, HistoryAction, TaskItem, TaskStatus, TaskType, User } from '../../types';

export const STATUS_LABEL: Record<TaskStatus, string> = {
  todo: 'Görüləcək',
  in_progress: 'İcradadır',
  submitted: 'Yoxlamada',
  changes_requested: 'Düzəliş lazımdır',
  done: 'Tamamlandı',
};

// Yaşıl = irəliləyir/təsdiqlənib, kəhrəba = diqqət tələb edir (yoxlamada, düzəliş). Pas-qırmızı yalnız gecikmə/silmə üçündür
export const STATUS_CLASS: Record<TaskStatus, string> = {
  todo: 'bg-surface-2 border-line-strong text-muted',
  in_progress: 'bg-surface border-primary-ink/40 text-primary-ink',
  submitted: 'bg-accent-soft border-accent/50 text-accent-ink',
  changes_requested: 'bg-surface border-accent/70 text-accent-ink',
  done: 'bg-primary-soft border-primary-ink/30 text-primary-ink',
};

/** Mentor tapşırığında "tamamlandı" mentor təsdiqi deməkdir */
export const statusLabel = (status: TaskStatus, type: TaskType): string =>
  status === 'done' && type !== 'personal' ? 'Təsdiqləndi' : STATUS_LABEL[status];

export const HISTORY_LABEL: Record<HistoryAction, string> = {
  submitted: 'Təhvil verildi',
  withdrawn: 'Geri götürüldü',
  approved: 'Təsdiqləndi',
  changes_requested: 'Düzəliş istənildi',
};

/** Hələ üzərində işlənilən (deadline üçün gecikə bilən) statuslar */
export const OPEN_STATUSES: TaskStatus[] = ['todo', 'in_progress', 'changes_requested'];

/** Menti mentor tapşırığında statusu özü yalnız bunlar arasında dəyişir */
export const MENTEE_SELECTABLE: TaskStatus[] = ['todo', 'in_progress'];

export const TYPE_FILTERS: { value: 'all' | TaskType; label: string }[] = [
  { value: 'all', label: 'Hamısı' },
  { value: 'group', label: 'Qrup' },
  { value: 'private', label: 'Fərdi' },
  { value: 'personal', label: 'Şəxsi' },
];

/**
 * Kartın ümumi statusu:
 * - şəxsi tapşırıq: öz statusu;
 * - menti: öz icrasının statusu;
 * - mentor: hamı təsdiqlənibsə "done", kimsə yoxlama gözləyirsə "submitted", əks halda işlənir.
 */
export const effectiveStatus = (task: TaskItem, user: User): TaskStatus => {
  if (task.type === 'personal') return task.status;
  if (user.role === 'mentee') return task.myProgress?.status ?? 'todo';
  const list = task.assignees ?? [];
  if (list.length > 0 && list.every((a) => a.status === 'done')) return 'done';
  if (list.some((a) => a.status === 'submitted')) return 'submitted';
  if (list.some((a) => a.status !== 'todo')) return 'in_progress';
  return 'todo';
};

/** Redaktə və silmə yalnız tapşırığı yaradan şəxs üçündür */
export const canManage = (task: TaskItem, user: User): boolean => task.creatorId === user.id;

/** Kart əməliyyatı: sorğu → (uğur mesajı) → siyahını yenilə; xətada mesaj göstərir və xətanı ötürür */
export type RunAction = (request: () => Promise<unknown>, okMessage: string | null, failMessage: string) => Promise<void>;

/** Şəxsi tapşırıqda status sərbəst seçilir */
export const PERSONAL_SELECTABLE: TaskStatus[] = ['todo', 'in_progress', 'done'];

/** Gecikmə: hələ üzərində işlənən (təhvil verilməmiş) icra varsa və son tarix keçibsə */
const isStillOpen = (task: TaskItem, user: User): boolean =>
  user.role === 'mentor' && task.type !== 'personal'
    ? (task.assignees ?? []).some((a) => OPEN_STATUSES.includes(a.status))
    : OPEN_STATUSES.includes(effectiveStatus(task, user));

export const isTaskOverdue = (task: TaskItem, user: User, now: number): boolean =>
  isStillOpen(task, user) && new Date(task.deadline).getTime() < now;

export const URGENT_HOURS = 48;

/** Son tarixə 48 saatdan az qalıb və iş hələ açıqdır */
export const isDueSoon = (task: TaskItem, user: User, now: number): boolean => {
  const ms = new Date(task.deadline).getTime() - now;
  return isStillOpen(task, user) && ms >= 0 && ms <= URGENT_HOURS * 3_600_000;
};

export type Bucket = 'review' | 'overdue' | 'today' | 'week' | 'later' | 'done';
/** Vəziyyət düymələrindən açılan tək bölmə görünüşü (?bolme=review) */
export type FocusSection = Extract<Bucket, 'review' | 'overdue'> | 'soon';

export const SECTION_LABEL: Record<FocusSection, string> = {
  overdue: 'Gecikən',
  soon: `Son tarixi ${URGENT_HOURS} saat ərzində`,
  review: 'Yoxlama gözləyir',
};

export const BUCKET_LABEL: Record<Bucket, string> = {
  review: 'Yoxlama gözləyir',
  overdue: 'Gecikən',
  today: 'Bu gün',
  week: 'Bu həftə',
  later: 'Sonra',
  done: 'Tamamlanıb',
};

/** Mentor yoxlamanı ən yuxarıda görür; menti üçün yoxlamadakı iş artıq onun növbəsində deyil */
export const BUCKET_ORDER: Record<User['role'], Bucket[]> = {
  mentor: ['review', 'overdue', 'today', 'week', 'later', 'done'],
  mentee: ['overdue', 'today', 'week', 'later', 'review', 'done'],
};

const WEEK_MS = 7 * 24 * 3_600_000;

export const bucketOf = (task: TaskItem, user: User, now: number): Bucket => {
  const status = effectiveStatus(task, user);
  if (status === 'done') return 'done';
  if (status === 'submitted') return 'review';
  if (isTaskOverdue(task, user, now)) return 'overdue';
  const due = new Date(task.deadline);
  const endOfToday = new Date(now);
  endOfToday.setHours(23, 59, 59, 999);
  if (due <= endOfToday) return 'today';
  return due.getTime() - now <= WEEK_MS ? 'week' : 'later';
};

/** Mentorun yoxlama növbəsi: ən çox gözləyən təhvil birinci */
export const oldestSubmission = (task: TaskItem): number =>
  Math.min(
    ...(task.assignees ?? []).filter((a) => a.status === 'submitted' && a.submittedAt).map((a) => new Date(a.submittedAt!).getTime()),
    Infinity
  );

/** Qarşı tərəfin, sonuncu baxışdan (serverdəki və ya bu səhifədə indicə açılan) sonra yazdığı şərhlərin sayı */
export const countUnread = (comments: Comment[], viewer: User['role'], seenAt?: string | null, seenLocal?: string | null): number => {
  const seenMs = Math.max(seenAt ? Date.parse(seenAt) : 0, seenLocal ? Date.parse(seenLocal) : 0);
  return comments.filter((c) => c.fromMentee !== (viewer === 'mentee') && Date.parse(c.at) > seenMs).length;
};

/** Menti bu tapşırıqda təhvilini qrupla paylaşa bilərmi (yalnız qrup tapşırığı, mentor bağlamayıbsa) */
export const canShare = (task: TaskItem, user: User): boolean =>
  user.role === 'mentee' && task.type === 'group' && task.allowSharing !== false;
