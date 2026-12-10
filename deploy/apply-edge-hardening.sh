#!/usr/bin/env bash
# WebShop3D — install (or roll back) the Nginx + fail2ban edge hardening.
#
#   cd /var/www/webshop3d
#   sudo bash deploy/apply-edge-hardening.sh            # install
#   sudo bash deploy/apply-edge-hardening.sh status     # inspect
#   sudo bash deploy/apply-edge-hardening.sh rollback   # restore last backup
#
# The script is idempotent: running it again refreshes the installed files,
# takes a fresh backup and leaves a single include marker in the site config.
# Every apply validates with `nginx -t`; any failure restores the previous
# configuration automatically.

set -euo pipefail

SCRIPT_DIR="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd)"
SITE="${SITE:-/etc/nginx/sites-available/webshop3d.conf}"
ZONE_DEST=/etc/nginx/conf.d/webshop3d-ratelimit.conf
SNIPPET_DEST=/etc/nginx/snippets/webshop3d-ratelimit.conf
JAIL_DEST=/etc/fail2ban/jail.d/webshop3d-limit.conf
STATE_DIR=/var/lib/webshop3d-edge
LAST_BACKUP_FILE="$STATE_DIR/last-backup"
MARK_BEGIN='# BEGIN webshop3d-edge-hardening'
MARK_END='# END webshop3d-edge-hardening'
JAIL_NAME=webshop3d-nginx-limit-req

ZONE_SRC="$SCRIPT_DIR/nginx/webshop3d-ratelimit.conf"
SNIPPET_SRC="$SCRIPT_DIR/nginx/webshop3d-ratelimit-server.conf"
JAIL_SRC="$SCRIPT_DIR/fail2ban/webshop3d-limit.conf"

BACKUP_DIR=""

die() {
  echo "error: $*" >&2
  exit 1
}

need_root() {
  [ "$(id -u)" -eq 0 ] || die "run with sudo: sudo bash $0 apply"
}

need_file() {
  [ -f "$1" ] || die "missing $1 (run the script from the repository checkout)"
}

have_fail2ban() {
  command -v fail2ban-client >/dev/null 2>&1 \
    && [ -f /etc/fail2ban/filter.d/nginx-limit-req.conf ]
}

reload_nginx() {
  nginx -t
  systemctl reload nginx
}

reload_fail2ban() {
  if have_fail2ban; then
    systemctl restart fail2ban
    fail2ban-client status "$JAIL_NAME" >/dev/null
  else
    echo "warning: fail2ban (or the nginx-limit-req filter) is missing; jail not loaded" >&2
  fi
}

insert_include() {
  python3 - "$SITE" <<'PY'
import re
import sys

path = sys.argv[1]
begin = '# BEGIN webshop3d-edge-hardening'
end = '# END webshop3d-edge-hardening'

with open(path, 'r', encoding='utf-8') as handle:
    lines = handle.readlines()

if any(begin in line for line in lines):
    print('include already present')
    sys.exit(0)

depth = 0
server_start = None
for index, line in enumerate(lines):
    code = line.split('#', 1)[0]
    if depth == 0 and re.match(r'^\s*server\s*\{', code):
        server_start = index
    depth += code.count('{') - code.count('}')
    if server_start is not None and depth == 0:
        block = ''.join(lines[server_start:index + 1])
        if re.search(r'^\s*listen\s+[^;]*\b443\b', block, re.MULTILINE):
            indent = '    '
            lines.insert(
                server_start + 1,
                f'{indent}{begin}\n'
                f'{indent}include /etc/nginx/snippets/webshop3d-ratelimit.conf;\n'
                f'{indent}{end}\n',
            )
            with open(path, 'w', encoding='utf-8') as handle:
                handle.writelines(lines)
            print('include inserted into the HTTPS server block')
            sys.exit(0)
        server_start = None

sys.exit('no server block listening on 443 found')
PY
}

backup_state() {
  mkdir -p "$STATE_DIR"
  BACKUP_DIR="$STATE_DIR/$(date +%Y%m%d-%H%M%S)"
  mkdir -p "$BACKUP_DIR"

  cp -a "$SITE" "$BACKUP_DIR/site.conf"
  for target in "$ZONE_DEST" "$SNIPPET_DEST" "$JAIL_DEST"; do
    if [ -e "$target" ]; then
      install -D -m 644 "$target" "$BACKUP_DIR$target"
    fi
  done

  echo "$BACKUP_DIR" > "$LAST_BACKUP_FILE"
  echo "backup written to $BACKUP_DIR"
}

restore_backup() {
  local dir="$1"
  [ -d "$dir" ] || die "backup not found: $dir"
  [ -f "$dir/site.conf" ] || die "backup is incomplete: $dir/site.conf"

  cp -a "$dir/site.conf" "$SITE"
  # The backup already reflects whether the include marker existed before this
  # apply, so no extra marker surgery is needed.

  for target in "$ZONE_DEST" "$SNIPPET_DEST" "$JAIL_DEST"; do
    if [ -f "$dir$target" ]; then
      install -D -m 644 "$dir$target" "$target"
    else
      rm -f "$target"
    fi
  done

  echo "restored $dir"
}

on_error() {
  local code=$?
  trap - ERR
  set +e
  echo "error: edge hardening failed (exit $code); restoring the previous state" >&2
  if [ -n "$BACKUP_DIR" ] && [ -d "$BACKUP_DIR" ]; then
    restore_backup "$BACKUP_DIR"
    nginx -t && systemctl reload nginx
    if have_fail2ban; then
      systemctl restart fail2ban
    fi
  fi
  exit "$code"
}

apply() {
  need_root
  need_file "$SITE"
  need_file "$ZONE_SRC"
  need_file "$SNIPPET_SRC"
  need_file "$JAIL_SRC"

  command -v nginx >/dev/null 2>&1 || die "nginx is not installed"

  backup_state
  trap on_error ERR

  install -m 644 "$ZONE_SRC" "$ZONE_DEST"
  install -D -m 644 "$SNIPPET_SRC" "$SNIPPET_DEST"
  insert_include

  reload_nginx

  if have_fail2ban; then
    install -D -m 644 "$JAIL_SRC" "$JAIL_DEST"
  else
    echo "warning: fail2ban is not installed; skipping the jail" >&2
  fi
  reload_fail2ban

  trap - ERR
  echo
  echo "Edge hardening applied."
  status
}

rollback() {
  need_root
  local dir="${1:-}"
  if [ -z "$dir" ] && [ -f "$LAST_BACKUP_FILE" ]; then
    dir="$(cat "$LAST_BACKUP_FILE")"
  fi
  [ -n "$dir" ] || die "no backup recorded; pass a backup directory"

  trap - ERR
  set +e
  restore_backup "$dir"
  nginx -t && systemctl reload nginx
  if have_fail2ban; then
    systemctl restart fail2ban
  fi
  echo "Edge hardening rolled back."
}

status() {
  echo "site:        $SITE"
  if grep -qF "$MARK_BEGIN" "$SITE" 2>/dev/null; then
    echo "include:     installed"
  else
    echo "include:     missing"
  fi

  for target in "$ZONE_DEST" "$SNIPPET_DEST" "$JAIL_DEST"; do
    if [ -e "$target" ]; then
      echo "file:        $target"
    fi
  done

  if command -v nginx >/dev/null 2>&1; then
    nginx -t
  fi

  if have_fail2ban; then
    fail2ban-client status "$JAIL_NAME" 2>/dev/null || echo "jail:        not loaded"
  else
    echo "fail2ban:    not available"
  fi
}

case "${1:-apply}" in
  apply)
    apply
    ;;
  rollback)
    rollback "${2:-}"
    ;;
  status)
    status
    ;;
  *)
    echo "Usage: sudo bash $0 {apply|rollback [backup-dir]|status}" >&2
    exit 2
    ;;
esac
