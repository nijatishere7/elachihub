import { useCallback, useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { Bell, CheckCheck } from 'lucide-react';
import api from '../../services/api';
import { PATHS } from '../../routes/paths';
import { formatRelative } from '../../utils/datetime';
import { useNow } from '../tasks/useTaskData';
import type { AppNotification, NotificationList, NotificationType } from '../../types';

const POLL_MS = 60_000;

const DOT: Record<NotificationType, string> = {
  task_assigned: 'bg-sky-400',
  deadline_changed: 'bg-sky-400',
  deadline_soon: 'bg-rose-400',
  task_submitted: 'bg-violet-400',
  task_approved: 'bg-emerald-400',
  changes_requested: 'bg-amber-400',
  join_request: 'bg-amber-400',
  join_approved: 'bg-emerald-400',
};

/** Bildirişin aparacağı səhifə */
const targetOf = (n: AppNotification): string => {
  if (n.type === 'join_request') return PATHS.group;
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
    <div ref={rootRef} className="relative">
      <button
        type="button"
        onClick={toggle}
        aria-haspopup="true"
        aria-expanded={open}
        aria-label={data.unreadCount > 0 ? `Bildirişlər, ${data.unreadCount} oxunmamış` : 'Bildirişlər'}
        className="relative p-2 rounded-lg text-slate-300 hover:text-white hover:bg-slate-800 transition"
      >
        <Bell className="w-4.5 h-4.5" />
        {data.unreadCount > 0 && (
          <span className="absolute -top-0.5 -right-0.5 min-w-4.5 h-4.5 px-1 rounded-full bg-rose-500 text-white text-[10px] font-bold inline-flex items-center justify-center">
            {badge}
          </span>
        )}
      </button>

      {open && (
        <div
          role="dialog"
          aria-label="Bildirişlər"
          className="absolute right-0 mt-2 w-[min(22rem,calc(100vw-2rem))] bg-slate-900 border border-slate-700 rounded-xl shadow-2xl shadow-black/40 overflow-hidden z-30"
        >
          <div className="flex items-center justify-between px-3.5 py-2.5 border-b border-slate-800">
            <span className="text-sm font-semibold">Bildirişlər</span>
            {data.unreadCount > 0 && (
              <button
                type="button"
                onClick={readAll}
                className="inline-flex items-center gap-1 text-xs text-emerald-300 hover:text-emerald-200"
              >
                <CheckCheck className="w-3.5 h-3.5" /> Hamısını oxunmuş et
              </button>
            )}
          </div>

          {data.items.length === 0 ? (
            <p className="px-4 py-8 text-center text-sm text-slate-400">Hələ bildiriş yoxdur</p>
          ) : (
            <ul className="max-h-96 overflow-y-auto divide-y divide-slate-800">
              {data.items.map((n) => (
                <li key={n.id}>
                  <button
                    type="button"
                    onClick={() => openItem(n)}
                    className={`w-full text-left px-3.5 py-2.5 flex gap-2.5 hover:bg-slate-800/70 transition ${
                      n.read ? 'opacity-60' : ''
                    }`}
                  >
                    <span className={`mt-1.5 w-2 h-2 shrink-0 rounded-full ${n.read ? 'bg-slate-600' : DOT[n.type]}`} />
                    <span className="min-w-0">
                      <span className="block text-xs text-slate-200 break-words">{n.text}</span>
                      <span className="block text-[11px] text-slate-500 mt-0.5">{formatRelative(n.createdAt, now)}</span>
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}
