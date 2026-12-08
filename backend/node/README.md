# WebShop3D Node API

A 1:1 port of the PHP API in `backend/src/handlers/`. Same routes, verbs, JSON
shapes, error strings, cookie name, bcrypt hashes and upload rules. The React
frontend needs no changes.

## Run locally

```powershell
$env:DB_HOST="127.0.0.1"; $env:DB_PORT="3306"
$env:DB_NAME="webshop3d"; $env:DB_USER="root"; $env:DB_PASS=""
$env:PORT="3100"
npm start
```

API base: `http://127.0.0.1:3100/api`

## Test

The contract suite asserts the exact behaviour of the PHP API, including error
messages that the frontend matches in `frontend/src/auth/errors.js`.

```powershell
$env:API_URL="http://127.0.0.1:3100/api"
npm test
```

Mutating tests (login, session, logout) are opt-in:

```powershell
$env:RUN_MUTATIONS="1"; $env:TEST_USERNAME="admin"; $env:TEST_PASSWORD="admin"
npm test
```

CI starts MariaDB, loads `test/fixture.sql` and runs the read-only suite.

## Differences from PHP (intentional)

| Item | PHP | Node |
|---|---|---|
| Runtime version in `/api/health` | `php: "8.3.6"` | `php: "not applicable (node)"`, plus `node: process.version` |
| Server-side session lifetime | PHP file sessions, `session.gc_maxlifetime` | `node_sessions` MySQL table, 24 h, or 30 days with `remember` |
| Session creation on login | `session_regenerate_id(true)` | new 64-hex id in `node_sessions`, same cookie name and flags |
| Log location | PHP error log | `journalctl -u webshop3d-api` |

Everything else — including the `has_password: false` quirk of `GET /accounts`
and the immutable category slug — is preserved deliberately.

## Production

See `deploy/README.md` sections 6b and 12 for the systemd unit, environment
file and the PHP rollback switch.
