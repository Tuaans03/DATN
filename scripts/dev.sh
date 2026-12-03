#!/usr/bin/env bash
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT"

if [ ! -f "BE/.env" ] || [ ! -f "FE/.env.local" ]; then
  echo "Missing BE/.env or FE/.env.local. Copy the matching .env.example first." >&2
  exit 1
fi

docker compose up -d db

(cd BE && cargo run) &
BE_PID=$!
(cd FE && npm run dev) &
FE_PID=$!

cleanup() {
  kill "$BE_PID" "$FE_PID" 2>/dev/null || true
}
trap cleanup INT TERM EXIT

echo "API: http://127.0.0.1:8080/api/health"
echo "Web: http://localhost:3000"
wait
