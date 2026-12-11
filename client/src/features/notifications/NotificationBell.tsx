import { useCallback, useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import {
  Bell,
  CalendarClock,
  CheckCheck,
  CheckCircle2,
  ClipboardList,
  Clock,
  KeyRound,
  MessageSquare,
  RotateCcw,
  Send,
  UserCheck,
  UserMinus,
  UserPlus,
  UserX,
  type LucideIcon,
} from 'lucide-react';
import api from '../../services/api';
import { PATHS } from '../../routes/paths';
import { formatRelative } from '../../utils/datetime';
import { useNow } from '../tasks/useTaskData';
import type { AppNotification, NotificationList, NotificationType } from '../../types';

const POLL_MS = 60_000;

// Yaşıl = məlumat, kəhrəba = diqqət tələb edir, boz = qrupdan ayrılma/rədd
const GREEN = 'bg-primary-soft text-primary-ink';
const AMBER = 'bg-accent-soft text-accent-ink';
const GREY = 'bg-surface-2 text-muted';

const ICON: Record<NotificationType, { Icon: LucideIcon; tone: string }> = {
  task_assigned: { Icon: ClipboardList, tone: GREEN },
  deadline_changed: { Icon: CalendarClock, tone: GREEN },
  deadline_soon: { Icon: Clock, tone: AMBER },
  task_submitted: { Icon: Send, tone: AMBER },
  task_approved: { Icon: CheckCircle2, tone: GREEN },
  changes_requested: { Icon: RotateCcw, tone: AMBER },
  join_request: { Icon: UserPlus, tone: AMBER },
  join_approved: { Icon: UserCheck, tone: GREEN },
  mentee_left: { Icon: UserMinus, tone: GREY },
  join_rejected: { Icon: UserX, tone: GREY },
  removed_from_group: { Icon: UserMinus, tone: GREY },
  comment: { Icon: MessageSquare, tone: GREEN },
  password_reset: { Icon: KeyRound, tone: AMBER },
};
/**
 * Tanınmayan növ üçün: köhnə brauzer keşindəki versiya serverin yeni növünü bilmir,
 * və ya bazada artıq silinmiş növlü köhnə bildiriş qalıb (məs. "submission_featured"). Panel çökməsin.
 */
const FALLBACK_ICON = { Icon: Bell, tone: GREY };

/** Bildirişin aparacağı səhifə */
const targetOf = (n: AppNotification): string => {
  if (n.type === 'join_request' || n.type === 'mentee_left') return PATHS.group;
  if (n.taskId) return `${PATHS.home}?tapsiriq=${n.taskId}`;
  return PATHS.home;
};

export function NotificationBell() {
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const now = useNow();
  const [data, setData] = useState<NotificationList>({ unreadCount: 0, items: [] });
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);

  const load = useCallback(() => {
    api
      .get<NotificationList>('/notifications')
      .then(({ data }) => setData(data))
      .catch(() => {
        /* bildiriş siyahısı vacib deyil, növbəti cəhddə yenidən yoxlanılır */
      });
  }, []);

  // Səhifə dəyişəndə, hər dəqiqədən bir və pəncərəyə qayıdanda yenilə
  useEffect(() => {
    load();
  }, [load, pathname]);

  useEffect(() => {
    const timer = setInterval(() => {
      if (document.visibilityState === 'visible') load();
    }, POLL_MS);
    window.addEventListener('focus', load);
    return () => {
      clearInterval(timer);
      window.removeEventListener('focus', load);
    };
  }, [load]);

  // Kənara klik və ya Escape ilə bağlanır
  useEffect(() => {
    if (!open) return;
    const onPointer = (e: PointerEvent) => {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('pointerdown', onPointer);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('pointerdown', onPointer);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  const toggle = () => {
    if (!open) load();
    setOpen((v) => !v);
  };

  const openItem = (n: AppNotification) => {
    setOpen(false);
    if (!n.read) {
      setData((d) => ({
        unreadCount: Math.max(0, d.unreadCount - 1),
        items: d.items.map((i) => (i.id === n.id ? { ...i, read: true } : i)),
      }));
      api.post(`/notifications/${n.id}/read`).catch(() => {});
    }
    navigate(targetOf(n));
  };

  const readAll = () => {
    setData((d) => ({ unreadCount: 0, items: d.items.map((i) => ({ ...i, read: true })) }));
    api.post('/notifications/read-all').catch(() => load());
  };

  const badge = data.unreadCount > 9 ? '9+' : String(data.unreadCount);

  return (
    // Telefonda panel zəngə yox, yapışqan başlığa bağlanır (zəng sağ kənardan uzaqdır, panel ekrandan çıxırdı)
    <div ref={rootRef} className="sm:relative">
      <button
        type="button"
        onClick={toggle}
        aria-haspopup="true"
        aria-expanded={open}
        aria-label={data.unreadCount > 0 ? `Bildirişlər, ${data.unreadCount} oxunmamış` : 'Bildirişlər'}
        className="relative p-2 pointer-coarse:p-3 rounded-lg text-muted hover:text-ink hover:bg-surface-2 transition-colors"
      >
        <Bell className="w-5 h-5" />
        {data.unreadCount > 0 && (
          <span className="nums absolute top-0.5 right-0.5 min-w-4.5 h-4.5 px-1 rounded-full bg-accent text-on-accent text-xs leading-none font-bold inline-flex items-center justify-center ring-2 ring-surface">
            {badge}
          </span>
        )}
      </button>

      {open && (
        <div
          role="dialog"
          aria-label="Bildirişlər"
          // Telefonda panelin ətrafı tündləşir ki, arxadakı səhifə ilə qarışmasın (kənara toxunuş paneli bağlayır)
          className="absolute top-full inset-x-4 mt-2 sm:inset-x-auto sm:right-0 sm:w-96 bg-surface border border-line rounded-xl shadow-[0_16px_40px_-12px_rgb(0_0_0/0.3)] max-sm:shadow-[0_0_0_100vmax_rgb(0_0_0/0.45)] overflow-hidden z-30"
        >
          <div className="flex items-center justify-between px-4 py-3 border-b border-line">
            <h2 className="text-sm font-semibold">Bildirişlər</h2>
            {data.unreadCount > 0 && (
              <button
                type="button"
                onClick={readAll}
                className="inline-flex items-center gap-1 rounded text-sm font-medium text-primary-ink hover:underline underline-offset-2"
              >
                <CheckCheck className="w-4 h-4" aria-hidden /> Hamısını oxunmuş et
              </button>
            )}
          </div>

          {data.items.length === 0 ? (
            <p className="px-4 py-8 text-center text-sm text-muted">Hələ bildiriş yoxdur</p>
          ) : (
            <ul className="max-h-[min(28rem,calc(100dvh-11rem))] overflow-y-auto overscroll-contain divide-y divide-line">
              {data.items.map((n) => {
                const { Icon, tone } = ICON[n.type] ?? FALLBACK_ICON;
                return (
                  <li key={n.id}>
                    <button
                      type="button"
                      onClick={() => openItem(n)}
                      className={`w-full text-left px-4 py-3 flex gap-3 hover:bg-surface-2 focus-visible:-outline-offset-2 transition-colors ${
                        n.read ? '' : 'bg-primary-soft/40'
                      }`}
                    >
                      <span className={`relative w-8 h-8 shrink-0 rounded-full inline-flex items-center justify-center ${tone}`} aria-hidden>
                        <Icon className="w-4 h-4" />
                        {/* Oxunmamış: ikonun küncündə nöqtə */}
                        {!n.read && <span className="absolute -top-0.5 -right-0.5 w-2.5 h-2.5 rounded-full bg-accent ring-2 ring-surface" />}
                      </span>
                      <span className="min-w-0">
                        <span className={`block text-sm break-words ${n.read ? 'text-muted' : 'text-ink font-medium'}`}>
                          {!n.read && <span className="sr-only">Oxunmamış: </span>}
                          {n.text}
                        </span>
                        <span className="block text-xs text-muted mt-0.5">{formatRelative(n.createdAt, now)}</span>
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}
