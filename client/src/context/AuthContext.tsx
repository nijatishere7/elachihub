import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import api, { DRAFT_PREFIX, TOKEN_KEY, UNAUTHORIZED_EVENT } from '../services/api';
import { dropPushOnSignOut } from '../services/push';
import type { User } from '../types';

interface AuthContextValue {
  user: User | null;
  /** Səhifə açılarkən saxlanmış token yoxlanılır */
  loading: boolean;
  /** Sessiya istifadə zamanı bitibsə giriş səhifəsində bildiriş göstərmək üçün */
  sessionExpired: boolean;
  /** Açılışda server əlçatmaz idi (internet yoxdur): token saxlanıb, giriş səhifəsi göstərilmir */
  offline: boolean;
  signIn: (token: string, user: User) => void;
  signOut: () => void;
  setUser: (user: User) => void;
  refresh: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUserState] = useState<User | null>(null);
  const [loading, setLoading] = useState(() => !!localStorage.getItem(TOKEN_KEY));
  const [sessionExpired, setSessionExpired] = useState(false);
  const [offline, setOffline] = useState(false);

  useEffect(() => {
    if (!localStorage.getItem(TOKEN_KEY)) return;
    api
      .get<User>('/auth/me')
      .then(({ data }) => setUserState(data))
      // 401-də token api.ts interceptor-u tərəfindən silinir; şəbəkə xətasında saxlanılır ki, yeniləmə kifayət etsin
      .catch((err) => setOffline(!err?.response))
      .finally(() => setLoading(false));
  }, []);

  // Token vaxtı bitəndə və ya etibarsız olanda (api.ts interceptor-u xəbər verir)
  useEffect(() => {
    const onUnauthorized = () => {
      setUserState((prev) => {
        if (prev) setSessionExpired(true);
        return null;
      });
    };
    window.addEventListener(UNAUTHORIZED_EVENT, onUnauthorized);
    return () => window.removeEventListener(UNAUTHORIZED_EVENT, onUnauthorized);
  }, []);

  const signIn = useCallback((token: string, u: User) => {
    localStorage.setItem(TOKEN_KEY, token);
    setSessionExpired(false);
    setUserState(u);
  }, []);

  const signOut = useCallback(() => {
    dropPushOnSignOut();
    localStorage.removeItem(TOKEN_KEY);
    // Paylaşılan cihazda növbəti istifadəçi qaralamaları görməsin
    Object.keys(localStorage).filter((k) => k.startsWith(DRAFT_PREFIX)).forEach((k) => localStorage.removeItem(k));
    setSessionExpired(false);
    setUserState(null);
  }, []);

  const refresh = useCallback(async () => {
    const { data } = await api.get<User>('/auth/me');
    setUserState(data);
  }, []);

  const value = useMemo(
    () => ({ user, loading, sessionExpired, offline, signIn, signOut, setUser: setUserState, refresh }),
    [user, loading, sessionExpired, offline, signIn, signOut, refresh]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

// eslint-disable-next-line react-refresh/only-export-components
export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth AuthProvider daxilində istifadə olunmalıdır');
  return ctx;
}

/** Yalnız giriş etmiş istifadəçi olan səhifələrdə (qoruyucu route-ların daxilində) */
// eslint-disable-next-line react-refresh/only-export-components
export function useCurrentUser(): User {
  const { user } = useAuth();
  if (!user) throw new Error('İstifadəçi tapılmadı');
  return user;
}
