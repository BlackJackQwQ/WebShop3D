-- Minimal fixture for the Node API contract tests in CI.
-- Not used in production. Safe to apply to an empty test database only.

CREATE TABLE IF NOT EXISTS accounts (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT,
  username VARCHAR(50) NOT NULL,
  email VARCHAR(100) NOT NULL,
  password_hash VARCHAR(255) NULL,
  first_name VARCHAR(50) NULL,
  last_name VARCHAR(50) NULL,
  profile_picture VARCHAR(255) NULL,
  role VARCHAR(20) NOT NULL DEFAULT 'user',
  is_active TINYINT(1) NOT NULL DEFAULT 1,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NULL DEFAULT NULL,
  last_login DATETIME NULL DEFAULT NULL,
  PRIMARY KEY (id),
  UNIQUE KEY uniq_accounts_username (username),
  UNIQUE KEY uniq_accounts_email (email)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS categories (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT,
  name_en VARCHAR(100) NOT NULL,
  name_vi VARCHAR(100) NULL,
  slug VARCHAR(100) NOT NULL,
  description VARCHAR(1000) NULL,
  PRIMARY KEY (id),
  UNIQUE KEY uniq_categories_name_en (name_en),
  UNIQUE KEY uniq_categories_slug (slug)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS products (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT,
  name VARCHAR(100) NOT NULL,
  price DECIMAL(10,2) NULL,
  compare_at_price DECIMAL(10,2) NULL,
  image VARCHAR(255) NULL,
  category VARCHAR(50) NULL,
  description TEXT NULL,
  rating DECIMAL(3,2) NULL,
  review_count INT NOT NULL DEFAULT 0,
  is_featured TINYINT(1) NOT NULL DEFAULT 0,
  sales_count INT NOT NULL DEFAULT 0,
  created_at DATETIME NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS orders (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT,
  account_id INT UNSIGNED NULL,
  total_amount DECIMAL(10,2) NULL,
  status VARCHAR(50) NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  subtotal_amount DECIMAL(10,2) NOT NULL DEFAULT 0,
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
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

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
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS cart_items (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT,
  product_id INT UNSIGNED NOT NULL,
  PRIMARY KEY (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS reviews (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT,
  product_id INT UNSIGNED NOT NULL,
  PRIMARY KEY (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Both fixture accounts use the same known test password: TestPass123!
-- Keep the hash in sync with TEST_PASSWORD / TEST_USER_PASSWORD in CI.
-- ON DUPLICATE KEY UPDATE makes re-running the fixture on a persistent local
-- test database deterministic, even if the accounts already existed.
INSERT INTO accounts (username, email, password_hash, first_name, last_name, role, is_active)
VALUES
  ('admin', 'admin@webshop3d.local', '$2a$10$XJBiiBR2DuYJcfobeSVCx.9FXeiZIy5jmsB4Kgyo09Te8WA3U3m36', 'Admin', 'Account', 'admin', 1),
  ('buyer', 'buyer@webshop3d.local', '$2a$10$XJBiiBR2DuYJcfobeSVCx.9FXeiZIy5jmsB4Kgyo09Te8WA3U3m36', 'Fixture', 'Buyer', 'user', 1)
ON DUPLICATE KEY UPDATE
  password_hash = VALUES(password_hash),
  role = VALUES(role),
  is_active = VALUES(is_active);

INSERT IGNORE INTO categories (id, name_en, name_vi, slug, description) VALUES
  (1, 'Printers', 'Máy in', 'printers', NULL),
  (2, 'Filament', 'Sợi nhựa', 'filament', NULL),
  (3, 'Resin', 'Nhựa in', 'resin', NULL),
  (4, 'Accessories', 'Phụ kiện', 'accessories', NULL),
  (5, 'Parts & Upgrades', 'Linh kiện', 'parts-upgrades', NULL),
  (6, 'Printed Items', 'Sản phẩm in', 'printed-items', NULL);

INSERT IGNORE INTO products (id, name, price, compare_at_price, image, category, description, rating, review_count, is_featured, sales_count, created_at) VALUES
  (1, 'Fixture Printer', 199.00, NULL, '/Logo.png', 'Printers', 'Fixture product', 4.5, 10, 0, 5, '2026-01-01 00:00:00'),
  (2, 'Fixture Filament', 19.00, 24.00, '/Logo.png', 'Filament', 'Fixture product', 4.7, 20, 1, 50, '2026-01-02 00:00:00'),
  (3, 'Fixture Resin', 29.00, NULL, '/Logo.png', 'Resin', 'Fixture product', 4.6, 30, 0, 40, '2026-01-03 00:00:00'),
  (4, 'Fixture Accessory', 9.00, NULL, '/Logo.png', 'Accessories', 'Fixture product', 4.4, 5, 0, 12, '2026-01-04 00:00:00'),
  (5, 'Fixture Part', 15.00, NULL, '/Logo.png', 'Parts & Upgrades', 'Fixture product', 4.3, 8, 0, 18, '2026-01-05 00:00:00'),
  (6, 'Fixture Print', 12.00, NULL, '/Logo.png', 'Printed Items', 'Fixture product', 4.8, 15, 0, 22, '2026-01-06 00:00:00');
