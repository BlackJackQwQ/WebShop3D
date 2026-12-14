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

For a fresh database, import the canonical schema once:

```powershell
mysql -u root -p webshop3d < ../schema.sql
```

## Test

The contract suite asserts the exact behaviour of the PHP API, including error
messages that the frontend matches in `frontend/src/auth/errors.js`.

```powershell
$env:API_URL="http://127.0.0.1:3100/api"
npm test
```

That runs 18 read-only tests (13 contract + 5 rate-limit).

Mutating tests (login, sessions, RBAC, checkout, admin order updates and image
upload) are opt-in because they write to the database and uploads folder:

```powershell
$env:RUN_MUTATIONS="1"
$env:TEST_USERNAME="admin"; $env:TEST_PASSWORD="TestPass123!"
$env:TEST_USER_USERNAME="buyer"; $env:TEST_USER_PASSWORD="TestPass123!"
npm test
```

With mutations enabled the suite has 29 tests. The credentials match
`test/fixture.sql`; never run this mode against production.

CI starts MariaDB, loads `../schema.sql` and `test/fixture.sql`, then runs all
29 tests with the same environment variables.

## Rate limiting

Login, registration, Google sign-in, profile changes and the newsletter use an
in-process sliding-window limiter (`src/rate-limit.js`) with no extra dependency.
Failed logins are counted per client IP (default 30 / 15 min) and per identifier
(default 10 / 15 min); a successful login clears the identifier bucket. Responses
over the limit are `429` with the usual JSON error envelope, `Retry-After` and
`RateLimit-*` headers.

Limits are configurable through `RATE_LIMIT_*` variables (see `.env.example`).
`RATE_LIMIT_DISABLED=1` turns throttling off for local debugging only. The
counters live in one Node process, so they reset on restart; add Nginx
`limit_req`/`fail2ban` if a network-level layer is needed.

## Google sign-in

`POST /api/auth/google` accepts only a Google ID token in the `credential`
field. It is verified with `google-auth-library` (`GOOGLE_CLIENT_ID` must be
set); the email, first name and last name are read from the verified payload,
never from client fields. Unverified emails are rejected. If
`GOOGLE_CLIENT_ID` is empty the endpoint returns `503`, so a missing
configuration fails closed instead of trusting the request body.

## CSRF protection

Unsafe requests (`POST`, `PUT`, `PATCH`, `DELETE`) that come from a browser or
carry a session cookie need a double-submit token:

- cookie: `webshop3d_csrf` (readable, `SameSite=Lax`, `Secure` on HTTPS)
- header: `X-CSRF-Token`
- bootstrap: `GET /api/auth/csrf` returns `{ "csrf_token": "..." }` and sets the cookie

`Origin`/`Referer` are checked against the same allowlist as CORS. The React
client reads the cookie and sends the header automatically, retrying once after
refreshing the token. The contract suite bootstraps the cookie/header itself.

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
