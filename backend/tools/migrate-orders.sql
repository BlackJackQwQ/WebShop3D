-- WebShop3D — checkout and orders migration
--
-- The Node API applies this migration automatically at startup (see
-- backend/node/src/db.js). This file is kept for manual/MariaDB use.
--
-- Existing legacy tables are extended in place:
--   orders      -> subtotal_amount, shipping_amount, payment_*, shipping address
--   order_items -> product snapshot, line_total
--
-- MariaDB supports ADD COLUMN IF NOT EXISTS. On MySQL 8 run the equivalent
-- ALTER statements without IF NOT EXISTS after checking information_schema.

CREATE TABLE IF NOT EXISTS `orders` (
  `id` INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `account_id` INT UNSIGNED NULL,
  `total_amount` DECIMAL(10,2) NULL,
  `status` VARCHAR(50) NULL,
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `subtotal_amount` DECIMAL(10,2) NOT NULL DEFAULT 0,
  `shipping_amount` DECIMAL(10,2) NOT NULL DEFAULT 0,
  `payment_method` VARCHAR(20) NOT NULL DEFAULT 'cod',
  `payment_status` VARCHAR(20) NOT NULL DEFAULT 'unpaid',
  `currency` CHAR(3) NOT NULL DEFAULT 'USD',
  `full_name` VARCHAR(100) NOT NULL DEFAULT '',
  `email` VARCHAR(100) NOT NULL DEFAULT '',
  `phone` VARCHAR(30) NOT NULL DEFAULT '',
  `address_line1` VARCHAR(255) NOT NULL DEFAULT '',
  `address_line2` VARCHAR(255) NULL,
  `city` VARCHAR(100) NOT NULL DEFAULT '',
  `region` VARCHAR(100) NULL,
  `postal_code` VARCHAR(20) NULL,
  `country` VARCHAR(100) NOT NULL DEFAULT '',
  `notes` VARCHAR(1000) NULL,
  `updated_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_orders_account` (`account_id`),
  KEY `idx_orders_status` (`status`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

ALTER TABLE `orders`
  ADD COLUMN IF NOT EXISTS `subtotal_amount` DECIMAL(10,2) NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS `shipping_amount` DECIMAL(10,2) NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS `payment_method` VARCHAR(20) NOT NULL DEFAULT 'cod',
  ADD COLUMN IF NOT EXISTS `payment_status` VARCHAR(20) NOT NULL DEFAULT 'unpaid',
  ADD COLUMN IF NOT EXISTS `currency` CHAR(3) NOT NULL DEFAULT 'USD',
  ADD COLUMN IF NOT EXISTS `full_name` VARCHAR(100) NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS `email` VARCHAR(100) NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS `phone` VARCHAR(30) NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS `address_line1` VARCHAR(255) NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS `address_line2` VARCHAR(255) NULL,
  ADD COLUMN IF NOT EXISTS `city` VARCHAR(100) NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS `region` VARCHAR(100) NULL,
  ADD COLUMN IF NOT EXISTS `postal_code` VARCHAR(20) NULL,
  ADD COLUMN IF NOT EXISTS `country` VARCHAR(100) NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS `notes` VARCHAR(1000) NULL,
  ADD COLUMN IF NOT EXISTS `updated_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP;

CREATE TABLE IF NOT EXISTS `order_items` (
  `id` INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `order_id` INT UNSIGNED NULL,
  `product_id` INT UNSIGNED NULL,
  `quantity` INT NULL,
  `price_at_purchase` DECIMAL(10,2) NULL,
  `product_name` VARCHAR(100) NOT NULL DEFAULT '',
  `product_image` VARCHAR(255) NULL,
  `line_total` DECIMAL(10,2) NOT NULL DEFAULT 0,
  PRIMARY KEY (`id`),
  KEY `idx_order_items_order` (`order_id`),
  KEY `idx_order_items_product` (`product_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

ALTER TABLE `order_items`
  ADD COLUMN IF NOT EXISTS `product_name` VARCHAR(100) NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS `product_image` VARCHAR(255) NULL,
  ADD COLUMN IF NOT EXISTS `line_total` DECIMAL(10,2) NOT NULL DEFAULT 0;
