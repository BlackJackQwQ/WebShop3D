# WebShop3D deployment runbook

Production target: **one Ubuntu VPS** running Nginx, Node.js 20 and MariaDB,
with the React build and the API on the **same domain**. PHP-FPM stays installed
as a hot rollback backend until the soak period ends.

```text
https://shop.example.com/          -> /var/www/webshop3d/frontend/dist
https://shop.example.com/api/*     -> Node 20 (127.0.0.1:3000)  [or PHP-FPM on rollback]
https://shop.example.com/uploads/* -> /var/www/webshop3d/backend/public/uploads
```

GitHub holds the source. GitHub Actions builds the frontend, tests the Node API,
lints the rollback PHP API and rsyncs both to the server on every push to `main`.

---

## 1. Prerequisites

- Ubuntu 24.04 VPS with sudo access.
- A domain, with an **A** record (and optional **AAAA**) pointing at the server.
- The GitHub repository with Actions enabled.
- A local database dump (see section 3).
- Node.js 20 on the server to run the API (frontend is still built in CI).

---

## 2. Provision the server

```bash
sudo adduser deploy
sudo usermod -aG www-data deploy

sudo apt update && sudo apt upgrade -y
sudo apt install -y nginx mariadb-server \
  php8.3-fpm php8.3-mysql php8.3-mbstring php8.3-curl php8.3-xml \
  unzip git rsync certbot python3-certbot-nginx

sudo ufw allow OpenSSH
sudo ufw allow 'Nginx Full'
sudo ufw enable
```

Install Node 20 (needed by the API; the frontend is built in CI):

```bash
curl -fsSL https://deb.nodesource.com/setup_20.x | sudo -E bash -
sudo apt install -y nodejs
node --version   # v20.x
```

> Ubuntu 24.04 ships PHP 8.3, so the FPM socket is `php8.3-fpm.sock`. If your
> host provides 8.2, adjust the socket path in the Nginx config. PHP is kept
> only for rollback.

---

## 3. Database

Create the database and a dedicated user (never use `root` in production):

```bash
sudo mysql
```

```sql
CREATE DATABASE webshop3d CHARACTER SET utf8mb4 COLLATE utf8mb4_general_ci;
CREATE USER 'webshop'@'localhost' IDENTIFIED BY 'STRONG_PASSWORD';
GRANT ALL PRIVILEGES ON webshop3d.* TO 'webshop'@'localhost';
FLUSH PRIVILEGES;
EXIT;
```

Export locally (Windows/XAMPP):

```powershell
C:\xampp\mysql\bin\mysqldump.exe -u root --default-character-set=utf8mb4 `
  --routines --triggers webshop3d > webshop3d.sql
scp webshop3d.sql deploy@YOUR_SERVER_IP:/tmp/
```

Import on the server:

```bash
mysql -u webshop -p webshop3d < /tmp/webshop3d.sql
rm /tmp/webshop3d.sql
```

Verify:

```bash
mysql -u webshop -p -e "
  SELECT COUNT(*) AS accounts FROM webshop3d.accounts;
  SELECT COUNT(*) AS products FROM webshop3d.products;
  SELECT COUNT(*) AS categories FROM webshop3d.categories;
  SELECT COUNT(*) AS orders FROM webshop3d.orders;"
```

Expected: 4 accounts, 90 products, 6 categories, 0 orders.

> Import the dump instead of running `backend/tools/migrate-categories.sql` on
> MySQL 8: that file uses MariaDB-only `ADD COLUMN IF NOT EXISTS`. The migration
> files are for fresh/local databases, not for copying an existing one.

---

## 4. Clone the repository and set permissions

```bash
sudo mkdir -p /var/www/webshop3d
sudo chown deploy:www-data /var/www/webshop3d
sudo -u deploy git clone https://github.com/BlackJackQwQ/WebShop3D.git /var/www/webshop3d

sudo mkdir -p /var/www/webshop3d/backend/public/uploads/products
sudo chown -R www-data:www-data /var/www/webshop3d/backend/public/uploads
sudo chmod -R 775 /var/www/webshop3d/backend/public/uploads
```

The `deploy` user owns the code; `www-data` owns only the writable uploads
folder. The workflow rsyncs into `/var/www/webshop3d` as `deploy`.

---

## 5. PHP-FPM configuration

Edit `/etc/php/8.3/fpm/pool.d/www.conf` and add near the end:

```ini
env[DB_HOST] = 127.0.0.1
env[DB_PORT] = 3306
env[DB_NAME] = webshop3d
env[DB_USER] = webshop
env[DB_PASS] = STRONG_PASSWORD
```

In `/etc/php/8.3/fpm/php.ini`:

```ini
upload_max_filesize = 6M
post_max_size = 8M
display_errors = Off
log_errors = On
```

Restart and confirm the socket:

```bash
sudo systemctl restart php8.3-fpm
ls -l /run/php/php8.3-fpm.sock
```

`config.php` reads these variables with `getenv()`; no secrets belong in Git.
`backend/.env.example` lists the same names for reference.

---

## 6. Nginx and HTTPS

```bash
sudo cp /var/www/webshop3d/deploy/nginx/webshop3d.conf /etc/nginx/sites-available/webshop3d.conf
sudo sed -i 's/shop\.example\.com/your-domain.example/g' /etc/nginx/sites-available/webshop3d.conf
sudo ln -s /etc/nginx/sites-available/webshop3d.conf /etc/nginx/sites-enabled/
sudo rm -f /etc/nginx/sites-enabled/default
sudo nginx -t
sudo systemctl reload nginx
```

Once DNS resolves:

```bash
sudo certbot --nginx -d your-domain.example
sudo certbot renew --dry-run
```

Certbot rewrites the server block to add TLS and an HTTP-to-HTTPS redirect.

---

## 6b. Node API service and rollback switch

After cloning the repo (section 4) and configuring Nginx/HTTPS (section 6):

```bash
# 1. Environment file — reuse the same DB_* values as the FPM pool.
sudo mkdir -p /etc/webshop3d
sudo install -m 600 /dev/null /etc/webshop3d/api.env
sudo tee /etc/webshop3d/api.env >/dev/null <<'EOF'
DB_HOST=127.0.0.1
DB_PORT=3306
DB_NAME=webshop3d
DB_USER=webshop
DB_PASS=<same-as-backup.env>
SESSION_SECRET=<long-random-string>
SESSION_NAME=webshop3d_session
PORT=3000
HOST=127.0.0.1
EOF

# 2. Install and start the service.
sudo install -m 644 /var/www/webshop3d/deploy/systemd/webshop3d-api.service \
  /etc/systemd/system/webshop3d-api.service
sudo install -m 755 /var/www/webshop3d/deploy/switch-api.sh \
  /usr/local/bin/webshop3d-switch-api
cd /var/www/webshop3d/backend/node
sudo -u deploy npm ci --omit=dev --no-audit --no-fund
sudo systemctl daemon-reload
sudo systemctl enable --now webshop3d-api
curl -fsS http://127.0.0.1:3000/api/health
```

Capture the certbot-modified PHP config as the rollback template, then cut over:

```bash
sudo cp /etc/nginx/sites-available/webshop3d.conf \
        /etc/nginx/sites-available/webshop3d.php.conf
sudo webshop3d-switch-api node
sudo webshop3d-switch-api status
```

`webshop3d-switch-api` validates with `nginx -t`, reloads, checks
`/api/health`, and **automatically restores the previous config if anything
fails**. To roll back at any time:

```bash
sudo webshop3d-switch-api php
```

Keep PHP-FPM installed for at least 7 days after cutover.

---

## 7. First deploy

Push to `main` and let `.github/workflows/deploy.yml` run (section 8). It builds
`frontend/dist` in CI, installs the Node API dependencies on the server and
restarts `webshop3d-api`.

Manual fallback, if Actions is unavailable:

```bash
# Install Node 20 once
curl -fsSL https://deb.nodesource.com/setup_20.x | sudo -E bash -
sudo apt install -y nodejs

cd /var/www/webshop3d
sudo -u deploy git pull --ff-only
cd frontend
sudo -u deploy npm ci
sudo -u deploy npm run build
```

Check the API immediately:

```bash
curl -s https://your-domain.example/api/health
```

Expected: `"connected":true` and `"products":90`.

---

## 8. GitHub Actions auto-deploy

### 8.1 Create a deploy key (on your machine)

```powershell
ssh-keygen -t ed25519 -C "github-actions-webshop3d" -f $HOME\.ssh\webshop3d_deploy
```

### 8.2 Authorise the public key on the server

Copy `webshop3d_deploy.pub` to the server, then:

```bash
sudo -u deploy mkdir -p /home/deploy/.ssh
sudo -u deploy chmod 700 /home/deploy/.ssh
sudo -u deploy sh -c 'cat >> /home/deploy/.ssh/authorized_keys' < /tmp/webshop3d_deploy.pub
sudo -u deploy chmod 600 /home/deploy/.ssh/authorized_keys
rm /tmp/webshop3d_deploy.pub
```

### 8.3 Add repository secrets

GitHub → **Settings → Secrets and variables → Actions**:

| Secret | Value |
|---|---|
| `SSH_HOST` | server IP or hostname |
| `SSH_USER` | `deploy` |
| `SSH_KEY` | contents of the **private** key file |
| `DEPLOY_PATH` | `/var/www/webshop3d` |

### 8.4 Run it

Push a commit to `main`, or use **Actions → Deploy → Run workflow**. The workflow:

1. runs a `preflight` job that checks the four secrets above; if any are
   missing it posts a warning and skips the deploy instead of failing;
2. installs and builds the frontend;
3. lints the rollback PHP files;
4. rsyncs `frontend/dist/` with `--delete`;
5. rsyncs `backend/` with `--delete`, **excluding `public/uploads/` and
   `backend/node/node_modules/`** so runtime data is never removed;
6. runs `npm ci --omit=dev` on the server and restarts `webshop3d-api`.

The API contract tests run in the separate **CI** workflow. A deploy never
changes which backend Nginx uses. If a bad API deploy breaks production,
`sudo webshop3d-switch-api php` restores the PHP backend without a Git revert.

Uploads are runtime data and are intentionally git-ignored. Back them up with
`deploy/backup.sh`, not Git.

---

## 9. Rotate test credentials before sharing the URL

The imported database still contains the local test accounts:

1. Sign in as `admin` / `admin` and change the password under Profile → Security.
2. Sign in as `owner` and change that password too, or create a new owner and
   deactivate the test one.
3. Deactivate or delete the unused `demo` account.

---

## 10. Verification checklist

- [ ] `https://your-domain.example/api/health` returns `connected: true`
- [ ] Home, catalog and product pages show real data
- [ ] Reloading `/catalog?category=filament` does not 404
- [ ] Login/logout works over HTTPS; the session survives a refresh
- [ ] 11 failed logins for one account return `429` with `Retry-After` (rate limit)
- [ ] `sudo fail2ban-client status webshop3d-nginx-limit-req` shows the jail active (edge layer, section 15)
- [ ] `sudo rclone ls gdrive-crypt:` lists the seeded dumps (off-site schedule may be disabled; data stays in Drive)
- [ ] A `user` account cannot open `/admin`; admin/owner can
- [ ] Product create/edit/delete works
- [ ] Category create/rename/delete works; blocked deletes return `409`
- [ ] Image upload displays and survives a redeploy
- [ ] EN/VI, light/dark and mobile layouts work
- [ ] `sudo webshop3d-switch-api status` reports `node`
- [ ] After cutover, existing users can log in (bcrypt `$2y$` hashes still verify)
- [ ] `sudo journalctl -u webshop3d-api -f` is free of errors
- [ ] `sudo tail -f /var/log/nginx/error.log` is free of new errors

---

## 11. Backups

```bash
sudo install -m 755 /var/www/webshop3d/deploy/backup.sh /usr/local/bin/webshop3d-backup
sudo mkdir -p /etc/webshop3d
sudo sh -c 'printf "DB_PASS=%s\n" "STRONG_PASSWORD" > /etc/webshop3d/backup.env'
sudo chmod 600 /etc/webshop3d/backup.env
```

Add to root’s crontab (`sudo crontab -e`):

```cron
15 2 * * * set -a; . /etc/webshop3d/backup.env; set +a; /usr/local/bin/webshop3d-backup >> /var/log/webshop3d-backup.log 2>&1
```

The script writes gzipped SQL and uploads archives to `/var/backups/webshop3d`
and deletes files older than 14 days. Local dumps do not survive a lost VPS, so
the server can also push them off-site (below).

> **Scheduling is currently disabled.** The 02:15 local dump and the off-site
> upload are both staged but not running, so nothing runs automatically until
> you re-enable them. rclone config, the crypt passphrase, existing local dumps,
> and the copies already in Drive are untouched.

Re-enable the local dump (it is commented out in root’s crontab):

```bash
sudo crontab -e
# uncomment the “15 2 * * * … webshop3d-backup” line and save
sudo crontab -l | grep webshop3d-backup
```

Run it once right now:

```bash
set -a; . /etc/webshop3d/backup.env; set +a; /usr/local/bin/webshop3d-backup
```

### Off-site copies (Google Drive, encrypted)

rclone can copy the whole backup directory to Google Drive through a
client-side encrypted remote. The setup is installed and tested, but the
scheduled upload is **currently disabled** — it only runs when re-enabled.

| Item | Value |
|---|---|
| rclone config | `/root/.config/rclone/rclone.conf` (root:root, mode 600) |
| Remotes | `gdrive` (Drive), `gdrive-crypt` (encrypted wrapper over `gdrive:webshop3d-backups`) |
| Crypt passphrase | `/root/.config/rclone/webshop3d-crypt.pass` (root-only; also in the local `CREDENTIALS.local.md`, never in git) |
| Cron file | `/etc/cron.d/webshop3d-offsite.disabled` (staged; 02:30 upload, Sunday 03:15 delete older than 90 days) |
| Log | `/var/log/webshop3d-offsite.log` |

Enable / disable the schedule:

```bash
# enable the nightly upload
sudo mv /etc/cron.d/webshop3d-offsite.disabled /etc/cron.d/webshop3d-offsite
# disable it again
sudo mv /etc/cron.d/webshop3d-offsite /etc/cron.d/webshop3d-offsite.disabled
```

cron ignores files in `/etc/cron.d` whose names contain a dot, so the
`.disabled` file never runs. Disabling does **not** delete the rclone config,
the encryption passphrase, or anything already stored in Drive.

Run the upload manually any time:

```bash
sudo rclone copy /var/backups/webshop3d gdrive-crypt: --max-age 26h --log-level INFO
```

Drive only sees encrypted filenames. Verify:

```bash
sudo rclone ls gdrive-crypt: | tail -5
sudo tail -5 /var/log/webshop3d-offsite.log
```

Restore onto a fresh server:

```bash
# 1. install rclone and put rclone.conf back at /root/.config/rclone/ (mode 600)
# 2. download
sudo rclone copy gdrive-crypt: /var/backups/webshop3d/
# 3. import
gunzip -c /var/backups/webshop3d/db-YYYY-MM-DD-HHMM.sql.gz | mysql -u webshop -p webshop3d
```

The crypt passphrase is required to read the Drive copy; without it the backups
are unrecoverable. Keep it somewhere that is **not** the VPS.

OAuth note: `gdrive` uses a project-scoped OAuth client (project
`webshop3d-backup`). If that Google app is left in "Testing" mode, Google
expires the refresh token after 7 days, so keep the app **published**.

Test a local restore once:

```bash
gunzip -c /var/backups/webshop3d/db-YYYY-MM-DD-HHMM.sql.gz | mysql -u webshop -p webshop3d
```

---

## 12. Rollback

- **API backend (fastest):** `sudo webshop3d-switch-api php`. No code revert,
  no database restore — PHP-FPM serves `/api` again immediately. Switch back
  with `sudo webshop3d-switch-api node`.
- **Code:** revert the bad commit on `main` (or `git revert`) and push; Actions
  redeploys. Tags also work: `git checkout <tag>`, push a revert commit.
- **Frontend only:** run Actions → Deploy → Run workflow from the last good commit.
- **Database:** restore the last dump, then redeploy the matching code version.
- **Uploads:** extract the relevant `uploads-*.tar.gz` into
  `/var/www/webshop3d/backend/public/uploads/`.

Always back up the database before applying a schema change, because code
rollback does not revert database migrations.

---

## 13. Day-to-day workflow

```text
edit locally
  -> npm run build (local check)
  -> branch + pull request
  -> CI (build + Node contract tests + PHP lint) turns green
  -> merge to main
  -> Deploy workflow runs
  -> verify the site
```

Schema changes:

1. Add a numbered SQL file under `backend/tools/` (for example `002_add_stock.sql`).
2. Back up the database.
3. Apply it over SSH and verify.
4. Record the change in the PR so the next deploy is reproducible.

Never edit production data only through phpMyAdmin without capturing the SQL.

---

## 14. Troubleshooting

| Symptom | Cause / fix |
|---|---|
| `502 Bad Gateway` | PHP-FPM is down or the socket path is wrong. Check `systemctl status php8.3-fpm` and `ls /run/php/`. |
| `api/health` shows `connected: false` | DB env vars are missing or wrong. Recheck the FPM pool and restart `php8.3-fpm`. |
| Login succeeds but the session does not persist | HTTPS is not detected. Confirm `fastcgi_param HTTPS $https if_not_empty;` and that the site is served over TLS. |
| Upload returns `413` | File too large: raise `client_max_body_size` in Nginx and the PHP upload limits. |
| Uploaded image returns `404` | The `/uploads/` alias or permissions are wrong; `www-data` must be able to read the folder. |
| Deep link like `/catalog` returns 404 | SPA fallback missing: keep `try_files $uri $uri/ /index.html;`. |
| PHP `500` with no detail | Expected in production. Check `/var/log/php8.3-fpm.log` and the Nginx error log. |
| Actions deploy cannot write files | `deploy` must own `/var/www/webshop3d`; recheck `chown deploy:www-data`. |
| Products/categories revert after a deploy | The database is separate from Git; deploy does not touch it. Restore/seed intentionally. |

---

## 15. Edge rate limiting and fail2ban

The Node API already throttles login failures per IP and per account. This
optional layer stops scripted floods *before* they reach Node and lets fail2ban
block repeat offenders at the firewall.

It installs three files:

| Source | Destination |
|---|---|
| `deploy/nginx/webshop3d-ratelimit.conf` | `/etc/nginx/conf.d/webshop3d-ratelimit.conf` (http context: `map` + `limit_req_zone`) |
| `deploy/nginx/webshop3d-ratelimit-server.conf` | `/etc/nginx/snippets/webshop3d-ratelimit.conf` (included in the HTTPS server block) |
| `deploy/fail2ban/webshop3d-limit.conf` | `/etc/fail2ban/jail.d/webshop3d-limit.conf` |

`limit_req` only counts `/api/auth/login`, `/api/auth/register`,
`/api/auth/google` and `/api/newsletter`; every other URI gets an empty key and
is not limited.

### 15.1 Apply

The Deploy workflow only syncs `frontend/` and `backend/`, so run this from a
checkout on the server (or copy the `deploy/` folder over SSH):

```bash
cd /var/www/webshop3d
sudo git pull --ff-only
sudo bash deploy/apply-edge-hardening.sh
```

The script is idempotent, takes a timestamped backup under
`/var/lib/webshop3d-edge/`, validates with `nginx -t`, reloads Nginx, loads the
jail and checks `fail2ban-client status`. **If any step fails it restores the
previous files automatically.** It needs `sudo`; the deploy user cannot edit
`/etc` directly.

### 15.2 Verify

```bash
sudo nginx -t
sudo bash deploy/apply-edge-hardening.sh status
sudo fail2ban-client status webshop3d-nginx-limit-req
```

Send a short burst from a **test IP** (20 rapid bad logins should produce a few
`429`s and eventually a fail2ban ban — do not run this from the address you use
for SSH unless you are ready to unban it):

```bash
for i in $(seq 1 20); do
  curl -s -o /dev/null -w '%{http_code}\n' \
    -X POST https://webshop3d.io.vn/api/auth/login \
    -H 'Content-Type: application/json' \
    -d '{"identifier":"nobody","password":"Wrong1234"}'
done
```

Unban a test address with:

```bash
sudo fail2ban-client set webshop3d-nginx-limit-req unbanip 203.0.113.10
```

### 15.3 Rollback

```bash
sudo bash deploy/apply-edge-hardening.sh rollback
```

This restores the most recent backup, removes the new files, and reloads Nginx
and fail2ban. Pass a backup directory to roll back further:
`sudo bash deploy/apply-edge-hardening.sh rollback /var/lib/webshop3d-edge/20261210-120000`.
