import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import api, { getErrorMessage } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { AuthCard } from '../components/AuthCard';
import { errorBoxClass, hintClass, inputClass, labelClass, linkClass, noticeBoxClass, primaryButtonClass } from '../components/ui';
import { PATHS } from '../routes/paths';
import type { AuthResponse, Role } from '../types';

const SUBTITLE = 'Əlaçı Təqaüd Proqramının mentor–menti platforması';

export function LoginPage() {
  const { signIn, sessionExpired } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const { data } = await api.post<AuthResponse>('/auth/login', { email, password });
      signIn(data.token, data.user); // GuestOnly qoruyucusu istifadəçini avtomatik yönləndirir
    } catch (err) {
      setError(getErrorMessage(err));
      setLoading(false);
    }
  };

  return (
    <AuthCard title="Daxil olun" subtitle={SUBTITLE}>
      {sessionExpired && !error && <div className={noticeBoxClass}>Sessiyanın vaxtı bitib, yenidən daxil olun.</div>}
      {error && <div className={errorBoxClass} role="alert">{error}</div>}

      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label htmlFor="email" className={labelClass}>E-poçt</label>
          <input id="email" type="email" required autoComplete="email" value={email}
            onChange={(e) => setEmail(e.target.value)} placeholder="ad@example.com" className={inputClass} />
        </div>
        <div>
          <label htmlFor="password" className={labelClass}>Şifrə</label>
          <input id="password" type="password" required autoComplete="current-password" value={password}
            onChange={(e) => setPassword(e.target.value)} className={inputClass} />
        </div>
        <button type="submit" disabled={loading} className={`w-full ${primaryButtonClass}`}>
          {loading ? 'Gözləyin...' : 'Daxil ol'}
        </button>
      </form>

      <p className="mt-6 text-center text-sm text-muted">
        Hesabınız yoxdur? <Link to={PATHS.register} className={linkClass}>Qeydiyyatdan keçin</Link>
      </p>
      <p className="mt-2 text-center text-sm text-muted">
        <Link to={PATHS.resetPassword} className={linkClass}>Şifrənizi unutmusunuz?</Link>
        <span aria-hidden className="mx-2">·</span>
        <Link to={PATHS.privacy} className={linkClass}>Məxfilik</Link>
        <span aria-hidden className="mx-2">·</span>
        <Link to={PATHS.guide} className={linkClass}>Bələdçi</Link>
      </p>
    </AuthCard>
  );
}

/** Mentorun verdiyi birdəfəlik kodla yeni şifrə qoymaq (e-poçt göndərilmir) */
export function ResetPasswordPage() {
  const { signIn } = useAuth();
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const { data } = await api.post<AuthResponse>('/auth/reset-password', { email, code, newPassword });
      signIn(data.token, data.user);
    } catch (err) {
      setError(getErrorMessage(err));
      setLoading(false);
    }
  };

  return (
    <AuthCard title="Şifrəni bərpa edin" subtitle="Mentorunuzdan şifrə sıfırlama kodu alın və yeni şifrə təyin edin">
      {error && <div className={errorBoxClass} role="alert">{error}</div>}

      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label htmlFor="reset-email" className={labelClass}>E-poçt</label>
          <input id="reset-email" type="email" required autoComplete="username" value={email}
            onChange={(e) => setEmail(e.target.value)} placeholder="ad@example.com" className={inputClass} />
        </div>
        <div>
          <label htmlFor="reset-code" className={labelClass}>Sıfırlama kodu</label>
          <input id="reset-code" type="text" required maxLength={40} autoComplete="one-time-code" spellCheck={false}
            value={code} onChange={(e) => setCode(e.target.value.toUpperCase())} placeholder="RST-XXXX-XXXX"
            autoCapitalize="characters" className={`${inputClass} font-mono tracking-wide`} />
          <p className={`${hintClass} mt-1.5`}>Kod 1 saat ərzində və yalnız bir dəfə işləyir.</p>
        </div>
        <div>
          <label htmlFor="reset-password" className={labelClass}>Yeni şifrə</label>
          <input id="reset-password" type="password" required minLength={8} maxLength={128} autoComplete="new-password"
            value={newPassword} onChange={(e) => setNewPassword(e.target.value)} className={inputClass} />
          <p className={`${hintClass} mt-1.5`}>Ən azı 8 simvol. Digər cihazlardakı sessiyalar bağlanacaq.</p>
        </div>
        <button type="submit" disabled={loading} className={`w-full ${primaryButtonClass}`}>
          {loading ? 'Gözləyin...' : 'Şifrəni yenilə və daxil ol'}
        </button>
      </form>

      <p className="mt-6 text-center text-sm text-muted">
        Mentorsunuz? Proqram koordinatoruna müraciət edin.
      </p>
      <p className="mt-2 text-center text-sm text-muted">
        <Link to={PATHS.login} className={linkClass}>Girişə qayıt</Link>
      </p>
    </AuthCard>
  );
}

const ROLES: { value: Role; label: string }[] = [
  { value: 'mentee', label: 'Menti' },
  { value: 'mentor', label: 'Mentor' },
];

export function RegisterPage() {
  const { signIn } = useAuth();
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState<Role>('mentee');
  const [code, setCode] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const { data } = await api.post<AuthResponse>('/auth/register', { fullName, email, password, role, code });
      signIn(data.token, data.user);
    } catch (err) {
      setError(getErrorMessage(err));
      setLoading(false);
    }
  };

  return (
    <AuthCard title="Hesab yaradın" subtitle={SUBTITLE}>
      {error && <div className={errorBoxClass} role="alert">{error}</div>}

      <form onSubmit={handleSubmit} className="space-y-4">
        <fieldset>
          <legend className={labelClass}>Rolunuz</legend>
          <div className="grid grid-cols-2 gap-1 p-1 rounded-lg bg-surface-2 border border-line">
            {ROLES.map((r) => (
              <label key={r.value}
                className="relative flex items-center justify-center py-2 rounded-md text-sm font-medium cursor-pointer text-muted transition-colors has-[:checked]:bg-raised has-[:checked]:text-primary-ink has-[:checked]:shadow-[0_1px_3px_rgb(0_0_0/0.12)] has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-primary-ink">
                <input type="radio" name="role" value={r.value} checked={role === r.value}
                  onChange={() => setRole(r.value)} className="sr-only" />
                {r.label}
              </label>
            ))}
          </div>
        </fieldset>

        <div>
          <label htmlFor="fullName" className={labelClass}>Ad və soyad</label>
          <input id="fullName" type="text" required minLength={3} maxLength={80} autoComplete="name" value={fullName}
            onChange={(e) => setFullName(e.target.value)} placeholder="Məs: Aysel Məmmədova" className={inputClass} />
        </div>
        <div>
          <label htmlFor="email" className={labelClass}>E-poçt</label>
          <input id="email" type="email" required autoComplete="email" value={email}
            onChange={(e) => setEmail(e.target.value)} placeholder="ad@example.com" className={inputClass} />
        </div>
        <div>
          <label htmlFor="password" className={labelClass}>Şifrə</label>
          <input id="password" type="password" required minLength={8} autoComplete="new-password" value={password}
            onChange={(e) => setPassword(e.target.value)} aria-describedby="password-hint" className={inputClass} />
          <p id="password-hint" className={`${hintClass} mt-1.5`}>Ən azı 8 simvol.</p>
        </div>
        <div>
          <label htmlFor="code" className={labelClass}>
            {role === 'mentee' ? 'Mentorun qrup kodu' : 'Mentor dəvət kodu'}
          </label>
          <input id="code" type="text" required maxLength={40} autoComplete="off" spellCheck={false} value={code}
            onChange={(e) => setCode(e.target.value.toUpperCase())} aria-describedby="code-hint"
            placeholder={role === 'mentee' ? 'ELC-7KQ2-X9PA' : 'MNT-4HZ8-QW2N'}
            autoCapitalize="characters" className={`${inputClass} font-mono tracking-wide`} />
          <p id="code-hint" className={`${hintClass} mt-1.5`}>
            {role === 'mentee'
              ? 'Kodu mentorunuzdan alın. Qeydiyyatdan sonra mentorunuz qoşulmanızı təsdiqləyəcək.'
              : 'Proqram koordinatorunun sizə şəxsən verdiyi birdəfəlik kod.'}
          </p>
        </div>

        <button type="submit" disabled={loading} className={`w-full ${primaryButtonClass}`}>
          {loading ? 'Gözləyin...' : 'Qeydiyyatdan keç'}
        </button>
      </form>

      <p className="mt-6 text-center text-sm text-muted">
        Artıq hesabınız var? <Link to={PATHS.login} className={linkClass}>Daxil olun</Link>
      </p>
      <p className="mt-2 text-center text-sm text-muted">
        Məlumatlarınızın necə saxlandığını görmək üçün: <Link to={PATHS.privacy} className={linkClass}>məxfilik bildirişi</Link>.
      </p>
    </AuthCard>
  );
}
