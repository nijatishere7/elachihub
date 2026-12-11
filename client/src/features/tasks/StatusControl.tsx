import { useState } from 'react';
import { CheckCircle2, Circle, CircleDot, Hourglass, RotateCcw, type LucideIcon } from 'lucide-react';
import type { TaskStatus, TaskType } from '../../types';
import { STATUS_CLASS, statusLabel } from './taskMeta';

const ICON: Record<TaskStatus, LucideIcon> = {
  todo: Circle,
  in_progress: CircleDot,
  submitted: Hourglass,
  changes_requested: RotateCcw,
  done: CheckCircle2,
};

/** Seçilmiş seqmentdə ikonun rəngi: icra və bitmiş yaşıl, görüləcək neytral */
const ACTIVE_ICON: Partial<Record<TaskStatus, string>> = {
  todo: 'text-muted',
  in_progress: 'text-primary-ink',
  done: 'text-primary-ink',
};

/** Status keçidi: tapşırıq filtrləri kimi seqmentli düymələr. Basılan anda PATCH /status göndərilir */
export function StatusToggle({ options, value, type, onChange }: {
  options: TaskStatus[];
  value: TaskStatus;
  type: TaskType;
  onChange: (next: TaskStatus) => Promise<unknown>;
}) {
  const [busy, setBusy] = useState(false);

  const pick = async (next: TaskStatus) => {
    if (next === value || busy) return;
    setBusy(true);
    try {
      await onChange(next);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div role="group" aria-label="Status" aria-busy={busy}
      className={`inline-flex p-0.5 rounded-lg bg-surface-2 border border-line transition-opacity ${busy ? 'opacity-60' : ''}`}>
      {options.map((s) => {
        const Icon = ICON[s];
        const on = s === value;
        return (
          <button key={s} type="button" aria-pressed={on} disabled={busy} onClick={() => pick(s)}
            // Görünən qutu ~34px, 13px yazı; toxunma sahəsi ::after ilə yuxarı-aşağı 6px böyüyür (qutu böyümür)
            className={`relative inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs pointer-coarse:text-[13px] pointer-coarse:leading-5 pointer-coarse:after:absolute pointer-coarse:after:inset-x-0 pointer-coarse:after:-inset-y-1.5 font-medium whitespace-nowrap transition-colors ${
              on ? 'bg-raised text-ink shadow-[0_1px_3px_rgb(0_0_0/0.12)]' : 'text-muted hover:text-ink cursor-pointer'
            }`}>
            <Icon className={`w-3.5 h-3.5 shrink-0 ${on ? ACTIVE_ICON[s] ?? '' : ''}`} aria-hidden />
            {statusLabel(s, type)}
          </button>
        );
      })}
    </div>
  );
}

/** Dəyişdirilə bilməyən status: ikonlu nişan */
export function StatusBadge({ status, type }: { status: TaskStatus; type: TaskType }) {
  const Icon = ICON[status];
  return (
    <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border text-xs font-medium whitespace-nowrap ${STATUS_CLASS[status]}`}>
      <Icon className="w-3.5 h-3.5 shrink-0" aria-hidden />
      {statusLabel(status, type)}
    </span>
  );
}
