#!/usr/bin/env bash

set -euo pipefail

# Minimal Backup Utility for Zoom-Enhance
# - Dumps PostgreSQL database
# - Archives backend uploads directory
#
# Output is written to ./backups with timestamped filenames

BLUE='\033[0;34m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
RED='\033[0;31m'
NC='\033[0m'

info() { echo -e "${BLUE}[INFO]${NC} $1"; }
ok() { echo -e "${GREEN}[SUCCESS]${NC} $1"; }
warn() { echo -e "${YELLOW}[WARNING]${NC} $1"; }
err() { echo -e "${RED}[ERROR]${NC} $1"; }

POSTGRES_CONTAINER=${POSTGRES_CONTAINER:-zoom-enhance-postgres}
BACKEND_CONTAINER=${BACKEND_CONTAINER:-zoom-enhance-backend}

DB_NAME=${DB_NAME:-zoom_enhance}
DB_USER=${DB_USER:-zoom_enhance_user}
DB_PASSWORD=${DB_PASSWORD:-zoom_enhance_password}

BACKUP_DIR=${BACKUP_DIR:-backups}
TIMESTAMP=$(date +%Y%m%d_%H%M%S)

# Pre-flight checks
if ! docker ps --format '{{.Names}}' | grep -q "^${POSTGRES_CONTAINER}$"; then
  err "Postgres container '${POSTGRES_CONTAINER}' not found or not running"
  exit 1
fi

if ! docker ps --format '{{.Names}}' | grep -q "^${BACKEND_CONTAINER}$"; then
  err "Backend container '${BACKEND_CONTAINER}' not found or not running"
  exit 1
fi

mkdir -p "${BACKUP_DIR}"

DB_OUT="${BACKUP_DIR}/db_${TIMESTAMP}.sql.gz"
UPLOADS_OUT="${BACKUP_DIR}/uploads_${TIMESTAMP}.tar.gz"

info "Creating PostgreSQL dump → ${DB_OUT}"
docker exec -e PGPASSWORD="${DB_PASSWORD}" -i "${POSTGRES_CONTAINER}" \
  pg_dump -U "${DB_USER}" -d "${DB_NAME}" | gzip > "${DB_OUT}"
ok "Database dump completed"

info "Archiving backend uploads → ${UPLOADS_OUT}"
# Tar inside the backend container and stream to host
docker exec -i "${BACKEND_CONTAINER}" sh -lc "cd /app && tar czf - uploads" | gzip > "${UPLOADS_OUT}"
ok "Uploads archive completed"

echo ""
ok "Backup complete"
echo "- DB dump:      ${DB_OUT}"
echo "- Uploads tar:  ${UPLOADS_OUT}"
echo ""
info "To restore: ./scripts/restore.sh ${DB_OUT} ${UPLOADS_OUT}"


