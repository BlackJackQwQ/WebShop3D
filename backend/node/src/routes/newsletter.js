import express from 'express';
import { pool, execute } from '../db.js';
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
    await pool.query(`
      CREATE TABLE IF NOT EXISTS newsletter_subscribers (
        id INT UNSIGNED NOT NULL AUTO_INCREMENT,
        email VARCHAR(120) NOT NULL,
        created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
        PRIMARY KEY (id),
        UNIQUE KEY uniq_newsletter_email (email)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
    `);

    const result = await execute('INSERT IGNORE INTO newsletter_subscribers (email) VALUES (?)', [email]);
    sendJson(res, { ok: true, already_subscribed: Number(result.affectedRows ?? 0) === 0 });
  }));

  return router;
}
