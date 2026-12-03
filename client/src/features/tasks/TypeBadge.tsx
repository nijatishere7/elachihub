import { Lock, User as UserIcon, Users } from 'lucide-react';
import type { TaskType } from '../../types';

const BADGES: Record<TaskType, { label: string; className: string; Icon: typeof Lock }> = {
  group: { label: 'Qrup', className: 'bg-sky-500/15 text-sky-300 border-sky-500/30', Icon: Users },
  private: { label: 'Fərdi', className: 'bg-amber-500/15 text-amber-300 border-amber-500/30', Icon: Lock },
  personal: { label: 'Şəxsi', className: 'bg-purple-500/15 text-purple-300 border-purple-500/30', Icon: UserIcon },
};

export function TypeBadge({ type }: { type: TaskType }) {
  const { label, className, Icon } = BADGES[type];
  return (
    <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs border ${className}`}>
      <Icon className="w-3 h-3" /> {label}
    </span>
  );
}
