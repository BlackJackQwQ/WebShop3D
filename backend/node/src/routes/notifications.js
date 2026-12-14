import express from 'express';
import { notificationRepo } from '../models/index.js';
import { route, sendJson, fail, body, toInt } from '../http.js';

export function notificationsRouter() {
  const router = express.Router();

  router.get('/notifications/unread-count', route(async (req, res) => {
    if (!req.accountId) fail('Not authenticated.', 401);
    const unread = await notificationRepo.unreadCount(req.accountId);
    sendJson(res, { unread });
  }));

  router.get('/notifications', route(async (req, res) => {
    if (!req.accountId) fail('Not authenticated.', 401);
    const limit = Math.min(100, Math.max(1, toInt(req.query.limit ?? 50)));
    const offset = Math.max(0, toInt(req.query.offset ?? 0));
    const [rows, unread] = await Promise.all([
      notificationRepo.listForAccount(req.accountId, limit, offset),
      notificationRepo.unreadCount(req.accountId),
    ]);
    sendJson(res, { items: rows.map(notificationRepo.mapNotification), unread });
  }));

  router.post('/notifications/read-all', route(async (req, res) => {
    if (!req.accountId) fail('Not authenticated.', 401);
    await body(req).catch(() => ({}));
    await notificationRepo.markAllRead(req.accountId);
    sendJson(res, { updated: true, unread: 0 });
  }));

  router.post('/notifications/:id/read', route(async (req, res) => {
    if (!req.accountId) fail('Not authenticated.', 401);
    const id = toInt(req.params.id);
    if (id < 1) fail('Invalid notification id.', 400);
    await body(req).catch(() => ({}));
    const result = await notificationRepo.markRead(id, req.accountId);
    if (!result.affectedRows) fail('Notification not found.', 404);
    const unread = await notificationRepo.unreadCount(req.accountId);
    sendJson(res, { updated: true, unread });
  }));

  return router;
}
