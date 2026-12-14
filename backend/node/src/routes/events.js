import express from 'express';
import { subscribe } from '../events.js';
import { accountRepo } from '../models/index.js';

export function eventsRouter() {
  const router = express.Router();

  router.get('/events/stream', async (req, res) => {
    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache');
    res.setHeader('Connection', 'keep-alive');
    res.setHeader('X-Accel-Buffering', 'no');
    if (typeof res.flushHeaders === 'function') res.flushHeaders();

    const send = (channel) => (event) => {
      res.write(`event: ${event.type}\ndata: ${JSON.stringify({ ...event, channel })}\n\n`);
    };

    const channels = ['public'];
    let role = '';
    if (req.accountId) {
      channels.push(`user:${req.accountId}`);
      const row = await accountRepo.findRole(req.accountId).catch(() => null);
      role = row?.role ? String(row.role) : '';
      if (role === 'admin' || role === 'owner') channels.push('admin');
    }

    const unsubscribes = channels.map((channel) => subscribe(channel, send(channel)));
    res.write(`event: ready\ndata: ${JSON.stringify({ role: role || 'guest', at: new Date().toISOString() })}\n\n`);

    const heartbeat = setInterval(() => res.write(': ping\n\n'), 25000);
    req.on('close', () => {
      clearInterval(heartbeat);
      unsubscribes.forEach((unsubscribe) => unsubscribe());
      res.end();
    });
  });

  return router;
}
