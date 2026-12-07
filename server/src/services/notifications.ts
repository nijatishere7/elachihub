import mongoose from 'mongoose';
import Notification, { type NotificationType } from '../models/Notification';
import { PUSH_TITLES, pushToUsers, pushUrl } from './push';

/** Push üçün ayrıca başlıq/mətn: tətbiqdaxili mətn başlığı təkrarlayanda daha qısa mətn verilir */
export interface PushText {
  title?: string;
  body?: string;
}

type Id = mongoose.Types.ObjectId | string;

/**
 * İstifadəçilərə bildiriş yaradır. Bildiriş göndərilməsi əsas əməliyyatı heç vaxt pozmamalıdır,
 * ona görə xəta yalnız loga yazılır.
 */
export const notify = async (
  userIds: Id[],
  type: NotificationType,
  text: string,
  taskId: Id | null = null,
  push: PushText = {}
): Promise<void> => {
  if (userIds.length === 0) return;
  const body = text.slice(0, 500);
  try {
    await Notification.insertMany(userIds.map((userId) => ({ userId, type, text: body, taskId })));
  } catch (err) {
    console.error('[notify] bildiriş yaradılmadı:', err);
  }
  // Gözləmirik: push xidmətlərinin cavabı sorğunu yavaşlatmasın
  const message = {
    title: (push.title ?? PUSH_TITLES[type]).slice(0, 80),
    body: (push.body ?? text).slice(0, 500),
    url: pushUrl(type, taskId),
  };
  void pushToUsers(userIds, message).catch((err) =>
    console.error('[push] xəta:', err)
  );
};

/** Bildiriş mətnlərində tapşırıq başlığını qısaldır */
export const quote = (title: string): string => `"${title.length > 80 ? `${title.slice(0, 77)}...` : title}"`;
