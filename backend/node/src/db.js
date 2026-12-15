import mysql from 'mysql2/promise';
import { config } from './config.js';

// dateStrings keeps DATETIME columns as "2026-09-08 15:09:24", exactly as
// PHP/PDO returned them. The frontend relies on that format.
export const pool = mysql.createPool({
  host: config.db.host,
  port: config.db.port,
  database: config.db.name,
  user: config.db.user,
  password: config.db.pass,
  charset: 'utf8mb4',
  dateStrings: true,
  waitForConnections: true,
  connectionLimit: 8,
  queueLimit: 0,
});

export async function query(sql, params = []) {
  const [rows] = await pool.query(sql, params);
  return rows;
}

export async function queryOne(sql, params = []) {
  const rows = await query(sql, params);
  return rows[0] ?? null;
}

export async function execute(sql, params = []) {
  const [result] = await pool.execute(sql, params);
  return result;
}

/**
 * Run `fn(connection)` inside a single transaction and release the connection.
 *
 * Models receive the raw mysql2 connection so they can keep using the exact
 * same prepared statements as before. Rollback errors are swallowed so the
 * original failure is the one that reaches the error middleware.
 */
export async function withTransaction(fn) {
  const connection = await pool.getConnection();
  try {
    await connection.beginTransaction();
    const result = await fn(connection);
    await connection.commit();
    return result;
  } catch (error) {
    try {
      await connection.rollback();
    } catch {
      // Ignore rollback failures; the original error is what matters.
    }
    throw error;
  } finally {
    connection.release();
  }
}

async function columnExists(table, column) {
  const rows = await query(
    `SELECT 1 FROM information_schema.COLUMNS
      WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = ? AND COLUMN_NAME = ?
      LIMIT 1`,
    [table, column]
  );
  return rows.length > 0;
}

async function ensureColumn(table, column, definition) {
  if (await columnExists(table, column)) return;
  await pool.query(`ALTER TABLE \`${table}\` ADD COLUMN \`${column}\` ${definition}`);
}

/**
 * Extend the legacy orders/order_items tables in place.
 *
 * The original shop schema already had orders(order_id, account_id,
 * total_amount, status) and order_items(order_id, product_id, quantity,
 * price_at_purchase). We keep those columns for compatibility and add the
 * checkout fields the storefront needs.
 */
async function ensureOrderSchema() {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS orders (
      id INT UNSIGNED NOT NULL AUTO_INCREMENT,
      account_id INT UNSIGNED NULL,
      total_amount DECIMAL(10,2) NULL,
      status VARCHAR(50) NULL,
      created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
      subtotal_amount DECIMAL(10,2) NOT NULL DEFAULT 0,
      discount_amount DECIMAL(10,2) NOT NULL DEFAULT 0,
      shipping_amount DECIMAL(10,2) NOT NULL DEFAULT 0,
      payment_method VARCHAR(20) NOT NULL DEFAULT 'cod',
      payment_status VARCHAR(20) NOT NULL DEFAULT 'unpaid',
      currency CHAR(3) NOT NULL DEFAULT 'USD',
      full_name VARCHAR(100) NOT NULL DEFAULT '',
      email VARCHAR(100) NOT NULL DEFAULT '',
      phone VARCHAR(30) NOT NULL DEFAULT '',
      address_line1 VARCHAR(255) NOT NULL DEFAULT '',
      address_line2 VARCHAR(255) NULL,
      city VARCHAR(100) NOT NULL DEFAULT '',
      region VARCHAR(100) NULL,
      postal_code VARCHAR(20) NULL,
      country VARCHAR(100) NOT NULL DEFAULT '',
      notes VARCHAR(1000) NULL,
      updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
      PRIMARY KEY (id),
      KEY idx_orders_account (account_id),
      KEY idx_orders_status (status)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  `);

  await ensureColumn('orders', 'account_id', 'INT UNSIGNED NULL');
  await ensureColumn('orders', 'total_amount', 'DECIMAL(10,2) NULL');
  await ensureColumn('orders', 'status', 'VARCHAR(50) NULL');
  await ensureColumn('orders', 'created_at', 'TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP');
  await ensureColumn('orders', 'subtotal_amount', 'DECIMAL(10,2) NOT NULL DEFAULT 0');
  await ensureColumn('orders', 'discount_amount', 'DECIMAL(10,2) NOT NULL DEFAULT 0');
  await ensureColumn('orders', 'shipping_amount', 'DECIMAL(10,2) NOT NULL DEFAULT 0');
  // Voucher breakdown (additive; discount_amount stays auto + voucher total).
  await ensureColumn('orders', 'auto_discount_amount', 'DECIMAL(10,2) NOT NULL DEFAULT 0');
  await ensureColumn('orders', 'voucher_discount_amount', 'DECIMAL(10,2) NOT NULL DEFAULT 0');
  await ensureColumn('orders', 'shipping_discount_amount', 'DECIMAL(10,2) NOT NULL DEFAULT 0');
  await ensureColumn('orders', 'discount_voucher_id', 'INT UNSIGNED NULL');
  await ensureColumn('orders', 'shipping_voucher_id', 'INT UNSIGNED NULL');
  await ensureColumn('orders', 'discount_voucher_code', 'VARCHAR(32) NULL');
  await ensureColumn('orders', 'shipping_voucher_code', 'VARCHAR(32) NULL');
  await ensureColumn('orders', 'credits_earned', 'INT NOT NULL DEFAULT 0');
  await ensureColumn('orders', 'payment_method', "VARCHAR(20) NOT NULL DEFAULT 'cod'");
  await ensureColumn('orders', 'payment_status', "VARCHAR(20) NOT NULL DEFAULT 'unpaid'");
  await ensureColumn('orders', 'currency', "CHAR(3) NOT NULL DEFAULT 'USD'");
  await ensureColumn('orders', 'full_name', "VARCHAR(100) NOT NULL DEFAULT ''");
  await ensureColumn('orders', 'email', "VARCHAR(100) NOT NULL DEFAULT ''");
  await ensureColumn('orders', 'phone', "VARCHAR(30) NOT NULL DEFAULT ''");
  await ensureColumn('orders', 'address_line1', "VARCHAR(255) NOT NULL DEFAULT ''");
  await ensureColumn('orders', 'address_line2', 'VARCHAR(255) NULL');
  await ensureColumn('orders', 'city', "VARCHAR(100) NOT NULL DEFAULT ''");
  await ensureColumn('orders', 'region', 'VARCHAR(100) NULL');
  await ensureColumn('orders', 'postal_code', 'VARCHAR(20) NULL');
  await ensureColumn('orders', 'country', "VARCHAR(100) NOT NULL DEFAULT ''");
  await ensureColumn('orders', 'notes', 'VARCHAR(1000) NULL');
  await ensureColumn(
    'orders',
    'updated_at',
    'DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP'
  );

  await pool.query(`
    CREATE TABLE IF NOT EXISTS order_items (
      id INT UNSIGNED NOT NULL AUTO_INCREMENT,
      order_id INT UNSIGNED NULL,
      product_id INT UNSIGNED NULL,
      quantity INT NULL,
      price_at_purchase DECIMAL(10,2) NULL,
      product_name VARCHAR(100) NOT NULL DEFAULT '',
      product_image VARCHAR(255) NULL,
      line_total DECIMAL(10,2) NOT NULL DEFAULT 0,
      PRIMARY KEY (id),
      KEY idx_order_items_order (order_id),
      KEY idx_order_items_product (product_id)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  `);

  await ensureColumn('order_items', 'order_id', 'INT UNSIGNED NULL');
  await ensureColumn('order_items', 'product_id', 'INT UNSIGNED NULL');
  await ensureColumn('order_items', 'quantity', 'INT NULL');
  await ensureColumn('order_items', 'price_at_purchase', 'DECIMAL(10,2) NULL');
  await ensureColumn('order_items', 'product_name', "VARCHAR(100) NOT NULL DEFAULT ''");
  await ensureColumn('order_items', 'product_image', 'VARCHAR(255) NULL');
  await ensureColumn('order_items', 'line_total', 'DECIMAL(10,2) NOT NULL DEFAULT 0');
}

export async function ensureTables() {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS node_sessions (
      id CHAR(64) NOT NULL,
      account_id INT UNSIGNED NOT NULL,
      expires DATETIME NOT NULL,
      created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
      PRIMARY KEY (id),
      KEY idx_node_sessions_account (account_id),
      KEY idx_node_sessions_expires (expires)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  `);

  await ensureOrderSchema();

  await ensureColumn('products', 'base_rating', 'DECIMAL(5,2) NULL');
  await ensureColumn('products', 'base_review_count', 'INT NOT NULL DEFAULT 0');
  await ensureColumn('products', 'base_initialized', 'TINYINT NOT NULL DEFAULT 0');

  await pool.query(`
    CREATE TABLE IF NOT EXISTS reviews (
      id INT UNSIGNED NOT NULL AUTO_INCREMENT,
      product_id INT UNSIGNED NOT NULL,
      account_id INT UNSIGNED NULL,
      rating TINYINT NOT NULL,
      comment VARCHAR(1000) NULL,
      created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
      PRIMARY KEY (id),
      KEY idx_reviews_product (product_id, created_at)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  `);

  await pool.query(`
    CREATE TABLE IF NOT EXISTS discount_rules (
      id INT UNSIGNED NOT NULL AUTO_INCREMENT,
      name VARCHAR(120) NOT NULL DEFAULT '',
      type VARCHAR(20) NOT NULL DEFAULT 'percent',
      scope_type VARCHAR(20) NOT NULL DEFAULT 'all',
      scope_value VARCHAR(120) NULL,
      value DECIMAL(10,2) NOT NULL DEFAULT 0,
      min_subtotal DECIMAL(10,2) NOT NULL DEFAULT 0,
      starts_at DATETIME NULL,
      ends_at DATETIME NULL,
      is_active TINYINT NOT NULL DEFAULT 1,
      created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
      PRIMARY KEY (id),
      KEY idx_discount_active (is_active, starts_at, ends_at)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  `);

  await ensureColumn('discount_rules', 'max_discount', 'DECIMAL(10,2) NULL');

  // Shopee-style vouchers: codes a shopper must claim, then apply at checkout.
  // type: 'discount' (percent/amount off) | 'shipping' (free/fixed off delivery).
  // Unlike discount_rules these never change displayed storefront prices.
  await pool.query(`
    CREATE TABLE IF NOT EXISTS vouchers (
      id INT UNSIGNED NOT NULL AUTO_INCREMENT,
      code VARCHAR(32) NOT NULL,
      title VARCHAR(120) NOT NULL DEFAULT '',
      type VARCHAR(20) NOT NULL DEFAULT 'discount',
      kind VARCHAR(20) NOT NULL DEFAULT 'percent',
      scope_type VARCHAR(20) NOT NULL DEFAULT 'all',
      scope_value VARCHAR(120) NULL,
      value DECIMAL(10,2) NOT NULL DEFAULT 0,
      max_discount DECIMAL(10,2) NULL,
      min_spend DECIMAL(10,2) NOT NULL DEFAULT 0,
      starts_at DATETIME NULL,
      ends_at DATETIME NULL,
      total_limit INT UNSIGNED NULL,
      per_user_limit INT UNSIGNED NOT NULL DEFAULT 1,
      is_active TINYINT NOT NULL DEFAULT 1,
      created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
      PRIMARY KEY (id),
      UNIQUE KEY uniq_voucher_code (code),
      KEY idx_voucher_active (is_active, starts_at, ends_at)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  `);

  // Per-rule auto-discount ledger for admin charts/history. rule_name is a
  // snapshot so history survives rule edits/deletes.
  await pool.query(`
    CREATE TABLE IF NOT EXISTS discount_applications (
      id INT UNSIGNED NOT NULL AUTO_INCREMENT,
      order_id INT UNSIGNED NOT NULL,
      rule_id INT UNSIGNED NULL,
      rule_name VARCHAR(120) NOT NULL DEFAULT '',
      amount DECIMAL(10,2) NOT NULL DEFAULT 0,
      created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
      PRIMARY KEY (id),
      KEY idx_discount_applications_order (order_id),
      KEY idx_discount_applications_rule (rule_id, created_at),
      KEY idx_discount_applications_day (created_at)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  `);

  await pool.query(`
    CREATE TABLE IF NOT EXISTS voucher_claims (
      id INT UNSIGNED NOT NULL AUTO_INCREMENT,
      voucher_id INT UNSIGNED NOT NULL,
      account_id INT UNSIGNED NOT NULL,
      order_id INT UNSIGNED NULL,
      status VARCHAR(20) NOT NULL DEFAULT 'claimed',
      discount_amount DECIMAL(10,2) NOT NULL DEFAULT 0,
      shipping_discount DECIMAL(10,2) NOT NULL DEFAULT 0,
      claimed_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
      used_at DATETIME NULL,
      PRIMARY KEY (id),
      KEY idx_voucher_claims_voucher (voucher_id, status),
      KEY idx_voucher_claims_account (account_id, status)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  `);

  // Wallet: one balance row per account + signed transaction ledger.
  // Top-ups start as pending requests (QR/bank payment comes later) and are
  // credited when an admin approves them.
  await pool.query(`
    CREATE TABLE IF NOT EXISTS wallets (
      id INT UNSIGNED NOT NULL AUTO_INCREMENT,
      account_id INT UNSIGNED NOT NULL,
      balance DECIMAL(12,2) NOT NULL DEFAULT 0,
      created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
      PRIMARY KEY (id),
      UNIQUE KEY uniq_wallet_account (account_id)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  `);

  await pool.query(`
    CREATE TABLE IF NOT EXISTS wallet_transactions (
      id INT UNSIGNED NOT NULL AUTO_INCREMENT,
      wallet_id INT UNSIGNED NULL,
      account_id INT UNSIGNED NOT NULL,
      order_id INT UNSIGNED NULL,
      type VARCHAR(30) NOT NULL DEFAULT 'topup',
      amount DECIMAL(12,2) NOT NULL DEFAULT 0,
      balance_after DECIMAL(12,2) NOT NULL DEFAULT 0,
      status VARCHAR(20) NOT NULL DEFAULT 'completed',
      note VARCHAR(255) NULL,
      created_by INT UNSIGNED NULL,
      created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
      PRIMARY KEY (id),
      KEY idx_wallet_tx_account (account_id, created_at),
      KEY idx_wallet_tx_status (status, created_at),
      KEY idx_wallet_tx_order (order_id)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  `);

  // Loyalty credits: points earned from purchases, NOT cash. They cannot be
  // withdrawn or spent like wallet balance — only redeemed for vouchers/freebies.
  await pool.query(`
    CREATE TABLE IF NOT EXISTS credits (
      id INT UNSIGNED NOT NULL AUTO_INCREMENT,
      account_id INT UNSIGNED NOT NULL,
      balance INT NOT NULL DEFAULT 0,
      created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
      PRIMARY KEY (id),
      UNIQUE KEY uniq_credits_account (account_id)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  `);

  await pool.query(`
    CREATE TABLE IF NOT EXISTS credit_transactions (
      id INT UNSIGNED NOT NULL AUTO_INCREMENT,
      account_id INT UNSIGNED NOT NULL,
      order_id INT UNSIGNED NULL,
      redemption_id INT UNSIGNED NULL,
      type VARCHAR(30) NOT NULL DEFAULT 'earn',
      amount INT NOT NULL DEFAULT 0,
      balance_after INT NOT NULL DEFAULT 0,
      note VARCHAR(255) NULL,
      created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
      PRIMARY KEY (id),
      KEY idx_credit_tx_account (account_id, created_at)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  `);

  await pool.query(`
    CREATE TABLE IF NOT EXISTS credit_rewards (
      id INT UNSIGNED NOT NULL AUTO_INCREMENT,
      title VARCHAR(120) NOT NULL DEFAULT '',
      kind VARCHAR(20) NOT NULL DEFAULT 'voucher',
      credit_cost INT UNSIGNED NOT NULL DEFAULT 0,
      voucher_id INT UNSIGNED NULL,
      product_id INT UNSIGNED NULL,
      is_active TINYINT NOT NULL DEFAULT 1,
      created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
      PRIMARY KEY (id),
      KEY idx_credit_rewards_active (is_active)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  `);

  await pool.query(`
    CREATE TABLE IF NOT EXISTS credit_redemptions (
      id INT UNSIGNED NOT NULL AUTO_INCREMENT,
      account_id INT UNSIGNED NOT NULL,
      reward_id INT UNSIGNED NOT NULL,
      kind VARCHAR(20) NOT NULL DEFAULT 'freebie',
      status VARCHAR(20) NOT NULL DEFAULT 'unused',
      credits_spent INT NOT NULL DEFAULT 0,
      voucher_claim_id INT UNSIGNED NULL,
      order_id INT UNSIGNED NULL,
      created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
      used_at DATETIME NULL,
      PRIMARY KEY (id),
      KEY idx_credit_redemptions_account (account_id, status),
      KEY idx_credit_redemptions_order (order_id)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  `);

  await pool.query(`
    CREATE TABLE IF NOT EXISTS payment_settings (
      id INT UNSIGNED NOT NULL,
      bank_bin VARCHAR(6) NOT NULL DEFAULT '',
      bank_name VARCHAR(80) NOT NULL DEFAULT '',
      account_number VARCHAR(32) NOT NULL DEFAULT '',
      account_name VARCHAR(120) NOT NULL DEFAULT '',
      merchant_city VARCHAR(60) NOT NULL DEFAULT 'HO CHI MINH',
      vnd_per_usd DECIMAL(10,2) NOT NULL DEFAULT 26000,
      is_enabled TINYINT NOT NULL DEFAULT 0,
      updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
      PRIMARY KEY (id)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  `);

  await ensureColumn('wallet_transactions', 'amount_vnd', 'DECIMAL(14,2) NULL');
  await ensureColumn('wallet_transactions', 'reference_code', 'VARCHAR(32) NULL');
  await ensureColumn('wallet_transactions', 'expires_at', 'DATETIME NULL');
  await ensureColumn('payment_settings', 'webhook_secret', 'VARCHAR(64) NULL');

  await ensureColumn('accounts', 'email_verified_at', 'DATETIME NULL');
  await ensureColumn('accounts', 'email_verification_code', 'VARCHAR(10) NULL');
  await ensureColumn('accounts', 'email_verification_expires', 'DATETIME NULL');

  await pool.query(`
    CREATE TABLE IF NOT EXISTS notifications (
      id INT UNSIGNED NOT NULL AUTO_INCREMENT,
      account_id INT UNSIGNED NOT NULL,
      type VARCHAR(40) NOT NULL DEFAULT 'info',
      title_key VARCHAR(80) NOT NULL DEFAULT '',
      title_vars VARCHAR(500) NULL,
      link VARCHAR(255) NULL,
      is_read TINYINT NOT NULL DEFAULT 0,
      created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
      PRIMARY KEY (id),
      KEY idx_notifications_account (account_id, is_read, created_at)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  `);

  await ensureColumn('accounts', 'nickname', 'VARCHAR(50) NULL');
  await ensureColumn('accounts', 'phone', 'VARCHAR(20) NULL');
  await ensureColumn('accounts', 'phone_verified_at', 'DATETIME NULL');
  await ensureColumn('accounts', 'pending_email', 'VARCHAR(100) NULL');
  await ensureColumn('accounts', 'pending_phone', 'VARCHAR(20) NULL');
  await ensureColumn('accounts', 'phone_verification_code', 'VARCHAR(10) NULL');
  await ensureColumn('accounts', 'phone_verification_expires', 'DATETIME NULL');
  await ensureColumn('accounts', 'provider', "VARCHAR(20) NOT NULL DEFAULT 'local'");

  await pool.query(`
    CREATE TABLE IF NOT EXISTS user_addresses (
      id INT UNSIGNED NOT NULL AUTO_INCREMENT,
      account_id INT UNSIGNED NOT NULL,
      label VARCHAR(40) NOT NULL DEFAULT 'Home',
      full_name VARCHAR(100) NOT NULL DEFAULT '',
      line1 VARCHAR(255) NOT NULL DEFAULT '',
      line2 VARCHAR(255) NULL,
      city VARCHAR(100) NOT NULL DEFAULT '',
      region VARCHAR(100) NULL,
      postal_code VARCHAR(20) NULL,
      country VARCHAR(100) NOT NULL DEFAULT '',
      is_default TINYINT NOT NULL DEFAULT 0,
      created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
      PRIMARY KEY (id),
      KEY idx_user_addresses_account (account_id)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  `);

  await pool.query(`
    CREATE TABLE IF NOT EXISTS user_preferences (
      account_id INT UNSIGNED NOT NULL,
      email_notifications TINYINT NOT NULL DEFAULT 1,
      order_receipts TINYINT NOT NULL DEFAULT 1,
      promotion_alerts TINYINT NOT NULL DEFAULT 1,
      stock_alerts TINYINT NOT NULL DEFAULT 0,
      updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
      PRIMARY KEY (account_id)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  `);

  await ensureColumn('accounts', 'last_tier', "VARCHAR(20) NULL");
  await ensureColumn('credit_rewards', 'min_tier', "VARCHAR(20) NOT NULL DEFAULT 'bronze'");

  await pool.query(`
    CREATE TABLE IF NOT EXISTS membership_settings (
      id INT UNSIGNED NOT NULL,
      silver_vnd BIGINT NOT NULL DEFAULT 1000000,
      gold_vnd BIGINT NOT NULL DEFAULT 2000000,
      diamond_vnd BIGINT NOT NULL DEFAULT 5000000,
      mult_silver DECIMAL(3,1) NOT NULL DEFAULT 1.5,
      mult_gold DECIMAL(3,1) NOT NULL DEFAULT 2.0,
      mult_diamond DECIMAL(3,1) NOT NULL DEFAULT 3.0,
      welcome_silver_voucher_id INT UNSIGNED NULL,
      welcome_gold_voucher_id INT UNSIGNED NULL,
      welcome_diamond_voucher_id INT UNSIGNED NULL,
      PRIMARY KEY (id)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  `);

  await pool.query(`
    CREATE TABLE IF NOT EXISTS membership_tier_changes (
      id INT UNSIGNED NOT NULL AUTO_INCREMENT,
      account_id INT UNSIGNED NOT NULL,
      from_tier VARCHAR(20) NULL,
      to_tier VARCHAR(20) NOT NULL DEFAULT 'bronze',
      spent_vnd BIGINT NOT NULL DEFAULT 0,
      created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
      PRIMARY KEY (id),
      KEY idx_tier_changes_account (account_id, created_at)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  `);

  await pool.query(`
    CREATE TABLE IF NOT EXISTS vip_plans (
      id INT UNSIGNED NOT NULL AUTO_INCREMENT,
      title VARCHAR(120) NOT NULL DEFAULT '',
      price_usd DECIMAL(10,2) NOT NULL DEFAULT 0,
      duration_days INT UNSIGNED NOT NULL DEFAULT 30,
      bonus_multiplier DECIMAL(3,1) NOT NULL DEFAULT 1.0,
      is_active TINYINT NOT NULL DEFAULT 1,
      created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
      PRIMARY KEY (id)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  `);
  await ensureColumn('vip_plans', 'price_vnd', 'BIGINT NOT NULL DEFAULT 0');
  await pool.query(
    `INSERT IGNORE INTO vip_plans (id, title, price_usd, price_vnd, duration_days, bonus_multiplier, is_active)
     VALUES (1, 'VIP Monthly', 2.90, 75000, 30, 1.0, 1)`,
  );

  await pool.query(`
    CREATE TABLE IF NOT EXISTS user_subscriptions (
      id INT UNSIGNED NOT NULL AUTO_INCREMENT,
      account_id INT UNSIGNED NOT NULL,
      plan_id INT UNSIGNED NOT NULL,
      status VARCHAR(20) NOT NULL DEFAULT 'active',
      started_at DATETIME NOT NULL,
      expires_at DATETIME NOT NULL,
      created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
      PRIMARY KEY (id),
      KEY idx_subscriptions_account (account_id, status, expires_at)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  `);

  // One-time full currency migration: USD units -> VND (x26.000, rounded to
  // nearest 1.000). Guarded by schema_state so restarts never re-run it.
  // Percent values (discount/voucher percent) are unchanged.
  await pool.query(`
    CREATE TABLE IF NOT EXISTS schema_state (
      \`key\` VARCHAR(64) NOT NULL,
      value VARCHAR(64) NULL,
      PRIMARY KEY (\`key\`)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  `);
  const migrationFlag = await queryOne(
    "SELECT value FROM schema_state WHERE `key` = 'currency_vnd_migrated' LIMIT 1",
  );
  if (!migrationFlag) {
    const M = (col) => `ROUND(${col} * 26000 / 1000) * 1000`;
    await pool.query(`UPDATE products SET price = ${M('price')}, compare_at_price = CASE WHEN compare_at_price IS NULL THEN NULL ELSE ${M('compare_at_price')} END`);
    await pool.query(`UPDATE orders SET
      subtotal_amount = ${M('subtotal_amount')},
      discount_amount = ${M('discount_amount')},
      shipping_amount = ${M('shipping_amount')},
      auto_discount_amount = ${M('auto_discount_amount')},
      voucher_discount_amount = ${M('voucher_discount_amount')},
      shipping_discount_amount = ${M('shipping_discount_amount')},
      total_amount = CASE WHEN total_amount IS NULL THEN NULL ELSE ${M('total_amount')} END`);
    await pool.query(`UPDATE wallets SET balance = ${M('balance')}`);
    await pool.query(`UPDATE wallet_transactions SET amount = ${M('amount')}, balance_after = ${M('balance_after')}`);
    await pool.query(`UPDATE discount_applications SET amount = ${M('amount')}`);
    await pool.query(`UPDATE discount_rules SET
      value = CASE WHEN type = 'percent' THEN value ELSE ${M('value')} END,
      min_subtotal = ${M('min_subtotal')},
      max_discount = CASE WHEN max_discount IS NULL THEN NULL ELSE ${M('max_discount')} END`);
    await pool.query(`UPDATE vouchers SET
      value = CASE WHEN kind = 'percent' THEN value ELSE ${M('value')} END,
      max_discount = CASE WHEN max_discount IS NULL THEN NULL ELSE ${M('max_discount')} END,
      min_spend = ${M('min_spend')}`);
    await pool.query(`UPDATE vip_plans SET price_vnd = ${M('price_usd')}`);
    await pool.query(
      "INSERT IGNORE INTO schema_state (`key`, value) VALUES ('currency_vnd_migrated', '1')",
    );
  }

  await ensureColumn('products', 'stock', 'INT NOT NULL DEFAULT 100');
  await ensureColumn('notifications', 'dedupe_key', 'VARCHAR(128) NULL');

  await pool.query(`
    CREATE TABLE IF NOT EXISTS user_wishlist (
      account_id INT UNSIGNED NOT NULL,
      product_id INT UNSIGNED NOT NULL,
      price_at_add DECIMAL(12,2) NOT NULL DEFAULT 0,
      created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
      PRIMARY KEY (account_id, product_id),
      KEY idx_user_wishlist_product (product_id)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  `);

  const dedupeIndex = await query(
    `SELECT 1 FROM information_schema.STATISTICS
      WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'notifications' AND INDEX_NAME = 'uniq_notifications_dedupe'
      LIMIT 1`,
  );
  if (!dedupeIndex.length) {
    await pool.query(
      'CREATE UNIQUE INDEX uniq_notifications_dedupe ON notifications (account_id, dedupe_key)',
    );
  }
}

export async function health() {
  try {
    const accounts = await queryOne('SELECT COUNT(*) AS n FROM accounts');
    const products = await queryOne('SELECT COUNT(*) AS n FROM products');
    return {
      connected: true,
      name: config.db.name,
      accounts: Number(accounts?.n ?? 0),
      products: Number(products?.n ?? 0),
    };
  } catch (error) {
    console.error('[api] health check failed:', error.message);
    return {
      connected: false,
      error: 'MySQL is not reachable. Check the database service and DB_* settings.',
    };
  }
}

export async function closePool() {
  await pool.end();
}
