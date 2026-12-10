import express from 'express';
import { newsletterRepo } from '../models/index.js';
import { route, sendJson, fail, body, field, byteLength, isValidEmail } from '../http.js';
import { config } from '../config.js';
import { createRateLimiter, clientIp } from '../rate-limit.js';

const newsletterLimiter = createRateLimiter({
  windowMs: config.rateLimit.newsletter.windowMs,
  max: config.rateLimit.newsletter.max,
  enabled: config.rateLimit.enabled,
  message: 'Too many newsletter sign-ups. Please try again later.',
});

export function newsletterRouter() {
  const router = express.Router();

  router.post('/newsletter', route(async (req, res) => {
    const data = await body(req);
    const ipKey = `newsletter-ip:${clientIp(req)}`;
    newsletterLimiter.check(ipKey, res);
    newsletterLimiter.hit(ipKey);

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
