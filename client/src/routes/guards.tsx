import { useEffect } from 'react';
import { Navigate, Outlet, useLocation, useOutletContext } from 'react-router-dom';
import { WifiOff } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import type { Role, User } from '../types';
import { PATHS } from './paths';
import { primaryButtonClass } from '../components/ui';

const FullScreenLoader = () => (
  <div className="min-h-dvh bg-ground text-muted flex items-center justify-center text-sm" role="status">
    Yüklənir...
  </div>
);

/** PWA internetsiz açılanda: giriş səhifəsi əvəzinə; internet qayıdanda özü yenilənir */
function OfflineScreen() {
  useEffect(() => {
    const reload = () => window.location.reload();
    window.addEventListener('online', reload);
    return () => window.removeEventListener('online', reload);
  }, []);
  return (
    <div className="min-h-dvh bg-ground safe-x flex items-center justify-center">
      <div className="max-w-sm text-center space-y-3">
        <WifiOff aria-hidden className="mx-auto size-8 text-muted" />
        <h1 className="text-lg font-semibold text-ink">İnternet bağlantısı yoxdur</h1>
        <p className="text-sm text-muted">Tapşırıqlarınızı görmək üçün internetə qoşulun. Bağlantı bərpa olunanda səhifə özü yenilənəcək.</p>
        <button type="button" onClick={() => window.location.reload()} className={primaryButtonClass}>
          Yenidən cəhd et
        </button>
      </div>
    </div>
  );
}

const needsMentorApproval = (u: User) => u.role === 'mentee' && u.mentorLinkStatus !== 'approved';

/** Platformanın əsas hissəsi: giriş etmiş, şifrəsi qaydasında, (menti üçün) təsdiqlənmiş istifadəçi */
export function RequireAuth() {
  const { user, loading, offline } = useAuth();
  const location = useLocation();

  if (loading) return <FullScreenLoader />;
  if (!user && offline) return <OfflineScreen />;
  if (!user) return <Navigate to={PATHS.login} replace state={{ from: location.pathname + location.search }} />;
  if (user.mustChangePassword) return <Navigate to={PATHS.forcePassword} replace />;
  if (needsMentorApproval(user)) return <Navigate to={PATHS.waiting} replace />;
  return <Outlet />;
}

export function RequireRole({ role }: { role: Role }) {
  const { user } = useAuth();
  // Layout-un Outlet kontekstini (məs. refreshPendingCount) daxili səhifələrə ötürürük
  const parentContext = useOutletContext();
  return user?.role === role ? <Outlet context={parentContext} /> : <Navigate to={PATHS.home} replace />;
}

/** Giriş/qeydiyyat səhifələri: artıq daxil olubsa, gəldiyi səhifəyə qaytar */
export function GuestOnly() {
  const { user, loading } = useAuth();
  const location = useLocation();
  if (loading) return <FullScreenLoader />;
  if (user) {
    const from = (location.state as { from?: string } | null)?.from;
    return <Navigate to={from && from !== PATHS.login ? from : PATHS.home} replace />;
  }
  return <Outlet />;
}

/** Müvəqqəti şifrə ilə daxil olan istifadəçi üçün məcburi şifrə dəyişmə səhifəsi */
export function RequirePasswordChange() {
  const { user, loading } = useAuth();
  if (loading) return <FullScreenLoader />;
  if (!user) return <Navigate to={PATHS.login} replace />;
  if (!user.mustChangePassword) return <Navigate to={PATHS.home} replace />;
  return <Outlet />;
}

/** Mentorun təsdiqini gözləyən (və ya mentoru olmayan) menti üçün */
export function RequirePendingMentee() {
  const { user, loading } = useAuth();
  if (loading) return <FullScreenLoader />;
  if (!user) return <Navigate to={PATHS.login} replace />;
  if (user.mustChangePassword) return <Navigate to={PATHS.forcePassword} replace />;
  if (!needsMentorApproval(user)) return <Navigate to={PATHS.home} replace />;
  return <Outlet />;
}
