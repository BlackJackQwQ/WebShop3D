<?php
declare(strict_types=1);

function auth_google(): void
{
    $data = body();

    $email = isset($data['email']) ? trim((string) $data['email']) : '';
    $firstName = isset($data['first_name']) ? trim((string) $data['first_name']) : '';
    $lastName = isset($data['last_name']) ? trim((string) $data['last_name']) : '';
    $googleId = isset($data['google_id']) ? trim((string) $data['google_id']) : '';

    if ($email === '' || !filter_var($email, FILTER_VALIDATE_EMAIL)) {
        json_error('Invalid email from Google.', 422, ['email' => 'Invalid email.']);
    }

    $pdo = db();
    $stmt = $pdo->prepare('SELECT * FROM accounts WHERE email = ? LIMIT 1');
    $stmt->execute([$email]);
    $existing = $stmt->fetch();

    if ($existing) {
        session_regenerate_id(true);
        $_SESSION['account_id'] = (int) $existing['id'];
        db()->prepare('UPDATE accounts SET last_login = NOW() WHERE id = ?')->execute([(int) $existing['id']]);
        json([
            'user' => map_account($existing),
            'needs_setup' => empty($existing['password_hash']),
        ]);
        return;
    }

    // New Google user: create with no password_hash (Google handles auth)
    $username = strtolower(str_replace('@', '_', $email));
    $username = substr(preg_replace('/[^a-z0-9_]/', '', $username), 0, 50);
    if ($username === '' || strlen($username) < 3) {
        $username = 'user_' . (int) $pdo->query('SELECT MAX(id) FROM accounts')->fetchColumn() + 1;
    }

    // Make username unique
    $base = $username;
    $i = 1;
    while (true) {
        $stmt = $pdo->prepare('SELECT id FROM accounts WHERE username = ? LIMIT 1');
        $stmt->execute([$username]);
        if (!$stmt->fetch()) break;
        $username = $base . '_' . $i;
        $i++;
    }

    try {
        $stmt = $pdo->prepare(
            'INSERT INTO accounts (username, email, password_hash, first_name, last_name, role, is_active) VALUES (?, ?, NULL, ?, ?, \'user\', 1)'
        );
        $stmt->execute([
            $username,
            $email,
            $firstName !== '' ? $firstName : null,
            $lastName !== '' ? $lastName : null,
        ]);
    } catch (PDOException $e) {
        if ((int) ($e->errorInfo[1] ?? 0) === 1062) {
            json_error('Username or email already exists.', 409);
        }
        throw $e;
    }

    $id = (int) $pdo->lastInsertId();
    session_regenerate_id(true);
    $_SESSION['account_id'] = $id;

    json([
        'user' => fetch_account($id),
        'needs_setup' => true,
    ], 201);
}
