import type { NotificationEntity } from '../../shared/types.js';
import { db, newId } from '../../store/memoryStore.js';

export function createNotification(input: {
  userId: string;
  type: NotificationEntity['type'];
  title: string;
  message: string;
  link?: string | null;
}): NotificationEntity {
  const notification: NotificationEntity = {
    id: newId('notif'),
    userId: input.userId,
    type: input.type,
    title: input.title,
    message: input.message,
    link: input.link ?? null,
    isRead: false,
    createdAt: new Date().toISOString(),
  };
  db.state.notifications.set(notification.id, notification);
  return notification;
}

export function listUserNotifications(userId: string): NotificationEntity[] {
  return [...db.state.notifications.values()]
    .filter((n) => n.userId === userId)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export function markNotificationRead(userId: string, notificationId: string): NotificationEntity | null {
  const existing = db.state.notifications.get(notificationId);
  if (!existing || existing.userId !== userId) {
    return null;
  }
  const updated: NotificationEntity = { ...existing, isRead: true };
  db.state.notifications.set(notificationId, updated);
  return updated;
}

export function markAllNotificationsRead(userId: string): number {
  let count = 0;
  for (const [id, notif] of db.state.notifications.entries()) {
    if (notif.userId === userId && !notif.isRead) {
      db.state.notifications.set(id, { ...notif, isRead: true });
      count += 1;
    }
  }
  return count;
}
