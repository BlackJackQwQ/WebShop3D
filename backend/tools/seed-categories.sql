-- WebShop3D — category seed data.
--
-- Run after migrate-categories.sql and before seed-3d-products.sql:
--   C:\xampp\mysql\bin\mysql.exe -u root --default-character-set=utf8mb4 -D webshop3d < backend/tools/seed-categories.sql
--
-- Safe to re-run: known categories are matched by English name and updated.

SET NAMES utf8mb4;

INSERT INTO `categories` (`name_en`, `name_vi`, `slug`, `description`) VALUES
  ('Printers',         'Máy in',                'printers',       'FDM and resin 3D printers.'),
  ('Filament',         'Nhựa in',               'filament',       'PLA, PETG, ABS, TPU and specialty filaments.'),
  ('Resin',            'Nhựa lỏng',             'resin',          'Standard, tough, flexible and castable resins.'),
  ('Accessories',      'Phụ kiện',              'accessories',    'Build plates, nozzles, tools and workshop gear.'),
  ('Parts & Upgrades', 'Linh kiện & Nâng cấp',  'parts-upgrades', 'Hotends, extruders, boards and printer upgrades.'),
  ('Printed Items',    'Sản phẩm in',           'printed-items',  'Ready-made 3D printed decor, gifts and models.')
ON DUPLICATE KEY UPDATE
  `name_vi` = VALUES(`name_vi`),
  `description` = VALUES(`description`);

-- Keep any custom product category that predates this table, so no product
-- loses its category label. Slugs are stable and derived from the name.
INSERT INTO `categories` (`name_en`, `name_vi`, `slug`, `description`)
SELECT src.`category`, NULL, CONCAT('cat-', LEFT(MD5(src.`category`), 12)), NULL
FROM (
  SELECT DISTINCT `category`
  FROM `products`
  WHERE `category` IS NOT NULL AND `category` <> ''
) AS src
LEFT JOIN `categories` c ON c.`name_en` = src.`category`
WHERE c.`id` IS NULL;
