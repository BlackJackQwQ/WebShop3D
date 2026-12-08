<?php
declare(strict_types=1);

const PRODUCT_SELECT = 'SELECT p.*, c.slug AS category_slug,
        c.name_en AS category_name_en, c.name_vi AS category_name_vi
     FROM products p
     LEFT JOIN categories c ON c.name_en = p.category';

function move_product(array $row): array
{
    return [
        'id' => (int) $row['id'],
        'name' => $row['name'],
        'price' => $row['price'] !== null ? (float) $row['price'] : null,
        'compare_at_price' => isset($row['compare_at_price']) && $row['compare_at_price'] !== null
            ? (float) $row['compare_at_price']
            : null,
        'image' => $row['image'],
        'category' => $row['category'],
        'category_slug' => $row['category_slug'] ?? null,
        'category_name_en' => $row['category_name_en'] ?? $row['category'],
        'category_name_vi' => $row['category_name_vi'] ?? null,
        'description' => $row['description'],
        'rating' => isset($row['rating']) && $row['rating'] !== null ? (float) $row['rating'] : null,
        'review_count' => (int) ($row['review_count'] ?? 0),
        'is_featured' => (int) ($row['is_featured'] ?? 0),
        'sales_count' => (int) ($row['sales_count'] ?? 0),
        'created_at' => $row['created_at'] ?? null,
    ];
}

function products_show(int $id): void
{
    if ($id < 1) {
        json_error('Product not found.', 404);
    }

    $stmt = db()->prepare(PRODUCT_SELECT . ' WHERE p.id = ? LIMIT 1');
    $stmt->execute([$id]);
    $row = $stmt->fetch();

    if (!$row) {
        json_error('Product not found.', 404);
    }

    json(['item' => move_product($row)]);
}

/** Resolve a category filter that may be a slug or an English name. */
function products_resolve_category(string $value): string
{
    $stmt = db()->prepare('SELECT name_en FROM categories WHERE slug = ? LIMIT 1');
    $stmt->execute([$value]);
    $row = $stmt->fetch();

    return $row ? $row['name_en'] : $value;
}

function products_list(): void
{
    $search = trim((string) ($_GET['q'] ?? ''));
    $category = trim((string) ($_GET['category'] ?? ''));
    $limit = min(200, max(1, (int) ($_GET['limit'] ?? 24)));
    $offset = max(0, (int) ($_GET['offset'] ?? 0));

    $where = [];
    $params = [];

    if ($search !== '') {
        $where[] = '(p.name LIKE ? OR p.description LIKE ?)';
        $params[] = '%' . $search . '%';
        $params[] = '%' . $search . '%';
    }

    if ($category !== '') {
        $where[] = 'p.category = ?';
        $params[] = products_resolve_category($category);
    }

    $sqlWhere = $where ? ' WHERE ' . implode(' AND ', $where) : '';

    $stmt = db()->prepare('SELECT COUNT(*) FROM products p' . $sqlWhere);
    $stmt->execute($params);
    $total = (int) $stmt->fetchColumn();

    $stmt = db()->prepare(
        PRODUCT_SELECT . $sqlWhere . '
         ORDER BY p.id DESC
         LIMIT ' . $limit . ' OFFSET ' . $offset
    );
    $stmt->execute($params);

    json([
        'items' => array_map('move_product', $stmt->fetchAll()),
        'total' => $total,
        'limit' => $limit,
        'offset' => $offset,
    ]);
}
