#!/bin/sh
set -eu

TIMESTAMP="$(date +%Y-%m-%d_%H-%M-%S)"
BACKUP_DIR="${BACKUP_DIR:-./backups}"
CONTAINER_NAME="${POSTGRES_CONTAINER:-kokam_postgres}"
PG_USER="${POSTGRES_USER:-kokam}"
PG_DB="${POSTGRES_DB:-kokam_db}"

mkdir -p "$BACKUP_DIR"
OUT_FILE="$BACKUP_DIR/kokam_${TIMESTAMP}.sql.gz"

docker exec "$CONTAINER_NAME" pg_dump -U "$PG_USER" -d "$PG_DB" | gzip > "$OUT_FILE"

# نگهداری بکاپ‌های ۱۴ روز اخیر
find "$BACKUP_DIR" -type f -name "kokam_*.sql.gz" -mtime +14 -delete
echo "Backup created: $OUT_FILE"
