-- WebShop3D — upgrade the categories table for bilingual names.
--
-- Run this once against an existing database before seeding categories:
--   C:\xampp\mysql\bin\mysql.exe -u root --default-character-set=utf8mb4 -D webshop3d < backend/tools/migrate-categories.sql
--
-- What it does:
--   * creates the table when it does not exist yet
--   * renames the legacy `name` column to `name_en`
--   * adds `name_vi`
--   * makes `name_en` and `slug` required and unique
--
-- Safe to re-run: each step checks the current schema first.

SET NAMES utf8mb4;

CREATE TABLE IF NOT EXISTS `categories` (
  `id` int(11) NOT NULL AUTO_INCREMENT,
  `name_en` varchar(100) NOT NULL,
  `name_vi` varchar(100) DEFAULT NULL,
  `slug` varchar(100) NOT NULL,
  `description` text DEFAULT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uniq_categories_name_en` (`name_en`),
  UNIQUE KEY `uniq_categories_slug` (`slug`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

-- Rename the legacy name column when it is still present.
SET @has_name := (
  SELECT COUNT(*) FROM information_schema.COLUMNS
  WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'categories' AND COLUMN_NAME = 'name'
);
SET @has_name_en := (
  SELECT COUNT(*) FROM information_schema.COLUMNS
  WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'categories' AND COLUMN_NAME = 'name_en'
);
SET @sql := IF(
  @has_name = 1 AND @has_name_en = 0,
  'ALTER TABLE `categories` CHANGE COLUMN `name` `name_en` VARCHAR(100) DEFAULT NULL',
  'DO 0'
);
PREPARE migrate_stmt FROM @sql;
EXECUTE migrate_stmt;
DEALLOCATE PREPARE migrate_stmt;

ALTER TABLE `categories` ADD COLUMN IF NOT EXISTS `name_vi` VARCHAR(100) DEFAULT NULL AFTER `name_en`;

-- Fill gaps left by the legacy nullable columns before tightening them.
UPDATE `categories` SET `name_en` = CONCAT('Category ', `id`) WHERE `name_en` IS NULL OR `name_en` = '';
UPDATE `categories` SET `slug` = CONCAT('category-', `id`) WHERE `slug` IS NULL OR `slug` = '';

ALTER TABLE `categories` MODIFY COLUMN `name_en` VARCHAR(100) NOT NULL;
ALTER TABLE `categories` MODIFY COLUMN `slug` VARCHAR(100) NOT NULL;

-- Unique keys are added separately so a legacy database can be repaired even
-- when the CREATE TABLE above was skipped.
SET @has_name_key := (
  SELECT COUNT(*) FROM information_schema.STATISTICS
  WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'categories' AND INDEX_NAME = 'uniq_categories_name_en'
);
SET @sql := IF(
  @has_name_key = 0,
  'ALTER TABLE `categories` ADD UNIQUE KEY `uniq_categories_name_en` (`name_en`)',
  'DO 0'
);
PREPARE migrate_stmt FROM @sql;
EXECUTE migrate_stmt;
DEALLOCATE PREPARE migrate_stmt;

SET @has_slug_key := (
  SELECT COUNT(*) FROM information_schema.STATISTICS
  WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'categories' AND INDEX_NAME = 'uniq_categories_slug'
);
SET @sql := IF(
  @has_slug_key = 0,
  'ALTER TABLE `categories` ADD UNIQUE KEY `uniq_categories_slug` (`slug`)',
  'DO 0'
);
PREPARE migrate_stmt FROM @sql;
EXECUTE migrate_stmt;
DEALLOCATE PREPARE migrate_stmt;
