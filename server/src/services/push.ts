import mongoose from 'mongoose';
import webpush from 'web-push';
import { env } from '../config/env';
import PushSubscription from '../models/PushSubscription';
import type { NotificationType } from '../models/Notification';

type Id = mongoose.Types.ObjectId | string;
export interface PushMessage {
  title: string;
  body: string;
  url: string;
}
type Target = { endpoint: string; keys: { p256dh: string; auth: string } };

const cfg = env.vapid;
if (cfg) webpush.setVapidDetails(cfg.subject, cfg.publicKey, cfg.privateKey);

/** Brauzerlərin push xidmətləri. Server yalnız bunlara sorğu göndərir (SSRF qorunması). */
const PUSH_HOSTS = ['fcm.googleapis.com', 'updates.push.services.mozilla.com', 'push.apple.com', 'notify.windows.com'];
export const isPushEndpoint = (endpoint: string): boolean => {
  try {
    const u = new URL(endpoint);
    return u.protocol === 'https:' && !u.port && PUSH_HOSTS.some((h) => u.hostname === h || u.hostname.endsWith(`.${h}`));
  } catch {
    return false;
  }
};

/** Testlərdə send saxta versiya ilə əvəz olunur */
export const pusher = {
  enabled: cfg !== null,
  publicKey: cfg?.publicKey ?? null,
  async send(target: Target, msg: PushMessage): Promise<void> {
    await webpush.sendNotification(target, JSON.stringify(msg), { TTL: 24 * 3600 });
  },
};

/**
 * Push başlığı: nə baş verdiyini deyir. Tətbiq adı başlıqda olmur, çünki iOS özü "from ƏlaçıHub" əlavə edir,
 * digər sistemlər də tətbiqin adını/ikonunu ayrıca göstərir.
 */
export const PUSH_TITLES: Record<NotificationType, string> = {
  task_assigned: 'Yeni tapşırıq',
  deadline_changed: 'Son tarix dəyişdi',
  deadline_soon: 'Son tarix yaxınlaşır',
  task_submitted: 'Yeni təhvil',
  task_approved: 'Tapşırıq təsdiqləndi',
  changes_requested: 'Düzəliş istənilir',
  join_request: 'Yeni qoşulma sorğusu',
  join_approved: 'Qrupa qəbul olundunuz',
  mentee_left: 'Menti qrupdan çıxdı',
  join_rejected: 'Sorğu qəbul edilmədi',
  removed_from_group: 'Qrupdan çıxarıldınız',
  comment: 'Yeni şərh',
  password_reset: 'Şifrə sıfırlama kodu',
  submission_featured: 'İşiniz nümunə seçildi',
};

/** Bildirişin açacağı səhifə (client-dəki NotificationBell ilə eyni qayda) */
export const pushUrl = (type: NotificationType, taskId: Id | null): string => {
  if (type === 'join_request' || type === 'mentee_left') return '/qrupum';
  return taskId ? `/?tapsiriq=${String(taskId)}` : '/';
};

/** İstifadəçilərin bütün cihazlarına göndərir; ölmüş abunəlikləri (404/410) silir. Xəta əsas əməliyyatı pozmur. */
export const pushToUsers = async (userIds: Id[], msg: PushMessage): Promise<void> => {
  if (!pusher.enabled || userIds.length === 0) return;
  const subs = await PushSubscription.find({ userId: { $in: userIds } });
  await Promise.all(
    subs.map(async (s) => {
      try {
        await pusher.send({ endpoint: s.endpoint, keys: s.keys }, msg);
      } catch (err) {
        const code = (err as { statusCode?: number }).statusCode;
        if (code === 404 || code === 410) await s.deleteOne();
        else console.error('[push] göndərilmədi:', code ?? err);
      }
    })
  );
};
