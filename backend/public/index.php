<?php
declare(strict_types=1);

/**
 * API front controller.
 *
 * Local dev (recommended):
 *   C:\xampp\php\php.exe -S 127.0.0.1:8080 -t backend/public
 *   then call http://127.0.0.1:8080/api/...
 *
 * Apache (optional):
 *   Alias /api "C:/Users/hp/Videos/School/WebShop3D/backend/public"
 *   and enable AllowOverride / mod_rewrite for that directory.
 */

require_once __DIR__ . '/../src/bootstrap.php';

cors();

$method = $_SERVER['REQUEST_METHOD'] ?? 'GET';
$path = parse_url($_SERVER['REQUEST_URI'] ?? '/', PHP_URL_PATH) ?: '/';

// Allow both /api/... (through the Vite proxy) and /... (direct).
if (str_starts_with($path, '/api')) {
    $path = substr($path, 4);
}
$path = '/' . trim($path, '/');

try {
    if ($method === 'GET' && ($path === '/' || $path === '/health')) {
        $database = ['connected' => false];

        try {
            $pdo = create_pdo();
            $database = [
                'connected' => true,
                'name' => config()['db']['name'],
                'accounts' => (int) $pdo->query('SELECT COUNT(*) FROM accounts')->fetchColumn(),
                'products' => (int) $pdo->query('SELECT COUNT(*) FROM products')->fetchColumn(),
            ];
        } catch (PDOException $e) {
            error_log('[api] health check failed: ' . $e->getMessage());
            $database['error'] = 'MySQL is not reachable. Start it in XAMPP and check backend/config.php.';
        }

        json(['ok' => $database['connected'], 'php' => PHP_VERSION, 'database' => $database]);
    }

    if ($path === '/auth/register' && $method === 'POST') {
        auth_register();
    }

    if ($path === '/auth/login' && $method === 'POST') {
        auth_login();
    }

    if ($path === '/auth/logout' && $method === 'POST') {
        auth_logout();
    }

    if ($path === '/auth/me' && $method === 'GET') {
        auth_me();
    }

    if ($path === '/products' && $method === 'GET') {
        products_list();
    }

    if ($method === 'GET' && preg_match('#^/products/(\d+)$#', $path, $matches)) {
        products_show((int) $matches[1]);
    }

    if ($path === '/newsletter' && $method === 'POST') {
        require_once __DIR__ . '/../src/handlers/newsletter.php';
        newsletter_subscribe();
    }

    if ($path === '/products/create' && $method === 'POST') {
        require_once __DIR__ . '/../src/handlers/products-admin.php';
        products_create();
    }

    if ($path === '/products/update' && $method === 'POST') {
        require_once __DIR__ . '/../src/handlers/products-admin.php';
        products_update();
    }

    if ($path === '/products/delete' && $method === 'POST') {
        require_once __DIR__ . '/../src/handlers/products-admin.php';
        products_delete();
    }

    if ($path === '/products/upload-image' && $method === 'POST') {
        require_once __DIR__ . '/../src/handlers/products-admin.php';
        products_upload_image();
    }

    if ($path === '/categories' && $method === 'GET') {
        require_once __DIR__ . '/../src/handlers/categories.php';
        categories_list();
    }

    if ($path === '/categories/create' && $method === 'POST') {
        require_once __DIR__ . '/../src/handlers/categories.php';
        categories_create();
    }

    if ($path === '/categories/update' && $method === 'POST') {
        require_once __DIR__ . '/../src/handlers/categories.php';
        categories_update();
    }

    if ($path === '/categories/delete' && $method === 'POST') {
        require_once __DIR__ . '/../src/handlers/categories.php';
        categories_delete();
    }

    if ($path === '/auth/update-password' && $method === 'POST') {
        require_once __DIR__ . '/../src/handlers/auth-update.php';
        auth_update_password();
    }

    if ($path === '/auth/update-username' && $method === 'POST') {
        require_once __DIR__ . '/../src/handlers/auth-update.php';
        auth_update_username();
    }

    if ($path === '/accounts' && $method === 'GET') {
        require_once __DIR__ . '/../src/handlers/accounts-admin.php';
        accounts_list();
    }

    if ($path === '/accounts/update' && $method === 'POST') {
        require_once __DIR__ . '/../src/handlers/accounts-admin.php';
        accounts_update();
    }

    if ($path === '/auth/google' && $method === 'POST') {
        require_once __DIR__ . '/../src/handlers/auth-google.php';
        auth_google();
    }

    json_error('Not found: ' . $method . ' ' . $path, 404);
} catch (Throwable $e) {
    error_log('[api] unhandled error: ' . $e->getMessage() . ' in ' . $e->getFile() . ':' . $e->getLine());
    json_error('Server error. Check the PHP error log for details.', 500);
}
