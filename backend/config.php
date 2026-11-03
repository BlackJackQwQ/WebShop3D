<?php

/**
 * Backend configuration.
 *
 * Defaults match a stock XAMPP install (MySQL root without a password).
 * Override with environment variables if you set a root password.
 */
return [
    'db' => [
        'host' => getenv('DB_HOST') ?: '127.0.0.1',
        'port' => getenv('DB_PORT') ?: '3306',
        'name' => getenv('DB_NAME') ?: 'webshop3d',
        'user' => getenv('DB_USER') ?: 'root',
        'pass' => getenv('DB_PASS') !== false ? getenv('DB_PASS') : '',
    ],

    // Only these origins may call the API directly from a browser.
    // Requests proxied through Vite are same-origin and need no CORS entry.
    'allowed_origins' => [
        'http://localhost:5173',
        'http://127.0.0.1:5173',
    ],

    'session_name' => 'webshop3d_session',
];
