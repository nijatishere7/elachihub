import type { HistoryAction, TaskItem, TaskStatus, TaskType, User } from '../../types';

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
