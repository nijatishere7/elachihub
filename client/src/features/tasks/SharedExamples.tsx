import { useState } from 'react';
import { ChevronDown, Lightbulb, RotateCw, Star } from 'lucide-react';
import api, { getErrorMessage } from '../../services/api';
import { formatDeadline } from '../../utils/datetime';
import type { SharedSubmission, TaskStatus } from '../../types';
import { AttachmentList } from '../attachments/AttachmentList';
import { LinkifiedText } from './LinkifiedText';

interface Props {
  taskId: string;
  /** Mentinin öz icra statusu: təhvil verməyibsə, yalnız mentorun seçdiyi nümunələri görür */
  ownStatus: TaskStatus;
}

/**
 * Qrup yoldaşlarının paylaşdığı və mentorun təsdiqlədiyi işlər. Açılanda yüklənir:
 * fayl linkləri qısa ömürlüdür, ona görə hər açılışda təzələnir.
 */
export function SharedExamples({ taskId, ownStatus }: Props) {
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState<SharedSubmission[] | null>(null);
  const [failed, setFailed] = useState<string | null>(null);

  const load = async () => {
    setFailed(null);
    setItems(null);
    try {
      setItems((await api.get<SharedSubmission[]>(`/tasks/${taskId}/shared`)).data);
    } catch (err) {
      setFailed(getErrorMessage(err, 'Nümunələr yüklənmədi'));
    }
  };

  const toggle = () => {
    if (!open) load();
    setOpen((v) => !v);
  };

  const submitted = ownStatus === 'submitted' || ownStatus === 'changes_requested' || ownStatus === 'done';

  return (
    <div className={open ? 'w-full' : undefined}>
      <button type="button" onClick={toggle} aria-expanded={open}
        className="inline-flex items-center gap-1.5 rounded text-sm text-muted hover:text-ink transition-colors">
        <Lightbulb className="w-4 h-4" aria-hidden />
        Qrup nümunələri{items && items.length > 0 && <span className="nums">({items.length})</span>}
        <ChevronDown className={`w-4 h-4 transition-transform ${open ? 'rotate-180' : ''}`} aria-hidden />
      </button>

      {open && (
        <div className="mt-2 space-y-3" aria-live="polite">
          {failed ? (
            <p className="flex flex-wrap items-center gap-2 text-sm text-danger-ink">
              {failed}
              <button type="button" onClick={load} className="inline-flex items-center gap-1 font-medium underline underline-offset-2">
                <RotateCw className="w-3.5 h-3.5" aria-hidden /> Yenidən cəhd et
              </button>
            </p>
          ) : items === null ? (
            <p className="text-sm text-muted">Yüklənir...</p>
          ) : items.length === 0 ? (
            <p className="text-sm text-muted max-w-[65ch]">
              {submitted
                ? 'Hələ qrupla paylaşılmış və təsdiqlənmiş iş yoxdur.'
                : 'Mentor nümunə seçəndə burada görünəcək. Öz işinizi təhvil verəndən sonra paylaşılmış bütün işləri görə bilərsiniz.'}
            </p>
          ) : (
            <ul className="space-y-3">
              {items.map((x) => (
                <li key={x.author.id} className="rounded-lg border border-line bg-surface-2 px-3.5 py-3 space-y-1.5 text-sm">
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                    <span className="font-medium">{x.author.fullName}</span>
                    {x.featured && (
                      <span className="inline-flex items-center gap-1 rounded-md border border-accent/40 bg-accent-soft px-1.5 py-0.5 text-xs font-medium text-accent-ink">
                        <Star className="w-3 h-3" aria-hidden /> Nümunə iş
                      </span>
                    )}
                    {x.submittedAt && (
                      <span className="text-muted">
                        · <time dateTime={x.submittedAt}>{formatDeadline(x.submittedAt)}</time>
                      </span>
                    )}
                  </div>
                  {x.submissionNote && (
                    <p className="whitespace-pre-wrap break-words">
                      <LinkifiedText text={x.submissionNote} />
                    </p>
                  )}
                  <AttachmentList attachments={x.attachments} label={`${x.author.fullName}: paylaşılan fayllar`} />
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}
