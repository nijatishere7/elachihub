import React, { useState } from 'react';
import api, { getErrorMessage } from '../../services/api';
import { useFeedback } from '../../context/FeedbackContext';
import { isoToLocalInput, localInputToIso } from '../../utils/datetime';
import { hintClass, inputClass, labelClass, panelClass, primaryButtonClass } from '../../components/ui';
import type { MenteeProgress, TaskType, User } from '../../types';

/** Mövcud tapşırığın surəti: forma bununla doldurulur (son tarix boş qalır) */
export interface TaskDraft {
  key: number;
  title: string;
  shortNote: string;
  type: TaskType;
  assignedToId: string;
}

interface Props {
  user: User;
  draft?: TaskDraft | null;
  /** Mentor üçün fərdi tapşırıqda seçiləcək mentilər */
  mentees: MenteeProgress[];
  onCreated: () => void;
}

export function TaskCreateForm({ user, draft, mentees, onCreated }: Props) {
  const { success, error } = useFeedback();
  const isMentor = user.role === 'mentor';

  const [title, setTitle] = useState(draft?.title ?? '');
  const [shortNote, setShortNote] = useState(draft?.shortNote ?? '');
  const [taskType, setTaskType] = useState<TaskType>(draft?.type ?? (isMentor ? 'group' : 'personal'));
  const [assignedToId, setAssignedToId] = useState(draft?.assignedToId ?? '');
  const [deadline, setDeadline] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const type: TaskType = isMentor ? taskType : 'personal';

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !deadline) return;
    setSubmitting(true);
    try {
      await api.post('/tasks', {
        title,
        shortNote,
        type,
        assignedToId: type === 'private' ? assignedToId : undefined,
        deadline: localInputToIso(deadline),
      });
      setTitle('');
      setShortNote('');
      setDeadline('');
      setAssignedToId('');
      success('Tapşırıq yaradıldı');
      onCreated();
    } catch (err) {
      error(getErrorMessage(err, 'Tapşırıq yaradılmadı'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section className={`p-5 sm:p-6 ${panelClass}`} aria-labelledby="create-title">
      <h2 id="create-title" className="text-lg font-semibold mb-4">
        {isMentor ? 'Yeni tapşırıq' : 'Şəxsi tapşırıq əlavə edin'}
      </h2>
      {draft && <p className={`${hintClass} -mt-2 mb-4`}>Surət çıxarıldı. Yeni son tarixi seçin.</p>}

      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label htmlFor="task-title" className={labelClass}>Başlıq</label>
          <input id="task-title" type="text" required maxLength={200} value={title}
            onChange={(e) => setTitle(e.target.value)} placeholder="Məs: Həftəlik hədəf analizini tamamlayın"
            className={inputClass} />
        </div>

        <div>
          <label htmlFor="task-note" className={labelClass}>Qısa qeyd / link <span className="font-normal text-muted">(istəyə bağlı)</span></label>
          <textarea id="task-note" rows={2} maxLength={2000} value={shortNote}
            onChange={(e) => setShortNote(e.target.value)} className={inputClass} />
        </div>

        {isMentor && (
          <div>
            <label htmlFor="task-type" className={labelClass}>Kimə aiddir?</label>
            <select id="task-type" value={taskType} onChange={(e) => setTaskType(e.target.value as TaskType)}
              className={inputClass}>
              <option value="group">Bütün mentilərimə (qrup)</option>
              <option value="private">Yalnız bir mentiyə (fərdi)</option>
              <option value="personal">Özüm üçün (şəxsi)</option>
            </select>
          </div>
        )}

        {type === 'private' && (
          <div>
            <label htmlFor="task-mentee" className={labelClass}>Menti</label>
            <select id="task-mentee" required value={assignedToId} onChange={(e) => setAssignedToId(e.target.value)}
              className={inputClass}>
              <option value="">Menti seçin</option>
              {mentees.map((m) => (
                <option key={m.menteeId} value={m.menteeId}>{m.fullName}</option>
              ))}
            </select>
            {mentees.length === 0 && <p className="mt-1.5 text-sm text-accent-ink">Hələ təsdiqlənmiş mentiniz yoxdur.</p>}
          </div>
        )}

        <div>
          <label htmlFor="task-deadline" className={labelClass}>Son tarix</label>
          <input id="task-deadline" type="datetime-local" required value={deadline} min={isoToLocalInput(new Date().toISOString())}
            onChange={(e) => setDeadline(e.target.value)} className={inputClass} />
          <p className={`${hintClass} mt-1.5`}>Yerli vaxtınızla.</p>
        </div>

        <button type="submit" disabled={submitting} className={`w-full ${primaryButtonClass}`}>
          {submitting ? 'Yaradılır...' : 'Tapşırığı yarat'}
        </button>
      </form>
    </section>
  );
}
