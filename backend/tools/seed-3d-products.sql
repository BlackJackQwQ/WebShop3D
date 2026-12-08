-- WebShop3D — 3D printer shop catalogue
-- Replaces the old peripheral catalogue with 90 products across 6 categories.
-- Safe to re-run: it truncates the products table first (back it up before running).
-- Usage:
--   C:\xampp\mysql\bin\mysql.exe -u root --default-character-set=utf8mb4 -D webshop3d -e "source backend/tools/seed-3d-products.sql"

SET NAMES utf8mb4;

-- Categories must exist before products can reference them. Run
-- backend/tools/migrate-categories.sql first if the table still has `name`.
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

-- TRUNCATE is blocked by the cart_items/order_items/reviews foreign keys, so
-- delete the rows and reset the counter instead. Those child tables are empty.
DELETE FROM products;
ALTER TABLE products AUTO_INCREMENT = 1;

INSERT INTO products
  (name, price, compare_at_price, image, category, description, rating, review_count, is_featured, sales_count, created_at)
VALUES
  -- Printers (15)
  ('A1 Mini FDM Printer', 199.00, 249.00, '/Logo.png', 'Printers', '180x180x180 mm beginner printer with auto bed levelling.', 4.70, 412, 1, 380, DATE_SUB(NOW(), INTERVAL 12 DAY)),
  ('A1 FDM Printer', 299.00, 349.00, '/Logo.png', 'Printers', '256x256x256 mm bed, 500 mm/s, quiet operation.', 4.80, 356, 1, 290, DATE_SUB(NOW(), INTERVAL 20 DAY)),
  ('P1S Enclosed FDM Printer', 599.00, 699.00, '/Logo.png', 'Printers', 'Enclosed CoreXY with 600 mm/s and a camera.', 4.80, 241, 1, 164, DATE_SUB(NOW(), INTERVAL 9 DAY)),
  ('X1 Carbon FDM Printer', 1199.00, 1299.00, '/Logo.png', 'Printers', '350 C hotend, lidar scanning, multi-colour ready.', 4.90, 188, 1, 96, DATE_SUB(NOW(), INTERVAL 26 DAY)),
  ('Large-Format FDM Printer', 899.00, NULL, '/Logo.png', 'Printers', '400 x 400 x 450 mm build volume.', 4.60, 87, 0, 41, DATE_SUB(NOW(), INTERVAL 44 DAY)),
  ('CoreXY Speed Printer', 749.00, 849.00, '/Logo.png', 'Printers', 'Klipper-based CoreXY tuned for 700 mm/s.', 4.70, 132, 0, 73, DATE_SUB(NOW(), INTERVAL 15 DAY)),
  ('Budget Resin Printer 4K', 179.00, 219.00, '/Logo.png', 'Printers', '4K mono LCD, 135 x 80 x 150 mm.', 4.50, 298, 0, 221, DATE_SUB(NOW(), INTERVAL 33 DAY)),
  ('Resin Printer 8K', 379.00, 449.00, '/Logo.png', 'Printers', '8K mono LCD with 218 x 123 x 235 mm volume.', 4.70, 176, 1, 112, DATE_SUB(NOW(), INTERVAL 8 DAY)),
  ('Resin Printer 12K', 599.00, 699.00, '/Logo.png', 'Printers', '12K mono panel, 293 x 165 x 300 mm.', 4.80, 94, 0, 47, DATE_SUB(NOW(), INTERVAL 21 DAY)),
  ('IDEX Dual-Nozzle Printer', 1299.00, NULL, '/Logo.png', 'Printers', 'Independent dual extruders for soluble supports.', 4.50, 38, 0, 19, DATE_SUB(NOW(), INTERVAL 58 DAY)),
  ('Multicolour FDM Printer', 999.00, 1149.00, '/Logo.png', 'Printers', 'Four-spool automatic material system.', 4.60, 121, 0, 64, DATE_SUB(NOW(), INTERVAL 17 DAY)),
  ('Mini Resin Printer', 129.00, 159.00, '/Logo.png', 'Printers', 'Compact 2K mono printer for miniatures.', 4.30, 342, 0, 287, DATE_SUB(NOW(), INTERVAL 47 DAY)),
  ('Belt Printer (Conveyor)', 1499.00, 1699.00, '/Logo.png', 'Printers', 'Continuous belt for batch production.', 4.40, 27, 0, 12, DATE_SUB(NOW(), INTERVAL 72 DAY)),
  ('High-Temp Engineering Printer', 1899.00, 2199.00, '/Logo.png', 'Printers', '400 C hotend, PEEK/PEI capable, heated chamber.', 4.70, 31, 0, 9, DATE_SUB(NOW(), INTERVAL 39 DAY)),
  ('Refurbished FDM Printer', 149.00, 199.00, '/Logo.png', 'Printers', 'Tested refurbished unit with a 90-day warranty.', 4.10, 264, 0, 198, DATE_SUB(NOW(), INTERVAL 61 DAY)),

  -- Filament (15)
  ('PLA Filament 1 kg', 19.99, 24.99, '/Logo.png', 'Filament', 'Everyday PLA, tolerance +/-0.02 mm.', 4.60, 892, 1, 1240, DATE_SUB(NOW(), INTERVAL 18 DAY)),
  ('PLA+ Filament 1 kg', 22.99, 27.99, '/Logo.png', 'Filament', 'Tougher PLA blend with better layer adhesion.', 4.70, 641, 1, 980, DATE_SUB(NOW(), INTERVAL 10 DAY)),
  ('Matte PLA Filament 1 kg', 24.99, NULL, '/Logo.png', 'Filament', 'Matte finish that hides layer lines.', 4.50, 412, 0, 610, DATE_SUB(NOW(), INTERVAL 24 DAY)),
  ('Silk PLA Filament 1 kg', 26.99, 32.99, '/Logo.png', 'Filament', 'Glossy silk finish for display pieces.', 4.40, 386, 0, 495, DATE_SUB(NOW(), INTERVAL 31 DAY)),
  ('PETG Filament 1 kg', 23.99, 28.99, '/Logo.png', 'Filament', 'Durable, slightly flexible, low warp.', 4.70, 528, 1, 742, DATE_SUB(NOW(), INTERVAL 14 DAY)),
  ('ABS Filament 1 kg', 21.99, NULL, '/Logo.png', 'Filament', 'Engineering plastic for enclosed printers.', 4.20, 274, 0, 318, DATE_SUB(NOW(), INTERVAL 52 DAY)),
  ('ASA Filament 1 kg', 27.99, 33.99, '/Logo.png', 'Filament', 'UV-stable ABS alternative for outdoor parts.', 4.50, 196, 0, 221, DATE_SUB(NOW(), INTERVAL 37 DAY)),
  ('TPU Filament 0.5 kg', 29.99, 34.99, '/Logo.png', 'Filament', 'Flexible 95A shore for grips and gaskets.', 4.40, 241, 0, 288, DATE_SUB(NOW(), INTERVAL 22 DAY)),
  ('Nylon Filament 1 kg', 34.99, NULL, '/Logo.png', 'Filament', 'Strong, wear-resistant PA6 blend.', 4.30, 138, 0, 146, DATE_SUB(NOW(), INTERVAL 66 DAY)),
  ('Wood-Fill PLA 1 kg', 32.99, 38.99, '/Logo.png', 'Filament', 'PLA with 20% wood fibre and a sandable finish.', 4.20, 174, 0, 203, DATE_SUB(NOW(), INTERVAL 43 DAY)),
  ('Carbon-Fibre PLA 1 kg', 39.99, 46.99, '/Logo.png', 'Filament', 'Stiff CF-reinforced PLA for functional parts.', 4.60, 162, 0, 184, DATE_SUB(NOW(), INTERVAL 29 DAY)),
  ('Glow-in-the-Dark PLA 1 kg', 27.99, NULL, '/Logo.png', 'Filament', 'Phosphorescent pigment, prints like standard PLA.', 4.10, 219, 0, 264, DATE_SUB(NOW(), INTERVAL 55 DAY)),
  ('Filament Sample Pack 4 x 250 g', 34.99, 42.99, '/Logo.png', 'Filament', 'Four colours to test before buying full spools.', 4.50, 287, 1, 356, DATE_SUB(NOW(), INTERVAL 16 DAY)),
  ('Dual-Colour Silk PLA 1 kg', 31.99, 37.99, '/Logo.png', 'Filament', 'Two-tone silk spool with a colour shift.', 4.40, 131, 0, 158, DATE_SUB(NOW(), INTERVAL 41 DAY)),
  ('Recycled PLA Filament 1 kg', 21.99, 26.99, '/Logo.png', 'Filament', 'Made from recycled spools, +/-0.03 mm tolerance.', 4.30, 97, 0, 112, DATE_SUB(NOW(), INTERVAL 74 DAY)),

  -- Resin (15)
  ('Standard Resin 1 kg', 24.99, 29.99, '/Logo.png', 'Resin', 'Low-odour 405 nm resin for everyday prints.', 4.50, 341, 1, 428, DATE_SUB(NOW(), INTERVAL 20 DAY)),
  ('Water-Washable Resin 1 kg', 27.99, 33.99, '/Logo.png', 'Resin', 'Cleans with water instead of IPA.', 4.60, 264, 0, 302, DATE_SUB(NOW(), INTERVAL 13 DAY)),
  ('ABS-Like Resin 1 kg', 32.99, NULL, '/Logo.png', 'Resin', 'Impact-resistant resin for functional parts.', 4.60, 198, 1, 241, DATE_SUB(NOW(), INTERVAL 27 DAY)),
  ('Tough Resin 1 kg', 39.99, 46.99, '/Logo.png', 'Resin', 'High-elongation resin for snap-fit parts.', 4.70, 156, 0, 176, DATE_SUB(NOW(), INTERVAL 34 DAY)),
  ('Flexible Resin 1 kg', 44.99, 52.99, '/Logo.png', 'Resin', 'Rubber-like 80A resin for grips and seals.', 4.40, 112, 0, 128, DATE_SUB(NOW(), INTERVAL 48 DAY)),
  ('Castable Resin 500 g', 59.99, NULL, '/Logo.png', 'Resin', 'Burn-out resin for jewellery casting.', 4.50, 74, 0, 63, DATE_SUB(NOW(), INTERVAL 62 DAY)),
  ('High-Temp Resin 1 kg', 54.99, 62.99, '/Logo.png', 'Resin', 'Heat-resistant resin for moulds and inserts.', 4.60, 86, 0, 92, DATE_SUB(NOW(), INTERVAL 39 DAY)),
  ('Clear Resin 1 kg', 29.99, 35.99, '/Logo.png', 'Resin', 'Transparent resin that polishes to glass clarity.', 4.50, 214, 0, 238, DATE_SUB(NOW(), INTERVAL 25 DAY)),
  ('Grey Primer Resin 1 kg', 26.99, NULL, '/Logo.png', 'Resin', 'Grey pigmented resin ready for painting.', 4.40, 286, 1, 318, DATE_SUB(NOW(), INTERVAL 11 DAY)),
  ('Dental Model Resin 1 kg', 49.99, 57.99, '/Logo.png', 'Resin', 'Dimensionally stable resin for dental models.', 4.70, 68, 0, 71, DATE_SUB(NOW(), INTERVAL 57 DAY)),
  ('Jewellery Casting Resin 500 g', 64.99, 74.99, '/Logo.png', 'Resin', 'Fine-detail resin for lost-wax casting.', 4.60, 41, 0, 38, DATE_SUB(NOW(), INTERVAL 69 DAY)),
  ('Miniature Resin 1 kg', 31.99, 37.99, '/Logo.png', 'Resin', 'High-detail resin tuned for 28 mm figures.', 4.80, 327, 1, 402, DATE_SUB(NOW(), INTERVAL 9 DAY)),
  ('Low-Odour Resin 1 kg', 38.99, NULL, '/Logo.png', 'Resin', 'Reduced-fume formulation for home studios.', 4.30, 149, 0, 166, DATE_SUB(NOW(), INTERVAL 45 DAY)),
  ('Rapid Prototyping Resin 1 kg', 36.99, 43.99, '/Logo.png', 'Resin', 'Fast-curing resin for quick iterations.', 4.50, 121, 0, 137, DATE_SUB(NOW(), INTERVAL 30 DAY)),
  ('Resin Colour Sampler 4 x 250 g', 49.99, 59.99, '/Logo.png', 'Resin', 'Four colours in resealable bottles.', 4.40, 93, 0, 104, DATE_SUB(NOW(), INTERVAL 36 DAY)),

  -- Accessories (15)
  ('Flexible Build Plate 235 mm', 19.99, 24.99, '/Logo.png', 'Accessories', 'Spring-steel plate with a removable magnetic base.', 4.70, 412, 1, 526, DATE_SUB(NOW(), INTERVAL 15 DAY)),
  ('PEI Build Plate 235 mm', 24.99, 29.99, '/Logo.png', 'Accessories', 'Textured PEI surface for strong first-layer grip.', 4.80, 356, 1, 431, DATE_SUB(NOW(), INTERVAL 8 DAY)),
  ('Filament Dry Box', 39.99, 49.99, '/Logo.png', 'Accessories', 'Sealed box with a hygrometer and desiccant.', 4.60, 287, 0, 318, DATE_SUB(NOW(), INTERVAL 23 DAY)),
  ('Filament Dryer 2-Spool', 59.99, 69.99, '/Logo.png', 'Accessories', 'Heated dryer for two 1 kg spools.', 4.70, 241, 0, 264, DATE_SUB(NOW(), INTERVAL 12 DAY)),
  ('Nozzle Kit 0.2-0.8 mm', 14.99, NULL, '/Logo.png', 'Accessories', 'Ten brass nozzles across five diameters.', 4.50, 528, 0, 687, DATE_SUB(NOW(), INTERVAL 28 DAY)),
  ('Hardened Steel Nozzle Set', 24.99, 29.99, '/Logo.png', 'Accessories', 'Abrasion-resistant nozzles for CF and wood filament.', 4.60, 318, 0, 362, DATE_SUB(NOW(), INTERVAL 19 DAY)),
  ('Deburring Tool Kit', 12.99, 15.99, '/Logo.png', 'Accessories', 'Handle plus ten replaceable deburring blades.', 4.40, 274, 0, 341, DATE_SUB(NOW(), INTERVAL 44 DAY)),
  ('3D Print Removal Tool Set', 9.99, NULL, '/Logo.png', 'Accessories', 'Spatulas and scrapers that will not scratch PEI.', 4.50, 612, 0, 794, DATE_SUB(NOW(), INTERVAL 33 DAY)),
  ('Digital Caliper 150 mm', 17.99, 21.99, '/Logo.png', 'Accessories', '0.01 mm resolution for tolerance checks.', 4.70, 386, 1, 452, DATE_SUB(NOW(), INTERVAL 6 DAY)),
  ('Digital Filament Scale', 19.99, 24.99, '/Logo.png', 'Accessories', 'Weighs spools to track remaining filament.', 4.30, 163, 0, 181, DATE_SUB(NOW(), INTERVAL 51 DAY)),
  ('Printer Enclosure Tent', 49.99, 59.99, '/Logo.png', 'Accessories', 'Fire-retardant tent for open-frame printers.', 4.20, 198, 0, 216, DATE_SUB(NOW(), INTERVAL 38 DAY)),
  ('Air Purifier for Enclosure', 79.99, 94.99, '/Logo.png', 'Accessories', 'HEPA and carbon filtration for enclosed printing.', 4.60, 121, 0, 133, DATE_SUB(NOW(), INTERVAL 26 DAY)),
  ('Isopropyl Alcohol 1 L', 11.99, NULL, '/Logo.png', 'Accessories', '99% IPA for resin and build-plate cleaning.', 4.60, 438, 0, 512, DATE_SUB(NOW(), INTERVAL 17 DAY)),
  ('Cleaning & Maintenance Kit', 22.99, 27.99, '/Logo.png', 'Accessories', 'Brushes, needles, tweezers and lubricant.', 4.50, 247, 0, 279, DATE_SUB(NOW(), INTERVAL 32 DAY)),
  ('3D Printer Toolbox Organizer', 15.99, 19.99, '/Logo.png', 'Accessories', 'Insert tray for nozzles, tools and spare parts.', 4.30, 176, 0, 192, DATE_SUB(NOW(), INTERVAL 40 DAY)),

  -- Parts & Upgrades (15)
  ('All-Metal Hotend', 34.99, 41.99, '/Logo.png', 'Parts & Upgrades', 'Bimetallic heatbreak rated to 300 C.', 4.70, 264, 1, 302, DATE_SUB(NOW(), INTERVAL 13 DAY)),
  ('High-Flow Hotend Kit', 59.99, 69.99, '/Logo.png', 'Parts & Upgrades', 'Volumetric flow up to 30 mm3/s.', 4.80, 187, 0, 204, DATE_SUB(NOW(), INTERVAL 7 DAY)),
  ('Direct Drive Extruder', 49.99, 59.99, '/Logo.png', 'Parts & Upgrades', 'Lightweight direct-drive conversion kit.', 4.60, 162, 0, 178, DATE_SUB(NOW(), INTERVAL 22 DAY)),
  ('Dual-Gear Extruder', 39.99, NULL, '/Logo.png', 'Parts & Upgrades', 'Hardened dual gears for consistent feeding.', 4.50, 148, 0, 161, DATE_SUB(NOW(), INTERVAL 35 DAY)),
  ('Silent Mainboard', 44.99, 54.99, '/Logo.png', 'Parts & Upgrades', 'TMC2209 drivers for near-silent motion.', 4.50, 173, 0, 189, DATE_SUB(NOW(), INTERVAL 29 DAY)),
  ('32-bit Control Board', 54.99, 64.99, '/Logo.png', 'Parts & Upgrades', 'Marlin/Klipper-ready board with Wi-Fi.', 4.60, 121, 0, 132, DATE_SUB(NOW(), INTERVAL 41 DAY)),
  ('Linear Rail Kit', 89.99, 109.99, '/Logo.png', 'Parts & Upgrades', 'MGN12 rails for X and Y axes.', 4.70, 76, 0, 81, DATE_SUB(NOW(), INTERVAL 47 DAY)),
  ('Belt Tensioner Kit', 18.99, 23.99, '/Logo.png', 'Parts & Upgrades', 'Tool-free tensioners for X and Y belts.', 4.40, 231, 0, 258, DATE_SUB(NOW(), INTERVAL 24 DAY)),
  ('Upgraded Bed Springs', 8.99, NULL, '/Logo.png', 'Parts & Upgrades', 'Stiffer springs that hold levelling longer.', 4.30, 348, 0, 402, DATE_SUB(NOW(), INTERVAL 58 DAY)),
  ('Magnetic Sheet Kit', 27.99, 33.99, '/Logo.png', 'Parts & Upgrades', 'Magnetic base plus a spare steel sheet.', 4.50, 194, 0, 216, DATE_SUB(NOW(), INTERVAL 31 DAY)),
  ('Camera Module for Monitoring', 49.99, 59.99, '/Logo.png', 'Parts & Upgrades', '1080p camera with night vision and timelapse.', 4.60, 143, 1, 157, DATE_SUB(NOW(), INTERVAL 10 DAY)),
  ('Filament Runout Sensor', 16.99, 20.99, '/Logo.png', 'Parts & Upgrades', 'Pauses the print when the spool runs out.', 4.50, 206, 0, 228, DATE_SUB(NOW(), INTERVAL 36 DAY)),
  ('Auto Bed Levelling Kit', 39.99, 47.99, '/Logo.png', 'Parts & Upgrades', 'Probe, mount and wiring for mesh levelling.', 4.70, 178, 1, 196, DATE_SUB(NOW(), INTERVAL 18 DAY)),
  ('Stepper Motor Set (5)', 64.99, NULL, '/Logo.png', 'Parts & Upgrades', 'Five NEMA 17 motors for rebuilds.', 4.40, 87, 0, 94, DATE_SUB(NOW(), INTERVAL 64 DAY)),
  ('Enclosure Heater Kit', 119.99, 139.99, '/Logo.png', 'Parts & Upgrades', '200 W heater and controller for ABS/ASA.', 4.30, 42, 0, 36, DATE_SUB(NOW(), INTERVAL 71 DAY)),

  -- Printed Items (15)
  ('Geometric Planter', 24.99, 29.99, '/Logo.png', 'Printed Items', 'Faceted planter with a drainage tray.', 4.80, 312, 1, 386, DATE_SUB(NOW(), INTERVAL 9 DAY)),
  ('Modular Desk Organizer', 29.99, 34.99, '/Logo.png', 'Printed Items', 'Stackable trays for pens, cards and cables.', 4.70, 264, 1, 302, DATE_SUB(NOW(), INTERVAL 14 DAY)),
  ('Articulated Dragon Figure', 39.99, 49.99, '/Logo.png', 'Printed Items', 'Print-in-place dragon with movable joints.', 4.90, 198, 1, 241, DATE_SUB(NOW(), INTERVAL 5 DAY)),
  ('Low-Poly Desk Lamp', 44.99, 54.99, '/Logo.png', 'Printed Items', 'Faceted shade with a warm LED bulb.', 4.60, 163, 0, 179, DATE_SUB(NOW(), INTERVAL 21 DAY)),
  ('Hexagonal Wall Planter Set', 34.99, NULL, '/Logo.png', 'Printed Items', 'Three interlocking wall planters.', 4.50, 142, 0, 157, DATE_SUB(NOW(), INTERVAL 32 DAY)),
  ('Cable Management Clips (20-pack)', 12.99, 15.99, '/Logo.png', 'Printed Items', 'Adhesive-backed clips in three sizes.', 4.60, 428, 0, 512, DATE_SUB(NOW(), INTERVAL 17 DAY)),
  ('Headphone Stand', 27.99, 33.99, '/Logo.png', 'Printed Items', 'Weighted stand with a cable channel.', 4.70, 231, 0, 258, DATE_SUB(NOW(), INTERVAL 26 DAY)),
  ('Controller Wall Mount', 19.99, 24.99, '/Logo.png', 'Printed Items', 'Wall mount for two game controllers.', 4.50, 186, 0, 204, DATE_SUB(NOW(), INTERVAL 38 DAY)),
  ('Phone Stand Trio', 17.99, NULL, '/Logo.png', 'Printed Items', 'Three viewing angles in one print.', 4.40, 274, 0, 306, DATE_SUB(NOW(), INTERVAL 45 DAY)),
  ('Lithophane Photo Frame', 32.99, 39.99, '/Logo.png', 'Printed Items', 'Photo revealed when backlit.', 4.80, 121, 1, 138, DATE_SUB(NOW(), INTERVAL 11 DAY)),
  ('Miniature Terrain Set', 49.99, 59.99, '/Logo.png', 'Printed Items', 'Six resin terrain pieces for tabletop games.', 4.70, 97, 0, 108, DATE_SUB(NOW(), INTERVAL 29 DAY)),
  ('Custom Keycap Set', 22.99, 27.99, '/Logo.png', 'Printed Items', 'Five resin keycaps in your chosen colourway.', 4.60, 164, 0, 181, DATE_SUB(NOW(), INTERVAL 19 DAY)),
  ('Puzzle Box Kit', 28.99, 34.99, '/Logo.png', 'Printed Items', 'Print-in-place puzzle box with a hidden latch.', 4.50, 143, 0, 156, DATE_SUB(NOW(), INTERVAL 52 DAY)),
  ('3D Printed Vase Set', 36.99, 44.99, '/Logo.png', 'Printed Items', 'Three spiral vases in matte PLA.', 4.70, 176, 0, 193, DATE_SUB(NOW(), INTERVAL 24 DAY)),
  ('Architectural Scale Model', 89.99, 109.99, '/Logo.png', 'Printed Items', 'Custom 1:100 building model, made to order.', 4.60, 54, 0, 47, DATE_SUB(NOW(), INTERVAL 67 DAY));
