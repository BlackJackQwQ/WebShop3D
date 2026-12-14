# WebShop3D backend (PHP + MySQL)

Minimal JSON API for the React frontend. It uses the **existing XAMPP MySQL**
database `webshop3d` and runs on PHP's built-in server, so there is nothing extra to install.

> Production deployment (VPS, Nginx, GitHub Actions, backups) is documented in
> [`deploy/README.md`](../deploy/README.md).

## 1. What has to be running

| Service | How | Check |
|---|---|---|
| MySQL | XAMPP Control Panel → **Start** MySQL | `Get-NetTCPConnection -LocalPort 3306 -State Listen` |
| PHP API | `node run-dev.js`, or the manual command in section 2 | open http://127.0.0.1:8080/api/health |
| React app | `node run-dev.js` from the project root (starts both servers) | open http://localhost:5173 |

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
database: @{connected=True; name=webshop3d; accounts=4; products=90}
```

If `connected` is `False`, MySQL is not running or `backend/config.php` has the wrong password.

### 2.1. Node API alternative (server-side JavaScript)

The Node API lives in `backend/node/` and implements the same `/api` contract. It uses the same MySQL database and now serves `/uploads` locally as well.

From the project root, start Vite and the Node API together:

```powershell
node run-dev.js --node
```

The runner picks a free port (default `3000`), points the Vite proxy at it, and serves uploaded images from `backend/public/uploads`. Set `API_PORT` for the API port and `PORT` for Vite; set `PHP_BIN` if `php` is not on `PATH`.

Manual start (after setting `DB_HOST`, `DB_PORT`, `DB_NAME`, `DB_USER`, `DB_PASS` if they differ from the XAMPP defaults):

```powershell
cd backend\node
node src/server.js
```

The Node API creates any missing tables on startup, so it can run against the same `webshop3d` database as PHP. For a fresh install, `backend/schema.sql` is the canonical schema for all 9 tables (import once with `mysql ... webshop3d < backend/schema.sql`).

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

From the project root, the one-command option starts the PHP API and Vite together:

```powershell
node run-dev.js
```

Add `--node` to use the Node API instead of PHP:

```powershell
node run-dev.js --node
```

Or run the frontend on its own:

```powershell
cd frontend
npm run dev
```

The Vite config proxies every `/api/...` and `/uploads/...` request to `http://127.0.0.1:8080`, so
the browser only talks to port 5173, the session cookie works normally, and uploaded
product images load without extra configuration.

> If the dev server was already running before `vite.config.js` was changed, restart it.

## 5. Endpoints

| Method | Path | Body / query | Result |
|---|---|---|---|
| GET | `/api/health` | – | `{ ok, php, database: { connected, name, accounts, products } }` |
| POST | `/api/auth/register` | `username`, `email`, `password`, `first_name?`, `last_name?` | `201 { user }` + session |
| POST | `/api/auth/login` | `identifier` (username or email), `password`, `remember?` | `200 { user }` + session |
| POST | `/api/auth/logout` | – | `200 { ok: true }` |
| GET | `/api/auth/me` | – | `200 { user }` or `401` |
| GET | `/api/products` | `q?`, `category?` (slug), `limit?` (max 60), `offset?` | `{ items, total, limit, offset }` — each item includes `compare_at_price`, `category_slug`, `category_name_en`, `category_name_vi`, `rating`, `review_count`, `is_featured`, `sales_count`, `created_at` |
| GET | `/api/products/{id}` | – | `{ item }` with the same fields, or `404` |
| POST | `/api/products/create` | `name`, `price`, `category`, `compare_at_price?`, `image?`, `description?`, `is_featured?` | `201 { id }` — admin/owner only |
| POST | `/api/products/update` | `id`, `name`, `price`, `category?`, `compare_at_price?`, `image?`, `description?`, `is_featured?` | `{ updated: true, id }` — admin/owner only |
| POST | `/api/products/delete` | `id` | `{ deleted: true, id }` — admin/owner only; `409` while the product is in an order |
| POST | `/api/products/upload-image` | multipart `file` (JPEG/PNG/WebP/GIF, max 5 MB) | `201 { url, mime, size }` — admin/owner only, stores under `backend/public/uploads/products/` |
| GET | `/api/categories` | – | `{ items }` — each category includes `id`, `name_en`, `name_vi`, `slug`, `description`, `product_count` |
| POST | `/api/categories/create` | `name_en`, `name_vi?`, `description?` | `201 { category }` — admin/owner only; slug is generated from `name_en` |
| POST | `/api/categories/update` | `id`, `name_en`, `name_vi?`, `description?` | `{ updated: true, category }` — admin/owner only; renaming also updates matching product rows |
| POST | `/api/categories/delete` | `id` | `{ deleted: true, id }` — admin/owner only; `409` while products use the category |
| GET | `/api/accounts` | `q?` | `{ items }` — **owner only** |
| POST | `/api/accounts/update` | `id`, `role?` (`user`\|`admin`\|`owner`), `is_active?` | `{ updated: true, account }` — **owner only** |

### Admin / Owner workspace

`/admin` and `/owner` both render the same role-aware dashboard. The page builds
its sections from the signed-in role:

- **Admin** — overview, products, categories.
- **Owner** — overview, products, categories, accounts & roles.

The accounts endpoints reject admin accounts with `403`. Owners cannot demote or
deactivate themselves, and the API refuses to remove the last active owner.

Category endpoints allow both admin and owner accounts. A category rename updates
every product that used the old English name in the same transaction, and a
category can only be deleted once no products reference it. Product deletion is
blocked while the product appears in `order_items`.

Uploaded images are stored in `backend/public/uploads/products/` and served from
`/uploads/products/<file>`. The folder is git-ignored, so uploads are runtime
data: keep the directory writable and include it in backups if needed.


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
- `categories`: `id, name_en, name_vi, slug, description`

`products.image` stores either a `/uploads/...` path returned by the upload
endpoint or an external image URL; an empty value falls back to the store logo.
`products.category` stores the English category name and is kept in sync by the
category update endpoint.

## 7. Seed the catalog and categories

The storefront no longer ships sample products: an empty `products` table renders
empty sections, and an API failure shows a retry notice. Seed the database so the
storefront, catalog and workspace all have data.

Run the steps in order from the project root.

**1. Migrate the categories table** (creates it or upgrades a legacy `name` column):

```powershell
C:\xampp\mysql\bin\mysql.exe -u root --default-character-set=utf8mb4 -D webshop3d < backend/tools/migrate-categories.sql
```

**2. Seed the six bilingual categories:**

```powershell
C:\xampp\mysql\bin\mysql.exe -u root --default-character-set=utf8mb4 -D webshop3d < backend/tools/seed-categories.sql
```

**3. Seed the 3D-printer catalog — pick one:**

```powershell
# Reset + bulk insert 90 products (deletes existing product rows first)
C:\xampp\mysql\bin\mysql.exe -u root --default-character-set=utf8mb4 -D webshop3d -e "source backend/tools/seed-3d-products.sql"

# Or upsert the same catalog through PHP without deleting unrelated rows
C:\xampp\php\php.exe backend\tools\seed-products.php
```

Both product seeders are safe to re-run. The SQL file deletes existing products
before inserting, so back up custom rows first; the PHP seeder adds missing
storefront columns and matches products by name, updating instead of duplicating.

After seeding, `GET /api/products` returns `total: 90` and `GET /api/categories`
returns six categories with `product_count: 15` each.

## 8. Troubleshooting

| Symptom | Cause / fix |
|---|---|
| `Cannot reach the API` in the browser | PHP server is not running, or it is on another port. Start it on 8080 (or update `vite.config.js`). |
| `Cannot connect to MySQL` | MySQL is stopped. Start it in XAMPP Control Panel. |
| `/api/health` returns `database.connected: false` | MySQL is stopped or `backend/config.php` credentials are wrong. |
| Demo login says "Incorrect username/email or password" | Reset the account: `C:\xampp\php\php.exe backend\tools\seed-demo.php` |
| `Access denied for user 'root'` | Root has a password. Set `DB_PASS` (see section 5). |
| `Port 8080 already in use` | Use another port and change the proxy target in `frontend/vite.config.js`. |
| Image upload returns `422 Unsupported image type` | Only JPEG, PNG, WebP and GIF are accepted; check the file extension and MIME type. |
| Image upload returns `413` | The file is larger than the 5 MB limit. |
| Uploaded image returns `404` | Restart the dev servers after changing `vite.config.js`, and make sure `backend/public/uploads/products/` is writable. |
| Login succeeds but the nav still shows "Log In" | Hard refresh (`Ctrl + F5`); the session cookie is set on login. |
| `Unable to find the wrapper "mysql"` | Use `pdo_mysql` (the API already does); no change needed. |

## 9. Notes

- Passwords are stored with `password_hash()` (bcrypt) and checked with `password_verify()`.
- Sessions are server-side, cookie is `HttpOnly` + `SameSite=Lax`.
- CORS is limited to localhost origins, and the Vite proxy avoids CORS entirely.
- Uploaded product images live in `backend/public/uploads/products/` (git-ignored, max 5 MB) and are served from `/uploads/products/<file>`.
- Category renames update `products.category` in the same transaction, keeping names and product rows aligned.
- `backend/public/.htaccess` is only used if you serve the folder through Apache instead:

```apache
Alias /api "C:/Users/hp/Videos/School/WebShop3D/backend/public"
<Directory "C:/Users/hp/Videos/School/WebShop3D/backend/public">
    AllowOverride All
    Require all granted
</Directory>
```
