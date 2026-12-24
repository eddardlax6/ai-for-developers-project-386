#!/bin/sh
set -eu

cd "$(dirname "$0")/.."
export COMPOSE_PROJECT_NAME="xec-check-$$"
export WEB_PORT=0
trap 'docker compose down --volumes' EXIT

docker compose up -d --wait --wait-timeout 300 || {
  docker compose logs
  exit 1
}
docker compose exec -T api go vet ./...
docker compose exec -T api go test ./...
docker compose exec -T web npm run generate
docker compose exec -T web npm run lint
docker compose exec -T web npm run check:sdk-only
docker compose exec -T web npm run build
docker compose exec -T web npm run test:smoke
docker compose run --rm e2e || {
  docker compose logs --tail 50 web
  exit 1
}
