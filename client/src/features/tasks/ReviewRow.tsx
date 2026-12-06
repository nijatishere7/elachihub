import { useState } from 'react';
import { Check, RotateCcw } from 'lucide-react';
import api from '../../services/api';
import { useFeedback } from '../../context/FeedbackContext';
import { formatDeadline } from '../../utils/datetime';
import { inputClass, smallPrimaryButtonClass, smallSecondaryButtonClass } from '../../components/ui';
import type { Assignee, TaskItem } from '../../types';
import { LinkifiedText } from './LinkifiedText';
import { LateBadge } from './MenteeProgressPanel';
import { ProgressHistory } from './ProgressHistory';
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
        <span>
          <span className={`px-2 py-0.5 rounded-md border text-xs font-medium ${STATUS_CLASS[a.status]}`}>{statusLabel(a.status, task.type)}</span>
          {a.isLate && (a.status === 'submitted' || a.status === 'done') && <LateBadge />}
        </span>
      </div>

      {a.submissionNote && a.status !== 'todo' && a.status !== 'in_progress' && (
        <p className="text-sm whitespace-pre-wrap break-words">
          <span className="text-muted">
            Təhvil{a.submittedAt && <> (<time dateTime={a.submittedAt}>{formatDeadline(a.submittedAt)}</time>)</>}:
          </span>{' '}
          <LinkifiedText text={a.submissionNote} />
        </p>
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

      <ProgressHistory history={a.history} />
    </div>
  );
}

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
