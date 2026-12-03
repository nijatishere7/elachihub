import { useState } from 'react';
import { ChevronDown, History } from 'lucide-react';
import { formatDeadline } from '../../utils/datetime';
import type { HistoryEntry } from '../../types';
import { HISTORY_LABEL } from './taskMeta';
import { LinkifiedText } from './LinkifiedText';

const DOT: Record<HistoryEntry['action'], string> = {
  submitted: 'bg-violet-400',
  withdrawn: 'bg-slate-500',
  approved: 'bg-emerald-400',
  changes_requested: 'bg-amber-400',
};

/** Təhvil və yoxlama tarixçəsi (açılıb-bağlanan) */
export function ProgressHistory({ history }: { history: HistoryEntry[] }) {
  const [open, setOpen] = useState(false);
  if (history.length === 0) return null;

  return (
    <div>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        className="inline-flex items-center gap-1 text-[11px] text-slate-400 hover:text-slate-200 transition"
      >
        <History className="w-3 h-3" />
        Tarixçə ({history.length})
        <ChevronDown className={`w-3 h-3 transition ${open ? 'rotate-180' : ''}`} />
      </button>
      {open && (
        <ol className="mt-2 space-y-1.5 border-l border-slate-700 ml-1.5 pl-3">
          {[...history].reverse().map((h, i) => (
            <li key={`${h.at}-${i}`} className="relative text-xs">
              <span className={`absolute -left-[17px] top-1.5 w-2 h-2 rounded-full ${DOT[h.action]}`} />
              <span className="text-slate-200">{HISTORY_LABEL[h.action]}</span>
              <span className="text-slate-500"> · {formatDeadline(h.at)}</span>
              {h.note && (
                <p className="text-slate-400 whitespace-pre-wrap break-words">
                  <LinkifiedText text={h.note} />
                </p>
              )}
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}
