import { useState } from 'react';
import { AlertTriangle, CheckCircle2, Send, Undo2 } from 'lucide-react';
import api from '../../services/api';
import { formatDeadline } from '../../utils/datetime';
import type { Progress, TaskItem } from '../../types';
import { LinkifiedText } from './LinkifiedText';
import { ProgressHistory } from './ProgressHistory';
import type { RunAction } from './taskMeta';

interface Props {
  task: TaskItem;
  progress: Progress;
  now: number;
  run: RunAction;
}

/** Menti görünüşü: mentor tapşırığının təhvili, mentorun rəyi və tarixçə */
export function MenteeProgressPanel({ task, progress, now, run }: Props) {
  const deadlinePassed = new Date(task.deadline).getTime() < now;

  const submit = (submissionNote: string) =>
    run(() => api.post(`/tasks/${task._id}/submit`, { submissionNote }), 'İş təhvil verildi, mentor yoxlayacaq', 'Təhvil verilmədi');

  const withdraw = () =>
    run(() => api.patch(`/tasks/${task._id}/status`, { status: 'in_progress' }), 'Təhvil geri götürüldü', 'Təhvil geri götürülmədi').catch(
      () => {}
    );

  return (
    <div className="mt-3 pt-2.5 border-t border-slate-800/70 space-y-2.5">
      {progress.status === 'done' && (
        <div className="text-xs bg-emerald-500/10 border border-emerald-500/25 rounded-lg px-3 py-2 space-y-1">
          <p className="inline-flex items-center gap-1 font-medium text-emerald-300">
            <CheckCircle2 className="w-3.5 h-3.5" /> Mentor işini təsdiqlədi
          </p>
          {progress.mentorFeedback && (
            <p className="text-emerald-100/90 whitespace-pre-wrap break-words">
              <LinkifiedText text={progress.mentorFeedback} />
            </p>
          )}
        </div>
      )}

      {progress.status === 'submitted' && (
        <div className="text-xs bg-violet-500/10 border border-violet-500/25 rounded-lg px-3 py-2 space-y-1.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-violet-200">
              Təhvil verildi{progress.submittedAt && ` · ${formatDeadline(progress.submittedAt)}`}
              {progress.isLate && <LateBadge />}
            </span>
            <button
              type="button"
              onClick={withdraw}
              className="inline-flex items-center gap-1 px-2 py-1 rounded-md bg-slate-800 border border-slate-700 text-slate-300 hover:text-white transition"
            >
              <Undo2 className="w-3 h-3" /> Geri götür
            </button>
          </div>
          <p className="text-slate-300 whitespace-pre-wrap break-words">
            <LinkifiedText text={progress.submissionNote} />
          </p>
          <p className="text-slate-500">Mentor yoxlayana qədər geri götürüb düzəliş edə bilərsən.</p>
        </div>
      )}

      {progress.status === 'changes_requested' && (
        <div className="text-xs bg-amber-500/10 border border-amber-500/25 rounded-lg px-3 py-2 space-y-1">
          <p className="inline-flex items-center gap-1 font-medium text-amber-300">
            <AlertTriangle className="w-3.5 h-3.5" /> Mentor düzəliş istəyir
          </p>
          <p className="text-amber-100/90 whitespace-pre-wrap break-words">
            <LinkifiedText text={progress.mentorFeedback} />
          </p>
        </div>
      )}

      {(progress.status === 'todo' || progress.status === 'in_progress' || progress.status === 'changes_requested') && (
        <SubmitForm
          key={progress.status}
          initialValue={progress.submissionNote}
          resubmit={progress.status === 'changes_requested'}
          lateWarning={deadlinePassed}
          onSubmit={submit}
        />
      )}

      <ProgressHistory history={progress.history} />
    </div>
  );
}

export function LateBadge() {
  return (
    <span className="ml-1.5 px-1.5 py-0.5 rounded bg-rose-500/15 border border-rose-500/30 text-[10px] font-medium text-rose-300">
      gecikmə ilə
    </span>
  );
}

interface SubmitFormProps {
  initialValue: string;
  resubmit: boolean;
  lateWarning: boolean;
  onSubmit: (note: string) => Promise<void>;
}

function SubmitForm({ initialValue, resubmit, lateWarning, onSubmit }: SubmitFormProps) {
  const [note, setNote] = useState(initialValue);
  const [saving, setSaving] = useState(false);
  const empty = note.trim() === '';

  return (
    <form
      className="space-y-1.5"
      onSubmit={async (e) => {
        e.preventDefault();
        if (empty) return;
        setSaving(true);
        try {
          await onSubmit(note);
        } catch {
          /* xəta mesajı artıq göstərilib */
        } finally {
          setSaving(false);
        }
      }}
    >
      <textarea
        rows={2}
        maxLength={2000}
        value={note}
        onChange={(e) => setNote(e.target.value)}
        placeholder="Gördüyün işin linki (Google Docs, GitHub və s.) və ya qısa izahı..."
        aria-label="Təhvil qeydi"
        className="w-full px-2.5 py-1.5 rounded-lg bg-slate-800/90 border border-slate-700 text-xs focus:outline-none focus:border-emerald-500"
      />
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-[11px] text-slate-500">
          {lateWarning ? (
            <span className="text-rose-300">Deadline keçib — təhvil gecikmiş kimi qeyd olunacaq.</span>
          ) : (
            'Təhvildən sonra mentor işini təsdiqləyəcək və ya düzəliş istəyəcək.'
          )}
        </span>
        <button
          type="submit"
          disabled={saving || empty}
          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-semibold transition disabled:opacity-40"
        >
          <Send className="w-3 h-3" />
          {saving ? 'Göndərilir...' : resubmit ? 'Yenidən təhvil ver' : 'Təhvil ver'}
        </button>
      </div>
    </form>
  );
}
