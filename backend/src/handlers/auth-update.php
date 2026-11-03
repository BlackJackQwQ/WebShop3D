<?php
declare(strict_types=1);

function auth_update_password(): void
{
    $data = body();
    $current = (string) ($data['current_password'] ?? '');
    $password = (string) ($data['password'] ?? '');
    $confirm = (string) ($data['confirm'] ?? '');

    if (strlen($password) < 8 || !preg_match('/[A-Za-z]/', $password) || !preg_match('/\d/', $password)) {
        json_error('Use at least 8 characters with a letter and a number.', 422, ['password' => 'Too weak.']);
    }
    if ($password !== $confirm) {
        json_error('Passwords do not match.', 422, ['confirm' => 'Passwords do not match.']);
    }

    $id = current_account_id();
    if ($id === null) {
        json_error('Not authenticated.', 401);
    }

    $stmt = db()->prepare('SELECT password_hash FROM accounts WHERE id = ? LIMIT 1');
    $stmt->execute([$id]);
    $account = $stmt->fetch();
    if (!$account) {
        json_error('Account not found.', 404);
    }

    // Google-created accounts may not have a password yet. Once one exists,
    // the current password must be supplied before it can be changed.
    $existingHash = $account['password_hash'] ?? null;
    if (!empty($existingHash)) {
        if ($current === '' || !password_verify($current, (string) $existingHash)) {
            json_error('Current password is incorrect.', 422, ['current_password' => 'Incorrect password.']);
        }
    }

    $hash = password_hash($password, PASSWORD_DEFAULT);
    $stmt = db()->prepare('UPDATE accounts SET password_hash = ?, updated_at = NOW() WHERE id = ?');
    $stmt->execute([$hash, $id]);

    json(['updated' => true]);
}

function auth_update_username(): void
{
    $data = body();
    $username = isset($data['username']) ? trim((string) $data['username']) : '';

    if ($username === '' || strlen($username) < 3 || strlen($username) > 50) {
        json_error('Username must be 3-50 characters.', 422);
    }

    if (empty($_SESSION['account_id'])) {
        json_error('Not authenticated.', 401);
    }

    // Check username uniqueness
    $stmt = db()->prepare('SELECT id FROM accounts WHERE username = ? AND id != ? LIMIT 1');
    $stmt->execute([$username, $_SESSION['account_id']]);
    if ($stmt->fetch()) {
        json_error('Username already taken.', 409);
    }

    $stmt = db()->prepare('UPDATE accounts SET username = ?, updated_at = NOW() WHERE id = ?');
    $stmt->execute([$username, $_SESSION['account_id']]);

    json(['updated' => true]);
}
