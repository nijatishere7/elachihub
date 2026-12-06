import React, { useState } from 'react';
import api, { getErrorMessage } from '../services/api';
import { useAuth } from '../context/AuthContext';
import type { AuthResponse } from '../types';
import { errorBoxClass, inputClass, labelClass, primaryButtonClass } from './ui';

/**
 * Şifrə dəyişmə formu. Uğurlu olduqda server yeni token qaytarır
 * (köhnə sessiyalar, o cümlədən digər cihazlardakılar, bağlanır).
 */
export function ChangePasswordForm({ currentLabel = 'Hazırkı şifrə', onDone }: { currentLabel?: string; onDone?: () => void }) {
  const { signIn } = useAuth();
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (newPassword !== confirm) {
      setError('Yeni şifrələr eyni deyil');
      return;
    }
    setLoading(true);
    try {
      const { data } = await api.post<AuthResponse>('/auth/change-password', { currentPassword, newPassword });
      signIn(data.token, data.user);
      setCurrentPassword('');
      setNewPassword('');
      setConfirm('');
      onDone?.();
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      {error && <div className={errorBoxClass}>{error}</div>}
      <div>
        <label htmlFor="cur-pass" className={labelClass}>{currentLabel}</label>
        <input id="cur-pass" type="password" required autoComplete="current-password" value={currentPassword}
          onChange={(e) => setCurrentPassword(e.target.value)} className={inputClass} />
      </div>
      <div>
        <label htmlFor="new-pass" className={labelClass}>Yeni şifrə</label>
        <input id="new-pass" type="password" required minLength={8} autoComplete="new-password" value={newPassword}
          onChange={(e) => setNewPassword(e.target.value)} placeholder="Ən azı 8 simvol" className={inputClass} />
      </div>
      <div>
        <label htmlFor="confirm-pass" className={labelClass}>Yeni şifrə (təkrar)</label>
        <input id="confirm-pass" type="password" required minLength={8} autoComplete="new-password" value={confirm}
          onChange={(e) => setConfirm(e.target.value)} className={inputClass} />
      </div>
      <button type="submit" disabled={loading} className={`w-full ${primaryButtonClass}`}>
        {loading ? 'Gözləyin...' : 'Şifrəni dəyiş'}
      </button>
    </form>
  );
}
