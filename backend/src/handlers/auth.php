<?php
declare(strict_types=1);

const USERNAME_PATTERN = '/^[A-Za-z0-9._-]{3,50}$/';

function map_account(array $row): array
{
    return [
        'id' => (int) $row['id'],
        'username' => $row['username'],
        'email' => $row['email'],
        'first_name' => $row['first_name'],
        'last_name' => $row['last_name'],
        'profile_picture' => $row['profile_picture'],
        'role' => $row['role'],
        'is_active' => (bool) $row['is_active'],
        'has_password' => !empty($row['password_hash']),
        'created_at' => $row['created_at'],
        'last_login' => $row['last_login'],
    ];
}

function fetch_account(int $id): array
{
    $stmt = db()->prepare(
        'SELECT id, username, email, password_hash, first_name, last_name, profile_picture, role, is_active, created_at, last_login
         FROM accounts
         WHERE id = ?
         LIMIT 1'
    );
    $stmt->execute([$id]);
    $row = $stmt->fetch();

    if (!$row) {
        json_error('Account not found.', 404);
    }

    return map_account($row);
}

function require_admin(): void
{
    $id = current_account_id();
    if ($id === null) {
        json_error('Not authenticated.', 401);
    }

    $stmt = db()->prepare('SELECT role, is_active FROM accounts WHERE id = ? LIMIT 1');
    $stmt->execute([$id]);
    $account = $stmt->fetch();

    if (!$account || !(int) $account['is_active']) {
        json_error('Account is inactive or missing.', 403);
    }

    if (!in_array((string) $account['role'], ['admin', 'owner'], true)) {
        json_error('Administrator access required.', 403);
    }
}

function require_owner(): void
{
    $id = current_account_id();
    if ($id === null) {
        json_error('Not authenticated.', 401);
    }

    $stmt = db()->prepare('SELECT role, is_active FROM accounts WHERE id = ? LIMIT 1');
    $stmt->execute([$id]);
    $account = $stmt->fetch();

    if (!$account || !(int) $account['is_active']) {
        json_error('Account is inactive or missing.', 403);
    }

    if ((string) $account['role'] !== 'owner') {
        json_error('Owner access required.', 403);
    }
}

function auth_register(): void
{
    $data = body();

    $username = field($data, 'username');
    $email = field($data, 'email');
    $password = (string) ($data['password'] ?? '');
    $firstName = field($data, 'first_name');
    $lastName = field($data, 'last_name');

    $fields = [];

    if (!preg_match(USERNAME_PATTERN, $username)) {
        $fields['username'] = '3-50 characters: letters, numbers, dot, dash or underscore.';
    }

    if ($email === '' || strlen($email) > 100 || !filter_var($email, FILTER_VALIDATE_EMAIL)) {
        $fields['email'] = 'Enter a valid email address.';
    }

    if (strlen($password) < 8 || !preg_match('/[A-Za-z]/', $password) || !preg_match('/\d/', $password)) {
        $fields['password'] = 'Use at least 8 characters with a letter and a number.';
    }

    if (mb_strlen($firstName) > 50) {
        $fields['first_name'] = 'Max 50 characters.';
    }

    if (mb_strlen($lastName) > 50) {
        $fields['last_name'] = 'Max 50 characters.';
    }

    if ($fields) {
        json_error('Please fix the highlighted fields.', 422, $fields);
    }

    $pdo = db();

    $stmt = $pdo->prepare('SELECT username, email FROM accounts WHERE username = ? OR email = ? LIMIT 1');
    $stmt->execute([$username, $email]);
    $existing = $stmt->fetch();

    if ($existing) {
        $conflict = [];
        if (strcasecmp((string) $existing['username'], $username) === 0) {
            $conflict['username'] = 'That username is already taken.';
        }
        if (strcasecmp((string) $existing['email'], $email) === 0) {
            $conflict['email'] = 'That email is already registered.';
        }
        json_error('This account already exists.', 409, $conflict ?: null);
    }

    try {
        $stmt = $pdo->prepare(
            'INSERT INTO accounts (username, email, password_hash, first_name, last_name, role, is_active)
             VALUES (?, ?, ?, ?, ?, \'user\', 1)'
        );
        $stmt->execute([
            $username,
            $email,
            password_hash($password, PASSWORD_DEFAULT),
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

    json(['user' => fetch_account($id)], 201);
}

function auth_login(): void
{
    $data = body();

    $identifier = field($data, 'identifier');
    $password = (string) ($data['password'] ?? '');

    $fields = [];
    if ($identifier === '') {
        $fields['identifier'] = 'Enter your username or email.';
    }
    if ($password === '') {
        $fields['password'] = 'Enter your password.';
    }
    if ($fields) {
        json_error('Please fix the highlighted fields.', 422, $fields);
    }

    $stmt = db()->prepare('SELECT * FROM accounts WHERE username = ? OR email = ? LIMIT 1');
    $stmt->execute([$identifier, $identifier]);
    $account = $stmt->fetch();

    if (
        !$account
        || empty($account['password_hash'])
        || !password_verify($password, (string) $account['password_hash'])
    ) {
        json_error('Incorrect username/email or password.', 401);
    }

    if (!(int) $account['is_active']) {
        json_error('This account has been deactivated.', 403);
    }

    db()->prepare('UPDATE accounts SET last_login = NOW() WHERE id = ?')->execute([$account['id']]);

    session_regenerate_id(true);
    $_SESSION['account_id'] = (int) $account['id'];

    // "Remember me" turns the session cookie into a 30-day persistent cookie.
    if (!empty($data['remember'])) {
        $params = session_get_cookie_params();
        setcookie(session_name(), session_id(), [
            'expires' => time() + 60 * 60 * 24 * 30,
            'path' => $params['path'] ?? '/',
            'domain' => $params['domain'] ?? '',
            'secure' => (bool) ($params['secure'] ?? false),
            'httponly' => (bool) ($params['httponly'] ?? true),
            'samesite' => $params['samesite'] ?? 'Lax',
        ]);
    }

    json(['user' => fetch_account((int) $account['id'])]);
}

function auth_logout(): void
{
    $_SESSION = [];

    if (ini_get('session.use_cookies')) {
        $params = session_get_cookie_params();
        setcookie(session_name(), '', [
            'expires' => time() - 42000,
            'path' => $params['path'] ?? '/',
            'domain' => $params['domain'] ?? '',
            'secure' => (bool) ($params['secure'] ?? false),
            'httponly' => (bool) ($params['httponly'] ?? true),
            'samesite' => $params['samesite'] ?? 'Lax',
        ]);
    }

    session_destroy();

    json(['ok' => true]);
}

function auth_me(): void
{
    $id = current_account_id();
    if ($id === null) {
        json_error('Not signed in.', 401);
    }

    $user = fetch_account($id);

    if (!$user['is_active']) {
        json_error('This account has been deactivated.', 403);
    }

    json(['user' => $user]);
}
