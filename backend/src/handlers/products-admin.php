<?php
declare(strict_types=1);

function products_update(): void
{
    require_admin();

    $data = body();
    $id = (int) ($data['id'] ?? 0);
    if ($id <= 0) {
        json_error('Invalid product id.', 400);
    }

    $name = isset($data['name']) ? trim((string) $data['name']) : '';
    $price = isset($data['price']) ? (float) $data['price'] : 0.0;
    $image = isset($data['image']) ? trim((string) $data['image']) : '';
    $category = isset($data['category']) ? trim((string) $data['category']) : '';

    if ($name === '' || strlen($name) > 100) {
        json_error('Product name must be 1-100 characters.', 422, ['name' => 'Invalid product name.']);
    }

    $stmt = db()->prepare(
        'UPDATE products SET name = ?, price = ?, image = ?, category = ? WHERE id = ?'
    );
    $stmt->execute([$name, $price, $image !== '' ? $image : null, $category !== '' ? $category : null, $id]);

    if ($stmt->rowCount() === 0) {
        json_error('Product not found.', 404);
    }

    json(['updated' => true, 'id' => $id]);
}

function products_delete(): void
{
    require_admin();

    $data = body();
    $id = (int) ($data['id'] ?? 0);
    if ($id <= 0) {
        json_error('Invalid product id.', 400);
    }

    $stmt = db()->prepare('DELETE FROM products WHERE id = ?');
    $stmt->execute([$id]);

    if ($stmt->rowCount() === 0) {
        json_error('Product not found.', 404);
    }

    json(['deleted' => true, 'id' => $id]);
}
