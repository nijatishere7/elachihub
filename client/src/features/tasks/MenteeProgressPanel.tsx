import { useState } from 'react';
import { CheckCircle2, RotateCcw, Send, Star, Undo2 } from 'lucide-react';
import api from '../../services/api';
import { formatDeadline } from '../../utils/datetime';
import { inputClass, smallPrimaryButtonClass, smallSecondaryButtonClass } from '../../components/ui';
import type { Attachment, AttachmentRef, Progress, TaskItem } from '../../types';
import { useFeedback } from '../../context/FeedbackContext';
import { useCurrentUser } from '../../context/AuthContext';
import { DRAFT_PREFIX } from '../../services/api';
import { AttachmentList } from '../attachments/AttachmentList';
import { AttachmentPicker } from '../attachments/AttachmentPicker';
import { useAttachmentDraft } from '../attachments/useAttachmentDraft';
import { LinkifiedText } from './LinkifiedText';
import { ProgressHistory } from './ProgressHistory';
import { CommentThread } from './CommentThread';
import { SharedExamples } from './SharedExamples';
import { canShare, type RunAction } from './taskMeta';

interface Props {
  task: TaskItem;
  progress: Progress;
  now: number;
  run: RunAction;
}

const box = 'text-sm rounded-lg border px-3.5 py-3 space-y-1.5';

/** Menti görünüşü: mentor tapşırığının təhvili, mentorun rəyi və tarixçə */
export function MenteeProgressPanel({ task, progress, now, run }: Props) {
  const deadlinePassed = new Date(task.deadline).getTime() < now;
  const user = useCurrentUser();
  const sharable = canShare(task, user);
  const shared = !!progress.shareWithGroup;
  const [sharing, setSharing] = useState(false);
  const { confirm } = useFeedback();

  const submit = (submissionNote: string, attachments: AttachmentRef[], shareWithGroup: boolean) =>
    run(
      () => api.post(`/tasks/${task._id}/submit`, { submissionNote, attachments, ...(sharable ? { shareWithGroup } : {}) }),
      'İş təhvil verildi, mentor yoxlayacaq',
      'Təhvil verilmədi'
    );

  const toggleShare = async (share: boolean) => {
    if (!share && progress.featured) {
      const ok = await confirm({
        title: 'Paylaşma dayandırılsın?',
        message: 'Mentor bu işi qrupa nümunə kimi seçib. Paylaşmanı dayandırsanız, iş qrup yoldaşlarından gizlənəcək və nümunə seçimi götürüləcək.',
        confirmText: 'Dayandır',
      });
      if (!ok) return;
    }
    setSharing(true);
    await run(
      () => api.patch(`/tasks/${task._id}/share`, { share }),
      share ? 'İşiniz qrupla paylaşıldı' : 'Paylaşma dayandırıldı',
      'Paylaşma seçimi yadda saxlanmadı'
    ).catch(() => { });
    setSharing(false);
  };

  // Mentor tapşırıqda paylaşmanı bağlayıbsa, artıq paylaşılmış işi dayandırmaq üçün seçim yenə görünür
  const shareControl = (sharable || shared) && (
    <ShareCheckbox
      id={`share-${task._id}`}
      checked={shared}
      disabled={sharing || (!sharable && !shared)}
      onChange={toggleShare}
      hint={
        !shared
          ? null
          : progress.status === 'done'
            ? 'Qrup yoldaşlarınız qeydinizi və fayllarınızı görə bilir.'
            : 'Mentor təsdiqləyəndən sonra qrup yoldaşlarınız görəcək.'
      }
    />
  );

  const withdraw = () =>
    run(() => api.patch(`/tasks/${task._id}/status`, { status: 'in_progress' }), 'Təhvil geri götürüldü', 'Təhvil geri götürülmədi').catch(
      () => { }
    );

  return (
    <div className="mt-4 space-y-3">
      {progress.status === 'done' && (
        <div className={`${box} bg-primary-soft border-primary-ink/25`}>
          <p className="inline-flex items-center gap-1.5 font-medium text-primary-ink">
            <CheckCircle2 className="w-4 h-4" aria-hidden /> Mentor işinizi təsdiqlədi
          </p>
          {progress.featured && shared && task.allowSharing !== false && (
            <p className="inline-flex items-center gap-1.5 font-medium text-primary-ink">
              <Star className="w-4 h-4" aria-hidden /> Mentor işinizi qrupa nümunə kimi seçdi
            </p>
          )}
          {progress.mentorFeedback && (
            <p className="whitespace-pre-wrap break-words">
              <LinkifiedText text={progress.mentorFeedback} />
            </p>
          )}
          <AttachmentList attachments={progress.attachments} label="Təhvil etdiyiniz fayllar" />
          {shareControl}
        </div>
      )}

      {progress.status === 'submitted' && (
        <div className={`${box} bg-accent-soft border-accent/40`}>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="font-medium text-accent-ink">
              Yoxlamadadır{progress.submittedAt && <> · <time dateTime={progress.submittedAt}>{formatDeadline(progress.submittedAt)}</time></>}
              {progress.isLate && <LateBadge />}
            </span>
            <button type="button" onClick={withdraw} className={smallSecondaryButtonClass}>
              <Undo2 className="w-3.5 h-3.5" aria-hidden /> Geri götür
            </button>
          </div>
          {progress.submissionNote && (
            <p className="whitespace-pre-wrap break-words">
              <LinkifiedText text={progress.submissionNote} />
            </p>
          )}
          <AttachmentList attachments={progress.attachments} label="Təhvil etdiyiniz fayllar" />
          <p className="text-muted">Mentor yoxlayana qədər təhvili geri götürüb düzəldə bilərsiniz.</p>
          {shareControl}
        </div>
      )}

      {progress.status === 'changes_requested' && (
        <div className={`${box} bg-accent-soft border-accent/40`}>
          <p className="inline-flex items-center gap-1.5 font-medium text-accent-ink">
            <RotateCcw className="w-4 h-4" aria-hidden /> Mentor düzəliş istəyir
          </p>
          <p className="whitespace-pre-wrap break-words">
            <LinkifiedText text={progress.mentorFeedback} />
          </p>
        </div>
      )}

      {(progress.status === 'todo' || progress.status === 'in_progress' || progress.status === 'changes_requested') && (
        <SubmitForm
          key={progress.status}
          taskId={task._id}
          initialValue={progress.submissionNote}
          initialFiles={progress.attachments ?? []}
          resubmit={progress.status === 'changes_requested'}
          lateWarning={deadlinePassed}
          sharable={sharable}
          initialShare={shared}
          onSubmit={submit}
        />
      )}

      <div className="flex flex-wrap gap-x-5 gap-y-2">
        <ProgressHistory history={progress.history} />
        <CommentThread taskId={task._id} menteeName="" viewer="mentee" comments={progress.comments ?? []}
          seenAt={progress.menteeSeenAt} run={run} />
        {sharable && <SharedExamples taskId={task._id} ownStatus={progress.status} />}
      </div>
    </div>
  );
}

export function LateBadge() {
  return (
    <span className="ml-2 px-1.5 py-0.5 rounded border border-danger/30 bg-danger-soft text-xs font-medium text-danger-ink">
      Gecikmə ilə
    </span>
  );
}

interface SubmitFormProps {
  taskId: string;
  initialValue: string;
  initialFiles: Attachment[];
  resubmit: boolean;
  lateWarning: boolean;
  /** Qrup tapşırığında "qrupla paylaş" seçimi göstərilir */
  sharable: boolean;
  initialShare: boolean;
  onSubmit: (note: string, attachments: AttachmentRef[], shareWithGroup: boolean) => Promise<void>;
}

/** Təhvili qrup yoldaşlarına nümunə kimi açmaq: həm təhvil formasında, həm təhvildən sonra */
function ShareCheckbox({ id, checked, disabled, hint, onChange }: { id: string; checked: boolean; disabled?: boolean; hint: string | null; onChange: (v: boolean) => void }) {
  return (
    <div className="pt-1">
      <label className={`flex items-start gap-2 font-medium ${disabled ? 'opacity-60' : 'cursor-pointer'}`}>
        <input id={id} type="checkbox" checked={checked} disabled={disabled} onChange={(e) => onChange(e.target.checked)}
          aria-describedby={hint ? `${id}-hint` : undefined} className="mt-0.5 h-4 w-4 shrink-0" />
        Qrup yoldaşlarım bu işi görə bilsin
      </label>
      {hint && <p id={`${id}-hint`} className="mt-1 pl-6 text-muted">{hint}</p>}
    </div>
  );
}

function SubmitForm({ taskId, initialValue, initialFiles, resubmit, lateWarning, sharable, initialShare, onSubmit }: SubmitFormProps) {
  const { error } = useFeedback();
  // Yazılan qeyd bu cihazda saxlanılır: səhifə bağlansa, internet kəsilsə də itmir (fayllar saxlanılmır)
  const draftKey = `${DRAFT_PREFIX}${useCurrentUser().id}_${taskId}`;
  const [restored] = useState(() => localStorage.getItem(draftKey));
  const [note, setNoteState] = useState(restored ?? initialValue);
  const setNote = (v: string) => {
    setNoteState(v);
    if (v.trim() === '' || v === initialValue) localStorage.removeItem(draftKey);
    else localStorage.setItem(draftKey, v);
  };
  const [saving, setSaving] = useState(false);
  const [share, setShare] = useState(initialShare);
  const files = useAttachmentDraft(initialFiles);
  // Siyahı telefonda qısa qalsın: forma düyməyə basanda açılır (qaralama, geri götürülmüş qeyd və ya fayl varsa, açıq qalır)
  const [open, setOpen] = useState(restored !== null || initialValue.trim() !== '' || initialFiles.length > 0);
  const empty = note.trim() === '' && files.items.length === 0;
  const id = `submit-${taskId}`;
  const label = resubmit ? 'Yenidən təhvil ver' : 'Təhvil ver';

  if (!open) {
    return (
      <button type="button" onClick={() => setOpen(true)} className={smallPrimaryButtonClass}>
        <Send className="w-3.5 h-3.5" aria-hidden /> {label}
      </button>
    );
  }

  return (
    <form
      className="space-y-2"
      onSubmit={async (e) => {
        e.preventDefault();
        if (empty) return;
        setSaving(true);
        try {
          let attachments: AttachmentRef[];
          try {
            attachments = await files.uploadAll();
          } catch (err) {
            error(err instanceof Error ? err.message : 'Fayl yüklənmədi');
            return;
          }
          await onSubmit(note, attachments, share);
          localStorage.removeItem(draftKey);
        } catch {
          /* xəta mesajı artıq göstərilib */
        } finally {
          setSaving(false);
        }
      }}
    >
      <label htmlFor={id} className="block text-sm font-medium">Təhvil qeydi</label>
      <textarea
        id={id}
        rows={2}
        maxLength={2000}
        value={note}
        onChange={(e) => setNote(e.target.value)}
        placeholder="İşin linki (Google Docs, GitHub və s.) və ya qısa izahı"
        aria-describedby={`${id}-hint`}
        autoFocus={initialValue.trim() === '' && restored === null}
        className={inputClass}
      />
      {restored !== null && <p className="text-sm text-muted">Yarımçıq qalmış qeydiniz bərpa olundu.</p>}
      <AttachmentPicker draft={files} id={`${id}-files`} label="İşin faylları" />
      {sharable && (
        <div className="text-sm">
          <ShareCheckbox id={`${id}-share`} checked={share} onChange={setShare}
            hint="" />
        </div>
      )}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p id={`${id}-hint`} className={`text-sm ${lateWarning ? 'text-danger-ink' : 'text-muted'}`}>
          {lateWarning
            ? 'Son tarix keçib: təhvil gecikmiş kimi qeyd olunacaq.'
            : 'Təhvildən sonra mentor işinizi təsdiqləyəcək və ya düzəliş istəyəcək.'}
        </p>
        <div className="flex gap-2">
          <button type="button" onClick={() => setOpen(false)} className={smallSecondaryButtonClass}>
            Ləğv et
          </button>
          <button type="submit" disabled={saving || empty} className={smallPrimaryButtonClass}>
            <Send className="w-3.5 h-3.5" aria-hidden />
            {files.busy ? 'Fayllar yüklənir...' : saving ? 'Göndərilir...' : label}
          </button>
        </div>
      </div>
    </form>
  );
}
