#!/usr/bin/env bash
# Run from anywhere: bash /path/to/worknrby/infra/deploy.sh

set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
cd "$ROOT/infra"

ENV_FILE="$ROOT/.env"
if [[ ! -f "$ENV_FILE" ]]; then
  echo "Missing $ENV_FILE — copy from .env.example and set JWT_SECRET, etc."
  exit 1
fi

COMPOSE=(docker compose --env-file "$ENV_FILE")

echo "==> Building api + web (from $ROOT)"
"${COMPOSE[@]}" build api web

echo "==> Starting stack"
"${COMPOSE[@]}" up -d

echo "==> Waiting for API health"
for _ in $(seq 1 30); do
  if curl -sf http://localhost:3000/api/v1/categories >/dev/null; then
    break
  fi
  sleep 2
done

echo ""
echo "Done. Open:"
echo "  Web:  http://localhost:8081"
echo "  API:  http://localhost:3000/api/v1/categories"
echo ""
echo "Seed database (categories/skills):"
echo "  cd $ROOT/infra"
echo "  ${COMPOSE[*]} exec api sh -c 'cd /app/apps/api && pnpm exec prisma db seed'"
echo ""
echo "OTP in Docker (after tapping Send OTP in the app):"
echo "  ${COMPOSE[*]} logs api --tail 30 | grep '📱 OTP'"
