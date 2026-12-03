import { useState } from 'react';
import { CheckCircle2, Clock, Pencil, Trash2 } from 'lucide-react';
import api, { getErrorMessage } from '../../services/api';
import { useFeedback } from '../../context/FeedbackContext';
import { formatDeadline, isoToLocalInput, localInputToIso } from '../../utils/datetime';
import type { TaskItem, TaskStatus, User } from '../../types';
import { MenteeProgressPanel } from './MenteeProgressPanel';
import { ReviewRow } from './ReviewRow';
import {
  MENTEE_SELECTABLE,
  OPEN_STATUSES,
  PERSONAL_SELECTABLE,
  STATUS_CLASS,
  canManage,
  effectiveStatus,
  statusLabel,
  type RunAction,
} from './taskMeta';
import { TypeBadge } from './TypeBadge';

interface Props {
  task: TaskItem;
  user: User;
  now: number;
  onChanged: () => Promise<void> | void;
  /** Bildirişdən keçid edildikdə kart vurğulanır */
  highlighted?: boolean;
}

export function TaskCard({ task, user, now, onChanged, highlighted }: Props) {
  const { success, error, confirm } = useFeedback();
  const [editing, setEditing] = useState(false);

  const isPersonal = task.type === 'personal';
  const status = effectiveStatus(task, user);
  const assignees = task.assignees ?? [];

  // Gecikmə: hələ üzərində işlənən (təhvil verilməmiş) icra varsa və deadline keçibsə
  const stillOpen =
    user.role === 'mentor' && !isPersonal ? assignees.some((a) => OPEN_STATUSES.includes(a.status)) : OPEN_STATUSES.includes(status);
  const isOverdue = stillOpen && new Date(task.deadline).getTime() < now;

  // Status seçimi: şəxsi tapşırıqda sərbəst; mentor tapşırığında menti yalnız "görüləcək/icradadır" arasında seçir
  const selectable: TaskStatus[] | null = isPersonal
    ? PERSONAL_SELECTABLE
    : user.role === 'mentee' && MENTEE_SELECTABLE.includes(status)
      ? MENTEE_SELECTABLE
      : null;

  const run: RunAction = async (request, okMessage, failMessage) => {
    try {
      await request();
      if (okMessage) success(okMessage);
      await onChanged();
    } catch (err) {
      error(getErrorMessage(err, failMessage));
      throw err;
    }
  };

  const changeStatus = (next: TaskStatus) =>
    run(() => api.patch(`/tasks/${task._id}/status`, { status: next }), null, 'Status yenilənmədi').catch(() => {});

  const remove = async () => {
    const ok = await confirm({
      title: 'Tapşırıq silinsin?',
      message: `"${task.title}" və ona aid bütün təhvillər, rəylər və bildirişlər silinəcək. Bu əməliyyat geri qaytarıla bilməz.`,
      confirmText: 'Sil',
      danger: true,
    });
    if (ok) run(() => api.delete(`/tasks/${task._id}`), 'Tapşırıq silindi', 'Tapşırıq silinmədi').catch(() => {});
  };

  const assignee = typeof task.assignedToId === 'object' && task.assignedToId ? task.assignedToId : null;
  const approvedCount = assignees.filter((a) => a.status === 'done').length;
  const awaitingCount = assignees.filter((a) => a.status === 'submitted').length;

  const borderClass = highlighted
    ? 'border-emerald-400 ring-2 ring-emerald-400/40'
    : isOverdue
      ? 'border-rose-500/40'
      : 'border-slate-800';

  return (
    <article id={`task-${task._id}`} className={`bg-slate-900 border rounded-xl p-4 transition scroll-mt-24 ${borderClass}`}>
      {editing ? (
        <TaskEditForm
          task={task}
          onCancel={() => setEditing(false)}
          onSave={(data) =>
            run(() => api.patch(`/tasks/${task._id}`, data), 'Dəyişikliklər yadda saxlandı', 'Redaktə yadda saxlanmadı').then(
              () => setEditing(false)
            )
          }
        />
      ) : (
        <>
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div className="space-y-1 min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <TypeBadge type={task.type} />
                {user.role === 'mentor' && assignee && (
                  <span className="text-xs text-slate-400">→ {assignee.fullName}</span>
                )}
              </div>
              <h3 className={`font-semibold text-base break-words ${status === 'done' && isPersonal ? 'line-through text-slate-500' : ''}`}>
                {task.title}
              </h3>
              {task.shortNote && <p className="text-xs text-slate-400 whitespace-pre-wrap break-words">{task.shortNote}</p>}
            </div>

            <div className="flex items-center gap-2">
              {selectable ? (
                <select
                  value={status}
                  aria-label="Status"
                  onChange={(e) => changeStatus(e.target.value as TaskStatus)}
                  className={`px-2.5 py-1.5 rounded-lg text-xs font-medium border focus:outline-none ${STATUS_CLASS[status]}`}
                >
                  {selectable.map((s) => (
                    <option key={s} value={s}>{statusLabel(s, task.type)}</option>
                  ))}
                </select>
              ) : user.role === 'mentor' ? (
                <span className="flex flex-wrap items-center gap-1.5 text-xs">
                  <span className="px-2.5 py-1 rounded-lg bg-slate-800 border border-slate-700 text-slate-300">
                    {assignees.length === 0 ? 'Menti yoxdur' : `${approvedCount}/${assignees.length} təsdiqlənib`}
                  </span>
                  {awaitingCount > 0 && (
                    <span className={`px-2.5 py-1 rounded-lg border ${STATUS_CLASS.submitted}`}>{awaitingCount} yoxlamada</span>
                  )}
                </span>
              ) : (
                <span className={`text-xs px-2.5 py-1 rounded-lg border ${STATUS_CLASS[status]}`}>{statusLabel(status, task.type)}</span>
              )}

              {canManage(task, user) && (
                <>
                  <button type="button" onClick={() => setEditing(true)} title="Redaktə et" aria-label="Redaktə et"
                    className="p-1.5 rounded-lg text-slate-400 hover:text-sky-400 hover:bg-sky-500/10 transition">
                    <Pencil className="w-4 h-4" />
                  </button>
                  <button type="button" onClick={remove} title="Tapşırığı sil" aria-label="Tapşırığı sil"
                    className="p-1.5 rounded-lg text-slate-400 hover:text-rose-400 hover:bg-rose-500/10 transition">
                    <Trash2 className="w-4 h-4" />
                  </button>
                </>
              )}
            </div>
          </div>

          {user.role === 'mentee' && !isPersonal && task.myProgress && (
            <MenteeProgressPanel task={task} progress={task.myProgress} now={now} run={run} />
          )}

          {user.role === 'mentor' && !isPersonal && assignees.length > 0 && (
            <div className="mt-3 pt-2.5 border-t border-slate-800/60 space-y-2">
              {assignees.map((a) => (
                <ReviewRow key={a.mentee._id} task={task} assignee={a} run={run} />
              ))}
            </div>
          )}
        </>
      )}

      <div className="mt-3 pt-2.5 border-t border-slate-800/80 flex items-center justify-between text-xs text-slate-400">
        <span className={`inline-flex items-center gap-1 ${isOverdue ? 'text-rose-400 font-medium' : ''}`}>
          <Clock className="w-3.5 h-3.5" />
          Deadline: {formatDeadline(task.deadline)}
          {isOverdue && ' (gecikir)'}
        </span>
        {status === 'done' && (
          <span className="inline-flex items-center gap-1 text-emerald-400">
            <CheckCircle2 className="w-3.5 h-3.5" /> {isPersonal ? 'Bitib' : 'Təsdiqlənib'}
          </span>
        )}
      </div>
    </article>
  );
}

interface EditProps {
  task: TaskItem;
  onCancel: () => void;
  onSave: (data: { title: string; shortNote: string; deadline: string }) => Promise<void>;
}

function TaskEditForm({ task, onCancel, onSave }: EditProps) {
  const [title, setTitle] = useState(task.title);
  const [note, setNote] = useState(task.shortNote ?? '');
  const [deadline, setDeadline] = useState(isoToLocalInput(task.deadline));
  const [saving, setSaving] = useState(false);
  const field = 'w-full px-3 py-2 rounded-lg bg-slate-800 border border-slate-700 text-sm focus:outline-none focus:border-emerald-500';

  return (
    <form
      className="space-y-3"
      onSubmit={async (e) => {
        e.preventDefault();
        if (!title.trim() || !deadline) return;
        setSaving(true);
        try {
          await onSave({ title, shortNote: note, deadline: localInputToIso(deadline) });
        } catch {
          setSaving(false);
        }
      }}
    >
      <input type="text" required maxLength={200} value={title} onChange={(e) => setTitle(e.target.value)}
        aria-label="Başlıq" className={field} />
      <textarea rows={2} maxLength={2000} value={note} onChange={(e) => setNote(e.target.value)}
        aria-label="Qısa qeyd" className={field} />
      <input type="datetime-local" required value={deadline} onChange={(e) => setDeadline(e.target.value)}
        aria-label="Deadline" className={field} />
      <div className="flex gap-2">
        <button type="submit" disabled={saving}
          className="px-3 py-1.5 rounded-lg bg-emerald-500 text-slate-950 text-xs font-semibold disabled:opacity-50">
          {saving ? 'Saxlanılır...' : 'Yadda saxla'}
        </button>
        <button type="button" onClick={onCancel} className="px-3 py-1.5 rounded-lg bg-slate-800 text-slate-300 text-xs">
          Ləğv et
        </button>
      </div>
    </form>
  );
}
