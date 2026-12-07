import api from './api';

/** Brauzer push-u dəstəkləyir və service worker qeydiyyatdadır (yalnız production build-də olur) */
export const pushSupported = () => 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;

/** iPhone/iPad: push yalnız "Əsas ekrana əlavə et" ilə quraşdırılmış tətbiqdə işləyir (iOS 16.4+) */
export const isIosBrowser = () => {
  const ios = /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const standalone =
    window.matchMedia('(display-mode: standalone)').matches || (navigator as Navigator & { standalone?: boolean }).standalone === true;
  return ios && !standalone;
};

export const getPushConfig = () => api.get<{ enabled: boolean; publicKey: string | null }>('/push/config').then((r) => r.data);

const registration = () => navigator.serviceWorker.getRegistration();

export const currentSubscription = async () => (await registration())?.pushManager.getSubscription() ?? null;

/** VAPID açarı base64url mətndən baytlara */
const keyBytes = (base64url: string) => {
  const b64 = (base64url + '='.repeat((4 - (base64url.length % 4)) % 4)).replace(/-/g, '+').replace(/_/g, '/');
  return Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
};

/** İcazə istəyir (istifadəçi düyməsinə basanda çağırılmalıdır), cihazı yazır, serverə göndərir */
export const enablePush = async (publicKey: string): Promise<'granted' | 'denied' | 'default'> => {
  const permission = await Notification.requestPermission();
  if (permission !== 'granted') return permission;
  const reg = await registration();
  if (!reg) throw new Error('Service worker tapılmadı');
  const sub =
    (await reg.pushManager.getSubscription()) ??
    (await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: keyBytes(publicKey) }));
  await api.post('/push/subscriptions', sub.toJSON());
  return 'granted';
};

export const disablePush = async (): Promise<void> => {
  const sub = await currentSubscription();
  if (!sub) return;
  await api.delete('/push/subscriptions', { data: { endpoint: sub.endpoint } }).catch(() => {});
  await sub.unsubscribe();
};

/** Çıxışda: bu cihaz artıq heç bir hesabın bildirişini almasın. Server ölü abunəliyi növbəti göndərişdə silir. */
export const dropPushOnSignOut = () => {
  if (!pushSupported()) return;
  currentSubscription()
    .then((sub) => sub?.unsubscribe())
    .catch(() => {});
};
