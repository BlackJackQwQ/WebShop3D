# WebShop3D backend (PHP + MySQL)

Minimal JSON API for the React frontend. It uses the **existing XAMPP MySQL**
database `webshop3d` and runs on PHP's built-in server, so there is nothing extra to install.

## 1. What has to be running

| Service | How | Check |
|---|---|---|
| MySQL | XAMPP Control Panel → **Start** MySQL | `Get-NetTCPConnection -LocalPort 3306 -State Listen` |
| PHP API | command below, port **8080** | open http://127.0.0.1:8080/api/health |
| React app | `npm run dev` in `frontend` (port 5173) | open http://localhost:5173 |

XAMPP's Apache is **not** required for this setup.

## 2. Start the API

From the project root (`C:\Users\hp\Videos\School\WebShop3D`):

```powershell
C:\xampp\php\php.exe -S 127.0.0.1:8080 -t backend/public
```

Keep that window open. You should see `Development Server (http://127.0.0.1:8080) started`.

Quick check in another terminal:

```powershell
Invoke-RestMethod http://127.0.0.1:8080/api/health
```

Expected (this one call proves PHP + MySQL + the `webshop3d` tables all work):

```text
ok : True
php : 8.2.12
database: @{connected=True; name=webshop3d; accounts=1; products=0}
```

If `connected` is `False`, MySQL is not running or `backend/config.php` has the wrong password.

## 3. Demo account (test login right away)

A seeded account already exists:

| Field | Value |
|---|---|
| Username | `demo` |
| Email | `demo@webshop3d.local` |
| Password | `Demo1234` |

Either value works in the login form. Re-create or reset it at any time:

```powershell
C:\xampp\php\php.exe backend\tools\seed-demo.php
```

Custom credentials:

```powershell
C:\xampp\php\php.exe backend\tools\seed-demo.php myname me@example.com MyPass123
```

The script is idempotent: running it again updates the same row, and it stores a
bcrypt hash (never the plain password).

## 4. Start the frontend

```powershell
cd frontend
npm run dev
```

The Vite config proxies every `/api/...` request to `http://127.0.0.1:8080`, so the
browser only talks to port 5173 and the session cookie works normally.

> If the dev server was already running before `vite.config.js` was changed, restart it.

## 5. Endpoints

| Method | Path | Body / query | Result |
|---|---|---|---|
| GET | `/api/health` | – | `{ ok, php, database: { connected, name, accounts, products } }` |
| POST | `/api/auth/register` | `username`, `email`, `password`, `first_name?`, `last_name?` | `201 { user }` + session |
| POST | `/api/auth/login` | `identifier` (username or email), `password`, `remember?` | `200 { user }` + session |
| POST | `/api/auth/logout` | – | `200 { ok: true }` |
| GET | `/api/auth/me` | – | `200 { user }` or `401` |
| GET | `/api/products` | `q?`, `category?`, `limit?` (max 60), `offset?` | `{ items, total, limit, offset }` — each item includes `compare_at_price`, `rating`, `review_count`, `is_featured`, `sales_count`, `created_at` |
| POST | `/api/products/update` | `id`, `name`, `price`, `category?`, `image?` | `{ updated: true, id }` — admin/owner only |
| POST | `/api/products/delete` | `id` | `{ deleted: true, id }` — admin/owner only |
| GET | `/api/accounts` | `q?` | `{ items }` — **owner only** |
| POST | `/api/accounts/update` | `id`, `role?` (`user`\|`admin`\|`owner`), `is_active?` | `{ updated: true, account }` — **owner only** |

### Admin / Owner workspace

`/admin` and `/owner` both render the same role-aware dashboard. The page builds
its sections from the signed-in role:

- **Admin** — overview, products.
- **Owner** — overview, products, accounts & roles.

The accounts endpoints reject admin accounts with `403`. Owners cannot demote or
deactivate themselves, and the API refuses to remove the last active owner.


Errors always look like:

```json
{ "error": { "message": "Incorrect username/email or password.", "fields": { "password": "..." } } }
```

`fields` is only present on validation errors and maps 1:1 to the form inputs.

## 6. Database credentials

Edit `backend/config.php`, or set environment variables before starting PHP:

```powershell
$env:DB_PASS = "your-root-password"
C:\xampp\php\php.exe -S 127.0.0.1:8080 -t backend/public
```

Defaults: host `127.0.0.1`, port `3306`, database `webshop3d`, user `root`, empty password.

The API only reads/writes these columns:

- `accounts`: `id, username, email, password_hash, first_name, last_name, profile_picture, role, is_active, created_at, updated_at, last_login`
- `products`: `id, name, price, compare_at_price, image, category, description, rating, review_count, is_featured, sales_count, created_at`

## 7. Seed the demo catalogue

The storefront shows a built-in demo catalogue when the `products` table is
empty, but the Admin/Owner workspace and the API use the real table. Seed it
once so both views match:

```powershell
C:\xampp\php\php.exe backend\tools\seed-products.php
```

The script:

- adds the storefront columns (`compare_at_price`, `rating`, `review_count`,
  `is_featured`, `sales_count`, `created_at`) when they are missing;
- inserts 24 demo products across the six storefront categories;
- is safe to run repeatedly — rows are matched by name and updated, not duplicated.

`GET /api/products` then returns `total: 24`, and the Home page switches from
demo fallback to real API data automatically.

## 8. Troubleshooting

| Symptom | Cause / fix |
|---|---|
| `Cannot reach the API` in the browser | PHP server is not running, or it is on another port. Start it on 8080 (or update `vite.config.js`). |
| `Cannot connect to MySQL` | MySQL is stopped. Start it in XAMPP Control Panel. |
| `/api/health` returns `database.connected: false` | MySQL is stopped or `backend/config.php` credentials are wrong. |
| Demo login says "Incorrect username/email or password" | Reset the account: `C:\xampp\php\php.exe backend\tools\seed-demo.php` |
| `Access denied for user 'root'` | Root has a password. Set `DB_PASS` (see section 5). |
| `Port 8080 already in use` | Use another port and change the proxy target in `frontend/vite.config.js`. |
| Login succeeds but the nav still shows "Log In" | Hard refresh (`Ctrl + F5`); the session cookie is set on login. |
| `Unable to find the wrapper "mysql"` | Use `pdo_mysql` (the API already does); no change needed. |

## 9. Notes

- Passwords are stored with `password_hash()` (bcrypt) and checked with `password_verify()`.
- Sessions are server-side, cookie is `HttpOnly` + `SameSite=Lax`.
- CORS is limited to localhost origins, and the Vite proxy avoids CORS entirely.
- `backend/public/.htaccess` is only used if you serve the folder through Apache instead:

```apache
Alias /api "C:/Users/hp/Videos/School/WebShop3D/backend/public"
<Directory "C:/Users/hp/Videos/School/WebShop3D/backend/public">
    AllowOverride All
    Require all granted
</Directory>
```
