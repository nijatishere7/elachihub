import axios from 'axios';

export const TOKEN_KEY = 'elachihub_token';
/** Təhvil qeydi qaralamaları: elachihub_draft_<userId>_<taskId> */
export const DRAFT_PREFIX = 'elachihub_draft_';
/** Sessiya bitdikdə (401) App bu hadisəni dinləyib istifadəçini çıxışa yönləndirir */
export const UNAUTHORIZED_EVENT = 'elachihub:unauthorized';

const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || 'http://localhost:5000/api',
  timeout: 15000,
});

api.interceptors.request.use((config) => {
  const token = localStorage.getItem(TOKEN_KEY);
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

api.interceptors.response.use(
  (res) => {
    // Server köhnələn tokeni yeniləyir (server/src/middleware/auth.ts)
    const renewed = res.headers['x-renewed-token'];
    if (typeof renewed === 'string' && localStorage.getItem(TOKEN_KEY)) localStorage.setItem(TOKEN_KEY, renewed);
    return res;
  },
  (error) => {
    const isAuthCall = /\/auth\/(login|register)$/.test(error?.config?.url ?? '');
    if (error?.response?.status === 401 && !isAuthCall) {
      localStorage.removeItem(TOKEN_KEY);
      window.dispatchEvent(new Event(UNAUTHORIZED_EVENT));
    }
    return Promise.reject(error);
  }
);

/** Serverin qaytardığı xəta mesajını istifadəçiyə göstərmək üçün çıxarır */
export const getErrorMessage = (err: unknown, fallback = 'Xəta baş verdi'): string => {
  if (axios.isAxiosError(err)) {
    if (!err.response) return 'Serverə qoşulmaq mümkün olmadı. İnternet bağlantısını yoxlayın.';
    const msg = (err.response.data as { message?: unknown } | undefined)?.message;
    if (typeof msg === 'string' && msg) return msg;
  }
  return fallback;
};

export default api;
