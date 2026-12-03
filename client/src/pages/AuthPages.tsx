import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import api, { getErrorMessage } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { AuthCard } from '../components/AuthCard';
import { errorBoxClass, inputClass, labelClass, primaryButtonClass } from '../components/ui';
import { PATHS } from '../routes/paths';
import type { AuthResponse, Role } from '../types';

const SUBTITLE = 'Mentor-menti tapşırıqları, deadlinelar və irəliləyiş izləmə';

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
    <AuthCard title="Platformaya daxil ol" subtitle={SUBTITLE}>
      {sessionExpired && !error && (
        <div className="mb-4 p-3 rounded-lg bg-amber-500/15 border border-amber-500/40 text-amber-200 text-sm">
          Sessiyanın vaxtı bitib, yenidən daxil olun.
        </div>
      )}
      {error && <div className={errorBoxClass}>{error}</div>}

      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label htmlFor="email" className={labelClass}>E-poçt</label>
          <input id="email" type="email" required autoComplete="email" value={email}
            onChange={(e) => setEmail(e.target.value)} placeholder="ad@example.com" className={inputClass} />
        </div>
        <div>
          <label htmlFor="password" className={labelClass}>Şifrə</label>
          <input id="password" type="password" required autoComplete="current-password" value={password}
            onChange={(e) => setPassword(e.target.value)} placeholder="••••••••" className={inputClass} />
        </div>
        <button type="submit" disabled={loading} className={primaryButtonClass}>
          {loading ? 'Gözləyin...' : 'Daxil ol'}
        </button>
      </form>

      <p className="mt-5 text-center text-xs text-slate-400">
        Hesabın yoxdur?{' '}
        <Link to={PATHS.register} className="text-emerald-400 hover:underline">Qeydiyyatdan keç</Link>
      </p>
      <p className="mt-2 text-center text-xs text-slate-500">
        Şifrəni unutmusan? Proqram koordinatoruna müraciət et.
      </p>
    </AuthCard>
  );
}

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
    <AuthCard title="Hesab yarat" subtitle={SUBTITLE}>
      {error && <div className={errorBoxClass}>{error}</div>}

      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <span className={labelClass}>Rol</span>
          <div className="grid grid-cols-2 gap-2" role="radiogroup" aria-label="Rol">
            {(['mentee', 'mentor'] as const).map((r) => (
              <button
                key={r}
                type="button"
                role="radio"
                aria-checked={role === r}
                onClick={() => setRole(r)}
                className={`py-2 rounded-lg text-sm border transition ${
                  role === r
                    ? 'bg-emerald-500/15 border-emerald-500/50 text-emerald-300'
                    : 'bg-slate-800 border-slate-700 text-slate-300 hover:border-slate-600'
                }`}
              >
                {r === 'mentee' ? 'Menti' : 'Mentor'}
              </button>
            ))}
          </div>
        </div>

        <div>
          <label htmlFor="fullName" className={labelClass}>Ad Soyad</label>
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
            onChange={(e) => setPassword(e.target.value)} placeholder="Ən azı 8 simvol" className={inputClass} />
        </div>
        <div>
          <label htmlFor="code" className={labelClass}>
            {role === 'mentee' ? 'Mentorun qrup kodu' : 'Mentor dəvət kodu'}
          </label>
          <input id="code" type="text" required maxLength={40} autoComplete="off" spellCheck={false} value={code}
            onChange={(e) => setCode(e.target.value.toUpperCase())}
            placeholder={role === 'mentee' ? 'Məs: ELC-7KQ2-X9PA' : 'Məs: MNT-4HZ8-QW2N'}
            className={`${inputClass} uppercase tracking-wide`} />
          <p className="text-xs text-slate-500 mt-1">
            {role === 'mentee'
              ? 'Kodu mentorunuzdan alın. Qeydiyyatdan sonra mentorunuz qoşulmanızı təsdiqləyəcək.'
              : 'Proqram koordinatorunun sizə şəxsən verdiyi birdəfəlik kod.'}
          </p>
        </div>

        <button type="submit" disabled={loading} className={primaryButtonClass}>
          {loading ? 'Gözləyin...' : 'Qeydiyyatdan keç'}
        </button>
      </form>

      <p className="mt-5 text-center text-xs text-slate-400">
        Artıq hesabın var?{' '}
        <Link to={PATHS.login} className="text-emerald-400 hover:underline">Daxil ol</Link>
      </p>
    </AuthCard>
  );
}
