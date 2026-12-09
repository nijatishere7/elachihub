import { useState } from 'react';
import { ChevronDown, MessageSquare, Send } from 'lucide-react';
import api from '../../services/api';
import { formatDeadline } from '../../utils/datetime';
import { inputClass, smallPrimaryButtonClass } from '../../components/ui';
import type { Comment } from '../../types';
import { LinkifiedText } from './LinkifiedText';
import type { RunAction } from './taskMeta';

interface Props {
  taskId: string;
  /** Mentor yazanda hansı mentinin icrasına yazdığı; menti üçün lazım deyil */
  menteeId?: string;
  menteeName: string;
  viewer: 'mentor' | 'mentee';
  comments: Comment[];
  /** Bu istifadəçinin şərhləri sonuncu dəfə gördüyü vaxt (serverdən) */
  seenAt?: string | null;
  run: RunAction;
}

/** Tapşırıq üzrə mentor–menti yazışması (açılıb-bağlanan) */
export function CommentThread({ taskId, menteeId, menteeName, viewer, comments, seenAt, run }: Props) {
  const [open, setOpen] = useState(false);
  // Açanda sayğac dərhal sıfırlanır; server cavabını gözləmirik
  const [seenLocal, setSeenLocal] = useState<string | null>(null);
  const [text, setText] = useState('');
  const [sending, setSending] = useState(false);
  const id = `comment-${taskId}-${menteeId ?? 'me'}`;

  const author = (c: Comment) =>
    c.fromMentee ? (viewer === 'mentee' ? 'Siz' : menteeName) : viewer === 'mentor' ? 'Siz' : 'Mentor';

  // Yeni şərh: qarşı tərəfin, sonuncu baxışdan sonra yazdığı
  const seenMs = Math.max(seenAt ? Date.parse(seenAt) : 0, seenLocal ? Date.parse(seenLocal) : 0);
  const fromOther = (c: Comment) => c.fromMentee !== (viewer === 'mentee');
  const unread = comments.filter((c) => fromOther(c) && Date.parse(c.at) > seenMs).length;

  const toggle = () => {
    // Açanda (və açıq ikən yeni şərh gəlibsə, bağlayanda) oxundu sayılır
    if (unread > 0) {
      setSeenLocal(comments[comments.length - 1].at);
      api.post(`/tasks/${taskId}/comments/seen`, { menteeId }).catch(() => {});
    }
    setOpen((v) => !v);
  };

  const send = async () => {
    if (!text.trim()) return;
    setSending(true);
    try {
      await run(() => api.post(`/tasks/${taskId}/comments`, { text, menteeId }), null, 'Şərh göndərilmədi');
      setText('');
    } catch {
      /* xəta mesajı artıq göstərilib */
    } finally {
      setSending(false);
    }
  };

  return (
    // Açıq olanda öz sətrini tutur ki, yazı sahəsi kartın enində olsun
    <div className={open ? 'w-full' : undefined}>
      <button type="button" onClick={toggle} aria-expanded={open} aria-controls={id}
        className={`relative inline-flex items-center gap-1.5 rounded text-sm transition-colors ${
          unread > 0 && !open ? 'pr-5 text-ink font-medium' : 'text-muted hover:text-ink'
        }`}>
        <MessageSquare className="w-4 h-4" aria-hidden />
        Şərhlər <span className="nums">({comments.length})</span>
        {unread > 0 && !open && (
          <span className="nums absolute -top-2 -right-1.5 min-w-[18px] h-[18px] px-1 rounded-full bg-accent text-on-accent text-[11px] font-semibold leading-[18px] text-center ring-2 ring-surface">
            {unread > 9 ? '9+' : unread}
            <span className="sr-only"> yeni şərh</span>
          </span>
        )}
        <ChevronDown className={`w-4 h-4 transition-transform ${open ? 'rotate-180' : ''}`} aria-hidden />
      </button>
      {open && (
        <div id={id} className="mt-2 space-y-2">
          {comments.length > 0 && (
            <ul className="space-y-2">
              {comments.map((c, i) => (
                <li key={`${c.at}-${i}`} className="text-sm rounded-lg bg-surface-2 px-3 py-2">
                  <span className="font-medium">{author(c)}</span>
                  <span className="text-muted"> · <time dateTime={c.at}>{formatDeadline(c.at)}</time></span>
                  <p className="whitespace-pre-wrap break-words"><LinkifiedText text={c.text} /></p>
                </li>
              ))}
            </ul>
          )}
          <form
            className="flex items-end gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              send();
            }}
          >
            <label htmlFor={`${id}-input`} className="sr-only">Şərh yazın</label>
            <textarea id={`${id}-input`} rows={1} maxLength={1000} value={text} onChange={(e) => setText(e.target.value)}
              placeholder={viewer === 'mentee' ? 'Şərhinizi yazın' : `Şərhinizi qeyd edin`} className={inputClass} />
            <button type="submit" disabled={sending || !text.trim()} className={`shrink-0 ${smallPrimaryButtonClass}`} aria-label="Şərhi göndər">
              <Send className="w-3.5 h-3.5" aria-hidden />
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
