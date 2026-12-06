import { useState } from 'react';
import { CheckCircle2, Clock, Pencil, Trash2 } from 'lucide-react';
import api, { getErrorMessage } from '../../services/api';
import { useFeedback } from '../../context/FeedbackContext';
import { formatDeadline, isoToLocalInput, localInputToIso } from '../../utils/datetime';
import { iconButtonClass, inputClass, labelClass, smallPrimaryButtonClass, smallSecondaryButtonClass } from '../../components/ui';
import type { TaskItem, TaskStatus, User } from '../../types';
import { LinkifiedText } from './LinkifiedText';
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

  // Menti panelində yoxlama/düzəliş/təsdiq vəziyyəti artıq yazılır, başlıqda təkrarlamırıq
  const panelShowsStatus = user.role === 'mentee' && !isPersonal && !!task.myProgress && ['submitted', 'changes_requested', 'done'].includes(status);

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
    ? 'border-accent ring-2 ring-accent/40'
    : isOverdue
      ? 'border-danger/40'
      : 'border-line';

  return (
    <article
      id={`task-${task._id}`}
      aria-labelledby={`task-title-${task._id}`}
      className={`bg-surface border rounded-xl p-4 sm:p-5 transition-[border-color,box-shadow] duration-300 scroll-mt-24 ${borderClass}`}
    >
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
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="space-y-1 min-w-0 flex-1 basis-64">
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                <TypeBadge type={task.type} />
                {user.role === 'mentor' && assignee && <span className="text-xs text-muted">→ {assignee.fullName}</span>}
              </div>
              <h3
                id={`task-title-${task._id}`}
                className={`font-semibold text-base break-words ${status === 'done' && isPersonal ? 'line-through text-muted' : ''}`}
              >
                {task.title}
              </h3>
            </div>

            <div className="flex items-center gap-1.5">
              {selectable ? (
                <select
                  value={status}
                  aria-label="Status"
                  onChange={(e) => changeStatus(e.target.value as TaskStatus)}
                  className={`pl-2.5 pr-7 py-1.5 rounded-lg text-sm font-medium border cursor-pointer ${STATUS_CLASS[status]}`}
                >
                  {selectable.map((s) => (
                    <option key={s} value={s}>{statusLabel(s, task.type)}</option>
                  ))}
                </select>
              ) : user.role === 'mentor' ? (
                <span className="flex flex-wrap items-center gap-1.5 text-sm">
                  <span className="nums px-2.5 py-1 rounded-lg border border-line bg-surface-2 text-muted">
                    {assignees.length === 0 ? 'Menti yoxdur' : `${approvedCount}/${assignees.length} təsdiqlənib`}
                  </span>
                  {awaitingCount > 0 && (
                    <span className={`nums px-2.5 py-1 rounded-lg border font-medium ${STATUS_CLASS.submitted}`}>{awaitingCount} yoxlamada</span>
                  )}
                </span>
              ) : panelShowsStatus ? null : (
                <span className={`text-sm font-medium px-2.5 py-1 rounded-lg border ${STATUS_CLASS[status]}`}>{statusLabel(status, task.type)}</span>
              )}

              {canManage(task, user) && (
                <>
                  <button type="button" onClick={() => setEditing(true)} title="Redaktə et" aria-label={`"${task.title}" tapşırığını redaktə et`}
                    className={iconButtonClass}>
                    <Pencil className="w-4 h-4" />
                  </button>
                  <button type="button" onClick={remove} title="Sil" aria-label={`"${task.title}" tapşırığını sil`}
                    className={`${iconButtonClass} hover:text-danger-ink hover:bg-danger-soft`}>
                    <Trash2 className="w-4 h-4" />
                  </button>
                </>
              )}
            </div>
          </div>

          {task.shortNote && (
            <p className="mt-2 text-sm text-muted whitespace-pre-wrap break-words max-w-[70ch]">
              <LinkifiedText text={task.shortNote} />
            </p>
          )}

          {user.role === 'mentee' && !isPersonal && task.myProgress && (
            <MenteeProgressPanel task={task} progress={task.myProgress} now={now} run={run} />
          )}

          {user.role === 'mentor' && !isPersonal && assignees.length > 0 && (
            <div className="mt-4 divide-y divide-line border-t border-line">
              {assignees.map((a) => (
                <ReviewRow key={a.mentee._id} task={task} assignee={a} run={run} />
              ))}
            </div>
          )}
        </>
      )}

      <div className="mt-4 pt-3 border-t border-line flex flex-wrap items-center justify-between gap-2 text-sm text-muted">
        <span className={`inline-flex items-center gap-1.5 ${isOverdue ? 'text-danger-ink font-medium' : ''}`}>
          <Clock className="w-4 h-4" aria-hidden />
          Son tarix: <time dateTime={task.deadline}>{formatDeadline(task.deadline)}</time>
          {isOverdue && ' · gecikir'}
        </span>
        {status === 'done' && (
          <span className="inline-flex items-center gap-1.5 text-primary-ink font-medium">
            <CheckCircle2 className="w-4 h-4" aria-hidden /> {isPersonal ? 'Bitib' : 'Təsdiqlənib'}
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
  const id = `edit-${task._id}`;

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
      <div>
        <label htmlFor={`${id}-title`} className={labelClass}>Başlıq</label>
        <input id={`${id}-title`} type="text" required maxLength={200} value={title} onChange={(e) => setTitle(e.target.value)} className={inputClass} />
      </div>
      <div>
        <label htmlFor={`${id}-note`} className={labelClass}>Qısa qeyd / link</label>
        <textarea id={`${id}-note`} rows={2} maxLength={2000} value={note} onChange={(e) => setNote(e.target.value)} className={inputClass} />
      </div>
      <div>
        <label htmlFor={`${id}-deadline`} className={labelClass}>Son tarix</label>
        <input id={`${id}-deadline`} type="datetime-local" required value={deadline} onChange={(e) => setDeadline(e.target.value)} className={inputClass} />
      </div>
      <div className="flex gap-2">
        <button type="submit" disabled={saving} className={smallPrimaryButtonClass}>
          {saving ? 'Saxlanılır...' : 'Yadda saxla'}
        </button>
        <button type="button" onClick={onCancel} className={smallSecondaryButtonClass}>
          Ləğv et
        </button>
      </div>
    </form>
  );
}
