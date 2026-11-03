<?php
declare(strict_types=1);

function move_product(array $row): array
{
    return [
        'id' => (int) $row['id'],
        'name' => $row['name'],
        'price' => $row['price'] !== null ? (float) $row['price'] : null,
        'image' => $row['image'],
        'category' => $row['category'],
        'description' => $row['description'],
    ];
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
        'SELECT id, name, price, image, category, description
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
