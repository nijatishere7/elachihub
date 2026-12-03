import axios from 'axios';

export const TOKEN_KEY = 'elachihub_token';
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
  (res) => res,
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
