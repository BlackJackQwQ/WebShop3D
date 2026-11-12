<?php
declare(strict_types=1);

/**
 * Newsletter subscriptions.
 *
 * The table is created on first use so an existing local database keeps
 * working without a separate migration step.
 */
function newsletter_subscribe(): void
{
    $data = body();
    $email = strtolower(trim((string) ($data['email'] ?? '')));

    if ($email === '' || strlen($email) > 120 || !filter_var($email, FILTER_VALIDATE_EMAIL)) {
        json_error('Enter a valid email address.', 422, ['email' => 'Enter a valid email address.']);
    }

    $pdo = db();
    $pdo->exec(
        'CREATE TABLE IF NOT EXISTS newsletter_subscribers (
            id INT UNSIGNED NOT NULL AUTO_INCREMENT,
            email VARCHAR(120) NOT NULL,
            created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
            PRIMARY KEY (id),
            UNIQUE KEY uniq_newsletter_email (email)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci'
    );

    $stmt = $pdo->prepare('INSERT IGNORE INTO newsletter_subscribers (email) VALUES (?)');
    $stmt->execute([$email]);

    json(['ok' => true, 'already_subscribed' => $stmt->rowCount() === 0]);
}
