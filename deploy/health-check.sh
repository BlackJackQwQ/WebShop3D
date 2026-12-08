#!/usr/bin/env bash
set -euo pipefail

# Lightweight health check for WebShop3D (Node API + HTTPS + disk usage).
# Suitable for cron: */5 * * * * /var/www/webshop3d/deploy/health-check.sh

SITE_URL="${SITE_URL:-https://webshop3d.io.vn}"
LOCAL_HEALTH="${LOCAL_HEALTH:-http://127.0.0.1:3000/api/health}"
MAX_DISK_PCT="${MAX_DISK_PCT:-85}"

if ! systemctl is-active --quiet webshop3d-api; then
  echo "[FAIL] webshop3d-api systemd unit is not active" >&2
  exit 1
fi

if ! curl -fsS --max-time 5 "$LOCAL_HEALTH" | grep -q '"ok":true'; then
  echo "[FAIL] Local Node API health check failed: $LOCAL_HEALTH" >&2
  exit 1
fi

if ! curl -fsS --max-time 8 "${SITE_URL}/api/health" | grep -q '"ok":true'; then
  echo "[FAIL] Public HTTPS health check failed: ${SITE_URL}/api/health" >&2
  exit 1
fi

DISK_PCT=$(df -P / | awk 'NR==2 {gsub("%",""); print $5}')
if [ "$DISK_PCT" -ge "$MAX_DISK_PCT" ]; then
  echo "[WARN] Root disk usage is at ${DISK_PCT}% (threshold: ${MAX_DISK_PCT}%)" >&2
  exit 1
fi

echo "[OK] webshop3d-api healthy, HTTPS healthy, disk ${DISK_PCT}%"
