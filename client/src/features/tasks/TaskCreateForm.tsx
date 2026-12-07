import React, { useState } from 'react';
import api, { getErrorMessage } from '../../services/api';
import { useFeedback } from '../../context/FeedbackContext';
import { isoToLocalInput, localInputToIso } from '../../utils/datetime';
import { hintClass, inputClass, labelClass, panelClass, primaryButtonClass } from '../../components/ui';
import type { Attachment, MenteeProgress, TaskType, User } from '../../types';
import { AttachmentPicker } from '../attachments/AttachmentPicker';
import { useAttachmentDraft } from '../attachments/useAttachmentDraft';

/** Mövcud tapşırığın surəti: forma bununla doldurulur (son tarix boş qalır) */
export interface TaskDraft {
  key: number;
  title: string;
  shortNote: string;
  type: TaskType;
  assignedToId: string;
  memberIds: string[];
  /** Materiallar surətə də keçir (fayllar paylaşılır, yenidən yüklənmir) */
  attachments: Attachment[];
}

interface Props {
  user: User;
  draft?: TaskDraft | null;
  /** Mentor üçün fərdi və ya seçilmiş mentilərə veriləcək tapşırıqda siyahı */
  mentees: MenteeProgress[];
  onCreated: () => void;
}

/** "Kimə aiddir?": qrup tapşırığı bütün qrupa və ya seçilmiş mentilərə verilə bilər */
type Audience = 'group' | 'chosen' | 'private' | 'personal';

const WEEK_OPTIONS = [2, 3, 4, 6, 8, 10, 12];

export function TaskCreateForm({ user, draft, mentees, onCreated }: Props) {
  const { success, error } = useFeedback();
  const isMentor = user.role === 'mentor';

  const [title, setTitle] = useState(draft?.title ?? '');
  const [shortNote, setShortNote] = useState(draft?.shortNote ?? '');
  const [audience, setAudience] = useState<Audience>(
    draft ? (draft.type === 'group' && draft.memberIds.length > 0 ? 'chosen' : draft.type) : isMentor ? 'group' : 'personal'
  );
  const [assignedToId, setAssignedToId] = useState(draft?.assignedToId ?? '');
  const [memberIds, setMemberIds] = useState<string[]>(draft?.memberIds ?? []);
  const [deadline, setDeadline] = useState('');
  const [repeat, setRepeat] = useState(false);
  const [weeks, setWeeks] = useState(4);
  const [submitting, setSubmitting] = useState(false);
  const files = useAttachmentDraft(draft?.attachments ?? []);

  const effective: Audience = isMentor ? audience : 'personal';
  const type: TaskType = effective === 'chosen' ? 'group' : effective;

  const toggleMember = (id: string) =>
    setMemberIds((list) => (list.includes(id) ? list.filter((x) => x !== id) : [...list, id]));

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !deadline) return;
    if (effective === 'chosen' && memberIds.length === 0) {
      error('Ən azı bir menti seçin');
      return;
    }
    setSubmitting(true);
    try {
      let attachments;
      try {
        attachments = files.items.length > 0 ? await files.uploadAll() : undefined;
      } catch (err) {
        error(err instanceof Error ? err.message : 'Fayl yüklənmədi');
        return;
      }
      await api.post('/tasks', {
        title,
        shortNote,
        type,
        assignedToId: type === 'private' ? assignedToId : undefined,
        memberIds: effective === 'chosen' ? memberIds : undefined,
        repeatWeeks: repeat ? weeks : undefined,
        attachments,
        deadline: localInputToIso(deadline),
      });
      setTitle('');
      setShortNote('');
      setDeadline('');
      setAssignedToId('');
      setMemberIds([]);
      setRepeat(false);
      files.reset();
      success(repeat ? `${weeks} həftəlik seriya yaradıldı` : 'Tapşırıq yaradıldı');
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

        <AttachmentPicker draft={files} id="task-files" label={isMentor ? 'Materiallar' : 'Fayllar'} />

        {isMentor && (
          <div>
            <label htmlFor="task-type" className={labelClass}>Kimə aiddir?</label>
            <select id="task-type" value={audience} onChange={(e) => setAudience(e.target.value as Audience)}
              className={inputClass}>
              <option value="group">Bütün mentilərimə (qrup)</option>
              <option value="chosen">Seçilmiş mentilərə</option>
              <option value="private">Yalnız bir mentiyə (fərdi)</option>
              <option value="personal">Özüm üçün (şəxsi)</option>
            </select>
          </div>
        )}

        {effective === 'chosen' && (
          <fieldset>
            <legend className={labelClass}>
              Mentilər <span className="nums font-normal text-muted">({memberIds.length} seçilib)</span>
            </legend>
            <div className="max-h-48 space-y-1 overflow-y-auto rounded-lg border border-line p-2">
              {mentees.map((m) => (
                <label key={m.menteeId} className="flex cursor-pointer items-center gap-2 rounded px-1.5 py-1 text-sm hover:bg-surface-2">
                  <input type="checkbox" checked={memberIds.includes(m.menteeId)} onChange={() => toggleMember(m.menteeId)}
                    className="h-4 w-4" />
                  {m.fullName}
                </label>
              ))}
              {mentees.length === 0 && <p className="px-1.5 py-1 text-sm text-accent-ink">Hələ təsdiqlənmiş mentiniz yoxdur.</p>}
            </div>
          </fieldset>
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
          <label htmlFor="task-deadline" className={labelClass}>{repeat ? 'İlk son tarix' : 'Son tarix'}</label>
          <input id="task-deadline" type="datetime-local" required value={deadline} min={isoToLocalInput(new Date().toISOString())}
            onChange={(e) => setDeadline(e.target.value)} className={inputClass} />
          <p className={`${hintClass} mt-1.5`}>Yerli vaxtınızla.</p>
        </div>

        <div className="space-y-2">
          <label className="flex cursor-pointer items-center gap-2 text-sm font-medium">
            <input type="checkbox" checked={repeat} onChange={(e) => setRepeat(e.target.checked)} className="h-4 w-4" />
            Hər həftə təkrarla
          </label>
          {repeat && (
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1 pl-6 text-sm">
              <label htmlFor="task-weeks" className="whitespace-nowrap text-muted">Neçə həftə:</label>
              <select id="task-weeks" value={weeks} onChange={(e) => setWeeks(Number(e.target.value))}
                className="rounded-lg border border-line-strong bg-surface px-2 py-1.5 text-sm">
                {WEEK_OPTIONS.map((w) => (
                  <option key={w} value={w}>{w}</option>
                ))}
              </select>
              <span className="whitespace-nowrap text-muted">ayrıca tapşırıq yaranır</span>
            </div>
          )}
        </div>

        <button type="submit" disabled={submitting} className={`w-full ${primaryButtonClass}`}>
          {files.busy ? 'Fayllar yüklənir...' : submitting ? 'Yaradılır...' : repeat ? `${weeks} tapşırıq yarat` : 'Tapşırığı yarat'}
        </button>
      </form>
    </section>
  );
}
