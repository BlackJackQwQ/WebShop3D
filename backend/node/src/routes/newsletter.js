import express from 'express';
import { newsletterRepo } from '../models/index.js';
import { route, sendJson, fail, body, field, byteLength, isValidEmail } from '../http.js';

export function newsletterRouter() {
  const router = express.Router();

  router.post('/newsletter', route(async (req, res) => {
    const data = await body(req);
    const email = field(data, 'email').toLowerCase();

    if (email === '' || byteLength(email) > 120 || !isValidEmail(email)) {
      fail('Enter a valid email address.', 422, { email: 'Enter a valid email address.' });
    }

    // The PHP handler created the table on first use; keep that behaviour.
    await newsletterRepo.ensureTable();

    const result = await newsletterRepo.subscribe(email);
    sendJson(res, { ok: true, already_subscribed: Number(result.affectedRows ?? 0) === 0 });
  }));

  return router;
}
