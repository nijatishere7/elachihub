import { isAxiosError } from 'axios';
import api from './api';

/** Bir səhifə açılışında ən çox bu qədər hesabat: təkrarlanan xəta serveri doldurmasın */
const MAX_REPORTS = 5;
let sent = 0;

/** Gözlənilməz brauzer xətasını server loguna göndərir. Yalnız xəta mətni və səhifə ünvanı gedir, istifadəçi məlumatı yox */
export const reportError = (error: unknown) => {
  if (sent >= MAX_REPORTS) return;
  // Şəbəkə/API xətaları artıq istifadəçiyə göstərilir və server tərəfdə loglanır
  if (isAxiosError(error)) return;
  sent++;
  const err = error instanceof Error ? error : new Error(String(error));
  api
    .post('/client-errors', {
      message: `${err.name}: ${err.message}`.slice(0, 500),
      stack: err.stack?.slice(0, 4000),
      url: window.location.pathname.slice(0, 300),
    })
    .catch(() => {});
};

/** Tutulmamış xətaları dinləyir (main.tsx-də bir dəfə çağırılır) */
export const listenForErrors = () => {
  window.addEventListener('error', (e) => reportError(e.error ?? e.message));
  window.addEventListener('unhandledrejection', (e) => reportError(e.reason));
};
