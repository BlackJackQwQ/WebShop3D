<?php
declare(strict_types=1);

/**
 * Creates (or resets) a bare-bones account so login can be tested.
 *
 * Usage:
 *   C:\xampp\php\php.exe backend/tools/seed-demo.php
 *   C:\xampp\php\php.exe backend/tools/seed-demo.php demo demo@webshop3d.local Demo1234
 *
 * CLI only. Safe to run repeatedly: it updates the demo row instead of duplicating it.
 */

if (PHP_SAPI !== 'cli') {
    http_response_code(403);
    exit('This script can only be run from the command line.');
}

$GLOBALS['app_config'] = require __DIR__ . '/../config.php';

require_once __DIR__ . '/../src/http.php';
require_once __DIR__ . '/../src/db.php';

$username = $argv[1] ?? 'demo';
$email = $argv[2] ?? 'demo@webshop3d.local';
$password = $argv[3] ?? 'Demo1234';
$firstName = $argv[4] ?? 'Demo';
$lastName = $argv[5] ?? 'Account';

if (!preg_match('/^[A-Za-z0-9._-]{3,50}$/', $username)) {
    fwrite(STDERR, "Username must be 3-50 characters (letters, numbers, dot, dash, underscore).\n");
    exit(1);
}

if (!filter_var($email, FILTER_VALIDATE_EMAIL)) {
    fwrite(STDERR, "Email address is not valid.\n");
    exit(1);
}

if (strlen($password) < 8) {
    fwrite(STDERR, "Password must be at least 8 characters.\n");
    exit(1);
}

try {
    $pdo = create_pdo();
} catch (PDOException $e) {
    fwrite(STDERR, "Cannot connect to MySQL: " . $e->getMessage() . "\n");
    fwrite(STDERR, "Start MySQL in XAMPP and check backend/config.php.\n");
    exit(1);
}

$hash = password_hash($password, PASSWORD_DEFAULT);

$stmt = $pdo->prepare('SELECT id FROM accounts WHERE username = ? OR email = ? LIMIT 1');
$stmt->execute([$username, $email]);
$existing = $stmt->fetch();

if ($existing) {
    $stmt = $pdo->prepare(
        'UPDATE accounts
         SET username = ?, email = ?, password_hash = ?, first_name = ?, last_name = ?, role = \'user\', is_active = 1
         WHERE id = ?'
    );
    $stmt->execute([$username, $email, $hash, $firstName, $lastName, $existing['id']]);
    $action = 'updated';
    $id = (int) $existing['id'];
} else {
    $stmt = $pdo->prepare(
        'INSERT INTO accounts (username, email, password_hash, first_name, last_name, role, is_active)
         VALUES (?, ?, ?, ?, ?, \'user\', 1)'
    );
    $stmt->execute([$username, $email, $hash, $firstName, $lastName]);
    $action = 'created';
    $id = (int) $pdo->lastInsertId();
}

echo "Demo account {$action}.\n";
echo "  id       : {$id}\n";
echo "  username : {$username}\n";
echo "  email    : {$email}\n";
echo "  password : {$password}\n";
echo "\nLog in with the username or the email above.\n";
