<?php
declare(strict_types=1);

const CATEGORY_NAME_MAX = 100;
const CATEGORY_DESCRIPTION_MAX = 1000;

/** Build a URL-safe slug from an English category name. */
function category_slugify(string $value): string
{
    $slug = strtolower(trim($value));
    $slug = preg_replace('/[^a-z0-9]+/', '-', $slug) ?? '';
    $slug = trim($slug, '-');

    if ($slug === '') {
        $slug = 'category';
    }

    return substr($slug, 0, 90);
}

function map_category(array $row): array
{
    return [
        'id' => (int) $row['id'],
        'name_en' => $row['name_en'],
        'name_vi' => $row['name_vi'] ?? null,
        'slug' => $row['slug'],
        'description' => $row['description'] ?? null,
        'product_count' => (int) ($row['product_count'] ?? 0),
    ];
}

function categories_find(int $id): ?array
{
    $stmt = db()->prepare(
        'SELECT c.id, c.name_en, c.name_vi, c.slug, c.description,
                (SELECT COUNT(*) FROM products p WHERE p.category = c.name_en) AS product_count
         FROM categories c
         WHERE c.id = ?
         LIMIT 1'
    );
    $stmt->execute([$id]);
    $row = $stmt->fetch();

    return $row ?: null;
}

function category_exists(string $nameEn): bool
{
    $stmt = db()->prepare('SELECT id FROM categories WHERE name_en = ? LIMIT 1');
    $stmt->execute([$nameEn]);

    return (bool) $stmt->fetch();
}

/** Public category list used by the storefront and the dashboard. */
function categories_list(): void
{
    $stmt = db()->query(
        'SELECT c.id, c.name_en, c.name_vi, c.slug, c.description,
                COUNT(p.id) AS product_count
         FROM categories c
         LEFT JOIN products p ON p.category = c.name_en
         GROUP BY c.id, c.name_en, c.name_vi, c.slug, c.description
         ORDER BY c.name_en ASC'
    );

    json(['items' => array_map('map_category', $stmt->fetchAll())]);
}

function categories_validate(array $data, ?array $current = null): array
{
    $nameEn = field($data, 'name_en');
    $nameVi = field($data, 'name_vi');
    $description = field($data, 'description');

    if ($nameEn === '' || mb_strlen($nameEn, 'UTF-8') > CATEGORY_NAME_MAX) {
        json_error(
            'Category name must be 1-' . CATEGORY_NAME_MAX . ' characters.',
            422,
            ['name_en' => 'Enter an English name.']
        );
    }

    if ($nameVi !== '' && mb_strlen($nameVi, 'UTF-8') > CATEGORY_NAME_MAX) {
        json_error(
            'Vietnamese name must be at most ' . CATEGORY_NAME_MAX . ' characters.',
            422,
            ['name_vi' => 'Vietnamese name is too long.']
        );
    }

    if (mb_strlen($description, 'UTF-8') > CATEGORY_DESCRIPTION_MAX) {
        json_error(
            'Description must be at most ' . CATEGORY_DESCRIPTION_MAX . ' characters.',
            422,
            ['description' => 'Description is too long.']
        );
    }

    $duplicateSql = 'SELECT id FROM categories WHERE name_en = ?';
    $duplicateParams = [$nameEn];
    if ($current) {
        $duplicateSql .= ' AND id <> ?';
        $duplicateParams[] = (int) $current['id'];
    }
    $duplicate = db()->prepare($duplicateSql . ' LIMIT 1');
    $duplicate->execute($duplicateParams);

    if ($duplicate->fetch()) {
        json_error(
            'A category with that English name already exists.',
            422,
            ['name_en' => 'This name is already used.']
        );
    }

    return [
        'name_en' => $nameEn,
        'name_vi' => $nameVi !== '' ? $nameVi : null,
        'description' => $description !== '' ? $description : null,
    ];
}

/** Find a free, stable slug for a new category. */
function category_unique_slug(string $nameEn): string
{
    $base = category_slugify($nameEn);
    $slug = $base;
    $suffix = 2;
    $check = db()->prepare('SELECT id FROM categories WHERE slug = ? LIMIT 1');

    while (true) {
        $check->execute([$slug]);
        if (!$check->fetch()) {
            return $slug;
        }

        $slug = substr($base, 0, 85) . '-' . $suffix;
        $suffix++;

        if ($suffix > 999) {
            return substr($base, 0, 80) . '-' . bin2hex(random_bytes(4));
        }
    }
}

function categories_create(): void
{
    require_admin();

    $fields = categories_validate(body());
    $slug = category_unique_slug($fields['name_en']);

    $stmt = db()->prepare(
        'INSERT INTO categories (name_en, name_vi, slug, description) VALUES (?, ?, ?, ?)'
    );
    $stmt->execute([$fields['name_en'], $fields['name_vi'], $slug, $fields['description']]);

    $category = categories_find((int) db()->lastInsertId());

    json(['created' => true, 'category' => $category ? map_category($category) : null], 201);
}

function categories_update(): void
{
    require_admin();

    $data = body();
    $id = (int) ($data['id'] ?? 0);
    if ($id <= 0) {
        json_error('Invalid category id.', 400);
    }

    $current = categories_find($id);
    if (!$current) {
        json_error('Category not found.', 404);
    }

    $fields = categories_validate($data, $current);
    $renamed = $fields['name_en'] !== $current['name_en'];

    $pdo = db();
    $pdo->beginTransaction();

    try {
        $stmt = $pdo->prepare(
            'UPDATE categories SET name_en = ?, name_vi = ?, description = ? WHERE id = ?'
        );
        $stmt->execute([
            $fields['name_en'],
            $fields['name_vi'],
            $fields['description'],
            $id,
        ]);

        if ($renamed) {
            // products.category stores the English name, so keep the rows in
            // sync when a category is renamed. The slug stays unchanged.
            $rename = $pdo->prepare('UPDATE products SET category = ? WHERE category = ?');
            $rename->execute([$fields['name_en'], $current['name_en']]);
        }

        $pdo->commit();
    } catch (Throwable $e) {
        $pdo->rollBack();
        throw $e;
    }

    $category = categories_find($id);

    json(['updated' => true, 'category' => $category ? map_category($category) : null]);
}

function categories_delete(): void
{
    require_admin();

    $data = body();
    $id = (int) ($data['id'] ?? 0);
    if ($id <= 0) {
        json_error('Invalid category id.', 400);
    }

    $current = categories_find($id);
    if (!$current) {
        json_error('Category not found.', 404);
    }

    $count = (int) $current['product_count'];
    if ($count > 0) {
        json_error(
            $count === 1
                ? 'This category is used by 1 product. Move it first.'
                : 'This category is used by ' . $count . ' products. Move them first.',
            409,
            ['product_count' => (string) $count]
        );
    }

    $stmt = db()->prepare('DELETE FROM categories WHERE id = ?');
    $stmt->execute([$id]);

    json(['deleted' => true, 'id' => $id]);
}
