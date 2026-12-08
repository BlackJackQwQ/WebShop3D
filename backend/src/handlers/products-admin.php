<?php
declare(strict_types=1);

require_once __DIR__ . '/categories.php';

const PRODUCT_UPLOAD_MAX_BYTES = 5 * 1024 * 1024;

/**
 * Validate an image path or URL. Returns null for "no image".
 */
function product_image_value(array $data): ?string
{
    $image = field($data, 'image');

    if ($image === '') {
        return null;
    }

    if (strlen($image) > 255) {
        json_error('Image path must be 255 characters or fewer.', 422, [
            'image' => 'Image path is too long.',
        ]);
    }

    if (preg_match('#^https?://#i', $image)) {
        if (filter_var($image, FILTER_VALIDATE_URL) === false) {
            json_error('Enter a valid image URL.', 422, [
                'image' => 'Invalid image URL.',
            ]);
        }

        return $image;
    }

    if ($image[0] !== '/' || str_contains($image, '..') || preg_match('/\s/', $image)) {
        json_error('Use an uploaded image path or a full http(s) URL.', 422, [
            'image' => 'Invalid image path.',
        ]);
    }

    return $image;
}

/**
 * Normalise and validate the editable product fields.
 *
 * @return array{name:string,price:float,compare_at_price:?float,image:?string,category:?string,description:?string,is_featured:int}
 */
function product_payload(array $data): array
{
    $name = field($data, 'name');
    if ($name === '' || mb_strlen($name, 'UTF-8') > 100) {
        json_error('Product name must be 1-100 characters.', 422, ['name' => 'Invalid product name.']);
    }

    if (!array_key_exists('price', $data) || !is_numeric($data['price'])) {
        json_error('Enter a product price.', 422, ['price' => 'Invalid price.']);
    }

    $price = (float) $data['price'];
    if ($price < 0) {
        json_error('Price must be 0 or more.', 422, ['price' => 'Invalid price.']);
    }

    $compareAt = null;
    $rawCompare = $data['compare_at_price'] ?? null;
    if ($rawCompare !== null && $rawCompare !== '') {
        if (!is_numeric($rawCompare)) {
            json_error('Compare-at price must be a number.', 422, [
                'compare_at_price' => 'Invalid compare-at price.',
            ]);
        }

        $compareAt = (float) $rawCompare;
        if ($compareAt < 0) {
            json_error('Compare-at price must be 0 or more.', 422, [
                'compare_at_price' => 'Invalid compare-at price.',
            ]);
        }
    }

    $category = field($data, 'category');
    if ($category !== '' && !category_exists($category)) {
        json_error('Choose an existing category.', 422, [
            'category' => 'Unknown category.',
        ]);
    }

    $description = field($data, 'description');
    if (mb_strlen($description, 'UTF-8') > 5000) {
        json_error('Description must be at most 5000 characters.', 422, [
            'description' => 'Description is too long.',
        ]);
    }

    return [
        'name' => $name,
        'price' => $price,
        'compare_at_price' => $compareAt,
        'image' => product_image_value($data),
        'category' => $category !== '' ? $category : null,
        'description' => $description !== '' ? $description : null,
        'is_featured' => !empty($data['is_featured']) ? 1 : 0,
    ];
}

function product_find(int $id): ?array
{
    $stmt = db()->prepare('SELECT id, name FROM products WHERE id = ? LIMIT 1');
    $stmt->execute([$id]);
    $row = $stmt->fetch();

    return $row ?: null;
}

function products_create(): void
{
    require_admin();

    $payload = product_payload(body());

    $stmt = db()->prepare(
        'INSERT INTO products
            (name, price, compare_at_price, image, category, description,
             rating, review_count, is_featured, sales_count, created_at)
         VALUES (?, ?, ?, ?, ?, ?, NULL, 0, ?, 0, NOW())'
    );
    $stmt->execute([
        $payload['name'],
        $payload['price'],
        $payload['compare_at_price'],
        $payload['image'],
        $payload['category'],
        $payload['description'],
        $payload['is_featured'],
    ]);

    $id = (int) db()->lastInsertId();

    json(['created' => true, 'id' => $id], 201);
}

function products_update(): void
{
    require_admin();

    $data = body();
    $id = (int) ($data['id'] ?? 0);
    if ($id <= 0) {
        json_error('Invalid product id.', 400);
    }

    if (!product_find($id)) {
        json_error('Product not found.', 404);
    }

    $payload = product_payload($data);

    $stmt = db()->prepare(
        'UPDATE products
         SET name = ?, price = ?, compare_at_price = ?, image = ?, category = ?,
             description = ?, is_featured = ?
         WHERE id = ?'
    );
    $stmt->execute([
        $payload['name'],
        $payload['price'],
        $payload['compare_at_price'],
        $payload['image'],
        $payload['category'],
        $payload['description'],
        $payload['is_featured'],
        $id,
    ]);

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

    $product = product_find($id);
    if (!$product) {
        json_error('Product not found.', 404);
    }

    $orders = db()->prepare('SELECT COUNT(*) FROM order_items WHERE product_id = ?');
    $orders->execute([$id]);
    $orderCount = (int) $orders->fetchColumn();

    if ($orderCount > 0) {
        json_error(
            $orderCount === 1
                ? 'This product appears in 1 order and cannot be deleted.'
                : 'This product appears in ' . $orderCount . ' orders and cannot be deleted.',
            409,
            ['order_count' => (string) $orderCount]
        );
    }

    $pdo = db();
    $pdo->beginTransaction();

    try {
        // Cart and review rows reference the product, so clear them first.
        $pdo->prepare('DELETE FROM cart_items WHERE product_id = ?')->execute([$id]);
        $pdo->prepare('DELETE FROM reviews WHERE product_id = ?')->execute([$id]);
        $pdo->prepare('DELETE FROM products WHERE id = ?')->execute([$id]);
        $pdo->commit();
    } catch (Throwable $e) {
        $pdo->rollBack();
        throw $e;
    }

    json(['deleted' => true, 'id' => $id]);
}

function products_upload_image(): void
{
    require_admin();

    $file = $_FILES['file'] ?? null;
    if (!is_array($file)) {
        json_error('Choose an image to upload.', 422, ['file' => 'No file received.']);
    }

    $error = (int) ($file['error'] ?? UPLOAD_ERR_NO_FILE);
    if ($error !== UPLOAD_ERR_OK) {
        json_error('Upload failed. Try a smaller image.', 422, ['file' => 'Upload failed.']);
    }

    if ((int) ($file['size'] ?? 0) > PRODUCT_UPLOAD_MAX_BYTES) {
        json_error('Images must be 5 MB or smaller.', 422, ['file' => 'Image is too large.']);
    }

    $mime = (new finfo(FILEINFO_MIME_TYPE))->file($file['tmp_name'] ?? '') ?: '';
    $allowed = [
        'image/jpeg' => 'jpg',
        'image/png' => 'png',
        'image/webp' => 'webp',
        'image/gif' => 'gif',
    ];

    if (!isset($allowed[$mime])) {
        json_error('Upload a JPEG, PNG, WebP or GIF image.', 422, [
            'file' => 'Unsupported image type.',
        ]);
    }

    $directory = dirname(__DIR__, 2) . '/public/uploads/products';
    if (!is_dir($directory) && !mkdir($directory, 0775, true) && !is_dir($directory)) {
        json_error('Could not create the upload folder.', 500);
    }

    $filename = 'product-' . date('Ymd-His') . '-' . bin2hex(random_bytes(4)) . '.' . $allowed[$mime];
    $target = $directory . '/' . $filename;

    if (!move_uploaded_file($file['tmp_name'], $target)) {
        json_error('Could not save the uploaded image.', 500);
    }

    json([
        'url' => '/uploads/products/' . $filename,
        'mime' => $mime,
        'size' => (int) $file['size'],
    ], 201);
}
