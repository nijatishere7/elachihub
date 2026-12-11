import { useState } from 'react';
import { CheckCircle2, ChevronDown, Clock, Copy, Pencil, Trash2 } from 'lucide-react';
import api, { getErrorMessage } from '../../services/api';
import { useFeedback } from '../../context/FeedbackContext';
import { formatDeadline, isoToLocalInput, localInputToIso } from '../../utils/datetime';
import { iconButtonClass, inputClass, labelClass, smallPrimaryButtonClass, smallSecondaryButtonClass, tapAreaClass } from '../../components/ui';
import type { AttachmentRef, MenteeProgress, TaskItem, TaskStatus, User } from '../../types';
import { AttachmentList } from '../attachments/AttachmentList';
import { AttachmentPicker } from '../attachments/AttachmentPicker';
import { useAttachmentDraft } from '../attachments/useAttachmentDraft';
import { LinkifiedText } from './LinkifiedText';
import { MenteeProgressPanel } from './MenteeProgressPanel';
import { ReviewRow } from './ReviewRow';
import {
  MENTEE_SELECTABLE,
  PERSONAL_SELECTABLE,
  STATUS_CLASS,
  canManage,
  effectiveStatus,
  isTaskOverdue,
  type RunAction,
} from './taskMeta';
import { TypeBadge } from './TypeBadge';
import { StatusBadge, StatusToggle } from './StatusControl';
import { DeadlineField } from './DeadlineField';
import { AllowSharingField } from './TaskCreateForm';

interface Props {
  task: TaskItem;
  user: User;
  now: number;
  onChanged: () => Promise<void> | void;
  /** Bildirişdən keçid edildikdə kart vurğulanır */
  highlighted?: boolean;
  /** Mentor: fərdi tapşırığın mentisini dəyişmək üçün siyahı */
  mentees?: MenteeProgress[];
  /** Mentor bir mentinin tapşırıqlarına baxır: yalnız onun sətri göstərilir */
  onlyMenteeId?: string | null;
  onDuplicate?: (task: TaskItem) => void;
}

/** Bundan çox menti olanda yoxlama gözləməyən sətirlər bağlı qalır */
const OPEN_ROWS_LIMIT = 3;

export function TaskCard({ task, user, now, onChanged, highlighted, mentees = [], onlyMenteeId, onDuplicate }: Props) {
  const { success, error, confirm } = useFeedback();
  const [editing, setEditing] = useState(false);
  const [showAllRows, setShowAllRows] = useState(false);

  const isPersonal = task.type === 'personal';
  const status = effectiveStatus(task, user);
  const assignees = task.assignees ?? [];

  const isOverdue = isTaskOverdue(task, user, now);

  // Mentor sətirləri: bir menti seçilibsə yalnız onun; çox mentidə əvvəlcə yalnız yoxlama gözləyənlər
  const rows = onlyMenteeId ? assignees.filter((a) => a.mentee._id === onlyMenteeId) : assignees;
  const collapsible = rows.length > OPEN_ROWS_LIMIT;
  const shownRows = collapsible && !showAllRows ? rows.filter((a) => a.status === 'submitted') : rows;
  const hiddenCount = rows.length - shownRows.length;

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
          mentees={user.role === 'mentor' && task.type === 'private' ? mentees : []}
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
                {user.role === 'mentor' && (task.memberIds?.length ?? 0) > 0 && (
                  <span className="text-xs text-muted">→ <span className="nums">{task.memberIds!.length}</span> seçilmiş menti</span>
                )}
              </div>
              <h3
                id={`task-title-${task._id}`}
                className={`font-semibold text-base break-words ${status === 'done' && isPersonal ? 'line-through text-muted' : ''}`}
              >
                {task.title}
              </h3>
            </div>

            <div className="flex flex-wrap items-center gap-1.5 max-w-full">
              {selectable ? (
                <StatusToggle options={selectable} value={status} type={task.type} onChange={changeStatus} />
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
                <StatusBadge status={status} type={task.type} />
              )}

              {canManage(task, user) && (
                <>
                  {onDuplicate && (
                    <button type="button" onClick={() => onDuplicate(task)} title="Surətini çıxar" aria-label={`"${task.title}" tapşırığının surətini çıxar`}
                      className={iconButtonClass}>
                      <Copy className="w-4 h-4" />
                    </button>
                  )}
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

          {(task.attachments?.length ?? 0) > 0 && (
            <div className="mt-3">
              <AttachmentList attachments={task.attachments} label="Tapşırığın materialları" />
            </div>
          )}

          {user.role === 'mentee' && !isPersonal && task.myProgress && (
            <MenteeProgressPanel task={task} progress={task.myProgress} now={now} run={run} />
          )}

          {user.role === 'mentor' && !isPersonal && rows.length > 0 && (
            <div className="mt-4 border-t border-line">
              {shownRows.length > 0 && (
                <div className="divide-y divide-line">
                  {shownRows.map((a) => (
                    <ReviewRow key={a.mentee._id} task={task} assignee={a} run={run} />
                  ))}
                </div>
              )}
              {collapsible && (hiddenCount > 0 || showAllRows) && (
                <button type="button" onClick={() => setShowAllRows((v) => !v)} aria-expanded={showAllRows}
                  className={`mt-2 inline-flex items-center gap-1.5 rounded py-1 text-sm font-medium text-muted hover:text-ink ${tapAreaClass}`}>
                  <ChevronDown className={`w-4 h-4 transition-transform ${showAllRows ? 'rotate-180' : ''}`} aria-hidden />
                  {showAllRows ? 'Yalnız yoxlama gözləyənlər' : `${shownRows.length > 0 ? 'Digər mentilər' : 'Mentilər'} (${hiddenCount})`}
                </button>
              )}
            </div>
          )}
        </>
      )}

      <div className="mt-4 pt-3 border-t border-line flex flex-wrap items-center justify-between gap-2 text-sm text-muted">
        {/* Mətn bir span-dadır: dar ekranda sütunlara bölünmür, adi sətir kimi keçir */}
        <span className={`inline-flex items-start gap-1.5 ${isOverdue ? 'text-danger-ink font-medium' : ''}`}>
          <Clock className="w-4 h-4 shrink-0 mt-0.5" aria-hidden />
          <span>
            Son tarix: <time dateTime={task.deadline} className="whitespace-nowrap">{formatDeadline(task.deadline)}</time>
            {isOverdue && <span className="whitespace-nowrap"> · gecikir</span>}
          </span>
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
  /** Boş deyilsə, fərdi tapşırığın mentisi dəyişdirilə bilər */
  mentees: MenteeProgress[];
  onCancel: () => void;
  onSave: (data: {
    title: string;
    shortNote: string;
    deadline: string;
    assignedToId?: string;
    attachments: AttachmentRef[];
    allowSharing?: boolean;
  }) => Promise<void>;
}

function TaskEditForm({ task, mentees, onCancel, onSave }: EditProps) {
  const currentAssignee = typeof task.assignedToId === 'object' && task.assignedToId ? task.assignedToId._id : '';
  const [assignedToId, setAssignedToId] = useState(currentAssignee);
  const [title, setTitle] = useState(task.title);
  const [note, setNote] = useState(task.shortNote ?? '');
  const [deadline, setDeadline] = useState(isoToLocalInput(task.deadline));
  const [allowSharing, setAllowSharing] = useState(task.allowSharing !== false);
  const [saving, setSaving] = useState(false);
  const files = useAttachmentDraft(task.attachments ?? []);
  const { error } = useFeedback();
  const id = `edit-${task._id}`;

  return (
    <form
      className="space-y-3"
      onSubmit={async (e) => {
        e.preventDefault();
        if (!title.trim() || !deadline) return;
        setSaving(true);
        let attachments: AttachmentRef[];
        try {
          attachments = await files.uploadAll();
        } catch (err) {
          error(err instanceof Error ? err.message : 'Fayl yüklənmədi');
          setSaving(false);
          return;
        }
        try {
          await onSave({
            attachments,
            title,
            shortNote: note,
            deadline: localInputToIso(deadline),
            assignedToId: assignedToId !== currentAssignee ? assignedToId : undefined,
            allowSharing: task.type === 'group' ? allowSharing : undefined,
          });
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
      <DeadlineField id={`${id}-deadline`} label="Son tarix" value={deadline} onChange={setDeadline} />
      <AttachmentPicker draft={files} id={`${id}-files`} label="Materiallar" />
      {task.type === 'group' && <AllowSharingField id={`${id}-sharing`} checked={allowSharing} onChange={setAllowSharing} />}
      {mentees.length > 0 && (
        <div>
          <label htmlFor={`${id}-mentee`} className={labelClass}>Menti</label>
          <select id={`${id}-mentee`} value={assignedToId} onChange={(e) => setAssignedToId(e.target.value)}
            aria-describedby={`${id}-mentee-hint`} className={inputClass}>
            {mentees.map((m) => (
              <option key={m.menteeId} value={m.menteeId}>{m.fullName}</option>
            ))}
          </select>
          <p id={`${id}-mentee-hint`} className="mt-1.5 text-sm text-muted">Menti işi təhvil veribsə, dəyişmək olmur.</p>
        </div>
      )}
      <div className="flex gap-2">
        <button type="submit" disabled={saving} className={smallPrimaryButtonClass}>
          {files.busy ? 'Fayllar yüklənir...' : saving ? 'Saxlanılır...' : 'Yadda saxla'}
        </button>
        <button type="button" onClick={onCancel} className={smallSecondaryButtonClass}>
          Ləğv et
        </button>
      </div>
    </form>
  );
}
