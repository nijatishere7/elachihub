import { useState } from 'react';
import { Check, Plus, RotateCcw, Star, Users, X } from 'lucide-react';
import api from '../../services/api';
import { useFeedback } from '../../context/FeedbackContext';
import { formatDeadline } from '../../utils/datetime';
import { inputClass, smallPrimaryButtonClass, smallSecondaryButtonClass } from '../../components/ui';
import type { Assignee, TaskItem } from '../../types';
import { LinkifiedText } from './LinkifiedText';
import { LateBadge } from './MenteeProgressPanel';
import { ProgressHistory } from './ProgressHistory';
import { CommentThread } from './CommentThread';
import { AttachmentList } from '../attachments/AttachmentList';
import { useCurrentUser } from '../../context/AuthContext';
import { STATUS_CLASS, statusLabel, type RunAction } from './taskMeta';

interface Props {
  task: TaskItem;
  assignee: Assignee;
  run: RunAction;
}

/** Mentor görünüşü: bir mentinin təhvili və yoxlama düymələri */
export function ReviewRow({ task, assignee: a, run }: Props) {
  const needsReview = a.status === 'submitted';
  return (
    <div className={`py-3 space-y-2 ${needsReview ? '-mx-3 px-3 rounded-lg bg-accent-soft/60' : ''}`}>
      <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
        <span className="font-medium">{a.mentee.fullName}</span>
        <span className="inline-flex flex-wrap items-center gap-1.5">
          {a.shareWithGroup && task.allowSharing !== false && (
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md border border-line bg-surface-2 text-xs font-medium text-muted"
              title="Menti bu işi qrup yoldaşları ilə paylaşıb">
              <Users className="w-3 h-3" aria-hidden /> Paylaşılıb
            </span>
          )}
          <span className={`px-2 py-0.5 rounded-md border text-xs font-medium ${STATUS_CLASS[a.status]}`}>{statusLabel(a.status, task.type)}</span>
          {a.isLate && (a.status === 'submitted' || a.status === 'done') && <LateBadge />}
        </span>
      </div>

      {(a.submissionNote || (a.attachments?.length ?? 0) > 0) && a.status !== 'todo' && a.status !== 'in_progress' && (
        <p className="text-sm whitespace-pre-wrap break-words">
          <span className="text-muted">
            Təhvil{a.submittedAt && <> (<time dateTime={a.submittedAt}>{formatDeadline(a.submittedAt)}</time>)</>}:
          </span>{' '}
          <LinkifiedText text={a.submissionNote} />
        </p>
      )}
      {a.status !== 'todo' && a.status !== 'in_progress' && (
        <AttachmentList attachments={a.attachments} label={`${a.mentee.fullName}: təhvil faylları`} />
      )}

      {needsReview ? (
        <ReviewForm
          id={`review-${task._id}-${a.mentee._id}`}
          menteeName={a.mentee.fullName}
          onReview={(decision, feedback) =>
            run(
              () => api.post(`/tasks/${task._id}/review`, { menteeId: a.mentee._id, decision, feedback }),
              decision === 'approve' ? `${a.mentee.fullName}: iş təsdiqləndi` : `${a.mentee.fullName}: düzəliş istənildi`,
              'Yoxlama nəticəsi saxlanmadı'
            )
          }
        />
      ) : (
        a.mentorFeedback && (
          <p className="text-sm whitespace-pre-wrap break-words">
            <span className="text-muted">Rəyiniz:</span> <LinkifiedText text={a.mentorFeedback} />
          </p>
        )
      )}

      {a.status === 'done' && a.shareWithGroup && task.allowSharing !== false && (
        <button type="button" aria-pressed={!!a.featured}
          onClick={() =>
            run(
              () => api.post(`/tasks/${task._id}/feature`, { menteeId: a.mentee._id, featured: !a.featured }),
              a.featured ? 'Nümunə seçimi götürüldü' : `${a.mentee.fullName}: iş qrupa nümunə kimi seçildi`,
              'Nümunə seçimi saxlanmadı'
            ).catch(() => {})
          }
          className={a.featured ? featuredButtonClass : smallSecondaryButtonClass}>
          <Star className={`w-3.5 h-3.5 ${a.featured ? 'fill-current' : ''}`} aria-hidden />
          {a.featured ? 'Nümunə iş' : 'Nümunə kimi seç'}
        </button>
      )}

      <div className="flex flex-wrap gap-x-5 gap-y-2">
        <ProgressHistory history={a.history} />
        <CommentThread taskId={task._id} menteeId={a.mentee._id} menteeName={a.mentee.fullName} viewer="mentor"
          comments={a.comments ?? []} seenAt={a.mentorSeenAt} run={run} />
      </div>
    </div>
  );
}

// Seçilmiş vəziyyət: "Nümunə iş" nişanı ilə eyni kəhrəba tonda
const featuredButtonClass =
  'inline-flex items-center justify-center gap-1.5 rounded-lg font-semibold transition-colors px-3 py-1.5 text-sm bg-accent-soft border border-accent/40 text-accent-ink';

type Decision = 'approve' | 'request_changes';

function ReviewForm({
  id,
  menteeName,
  onReview,
}: {
  id: string;
  menteeName: string;
  onReview: (decision: Decision, feedback: string) => Promise<void>;
}) {
  const { error } = useFeedback();
  const [feedback, setFeedback] = useState('');
  const [busy, setBusy] = useState<Decision | null>(null);
  const [snippets, saveSnippets] = useSnippets();

  const insert = (snippet: string) => setFeedback((v) => (v.trim() ? `${v.trimEnd()}\n${snippet}` : snippet));
  const canSave = feedback.trim() !== '' && !snippets.includes(feedback.trim()) && snippets.length < MAX_SNIPPETS;

  const send = async (decision: Decision) => {
    if (decision === 'request_changes' && !feedback.trim()) {
      error('Düzəliş istəyirsinizsə, nəyin dəyişməli olduğunu yazın');
      return;
    }
    setBusy(decision);
    try {
      await onReview(decision, feedback);
    } catch {
      /* xəta mesajı artıq göstərilib */
    } finally {
      setBusy(null);
    }
  };

  return (
    <div className="space-y-2">
      <label htmlFor={id} className="block text-sm font-medium">
        {menteeName} üçün rəy <span className="font-normal text-muted">(düzəliş istəyəndə məcburidir)</span>
      </label>
      <textarea id={id} rows={2} maxLength={2000} value={feedback} onChange={(e) => setFeedback(e.target.value)} className={inputClass} />
      {(snippets.length > 0 || canSave) && (
        <div className="flex flex-wrap items-center gap-1.5" aria-label="Hazır rəylər" role="group">
          {snippets.map((sn) => (
            <span key={sn} className="inline-flex max-w-full items-center rounded-full border border-line bg-surface text-xs">
              <button type="button" onClick={() => insert(sn)} title={sn} className="truncate rounded-l-full py-1 pl-2.5 pr-1 hover:text-primary-ink max-w-[16rem]">
                {sn}
              </button>
              <button type="button" onClick={() => saveSnippets(snippets.filter((x) => x !== sn))} aria-label={`"${sn}" hazır rəyini sil`}
                className="rounded-r-full p-1.5 text-muted hover:text-danger-ink">
                <X className="w-3 h-3" aria-hidden />
              </button>
            </span>
          ))}
          {canSave && (
            <button type="button" onClick={() => saveSnippets([...snippets, feedback.trim()])}
              className="inline-flex items-center gap-1 rounded-full px-2 py-1 text-xs font-medium text-muted hover:text-primary-ink">
              <Plus className="w-3 h-3" aria-hidden /> Hazır rəy kimi saxla
            </button>
          )}
        </div>
      )}
      <div className="flex flex-wrap gap-2 justify-end">
        <button type="button" disabled={busy !== null} onClick={() => send('request_changes')} className={smallSecondaryButtonClass}>
          <RotateCcw className="w-3.5 h-3.5" aria-hidden />
          {busy === 'request_changes' ? 'Göndərilir...' : 'Düzəliş istə'}
        </button>
        <button type="button" disabled={busy !== null} onClick={() => send('approve')} className={smallPrimaryButtonClass}>
          <Check className="w-3.5 h-3.5" aria-hidden />
          {busy === 'approve' ? 'Göndərilir...' : 'Təsdiqlə'}
        </button>
      </div>
    </div>
  );
}

const MAX_SNIPPETS = 12;

/** Mentorun tez-tez yazdığı rəylər: yalnız bu brauzerdə saxlanılır (server tələb etmir) */
function useSnippets(): [string[], (next: string[]) => void] {
  const user = useCurrentUser();
  const key = `elachihub_snippets_${user.id}`;
  const [list, setList] = useState<string[]>(() => {
    try {
      const v: unknown = JSON.parse(localStorage.getItem(key) ?? '[]');
      return Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : [];
    } catch {
      return [];
    }
  });
  const save = (next: string[]) => {
    setList(next);
    localStorage.setItem(key, JSON.stringify(next));
  };
  return [list, save];
}
