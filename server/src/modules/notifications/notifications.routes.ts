import { Router } from 'express';
import { requireAuth } from '../../middleware/auth.js';
import { NotFoundError } from '../../shared/errors.js';
import { sendSuccess } from '../../shared/response.js';
import {
  listUserNotifications,
  markAllNotificationsRead,
  markNotificationRead,
} from './notifications.service.js';

export const notificationsRouter = Router();

notificationsRouter.get('/', requireAuth, (req, res) => {
  const items = listUserNotifications(req.auth!.userId);
  const unreadCount = items.filter((n) => !n.isRead).length;
  return sendSuccess(res, { items, unreadCount });
});

notificationsRouter.post('/read-all', requireAuth, (req, res) => {
  const count = markAllNotificationsRead(req.auth!.userId);
  return sendSuccess(res, { markedRead: count });
});

notificationsRouter.post('/:id/read', requireAuth, (req, res) => {
  const updated = markNotificationRead(req.auth!.userId, String(req.params.id));
  if (!updated) {
    throw new NotFoundError('Notification not found');
  }
  return sendSuccess(res, updated);
});
