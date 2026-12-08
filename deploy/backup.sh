#!/usr/bin/env bash
set -euo pipefail

# WebShop3D — database and uploads backup.
#
# Install:
#   sudo install -m 755 deploy/backup.sh /usr/local/bin/webshop3d-backup
#
# Run from cron (keep the password in a root-only environment file):
#   # /etc/webshop3d/backup.env
#   DB_PASS=change-me
#   # crontab -e
#   15 2 * * * set -a; . /etc/webshop3d/backup.env; set +a; /usr/local/bin/webshop3d-backup
#
# Copy the archive directory off-server regularly; local backups do not
# survive a lost VPS.

DB_NAME="${DB_NAME:-webshop3d}"
DB_USER="${DB_USER:-webshop}"
DB_PASS="${DB_PASS:?Set DB_PASS before running the backup}"
UPLOADS_DIR="${UPLOADS_DIR:-/var/www/webshop3d/backend/public/uploads}"
BACKUP_DIR="${BACKUP_DIR:-/var/backups/webshop3d}"
RETENTION_DAYS="${RETENTION_DAYS:-14}"

STAMP="$(date +%F-%H%M)"
DB_FILE="$BACKUP_DIR/db-$STAMP.sql.gz"
UPLOADS_FILE="$BACKUP_DIR/uploads-$STAMP.tar.gz"

umask 077
mkdir -p "$BACKUP_DIR"

cleanup() {
  rm -f "$DB_FILE.tmp" "$UPLOADS_FILE.tmp"
}
trap cleanup EXIT

# MYSQL_PWD keeps the password out of the process argument list.
# --no-tablespaces avoids the PROCESS privilege requirement on MySQL 8.
MYSQL_PWD="$DB_PASS" mysqldump \
  --single-transaction \
  --quick \
  --no-tablespaces \
  --default-character-set=utf8mb4 \
  --user="$DB_USER" \
  "$DB_NAME" \
  | gzip > "$DB_FILE.tmp"
mv "$DB_FILE.tmp" "$DB_FILE"

if [ -d "$UPLOADS_DIR" ]; then
  tar czf "$UPLOADS_FILE.tmp" \
    -C "$(dirname "$UPLOADS_DIR")" "$(basename "$UPLOADS_DIR")"
  mv "$UPLOADS_FILE.tmp" "$UPLOADS_FILE"
fi

find "$BACKUP_DIR" -type f -mtime +"$RETENTION_DAYS" -delete

echo "Backup complete: $BACKUP_DIR"
ls -lh "$BACKUP_DIR" | tail -n 5
