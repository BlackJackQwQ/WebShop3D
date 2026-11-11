<?php
declare(strict_types=1);

/**
 * Seeds a small demo catalogue and adds the product columns the storefront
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

// [name, price, compare_at_price, category, description, rating, reviews, featured, sales, days_ago]
$products = [
    ['Studio Headphones', 129.00, 169.00, 'Audio', 'Closed-back studio headphones with a balanced response.', 4.8, 214, 1, 180, 40],
    ['Wireless Earbuds', 79.00, 99.00, 'Audio', 'Compact earbuds with active noise cancelling.', 4.6, 386, 0, 240, 8],
    ['Bluetooth Speaker', 59.00, null, 'Audio', 'Portable speaker with a 12-hour battery.', 4.4, 142, 0, 120, 65],
    ['USB Microphone', 99.00, 119.00, 'Audio', 'Cardioid USB microphone for calls and recording.', 4.7, 118, 1, 90, 3],

    ['Mechanical Keyboard', 119.00, 149.00, 'Keyboards', 'Hot-swappable mechanical keyboard with tactile switches.', 4.8, 302, 1, 210, 20],
    ['Compact 65% Keyboard', 89.00, null, 'Keyboards', 'Space-saving layout with wireless connectivity.', 4.5, 176, 0, 160, 5],
    ['Low-Profile Keyboard', 139.00, 159.00, 'Keyboards', 'Slim aluminium keyboard for desktop setups.', 4.3, 88, 0, 70, 55],
    ['PBT Keycap Set', 39.00, 49.00, 'Keyboards', 'Durable PBT keycaps in a neutral colourway.', 4.6, 264, 0, 300, 12],

    ['27" 4K Monitor', 349.00, 429.00, 'Monitors', 'Colour-accurate 4K display with USB-C input.', 4.7, 156, 1, 95, 30],
    ['Ultrawide Monitor', 499.00, 599.00, 'Monitors', '34-inch ultrawide panel for multitasking.', 4.6, 97, 0, 60, 90],
    ['Portable Monitor', 199.00, null, 'Monitors', 'USB-C travel monitor with a magnetic cover.', 4.4, 183, 0, 140, 7],
    ['165Hz Gaming Monitor', 279.00, 329.00, 'Monitors', 'Fast 1440p panel with adaptive sync.', 4.7, 141, 0, 110, 2],

    ['Ergonomic Mouse', 49.00, 59.00, 'Accessories', 'Vertical mouse with programmable buttons.', 4.6, 412, 1, 260, 18],
    ['USB-C Hub', 69.00, null, 'Accessories', 'Seven-in-one hub with HDMI and card readers.', 4.5, 228, 0, 190, 4],
    ['Laptop Stand', 45.00, 55.00, 'Accessories', 'Adjustable aluminium stand for laptops.', 4.3, 131, 0, 150, 70],
    ['Desk Mat', 29.00, null, 'Accessories', 'Large stitched desk mat with a smooth surface.', 4.7, 356, 0, 320, 25],

    ['1TB NVMe SSD', 109.00, 139.00, 'Storage', 'Gen4 NVMe drive with fast sequential reads.', 4.8, 274, 1, 230, 14],
    ['2TB Portable SSD', 179.00, 209.00, 'Storage', 'Pocket-sized SSD for backups and travel.', 4.6, 119, 0, 100, 6],
    ['128GB Flash Drive', 19.00, null, 'Storage', 'Compact USB-C flash drive for everyday files.', 4.2, 508, 0, 400, 45],
    ['4TB NAS Drive', 159.00, null, 'Storage', 'Reliable drive built for always-on storage.', 4.5, 64, 0, 55, 100],

    ['4K Webcam', 89.00, 109.00, 'Cameras', '4K webcam with auto-framing and dual mics.', 4.5, 198, 1, 170, 9],
    ['Mirrorless Camera', 649.00, 749.00, 'Cameras', 'Compact mirrorless body with a 24MP sensor.', 4.8, 82, 0, 40, 35],
    ['Action Camera', 249.00, 299.00, 'Cameras', 'Waterproof action camera with stabilisation.', 4.6, 126, 0, 85, 1],
    ['Ring Light Kit', 59.00, null, 'Cameras', 'Adjustable ring light with a desk mount.', 4.1, 94, 0, 130, 60],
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
