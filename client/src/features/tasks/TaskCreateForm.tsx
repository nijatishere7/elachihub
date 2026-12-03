import React, { useState } from 'react';
import { Plus } from 'lucide-react';
import api, { getErrorMessage } from '../../services/api';
import { useFeedback } from '../../context/FeedbackContext';
import { localInputToIso } from '../../utils/datetime';
import type { MenteeProgress, TaskType, User } from '../../types';

const fieldClass =
  'w-full px-3 py-2 rounded-lg bg-slate-800 border border-slate-700 text-sm focus:outline-none focus:border-emerald-500';

interface Props {
  user: User;
  /** Mentor üçün fərdi tapşırıqda seçiləcək mentilər */
  mentees: MenteeProgress[];
  onCreated: () => void;
}

export function TaskCreateForm({ user, mentees, onCreated }: Props) {
  const { success, error } = useFeedback();
  const isMentor = user.role === 'mentor';

  const [title, setTitle] = useState('');
  const [shortNote, setShortNote] = useState('');
  const [taskType, setTaskType] = useState<TaskType>(isMentor ? 'group' : 'personal');
  const [assignedToId, setAssignedToId] = useState('');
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
      success('Tapşırıq yaradıldı');
      onCreated();
    } catch (err) {
      error(getErrorMessage(err, 'Tapşırıq yaradılmadı'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section className="bg-slate-900 border border-slate-800 rounded-xl p-5 h-fit">
      <h2 className="text-base font-semibold mb-4 flex items-center gap-2">
        <Plus className="w-4 h-4 text-emerald-400" />
        {isMentor ? 'Yeni tapşırıq təyin et' : 'Şəxsi tapşırıq əlavə et'}
      </h2>

      <form onSubmit={handleSubmit} className="space-y-3.5">
        <div>
          <label htmlFor="task-title" className="block text-xs text-slate-400 mb-1">Tapşırıq başlığı</label>
          <input id="task-title" type="text" required maxLength={200} value={title}
            onChange={(e) => setTitle(e.target.value)} placeholder="Məs: Həftəlik hədəf analizini tamamla"
            className={fieldClass} />
        </div>

        <div>
          <label htmlFor="task-note" className="block text-xs text-slate-400 mb-1">Qısa qeyd / link</label>
          <textarea id="task-note" rows={2} maxLength={2000} value={shortNote}
            onChange={(e) => setShortNote(e.target.value)} placeholder="İstəyə bağlı qısa izah..."
            className={fieldClass} />
        </div>

        {isMentor && (
          <div>
            <label htmlFor="task-type" className="block text-xs text-slate-400 mb-1">Kimə aiddir?</label>
            <select id="task-type" value={taskType} onChange={(e) => setTaskType(e.target.value as TaskType)}
              className={fieldClass}>
              <option value="group">Bütün mentilərimə (Qrup)</option>
              <option value="private">Yalnız 1 mentiyə (Fərdi)</option>
              <option value="personal">Özüm üçün (Şəxsi)</option>
            </select>
          </div>
        )}

        {type === 'private' && (
          <div>
            <label htmlFor="task-mentee" className="block text-xs text-slate-400 mb-1">Menti seçin</label>
            <select id="task-mentee" required value={assignedToId} onChange={(e) => setAssignedToId(e.target.value)}
              className={fieldClass}>
              <option value="">-- Menti seçin --</option>
              {mentees.map((m) => (
                <option key={m.menteeId} value={m.menteeId}>{m.fullName}</option>
              ))}
            </select>
            {mentees.length === 0 && (
              <p className="text-xs text-amber-400 mt-1">Hələ təsdiqlənmiş mentiniz yoxdur.</p>
            )}
          </div>
        )}

        <div>
          <label htmlFor="task-deadline" className="block text-xs text-slate-400 mb-1">Deadline (son tarix)</label>
          <input id="task-deadline" type="datetime-local" required value={deadline}
            onChange={(e) => setDeadline(e.target.value)} className={fieldClass} />
        </div>

        <button type="submit" disabled={submitting}
          className="w-full py-2.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-semibold text-sm transition disabled:opacity-50">
          {submitting ? 'Əlavə olunur...' : 'Tapşırığı yarat'}
        </button>
      </form>
    </section>
  );
}
