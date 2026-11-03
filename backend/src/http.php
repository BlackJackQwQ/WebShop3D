<?php
declare(strict_types=1);

function config(): array
{
    return $GLOBALS['app_config'];
}

/** Send a JSON response and stop. */
function json(array $data, int $status = 200): never
{
    http_response_code($status);
    header('Content-Type: application/json; charset=utf-8');
    echo json_encode($data, JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE);
    exit;
}

/** Send a JSON error response and stop. */
function json_error(string $message, int $status = 400, ?array $fields = null): never
{
    $payload = ['error' => ['message' => $message]];
    if ($fields) {
        $payload['error']['fields'] = $fields;
    }
    json($payload, $status);
}

/** Decode the JSON request body. */
function body(): array
{
    $raw = file_get_contents('php://input');
    if ($raw === false || trim($raw) === '') {
        return [];
    }

    $data = json_decode($raw, true);
    if (!is_array($data)) {
        json_error('Request body must be valid JSON.', 400);
    }

    return $data;
}

function cors(): void
{
    $origin = $_SERVER['HTTP_ORIGIN'] ?? '';
    $allowed = config()['allowed_origins'];

    $isLocalhost = (bool) preg_match('#^http://(localhost|127\.0\.0\.1)(:\d+)?$#', $origin);
    if ($origin !== '' && (in_array($origin, $allowed, true) || $isLocalhost)) {
        header('Access-Control-Allow-Origin: ' . $origin);
        header('Access-Control-Allow-Credentials: true');
        header('Access-Control-Allow-Headers: Content-Type');
        header('Access-Control-Allow-Methods: GET, POST, OPTIONS');
        header('Vary: Origin');
    }

    if (($_SERVER['REQUEST_METHOD'] ?? 'GET') === 'OPTIONS') {
        http_response_code(204);
        exit;
    }
}

function start_session(): void
{
    session_name(config()['session_name']);

    session_set_cookie_params([
        'lifetime' => 0,
        'path' => '/',
        'httponly' => true,
        'samesite' => 'Lax',
        'secure' => !empty($_SERVER['HTTPS']),
    ]);

    session_start();
}

function current_account_id(): ?int
{
    return isset($_SESSION['account_id']) ? (int) $_SESSION['account_id'] : null;
}

/** Read a trimmed string field from a decoded body. */
function field(array $data, string $key): string
{
    return trim((string) ($data[$key] ?? ''));
}
