<?php
declare(strict_types=1);

const ACCOUNT_ROLES = ['user', 'admin', 'owner'];

function accounts_list(): void
{
    require_owner();

    $search = trim((string) ($_GET['q'] ?? ''));
    $where = '';
    $params = [];

    if ($search !== '') {
        $where = ' WHERE (username LIKE ? OR email LIKE ? OR first_name LIKE ? OR last_name LIKE ?)';
        $like = '%' . $search . '%';
        $params = [$like, $like, $like, $like];
    }

    $stmt = db()->prepare(
        'SELECT id, username, email, first_name, last_name, profile_picture, role, is_active, created_at, last_login
         FROM accounts' . $where . '
         ORDER BY id ASC
         LIMIT 200'
    );
    $stmt->execute($params);

    json(['items' => array_map('map_account', $stmt->fetchAll())]);
}

function accounts_update(): void
{
    require_owner();

    $data = body();
    $id = (int) ($data['id'] ?? 0);
    if ($id <= 0) {
        json_error('Invalid account id.', 400);
    }

    $role = isset($data['role']) ? strtolower(trim((string) $data['role'])) : null;
    $hasActive = array_key_exists('is_active', $data);
    $isActive = $hasActive ? (bool) $data['is_active'] : null;

    if ($role === null && !$hasActive) {
        json_error('Nothing to update.', 422);
    }

    if ($role !== null && !in_array($role, ACCOUNT_ROLES, true)) {
        json_error('Invalid role.', 422, ['role' => 'Choose user, admin or owner.']);
    }

    $target = fetch_account($id);

    $currentId = current_account_id();
    $isSelf = $currentId !== null && $currentId === $id;

    $willLoseOwner = (string) $target['role'] === 'owner'
        && (($role !== null && $role !== 'owner') || $isActive === false);

    if ($isSelf && $willLoseOwner) {
        json_error('You cannot remove your own owner access.', 403);
    }

    if ($willLoseOwner) {
        $owners = (int) db()->query(
            "SELECT COUNT(*) FROM accounts WHERE role = 'owner' AND is_active = 1"
        )->fetchColumn();

        if ($owners <= 1) {
            json_error('At least one active owner is required.', 409);
        }
    }

    $fields = [];
    $params = [];

    if ($role !== null) {
        $fields[] = 'role = ?';
        $params[] = $role;
    }

    if ($hasActive) {
        $fields[] = 'is_active = ?';
        $params[] = $isActive ? 1 : 0;
    }

    $params[] = $id;

    $stmt = db()->prepare('UPDATE accounts SET ' . implode(', ', $fields) . ' WHERE id = ?');
    $stmt->execute($params);

    json(['updated' => true, 'account' => fetch_account($id)]);
}
