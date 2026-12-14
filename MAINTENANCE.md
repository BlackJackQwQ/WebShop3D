# WebShop3D — Maintenance Instructions

> Maintenance runbook only: how to keep the live website healthy, updated,
> backed up, and rolled back safely. This is **not** a feature-improvement plan.
>
> Last status note: **2026-12-09**. Production was last verified as a
> manually uploaded tree on the VPS. The GitHub Actions auto-update path
> exists in this repo, but its secrets/deploy key still need to be configured
> and proven with one successful run before pushes are trusted to update
> production automatically.

---

## 1. System map (what you are maintaining)

```text
https://webshop3d.io.vn/                  -> Nginx -> /var/www/webshop3d/frontend/dist
https://webshop3d.io.vn/api/*             -> Node 20 API (127.0.0.1:3000)  [primary]
                                          -> PHP-FPM 8.3                   [rollback]
https://webshop3d.io.vn/uploads/*         -> /var/www/webshop3d/backend/public/uploads
MariaDB database                          -> webshop3d (dedicated user: webshop)
```

| Piece | Production location / unit | Notes |
|---|---|---|
| Live site | `https://webshop3d.io.vn` | Server IP `125.253.114.191` |
| App root | `/var/www/webshop3d` | Owned by `deploy:www-data` |
| Node API | systemd unit `webshop3d-api` | Runs `backend/node/src/server.js` on `127.0.0.1:3000` |
| PHP rollback | `php8.3-fpm` service | Keep installed; review removal only after the soak date already passed (2026-12-07) — do not delete casually |
| API switch | `sudo webshop3d-switch-api status\|node\|php` | Validates Nginx, reloads, health-checks, auto-restores on failure |
| Secrets (server) | `/etc/webshop3d/api.env`, `/etc/webshop3d/backup.env` | Root/`600`-style files; never copy into Git or chat |
| Backups | `/var/backups/webshop3d` | DB dump + uploads archive, 14-day retention in script |
| Uploads | `backend/public/uploads/` | Runtime data — **never** deleted by deploys |

Repo sources for this runbook:

- `deploy/README.md` — full deployment runbook
- `deploy/switch-api.sh` — Node/PHP switcher
- `deploy/backup.sh` — DB + uploads backup script
- `deploy/systemd/webshop3d-api.service`
- `deploy/nginx/webshop3d.conf`
- `.github/workflows/deploy.yml` — intended auto-deploy
- `.github/workflows/ci.yml` — frontend build, PHP lint, Node contract tests

---

## 2. Golden rules

1. **Back up before** every deploy, schema change, restore, or package upgrade.
2. **Never commit or print secrets**: DB passwords, `SESSION_SECRET`, private
   SSH keys, `/etc/webshop3d/*.env`. Credentials stay local/server-only.
3. **Test locally first** (frontend build + Node contract tests) before touching
   production.
4. **Do not commit/push/deploy unless the user explicitly approves it.**
5. **Never `rsync --delete` the uploads folder**, and always exclude
   `node_modules`, `.env`, and local config files.
6. **Never edit production-only data through phpMyAdmin without capturing the
   SQL/change** so it can be reproduced.
7. One change at a time: deploy → health check → smoke test → next change.
8. If production breaks, prefer the fastest safe rollback (§9) over debugging
   live under pressure.

---

## 3. Routine health checks

Run after every deploy and at least weekly/monthly:

```bash
# Public health endpoint (DB connected + product count)
curl -fsS https://webshop3d.io.vn/api/health

# Which backend is serving /api right now?
sudo webshop3d-switch-api status

# Core services
systemctl is-active nginx mariadb webshop3d-api php8.3-fpm

# Node API logs (look for errors / restart loops)
sudo journalctl -u webshop3d-api -n 100 --no-pager

# Nginx errors
sudo tail -n 100 /var/log/nginx/error.log

# Certificate renewal drill (safe, changes nothing)
sudo certbot renew --dry-run

# Disk + newest backups
df -h /
ls -lh /var/backups/webshop3d | tail
```

Manual smoke tests (browser): home/catalog/product pages load real data,
deep link `/catalog?category=filament` does not 404, login/logout persists
after refresh, `/admin` denied for normal users, EN/VI + light/dark work,
mobile layout OK.

> Current known access limits on the VPS: `deploy` cannot read
> `/etc/webshop3d/api.env` and `/proc/<node-pid>/environ` (`EACCES`), and
> `sudo` needs a password. That is expected — use `systemctl`/`journalctl`
> and root-owned env files instead of trying to cat secrets as `deploy`.

---

## 4. Auto-update system (GitHub → VPS)

### Intended flow

```text
merge/push to main
  -> GitHub Actions: build frontend, lint PHP, test Node API
  -> rsync frontend/dist/ and backend/ to /var/www/webshop3d
  -> npm ci --omit=dev on server
  -> sudo systemctl restart webshop3d-api
  -> curl http://127.0.0.1:3000/api/health
```

Defined in `.github/workflows/deploy.yml`. It also runs manually via
**Actions → Deploy → Run workflow**.

### Required secrets/keys (GitHub repo → Settings → Secrets → Actions)

| Secret | Value |
|---|---|
| `SSH_HOST` | VPS IP or hostname |
| `SSH_USER` | `deploy` |
| `SSH_KEY` | Private deploy key (contents only in GitHub secrets) |
| `DEPLOY_PATH` | `/var/www/webshop3d` |

The matching public key must be in `/home/deploy/.ssh/authorized_keys`
(`700` dir, `600` file). The `deploy` user must own `/var/www/webshop3d`
and be able to run the restart command used by the workflow
(`sudo systemctl restart webshop3d-api`) — verify this before trusting
auto-deploys.

### Maintenance caution

- **Status (2026-12-09):** secrets/deploy key were **not yet configured**
  and production was a manually uploaded tree. Until one Actions run is
  green **and** the live site is verified afterwards, do **not** assume a
  push updated production.
- A deploy never changes which backend Nginx uses (Node vs PHP). Backend
  switching is a separate, manual operation (§6).
- Backend rsync must exclude: `public/uploads/`, `config.local.php`,
  `node/node_modules/`, `node/.env` (already set in the workflow).

---

## 5. Manual update procedure (fallback when Actions is not ready)

1. Locally: build frontend and run Node contract tests; confirm green.
2. On server: take a backup first (§7), verify it exists and is non-empty.
3. Sync code **excluding** `backend/public/uploads/`, `node_modules`, `.env`
   files, and local config. Never delete uploads.
4. On server:

   ```bash
   cd /var/www/webshop3d/backend/node
   sudo -u deploy npm ci --omit=dev --no-audit --no-fund
   sudo systemctl restart webshop3d-api
   curl -fsS http://127.0.0.1:3000/api/health
   curl -fsS https://webshop3d.io.vn/api/health
   ```

5. Smoke-test the site (login, catalog, one product, `/admin` denial).
6. Only then consider the update done; record it (§10).

---

## 6. Node ⇄ PHP backend switching & rollback

```bash
sudo webshop3d-switch-api status   # who serves /api now?
sudo webshop3d-switch-api php      # ROLLBACK to PHP-FPM (fastest fix)
sudo webshop3d-switch-api node     # switch back to Node after fixing
```

The script runs `nginx -t`, reloads, checks `https://$SITE/api/health`
(default site `webshop3d.io.vn`), and **automatically restores the previous
config if anything fails**.

Use PHP rollback when: Node API returns 500s, health fails, login breaks,
or a bad API deploy lands. Investigate with
`sudo journalctl -u webshop3d-api -f` **before** switching back to Node.
Keep PHP-FPM installed until a deliberate review decides otherwise.

---

## 7. Backups & restore

Install once:

```bash
sudo install -m 755 /var/www/webshop3d/deploy/backup.sh /usr/local/bin/webshop3d-backup
sudo mkdir -p /etc/webshop3d
sudo sh -c 'printf "DB_PASS=%s\n" "STRONG_PASSWORD" > /etc/webshop3d/backup.env'
sudo chmod 600 /etc/webshop3d/backup.env
```

Root crontab (`sudo crontab -e`):

```cron
15 2 * * * set -a; . /etc/webshop3d/backup.env; set +a; /usr/local/bin/webshop3d-backup >> /var/log/webshop3d-backup.log 2>&1
```

The script writes gzipped SQL (`db-YYYY-MM-DD-HHMM.sql.gz`) and uploads
(`uploads-*.tar.gz`) to `/var/backups/webshop3d`, pruning files older than
14 days. **Copy `/var/backups/webshop3d` off-server regularly** — local
backups do not survive a lost VPS.

Restore drill (do this on a scratch database first; restoring into the live
DB overwrites it):

```bash
gunzip -c /var/backups/webshop3d/db-YYYY-MM-DD-HHMM.sql.gz | mysql -u webshop -p webshop3d
# uploads: extract the matching uploads-*.tar.gz into
# /var/www/webshop3d/backend/public/uploads/
```

Maintenance cadence: confirm a fresh backup exists weekly; test a restore
at least once after setup and after any major change.

---

## 8. Database & secrets maintenance

### Schema changes

- Fresh installs use the canonical `backend/schema.sql` (all 9 tables).
- The Node API extends the legacy `orders`/`order_items` tables idempotently
  at startup (`backend/node/src/db.js`). Manual equivalent:
  `backend/tools/migrate-orders.sql`.
- **Always back up before a schema change.** Code rollback does **not**
  revert migrations.
- Add numbered SQL files under `backend/tools/`, apply over SSH, verify
  counts, and record the change (date + file + backup name) in §10.
- Production user is `webshop` (not `root`). Never put the DB password in Git.

### Env files and key rotation

| File | Used by | Rule |
|---|---|---|
| `/etc/webshop3d/api.env` | Node systemd service | `600`, root-owned; `DB_*`, `SESSION_SECRET`, `PORT=3000`, `HOST=127.0.0.1` |
| `/etc/webshop3d/backup.env` | backup cron | `600`, root-owned; `DB_PASS` |
| PHP-FPM pool env | `php8.3-fpm` | Same `DB_*` values as Node |

Rotating the DB password: change the MariaDB user password, update **both**
env files and the PHP pool, restart `webshop3d-api` and `php8.3-fpm`, then
health-check. Rotating `SESSION_SECRET` logs everyone out (acceptable, but
do it deliberately). Rotate the GitHub deploy SSH key by replacing the
public key on the server and the `SSH_KEY` secret together.

---

## 9. Incident & rollback playbook

| Problem | First action |
|---|---|
| `/api` broken after a deploy | `sudo webshop3d-switch-api php`, verify health/login, then debug Node logs |
| Bad code on production | Revert the commit on `main` and redeploy (or manual fallback §5) |
| Bad DB change | Restore last dump (§7), redeploy matching code |
| Lost/broken uploads | Restore `uploads-*.tar.gz` into `backend/public/uploads/` |
| `502 Bad Gateway` | Check the active backend: Node (`journalctl -u webshop3d-api`) or PHP-FPM socket (`ls /run/php/`) |
| Health `connected: false` | Recheck `DB_*` env in the active service; restart that service |

---

## 10. Maintenance record (append after each session)

Keep entries short. No secrets, ever.

| Date | Action | Backup file | Commit / Actions run | Health + smoke result |
|---|---|---|---|---|
| 2026-12-09 | Created this runbook; verified local tests/build | — | — | Local only; production unchanged |

---

## 11. Periodic checklist

**Weekly**

- [ ] `curl https://webshop3d.io.vn/api/health` → `connected: true`
- [ ] `sudo webshop3d-switch-api status` → expected backend (`node`)
- [ ] Services active; no journal error storm; disk space OK
- [ ] Fresh backup present in `/var/backups/webshop3d`

**Monthly**

- [ ] `sudo certbot renew --dry-run`; check certificate expiry
- [ ] Review `/var/log/webshop3d-backup.log`; copy backups off-server
- [ ] One restore drill into a scratch DB
- [ ] Review test/default accounts (change `admin`/`owner` passwords, remove `demo`)
- [ ] OS/security updates in a quiet window, with backup first

**After every release**

- [ ] Public + local health checks pass
- [ ] Login/session persists; catalog/product/admin-denial smoke tests pass
- [ ] Checkout smoke test path present (`/cart` → `/checkout` → `/order/:id`)
- [ ] Record the release in §10

---

## 12. Troubleshooting quick table

| Symptom | Likely cause / fix |
|---|---|
| `502` on `/api` | Active backend down. Node: `journalctl -u webshop3d-api`. PHP: socket path in `/run/php/`. Roll back (§6). |
| `connected: false` | DB env wrong/missing or MariaDB down: `systemctl status mariadb`, recheck env files, restart service. |
| Login works but session lost on refresh | TLS/forwarded-proto detection: confirm HTTPS + `X-Forwarded-Proto` handling in Nginx proxy. |
| Upload `413` | Raise `client_max_body_size` (Nginx) and PHP upload limits together. |
| Uploaded image `404` | `/uploads/` alias or `www-data` read permission wrong. |
| Deep link (`/catalog`) `404` | SPA fallback missing: keep `try_files $uri $uri/ /index.html;`. |
| Actions deploy cannot write | `deploy` must own `/var/www/webshop3d`; recheck ownership/permissions. |
| Push did not change the live site | Auto-deploy not configured/proven yet (§4) — use manual fallback (§5). |
| `EACCES` reading `api.env` / `/proc/<pid>/environ` as `deploy` | Expected. Use `systemctl`/`journalctl`; edit env files with sudo. |
| Products/categories “revert” after deploy | DB is separate from Git. Deploys never seed/restore the DB. |

---

## 13. Local development maintenance (quick reference)

```powershell
# Frontend check
cd frontend; npm run build

# Backend contract tests (needs local MariaDB test DB + running API on :3000)
# Load backend/node/test/fixture.sql first; credentials below match the fixture.
cd backend/node
$env:RUN_MUTATIONS='1'
$env:TEST_USERNAME='admin'; $env:TEST_PASSWORD='TestPass123!'
$env:TEST_USER_USERNAME='buyer'; $env:TEST_USER_PASSWORD='TestPass123!'
npm test
```

Local XAMPP MariaDB is 10.4.32. Keep PHP available locally only as the
rollback reference; production runs Node primarily (§6).
