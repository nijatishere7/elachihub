import type { HistoryAction, TaskItem, TaskStatus, TaskType, User } from '../../types';

export const STATUS_LABEL: Record<TaskStatus, string> = {
  todo: 'Görüləcək',
  in_progress: 'İcradadır',
  submitted: 'Yoxlamada',
  changes_requested: 'Düzəliş lazımdır',
  done: 'Tamamlandı',
};

export const STATUS_CLASS: Record<TaskStatus, string> = {
  todo: 'bg-slate-800 border-slate-700 text-slate-300',
  in_progress: 'bg-sky-500/15 border-sky-500/40 text-sky-300',
  submitted: 'bg-violet-500/15 border-violet-500/40 text-violet-300',
  changes_requested: 'bg-amber-500/15 border-amber-500/40 text-amber-300',
  done: 'bg-emerald-500/15 border-emerald-500/40 text-emerald-300',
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
