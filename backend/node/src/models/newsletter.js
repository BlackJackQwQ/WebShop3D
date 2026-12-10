import { execute, pool } from '../db.js';

// The original PHP handler created this table on first use; keep that behaviour.
export function ensureTable() {
  return pool.query(`
    CREATE TABLE IF NOT EXISTS newsletter_subscribers (
      id INT UNSIGNED NOT NULL AUTO_INCREMENT,
      email VARCHAR(120) NOT NULL,
      created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
      PRIMARY KEY (id),
      UNIQUE KEY uniq_newsletter_email (email)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  `);
}

export function subscribe(email) {
  return execute('INSERT IGNORE INTO newsletter_subscribers (email) VALUES (?)', [email]);
}
