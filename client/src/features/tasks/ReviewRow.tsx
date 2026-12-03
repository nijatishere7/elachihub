import { useState } from 'react';
import { Check, RotateCcw } from 'lucide-react';
import api from '../../services/api';
import { useFeedback } from '../../context/FeedbackContext';
import { formatDeadline } from '../../utils/datetime';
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
  return (
    <div className="p-2.5 rounded-lg bg-slate-800/50 border border-slate-800 space-y-1.5">
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
        <span className="font-medium text-slate-200">{a.mentee.fullName}</span>
        <span>
          <span className={`px-2 py-0.5 rounded border ${STATUS_CLASS[a.status]}`}>{statusLabel(a.status, task.type)}</span>
          {a.isLate && (a.status === 'submitted' || a.status === 'done') && <LateBadge />}
        </span>
      </div>

      {a.submissionNote && a.status !== 'todo' && a.status !== 'in_progress' && (
        <p className="text-xs text-slate-300 whitespace-pre-wrap break-words">
          <span className="text-slate-400">
            Təhvil{a.submittedAt && ` (${formatDeadline(a.submittedAt)})`}:
          </span>{' '}
          <LinkifiedText text={a.submissionNote} />
        </p>
      )}

      {a.status === 'submitted' ? (
        <ReviewForm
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
          <p className="text-xs text-slate-400 whitespace-pre-wrap break-words">
            <span className="text-slate-500">Rəyiniz:</span> <LinkifiedText text={a.mentorFeedback} />
          </p>
        )
      )}

      <ProgressHistory history={a.history} />
    </div>
  );
}

type Decision = 'approve' | 'request_changes';

function ReviewForm({
  menteeName,
  onReview,
}: {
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
    <div className="space-y-1.5">
      <textarea
        rows={2}
        maxLength={2000}
        value={feedback}
        onChange={(e) => setFeedback(e.target.value)}
        placeholder={`${menteeName} üçün rəy (düzəliş istəyəndə məcburidir)...`}
        aria-label={`${menteeName} üçün rəy`}
        className="w-full px-2.5 py-1.5 rounded-lg bg-slate-900 border border-slate-700 text-xs focus:outline-none focus:border-emerald-500"
      />
      <div className="flex flex-wrap gap-2 justify-end">
        <button
          type="button"
          disabled={busy !== null}
          onClick={() => send('request_changes')}
          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-amber-500/15 border border-amber-500/40 text-amber-200 text-xs hover:bg-amber-500/25 transition disabled:opacity-40"
        >
          <RotateCcw className="w-3 h-3" />
          {busy === 'request_changes' ? '...' : 'Düzəliş istə'}
        </button>
        <button
          type="button"
          disabled={busy !== null}
          onClick={() => send('approve')}
          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-emerald-500 text-slate-950 text-xs font-semibold hover:bg-emerald-400 transition disabled:opacity-40"
        >
          <Check className="w-3 h-3" />
          {busy === 'approve' ? '...' : 'Təsdiqlə'}
        </button>
      </div>
    </div>
  );
}
