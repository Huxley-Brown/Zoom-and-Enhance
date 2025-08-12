#!/usr/bin/env bash

set -euo pipefail

# Minimal Restore Utility for Zoom-Enhance
# Usage: ./scripts/restore.sh path/to/db_YYYYMMDD_HHMMSS.sql.gz path/to/uploads_YYYYMMDD_HHMMSS.tar.gz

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

DB_DUMP=${1:-}
UPLOADS_TAR=${2:-}

if [ -z "${DB_DUMP}" ] || [ -z "${UPLOADS_TAR}" ]; then
  err "Usage: $0 <db_dump.sql.gz> <uploads.tar.gz>"
  exit 1
fi

if [ ! -f "${DB_DUMP}" ]; then
  err "Database dump not found: ${DB_DUMP}"
  exit 1
fi

if [ ! -f "${UPLOADS_TAR}" ]; then
  err "Uploads archive not found: ${UPLOADS_TAR}"
  exit 1
fi

if ! docker ps --format '{{.Names}}' | grep -q "^${POSTGRES_CONTAINER}$"; then
  err "Postgres container '${POSTGRES_CONTAINER}' not found or not running"
  exit 1
fi

if ! docker ps --format '{{.Names}}' | grep -q "^${BACKEND_CONTAINER}$"; then
  err "Backend container '${BACKEND_CONTAINER}' not found or not running"
  exit 1
fi

info "Restoring database from ${DB_DUMP}"
gunzip -c "${DB_DUMP}" | docker exec -e PGPASSWORD="${DB_PASSWORD}" -i "${POSTGRES_CONTAINER}" psql -U "${DB_USER}" -d "${DB_NAME}"
ok "Database restore completed"

info "Restoring uploads from ${UPLOADS_TAR}"
cat "${UPLOADS_TAR}" | docker exec -i "${BACKEND_CONTAINER}" sh -lc "cd /app && tar xzf -"
ok "Uploads restore completed"

info "Clearing any cached thumbnails (if applicable)"
docker exec -i "${BACKEND_CONTAINER}" sh -lc "rm -rf /app/uploads/processed/* || true"

ok "Restore complete"


