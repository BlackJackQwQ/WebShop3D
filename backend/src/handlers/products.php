<?php
declare(strict_types=1);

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

    $stmt = db()->prepare('SELECT * FROM products WHERE id = ? LIMIT 1');
    $stmt->execute([$id]);
    $row = $stmt->fetch();

    if (!$row) {
        json_error('Product not found.', 404);
    }

    json(['item' => move_product($row)]);
}

function products_list(): void
{
    $search = trim((string) ($_GET['q'] ?? ''));
    $category = trim((string) ($_GET['category'] ?? ''));
    $limit = min(60, max(1, (int) ($_GET['limit'] ?? 24)));
    $offset = max(0, (int) ($_GET['offset'] ?? 0));

    $where = [];
    $params = [];

    if ($search !== '') {
        $where[] = '(name LIKE ? OR description LIKE ?)';
        $params[] = '%' . $search . '%';
        $params[] = '%' . $search . '%';
    }

    if ($category !== '') {
        $where[] = 'category = ?';
        $params[] = $category;
    }

    $sqlWhere = $where ? ' WHERE ' . implode(' AND ', $where) : '';

    $stmt = db()->prepare('SELECT COUNT(*) FROM products' . $sqlWhere);
    $stmt->execute($params);
    $total = (int) $stmt->fetchColumn();

    $stmt = db()->prepare(
        'SELECT *
         FROM products' . $sqlWhere . '
         ORDER BY id DESC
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
