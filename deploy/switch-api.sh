#!/usr/bin/env bash
# Switch WebShop3D's /api between PHP-FPM and the Node.js service.
#
#   sudo install -m 755 deploy/switch-api.sh /usr/local/bin/webshop3d-switch-api
#   sudo webshop3d-switch-api php    # rollback
#   sudo webshop3d-switch-api node   # cutover
#
# The script validates with `nginx -t`, reloads, then checks /api/health.
# If any step fails it restores the previous configuration automatically.

set -euo pipefail

CONF_DIR=/etc/nginx/sites-available
ENABLED_DIR=/etc/nginx/sites-enabled
ACTIVE="$CONF_DIR/webshop3d.conf"
PHP_CONF="$CONF_DIR/webshop3d.php.conf"
NODE_CONF="$CONF_DIR/webshop3d.node.conf"
SITE="${SITE:-webshop3d.io.vn}"
MODE="${1:-}"

usage() {
  echo "Usage: $(basename "$0") {php|node|status}" >&2
  exit 2
}

current_mode() {
  if grep -q 'fastcgi_pass' "$ACTIVE" 2>/dev/null; then
    echo php
  elif grep -q '127\.0\.0\.1:3000' "$ACTIVE" 2>/dev/null; then
    echo node
  else
    echo unknown
  fi
}

generate_node_conf() {
  python3 - "$PHP_CONF" "$NODE_CONF" <<'PY'
import sys

src, dst = sys.argv[1], sys.argv[2]
with open(src, encoding="utf-8") as handle:
    lines = handle.readlines()

headers = [
    "proxy_http_version 1.1;",
    "proxy_set_header Host $host;",
    "proxy_set_header X-Real-IP $remote_addr;",
    "proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;",
    "proxy_set_header X-Forwarded-Proto $scheme;",
    "proxy_read_timeout 60s;",
]

out = []
i = 0
replaced = False
while i < len(lines):
    line = lines[i]
    if "location /api/" in line and "{" in line:
        indent = line[: len(line) - len(line.lstrip())]
        depth = line.count("{") - line.count("}")
        i += 1
        while i < len(lines) and depth > 0:
            depth += lines[i].count("{") - lines[i].count("}")
            i += 1

        def block(path):
            result = [f"{indent}location {path} {{\n",
                      f"{indent}    proxy_pass http://127.0.0.1:3000/;\n"]
            result.extend(f"{indent}    {header}\n" for header in headers)
            result.append(f"{indent}}}\n")
            return result

        out.extend(block("= /api"))
        out.extend(block("/api/"))
        replaced = True
        continue
    out.append(line)
    i += 1

if not replaced:
    sys.exit("ERROR: no 'location /api/' block found in " + src)

with open(dst, "w", encoding="utf-8") as handle:
    handle.writelines(out)
PY
}

apply_config() {
  local source="$1"
  cp -f "$source" "$ACTIVE"
  ln -sfn "$ACTIVE" "$ENABLED_DIR/webshop3d.conf"
  nginx -t
  systemctl reload nginx
}

health_ok() {
  local body
  body=$(curl -fsS --max-time 10 "https://$SITE/api/health" 2>/dev/null || true)
  [[ "$body" == *'"connected":true'* ]]
}

case "$MODE" in
  status)
    echo "current API backend: $(current_mode)"
    exit 0
    ;;
  php|node)
    ;;
  *)
    usage
    ;;
esac

[[ -f "$ACTIVE" ]] || { echo "ERROR: $ACTIVE not found" >&2; exit 1; }

# Keep the PHP golden copy current: certbot rewrites the active config on
# renewal, so capture those changes whenever PHP is the active backend.
if [[ "$(current_mode)" == php ]]; then
  cp -f "$ACTIVE" "$PHP_CONF"
fi
[[ -f "$PHP_CONF" ]] || { echo "ERROR: $PHP_CONF not found" >&2; exit 1; }

previous="$(mktemp)"
cp -f "$ACTIVE" "$previous"

if [[ "$MODE" == php ]]; then
  target="$PHP_CONF"
else
  generate_node_conf
  target="$NODE_CONF"
fi

echo "Switching /api from $(current_mode) to $MODE ..."
if ! apply_config "$target"; then
  echo "nginx validation/reload failed; rolling back" >&2
  cp -f "$previous" "$ACTIVE"
  nginx -t >/dev/null 2>&1 && systemctl reload nginx || true
  rm -f "$previous"
  exit 1
fi

if ! health_ok; then
  echo "Health check failed; rolling back to previous config" >&2
  cp -f "$previous" "$ACTIVE"
  nginx -t >/dev/null 2>&1 && systemctl reload nginx || true
  rm -f "$previous"
  exit 1
fi

rm -f "$previous"
echo "OK: /api is now served by $MODE ($(current_mode))"
