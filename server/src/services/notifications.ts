import mongoose from 'mongoose';
import Notification, { type NotificationType } from '../models/Notification';

type Id = mongoose.Types.ObjectId | string;

/**
 * İstifadəçilərə bildiriş yaradır. Bildiriş göndərilməsi əsas əməliyyatı heç vaxt pozmamalıdır,
 * ona görə xəta yalnız loga yazılır.
 */
export const notify = async (
  userIds: Id[],
  type: NotificationType,
  text: string,
  taskId: Id | null = null
): Promise<void> => {
  if (userIds.length === 0) return;
  try {
    await Notification.insertMany(userIds.map((userId) => ({ userId, type, text: text.slice(0, 500), taskId })));
  } catch (err) {
    console.error('[notify] bildiriş yaradılmadı:', err);
  }
};

/** Bildiriş mətnlərində tapşırıq başlığını qısaldır */
export const quote = (title: string): string => `"${title.length > 80 ? `${title.slice(0, 77)}...` : title}"`;
