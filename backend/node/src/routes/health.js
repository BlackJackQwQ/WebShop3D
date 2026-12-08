import express from 'express';
import { route, sendJson } from '../http.js';
import { health } from '../db.js';

export function healthRouter() {
  const router = express.Router();

  router.get(['/', '/health'], route(async (_req, res) => {
    const database = await health();
    // `php` is kept for compatibility with the old health payload; nothing
    // in the frontend reads it. `node` is the real runtime value.
    sendJson(res, {
      ok: database.connected,
      php: 'not applicable (node)',
      node: process.version,
      database,
    });
  }));

  return router;
}
