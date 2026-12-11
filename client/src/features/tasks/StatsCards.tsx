import { AlertTriangle, Clock, Inbox, type LucideIcon } from 'lucide-react';
import type { TaskItem, User } from '../../types';
import { panelClass } from '../../components/ui';
import { URGENT_HOURS, effectiveStatus, isDueSoon, isTaskOverdue, type FocusSection } from './taskMeta';

// Sayın nişanı: boş, dolu və seçilmiş halda
const TONE = {
  danger: { badge: 'bg-danger-soft text-danger-ink', pressed: 'bg-danger-soft text-danger-ink', solid: 'bg-danger text-white' },
  accent: { badge: 'bg-accent-soft text-accent-ink', pressed: 'bg-accent-soft text-accent-ink', solid: 'bg-accent text-on-accent' },
};

/** İrəliləyiş zolağı və altında üç süzgəc düyməsi: gecikən, 48 saat, yoxlama */
export function StatsCards({ tasks, user, now, archivedCount = 0, section, onSection }: {
  tasks: TaskItem[];
  user: User;
  now: number;
  archivedCount?: number;
  section: FocusSection | null;
  onSection: (s: FocusSection | null) => void;
}) {
  // Arxivdəkilər hamısı tamamlanmış işdir: irəliləyişə daxildir
  const total = tasks.length + archivedCount;
  const done = tasks.filter((t) => effectiveStatus(t, user) === 'done').length + archivedCount;
  const percent = total > 0 ? Math.round((done / total) * 100) : 0;

  // Mentor: yoxlamanı gözləyən təhvillər; menti: öz yoxlamadakı işləri
  const review =
    user.role === 'mentor'
      ? tasks.reduce((n, t) => n + (t.assignees ?? []).filter((a) => a.status === 'submitted').length, 0)
      : tasks.filter((t) => t.type !== 'personal' && effectiveStatus(t, user) === 'submitted').length;

  const filters: { key: FocusSection; n: number; Icon: LucideIcon; label: string; long: string; title: string; tone: keyof typeof TONE }[] = [
    { key: 'overdue', n: tasks.filter((t) => isTaskOverdue(t, user, now)).length, Icon: AlertTriangle, label: 'Gecikən', long: 'Gecikən', title: 'Son tarixi keçmiş tapşırıqlar', tone: 'danger' },
    { key: 'soon', n: tasks.filter((t) => isDueSoon(t, user, now)).length, Icon: Clock, label: `${URGENT_HOURS} saat`, long: `${URGENT_HOURS} saat qalıb`, title: `Son tarixi ${URGENT_HOURS} saat ərzində olanlar`, tone: 'accent' },
    { key: 'review', n: review, Icon: Inbox, label: user.role === 'mentor' ? 'Yoxlama' : 'Yoxlamada', long: user.role === 'mentor' ? 'Yoxlama gözləyir' : 'Yoxlamada', title: user.role === 'mentor' ? 'Yoxlamanızı gözləyən təhvillər' : 'Mentorun yoxlamasındakı işləriniz', tone: 'accent' },
  ];

  return (
    <div className="space-y-3">
      <section aria-label="Ümumi irəliləyiş" className={`px-4 sm:px-5 py-4 ${panelClass}`}>
        {/* Dar ekranda sayğac bütöv şəkildə ikinci sətrə keçir, sözlər ortadan bölünmür */}
        <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5 text-sm">
          <span className="font-medium whitespace-nowrap">Ümumi irəliləyiş</span>
          <span className="nums text-muted whitespace-nowrap">
            <b className="text-ink font-semibold">{done}</b> / {total} tamamlanıb · {percent}%
          </span>
        </div>
        <div className="mt-2 h-2 rounded-full bg-surface-2 overflow-hidden" role="progressbar"
          aria-valuenow={percent} aria-valuemin={0} aria-valuemax={100} aria-label="Ümumi irəliləyiş">
          <div className="h-full rounded-full bg-primary transition-[width] duration-500 ease-out" style={{ width: `${percent}%` }} />
        </div>
      </section>

      {/* Seqmentli zolaq: basanda yalnız həmin bölmə qalır, yenidən basanda hamısı qayıdır. Sıfır olanlar sönükdür */}
      <div role="group" aria-label="Bölməyə görə süzgəc" className="grid grid-cols-3 gap-1 p-1 rounded-xl border border-line bg-surface">
        {filters.map(({ key, n, Icon, label, long, title, tone }) => {
          const pressed = section === key;
          const empty = n === 0 && !pressed;
          return (
            <button key={key} type="button" disabled={empty} aria-pressed={pressed} aria-label={`${title}: ${n}`}
              onClick={() => onSection(pressed ? null : key)}
              className={`min-w-0 inline-flex items-center justify-center gap-1.5 sm:gap-2 rounded-lg px-1.5 sm:px-3 py-2 pointer-coarse:py-3 text-sm font-medium whitespace-nowrap transition-colors ${
                empty ? 'text-muted cursor-default' : pressed ? TONE[tone].pressed : 'text-ink hover:bg-surface-2 cursor-pointer'
              }`}>
              <Icon className="hidden sm:block w-4 h-4 shrink-0 opacity-80" aria-hidden />
              {/* Telefonda qısa ad, geniş ekranda tam */}
              <span className="sm:hidden">{label}</span>
              <span className="hidden sm:inline">{long}</span>
              <span className={`nums min-w-5 h-5 px-1.5 rounded-full text-xs font-semibold inline-flex items-center justify-center ${
                empty ? 'bg-surface-2 text-muted' : pressed ? TONE[tone].solid : TONE[tone].badge
              }`}>
                {n}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
