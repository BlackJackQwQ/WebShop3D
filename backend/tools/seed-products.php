<?php
declare(strict_types=1);

/**
 * Seeds the 3D-printer catalogue and adds the product columns the storefront
 * uses for featured, deals, new-arrival and best-seller sections.
 *
 * Usage:
 *   C:\xampp\php\php.exe backend\tools\seed-products.php
 *
 * CLI only. Safe to run repeatedly: rows are matched by product name and
 * updated instead of duplicated.
 */

if (PHP_SAPI !== 'cli') {
    http_response_code(403);
    exit('This script can only be run from the command line.');
}

$GLOBALS['app_config'] = require __DIR__ . '/../config.php';

require_once __DIR__ . '/../src/http.php';
require_once __DIR__ . '/../src/db.php';

try {
    $pdo = create_pdo();
} catch (PDOException $e) {
    fwrite(STDERR, 'Cannot connect to MySQL: ' . $e->getMessage() . "\n");
    fwrite(STDERR, "Start MySQL in XAMPP and check backend/config.php.\n");
    exit(1);
}

/**
 * Add a column only when it does not exist yet, so the script stays safe on
 * databases created before the storefront fields were introduced.
 */
function ensure_column(PDO $pdo, string $column, string $definition): void
{
    $stmt = $pdo->query('SHOW COLUMNS FROM products LIKE ' . $pdo->quote($column));

    if (!$stmt->fetch()) {
        $pdo->exec("ALTER TABLE products ADD COLUMN `$column` $definition");
        echo "Added column: $column\n";
    }
}

$columns = [
    'compare_at_price' => 'DECIMAL(10,2) NULL AFTER price',
    'rating' => 'DECIMAL(3,2) NULL AFTER description',
    'review_count' => 'INT NOT NULL DEFAULT 0 AFTER rating',
    'is_featured' => 'TINYINT(1) NOT NULL DEFAULT 0 AFTER review_count',
    'sales_count' => 'INT NOT NULL DEFAULT 0 AFTER is_featured',
    'created_at' => 'DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP AFTER sales_count',
];

foreach ($columns as $column => $definition) {
    ensure_column($pdo, $column, $definition);
}

/**
 * Categories must exist before products reference them. This keeps the seeder
 * self-contained when migrate-categories.sql has not been run yet.
 */
$categoryColumns = $pdo->query('SHOW COLUMNS FROM categories')->fetchAll(PDO::FETCH_COLUMN);

if (in_array('name', $categoryColumns, true) && !in_array('name_en', $categoryColumns, true)) {
    $pdo->exec('ALTER TABLE categories CHANGE COLUMN `name` `name_en` VARCHAR(100) DEFAULT NULL');
    $categoryColumns = $pdo->query('SHOW COLUMNS FROM categories')->fetchAll(PDO::FETCH_COLUMN);
}

if (!in_array('name_vi', $categoryColumns, true)) {
    $pdo->exec('ALTER TABLE categories ADD COLUMN `name_vi` VARCHAR(100) DEFAULT NULL AFTER `name_en`');
}

$pdo->exec("UPDATE categories SET name_en = CONCAT('Category ', id) WHERE name_en IS NULL OR name_en = ''");
$pdo->exec("UPDATE categories SET slug = CONCAT('category-', id) WHERE slug IS NULL OR slug = ''");
$pdo->exec('ALTER TABLE categories MODIFY COLUMN `name_en` VARCHAR(100) NOT NULL');
$pdo->exec('ALTER TABLE categories MODIFY COLUMN `slug` VARCHAR(100) NOT NULL');

function category_seed_slug(string $name): string
{
    $slug = preg_replace('/[^a-z0-9]+/', '-', strtolower(trim($name))) ?? '';
    $slug = trim($slug, '-');

    return substr($slug !== '' ? $slug : 'category', 0, 90);
}

// [name_en, name_vi, slug, description]
$categories = [
    ['Printers', 'Máy in', 'printers', 'FDM and resin 3D printers.'],
    ['Filament', 'Nhựa in', 'filament', 'PLA, PETG, ABS, TPU and specialty filaments.'],
    ['Resin', 'Nhựa lỏng', 'resin', 'Standard, tough, flexible and castable resins.'],
    ['Accessories', 'Phụ kiện', 'accessories', 'Build plates, nozzles, tools and workshop gear.'],
    ['Parts & Upgrades', 'Linh kiện & Nâng cấp', 'parts-upgrades', 'Hotends, extruders, boards and printer upgrades.'],
    ['Printed Items', 'Sản phẩm in', 'printed-items', 'Ready-made 3D printed decor, gifts and models.'],
];

$findCategory = $pdo->prepare('SELECT id FROM categories WHERE name_en = ? LIMIT 1');
$updateCategory = $pdo->prepare('UPDATE categories SET name_vi = ?, description = ? WHERE id = ?');
$findCategorySlug = $pdo->prepare('SELECT id FROM categories WHERE slug = ? LIMIT 1');
$insertCategory = $pdo->prepare(
    'INSERT INTO categories (name_en, name_vi, slug, description) VALUES (?, ?, ?, ?)'
);

$categoryInserted = 0;
$categoryUpdated = 0;

foreach ($categories as [$nameEn, $nameVi, $slug, $description]) {
    $findCategory->execute([$nameEn]);
    $existingCategory = $findCategory->fetch();

    if ($existingCategory) {
        $updateCategory->execute([$nameVi, $description, (int) $existingCategory['id']]);
        $categoryUpdated++;
        continue;
    }

    $candidate = $slug;
    $suffix = 2;
    while (true) {
        $findCategorySlug->execute([$candidate]);
        if (!$findCategorySlug->fetch()) {
            break;
        }
        $candidate = $slug . '-' . $suffix;
        $suffix++;
    }

    $insertCategory->execute([$nameEn, $nameVi, $candidate, $description]);
    $categoryInserted++;
}

echo "Categories inserted: $categoryInserted\n";
echo "Categories updated:  $categoryUpdated\n";

// [name, price, compare_at_price, category, description, rating, reviews, featured, sales, days_ago]
// To wipe the old catalogue and reset ids, run backend/tools/seed-3d-products.sql first.
$products = [
    ['A1 Mini FDM Printer', 199.00, 249.00, 'Printers', '180x180x180 mm beginner printer with auto bed levelling.', 4.7, 412, 1, 380, 12],
    ['A1 FDM Printer', 299.00, 349.00, 'Printers', '256x256x256 mm bed, 500 mm/s, quiet operation.', 4.8, 356, 1, 290, 20],
    ['P1S Enclosed FDM Printer', 599.00, 699.00, 'Printers', 'Enclosed CoreXY with 600 mm/s and a camera.', 4.8, 241, 1, 164, 9],
    ['X1 Carbon FDM Printer', 1199.00, 1299.00, 'Printers', '350 C hotend, lidar scanning, multi-colour ready.', 4.9, 188, 1, 96, 26],
    ['Large-Format FDM Printer', 899.00, null, 'Printers', '400 x 400 x 450 mm build volume.', 4.6, 87, 0, 41, 44],
    ['CoreXY Speed Printer', 749.00, 849.00, 'Printers', 'Klipper-based CoreXY tuned for 700 mm/s.', 4.7, 132, 0, 73, 15],
    ['Budget Resin Printer 4K', 179.00, 219.00, 'Printers', '4K mono LCD, 135 x 80 x 150 mm.', 4.5, 298, 0, 221, 33],
    ['Resin Printer 8K', 379.00, 449.00, 'Printers', '8K mono LCD with 218 x 123 x 235 mm volume.', 4.7, 176, 1, 112, 8],
    ['Resin Printer 12K', 599.00, 699.00, 'Printers', '12K mono panel, 293 x 165 x 300 mm.', 4.8, 94, 0, 47, 21],
    ['IDEX Dual-Nozzle Printer', 1299.00, null, 'Printers', 'Independent dual extruders for soluble supports.', 4.5, 38, 0, 19, 58],
    ['Multicolour FDM Printer', 999.00, 1149.00, 'Printers', 'Four-spool automatic material system.', 4.6, 121, 0, 64, 17],
    ['Mini Resin Printer', 129.00, 159.00, 'Printers', 'Compact 2K mono printer for miniatures.', 4.3, 342, 0, 287, 47],
    ['Belt Printer (Conveyor)', 1499.00, 1699.00, 'Printers', 'Continuous belt for batch production.', 4.4, 27, 0, 12, 72],
    ['High-Temp Engineering Printer', 1899.00, 2199.00, 'Printers', '400 C hotend, PEEK/PEI capable, heated chamber.', 4.7, 31, 0, 9, 39],
    ['Refurbished FDM Printer', 149.00, 199.00, 'Printers', 'Tested refurbished unit with a 90-day warranty.', 4.1, 264, 0, 198, 61],

    ['PLA Filament 1 kg', 19.99, 24.99, 'Filament', 'Everyday PLA, tolerance +/-0.02 mm.', 4.6, 892, 1, 1240, 18],
    ['PLA+ Filament 1 kg', 22.99, 27.99, 'Filament', 'Tougher PLA blend with better layer adhesion.', 4.7, 641, 1, 980, 10],
    ['Matte PLA Filament 1 kg', 24.99, null, 'Filament', 'Matte finish that hides layer lines.', 4.5, 412, 0, 610, 24],
    ['Silk PLA Filament 1 kg', 26.99, 32.99, 'Filament', 'Glossy silk finish for display pieces.', 4.4, 386, 0, 495, 31],
    ['PETG Filament 1 kg', 23.99, 28.99, 'Filament', 'Durable, slightly flexible, low warp.', 4.7, 528, 1, 742, 14],
    ['ABS Filament 1 kg', 21.99, null, 'Filament', 'Engineering plastic for enclosed printers.', 4.2, 274, 0, 318, 52],
    ['ASA Filament 1 kg', 27.99, 33.99, 'Filament', 'UV-stable ABS alternative for outdoor parts.', 4.5, 196, 0, 221, 37],
    ['TPU Filament 0.5 kg', 29.99, 34.99, 'Filament', 'Flexible 95A shore for grips and gaskets.', 4.4, 241, 0, 288, 22],
    ['Nylon Filament 1 kg', 34.99, null, 'Filament', 'Strong, wear-resistant PA6 blend.', 4.3, 138, 0, 146, 66],
    ['Wood-Fill PLA 1 kg', 32.99, 38.99, 'Filament', 'PLA with 20% wood fibre and a sandable finish.', 4.2, 174, 0, 203, 43],
    ['Carbon-Fibre PLA 1 kg', 39.99, 46.99, 'Filament', 'Stiff CF-reinforced PLA for functional parts.', 4.6, 162, 0, 184, 29],
    ['Glow-in-the-Dark PLA 1 kg', 27.99, null, 'Filament', 'Phosphorescent pigment, prints like standard PLA.', 4.1, 219, 0, 264, 55],
    ['Filament Sample Pack 4 x 250 g', 34.99, 42.99, 'Filament', 'Four colours to test before buying full spools.', 4.5, 287, 1, 356, 16],
    ['Dual-Colour Silk PLA 1 kg', 31.99, 37.99, 'Filament', 'Two-tone silk spool with a colour shift.', 4.4, 131, 0, 158, 41],
    ['Recycled PLA Filament 1 kg', 21.99, 26.99, 'Filament', 'Made from recycled spools, +/-0.03 mm tolerance.', 4.3, 97, 0, 112, 74],

    ['Standard Resin 1 kg', 24.99, 29.99, 'Resin', 'Low-odour 405 nm resin for everyday prints.', 4.5, 341, 1, 428, 20],
    ['Water-Washable Resin 1 kg', 27.99, 33.99, 'Resin', 'Cleans with water instead of IPA.', 4.6, 264, 0, 302, 13],
    ['ABS-Like Resin 1 kg', 32.99, null, 'Resin', 'Impact-resistant resin for functional parts.', 4.6, 198, 1, 241, 27],
    ['Tough Resin 1 kg', 39.99, 46.99, 'Resin', 'High-elongation resin for snap-fit parts.', 4.7, 156, 0, 176, 34],
    ['Flexible Resin 1 kg', 44.99, 52.99, 'Resin', 'Rubber-like 80A resin for grips and seals.', 4.4, 112, 0, 128, 48],
    ['Castable Resin 500 g', 59.99, null, 'Resin', 'Burn-out resin for jewellery casting.', 4.5, 74, 0, 63, 62],
    ['High-Temp Resin 1 kg', 54.99, 62.99, 'Resin', 'Heat-resistant resin for moulds and inserts.', 4.6, 86, 0, 92, 39],
    ['Clear Resin 1 kg', 29.99, 35.99, 'Resin', 'Transparent resin that polishes to glass clarity.', 4.5, 214, 0, 238, 25],
    ['Grey Primer Resin 1 kg', 26.99, null, 'Resin', 'Grey pigmented resin ready for painting.', 4.4, 286, 1, 318, 11],
    ['Dental Model Resin 1 kg', 49.99, 57.99, 'Resin', 'Dimensionally stable resin for dental models.', 4.7, 68, 0, 71, 57],
    ['Jewellery Casting Resin 500 g', 64.99, 74.99, 'Resin', 'Fine-detail resin for lost-wax casting.', 4.6, 41, 0, 38, 69],
    ['Miniature Resin 1 kg', 31.99, 37.99, 'Resin', 'High-detail resin tuned for 28 mm figures.', 4.8, 327, 1, 402, 9],
    ['Low-Odour Resin 1 kg', 38.99, null, 'Resin', 'Reduced-fume formulation for home studios.', 4.3, 149, 0, 166, 45],
    ['Rapid Prototyping Resin 1 kg', 36.99, 43.99, 'Resin', 'Fast-curing resin for quick iterations.', 4.5, 121, 0, 137, 30],
    ['Resin Colour Sampler 4 x 250 g', 49.99, 59.99, 'Resin', 'Four colours in resealable bottles.', 4.4, 93, 0, 104, 36],

    ['Flexible Build Plate 235 mm', 19.99, 24.99, 'Accessories', 'Spring-steel plate with a removable magnetic base.', 4.7, 412, 1, 526, 15],
    ['PEI Build Plate 235 mm', 24.99, 29.99, 'Accessories', 'Textured PEI surface for strong first-layer grip.', 4.8, 356, 1, 431, 8],
    ['Filament Dry Box', 39.99, 49.99, 'Accessories', 'Sealed box with a hygrometer and desiccant.', 4.6, 287, 0, 318, 23],
    ['Filament Dryer 2-Spool', 59.99, 69.99, 'Accessories', 'Heated dryer for two 1 kg spools.', 4.7, 241, 0, 264, 12],
    ['Nozzle Kit 0.2-0.8 mm', 14.99, null, 'Accessories', 'Ten brass nozzles across five diameters.', 4.5, 528, 0, 687, 28],
    ['Hardened Steel Nozzle Set', 24.99, 29.99, 'Accessories', 'Abrasion-resistant nozzles for CF and wood filament.', 4.6, 318, 0, 362, 19],
    ['Deburring Tool Kit', 12.99, 15.99, 'Accessories', 'Handle plus ten replaceable deburring blades.', 4.4, 274, 0, 341, 44],
    ['3D Print Removal Tool Set', 9.99, null, 'Accessories', 'Spatulas and scrapers that will not scratch PEI.', 4.5, 612, 0, 794, 33],
    ['Digital Caliper 150 mm', 17.99, 21.99, 'Accessories', '0.01 mm resolution for tolerance checks.', 4.7, 386, 1, 452, 6],
    ['Digital Filament Scale', 19.99, 24.99, 'Accessories', 'Weighs spools to track remaining filament.', 4.3, 163, 0, 181, 51],
    ['Printer Enclosure Tent', 49.99, 59.99, 'Accessories', 'Fire-retardant tent for open-frame printers.', 4.2, 198, 0, 216, 38],
    ['Air Purifier for Enclosure', 79.99, 94.99, 'Accessories', 'HEPA and carbon filtration for enclosed printing.', 4.6, 121, 0, 133, 26],
    ['Isopropyl Alcohol 1 L', 11.99, null, 'Accessories', '99% IPA for resin and build-plate cleaning.', 4.6, 438, 0, 512, 17],
    ['Cleaning & Maintenance Kit', 22.99, 27.99, 'Accessories', 'Brushes, needles, tweezers and lubricant.', 4.5, 247, 0, 279, 32],
    ['3D Printer Toolbox Organizer', 15.99, 19.99, 'Accessories', 'Insert tray for nozzles, tools and spare parts.', 4.3, 176, 0, 192, 40],

    ['All-Metal Hotend', 34.99, 41.99, 'Parts & Upgrades', 'Bimetallic heatbreak rated to 300 C.', 4.7, 264, 1, 302, 13],
    ['High-Flow Hotend Kit', 59.99, 69.99, 'Parts & Upgrades', 'Volumetric flow up to 30 mm3/s.', 4.8, 187, 0, 204, 7],
    ['Direct Drive Extruder', 49.99, 59.99, 'Parts & Upgrades', 'Lightweight direct-drive conversion kit.', 4.6, 162, 0, 178, 22],
    ['Dual-Gear Extruder', 39.99, null, 'Parts & Upgrades', 'Hardened dual gears for consistent feeding.', 4.5, 148, 0, 161, 35],
    ['Silent Mainboard', 44.99, 54.99, 'Parts & Upgrades', 'TMC2209 drivers for near-silent motion.', 4.5, 173, 0, 189, 29],
    ['32-bit Control Board', 54.99, 64.99, 'Parts & Upgrades', 'Marlin/Klipper-ready board with Wi-Fi.', 4.6, 121, 0, 132, 41],
    ['Linear Rail Kit', 89.99, 109.99, 'Parts & Upgrades', 'MGN12 rails for X and Y axes.', 4.7, 76, 0, 81, 47],
    ['Belt Tensioner Kit', 18.99, 23.99, 'Parts & Upgrades', 'Tool-free tensioners for X and Y belts.', 4.4, 231, 0, 258, 24],
    ['Upgraded Bed Springs', 8.99, null, 'Parts & Upgrades', 'Stiffer springs that hold levelling longer.', 4.3, 348, 0, 402, 58],
    ['Magnetic Sheet Kit', 27.99, 33.99, 'Parts & Upgrades', 'Magnetic base plus a spare steel sheet.', 4.5, 194, 0, 216, 31],
    ['Camera Module for Monitoring', 49.99, 59.99, 'Parts & Upgrades', '1080p camera with night vision and timelapse.', 4.6, 143, 1, 157, 10],
    ['Filament Runout Sensor', 16.99, 20.99, 'Parts & Upgrades', 'Pauses the print when the spool runs out.', 4.5, 206, 0, 228, 36],
    ['Auto Bed Levelling Kit', 39.99, 47.99, 'Parts & Upgrades', 'Probe, mount and wiring for mesh levelling.', 4.7, 178, 1, 196, 18],
    ['Stepper Motor Set (5)', 64.99, null, 'Parts & Upgrades', 'Five NEMA 17 motors for rebuilds.', 4.4, 87, 0, 94, 64],
    ['Enclosure Heater Kit', 119.99, 139.99, 'Parts & Upgrades', '200 W heater and controller for ABS/ASA.', 4.3, 42, 0, 36, 71],

    ['Geometric Planter', 24.99, 29.99, 'Printed Items', 'Faceted planter with a drainage tray.', 4.8, 312, 1, 386, 9],
    ['Modular Desk Organizer', 29.99, 34.99, 'Printed Items', 'Stackable trays for pens, cards and cables.', 4.7, 264, 1, 302, 14],
    ['Articulated Dragon Figure', 39.99, 49.99, 'Printed Items', 'Print-in-place dragon with movable joints.', 4.9, 198, 1, 241, 5],
    ['Low-Poly Desk Lamp', 44.99, 54.99, 'Printed Items', 'Faceted shade with a warm LED bulb.', 4.6, 163, 0, 179, 21],
    ['Hexagonal Wall Planter Set', 34.99, null, 'Printed Items', 'Three interlocking wall planters.', 4.5, 142, 0, 157, 32],
    ['Cable Management Clips (20-pack)', 12.99, 15.99, 'Printed Items', 'Adhesive-backed clips in three sizes.', 4.6, 428, 0, 512, 17],
    ['Headphone Stand', 27.99, 33.99, 'Printed Items', 'Weighted stand with a cable channel.', 4.7, 231, 0, 258, 26],
    ['Controller Wall Mount', 19.99, 24.99, 'Printed Items', 'Wall mount for two game controllers.', 4.5, 186, 0, 204, 38],
    ['Phone Stand Trio', 17.99, null, 'Printed Items', 'Three viewing angles in one print.', 4.4, 274, 0, 306, 45],
    ['Lithophane Photo Frame', 32.99, 39.99, 'Printed Items', 'Photo revealed when backlit.', 4.8, 121, 1, 138, 11],
    ['Miniature Terrain Set', 49.99, 59.99, 'Printed Items', 'Six resin terrain pieces for tabletop games.', 4.7, 97, 0, 108, 29],
    ['Custom Keycap Set', 22.99, 27.99, 'Printed Items', 'Five resin keycaps in your chosen colourway.', 4.6, 164, 0, 181, 19],
    ['Puzzle Box Kit', 28.99, 34.99, 'Printed Items', 'Print-in-place puzzle box with a hidden latch.', 4.5, 143, 0, 156, 52],
    ['3D Printed Vase Set', 36.99, 44.99, 'Printed Items', 'Three spiral vases in matte PLA.', 4.7, 176, 0, 193, 24],
    ['Architectural Scale Model', 89.99, 109.99, 'Printed Items', 'Custom 1:100 building model, made to order.', 4.6, 54, 0, 47, 67],
];

$find = $pdo->prepare('SELECT id FROM products WHERE name = ? LIMIT 1');
$insert = $pdo->prepare(
    'INSERT INTO products
        (name, price, compare_at_price, image, category, description, rating, review_count, is_featured, sales_count, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)'
);
$update = $pdo->prepare(
    'UPDATE products
     SET price = ?, compare_at_price = ?, image = ?, category = ?, description = ?,
         rating = ?, review_count = ?, is_featured = ?, sales_count = ?, created_at = ?
     WHERE id = ?'
);

$inserted = 0;
$updated = 0;

foreach ($products as [$name, $price, $compareAt, $category, $description, $rating, $reviews, $featured, $sales, $daysAgo]) {
    $image = '/Logo.png';
    $createdAt = date('Y-m-d H:i:s', time() - ($daysAgo * 86400));

    $find->execute([$name]);
    $existing = $find->fetch();

    if ($existing) {
        $update->execute([
            $price, $compareAt, $image, $category, $description,
            $rating, $reviews, $featured, $sales, $createdAt, (int) $existing['id'],
        ]);
        $updated++;
        continue;
    }

    $insert->execute([
        $name, $price, $compareAt, $image, $category, $description,
        $rating, $reviews, $featured, $sales, $createdAt,
    ]);
    $inserted++;
}

echo "Products inserted: $inserted\n";
echo "Products updated:  $updated\n";
echo "Catalogue total:   " . (int) $pdo->query('SELECT COUNT(*) FROM products')->fetchColumn() . "\n";
