<?php
declare(strict_types=1);

$GLOBALS['app_config'] = require __DIR__ . '/../config.php';

require_once __DIR__ . '/http.php';
require_once __DIR__ . '/db.php';
require_once __DIR__ . '/handlers/auth.php';
require_once __DIR__ . '/handlers/products.php';

start_session();
