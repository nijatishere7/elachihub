import { useCallback, useEffect, useState } from 'react';
import { NavLink, Outlet, useLocation, useNavigate, useOutletContext } from 'react-router-dom';
import { ClipboardList, LogOut, UserCircle, Users } from 'lucide-react';
import api from '../services/api';
import { useAuth, useCurrentUser } from '../context/AuthContext';
import { PATHS } from '../routes/paths';
import { NotificationBell } from '../features/notifications/NotificationBell';
import type { MentorMentees } from '../types';

interface LayoutContext {
  /** Mentor paneldə təsdiq/rədd etdikdən sonra menyudakı sayğacı yeniləmək üçün */
  refreshPendingCount: () => void;
}

// eslint-disable-next-line react-refresh/only-export-components
export const useLayoutContext = () => useOutletContext<LayoutContext>();

const navClass = ({ isActive }: { isActive: boolean }) =>
  `inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-sm transition ${
    isActive ? 'bg-slate-800 text-emerald-300' : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/60'
  }`;

export function AppLayout() {
  const user = useCurrentUser();
  const { signOut } = useAuth();
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const [pendingCount, setPendingCount] = useState(0);

  const loadPending = useCallback(() => {
    if (user.role !== 'mentor') return;
    api
      .get<MentorMentees>('/mentor/mentees')
      .then(({ data }) => setPendingCount(data.pending.length))
      .catch(() => {
        /* sayğac vacib deyil, səssiz keçirik */
      });
  }, [user.role]);

  // Səhifə dəyişdikcə gözləyən mentilərin sayını yenilə
  useEffect(() => {
    loadPending();
  }, [loadPending, pathname]);

  const handleLogout = () => {
    signOut();
    navigate(PATHS.login, { replace: true });
  };

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100">
      <header className="border-b border-slate-800 bg-slate-900/70 backdrop-blur sticky top-0 z-10">
        <div className="max-w-6xl mx-auto px-4 py-3 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-4">
            <NavLink to={PATHS.home} className="text-emerald-400 font-bold text-lg">
              ƏlaçıHub
            </NavLink>
            <nav className="flex items-center gap-1" aria-label="Əsas menyu">
              <NavLink to={PATHS.home} end className={navClass}>
                <ClipboardList className="w-4 h-4" /> Tapşırıqlar
              </NavLink>
              {user.role === 'mentor' && (
                <NavLink to={PATHS.group} className={navClass}>
                  <Users className="w-4 h-4" /> Qrupum
                  {pendingCount > 0 && (
                    <span
                      className="ml-0.5 min-w-5 h-5 px-1 rounded-full bg-amber-500 text-slate-950 text-xs font-bold inline-flex items-center justify-center"
                      title={`${pendingCount} menti təsdiq gözləyir`}
                    >
                      {pendingCount}
                    </span>
                  )}
                </NavLink>
              )}
              <NavLink to={PATHS.profile} className={navClass}>
                <UserCircle className="w-4 h-4" /> Profil
              </NavLink>
            </nav>
          </div>

          <div className="flex items-center gap-3">
            <NotificationBell />
            <div className="hidden sm:block text-right leading-tight">
              <div className="text-sm text-slate-200">{user.fullName}</div>
              <div className="text-xs text-slate-500">
                {user.role === 'mentor' ? 'Mentor' : user.mentorName ? `Mentor: ${user.mentorName}` : 'Menti'}
              </div>
            </div>
            <button
              type="button"
              onClick={handleLogout}
              className="inline-flex items-center gap-1.5 text-xs px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-rose-500/20 hover:text-rose-300 transition"
            >
              <LogOut className="w-3.5 h-3.5" /> Çıxış
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-6xl mx-auto px-4 py-6 space-y-6">
        <Outlet context={{ refreshPendingCount: loadPending } satisfies LayoutContext} />
      </main>
    </div>
  );
}
