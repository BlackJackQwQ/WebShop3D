<?php
declare(strict_types=1);

/**
 * Build a PDO connection to the configured MySQL database.
 *
 * @throws PDOException when MySQL is unreachable or credentials are wrong.
 */
function create_pdo(): PDO
{
    $cfg = config()['db'];
    $dsn = sprintf(
        'mysql:host=%s;port=%s;dbname=%s;charset=utf8mb4',
        $cfg['host'],
        $cfg['port'],
        $cfg['name']
    );

    return new PDO($dsn, $cfg['user'], $cfg['pass'], [
        PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
        PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
        PDO::ATTR_EMULATE_PREPARES => false,
    ]);
}

/** Shared PDO connection for request handlers. */
function db(): PDO
{
    static $pdo = null;

    if ($pdo instanceof PDO) {
        return $pdo;
    }

    try {
        $pdo = create_pdo();
    } catch (PDOException $e) {
        error_log('[api] database connection failed: ' . $e->getMessage());
        json_error(
            'Cannot connect to MySQL. Check that MySQL is running in XAMPP and that backend/config.php matches your credentials.',
            500
        );
    }

    return $pdo;
}
