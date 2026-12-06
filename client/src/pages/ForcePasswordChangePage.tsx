import { useAuth, useCurrentUser } from '../context/AuthContext';
import { AuthCard } from '../components/AuthCard';
import { ChangePasswordForm } from '../components/ChangePasswordForm';

/** Koordinator şifrəni bərpa etdikdən sonra ilk girişdə məcburi şifrə dəyişmə */
export function ForcePasswordChangePage() {
  const user = useCurrentUser();
  const { signOut } = useAuth();

  return (
    <AuthCard
      title="Yeni şifrə təyin edin"
      subtitle={`${user.fullName}, müvəqqəti şifrə ilə daxil oldunuz. Davam etmək üçün özünüzə yeni şifrə seçin.`}
    >
      <ChangePasswordForm currentLabel="Müvəqqəti şifrə" />
      <button type="button" onClick={signOut}
        className="mt-5 w-full rounded py-1 text-center text-sm text-muted hover:text-danger-ink transition-colors">
        Çıxış
      </button>
    </AuthCard>
  );
}
