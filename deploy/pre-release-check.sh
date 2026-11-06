#!/usr/bin/env bash
set -euo pipefail
ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT"

command -v go >/dev/null || { echo "ERROR: Go is required" >&2; exit 1; }
command -v pnpm >/dev/null || { echo "ERROR: pnpm is required" >&2; exit 1; }

echo "== Go dependency integrity =="
cd backend-go
if [[ ! -f go.sum ]]; then
  echo "ERROR: backend-go/go.sum is missing. Run 'go mod tidy' with network access, review, and commit it." >&2
  exit 1
fi
go mod verify
go test ./...
go vet ./...
go build -trimpath -o /tmp/savi-api ./cmd/api
cd "$ROOT"

echo "== Frontend builds against Go API =="
: "${NEXT_PUBLIC_API_URL:=http://127.0.0.1:8080}"
export NEXT_PUBLIC_API_URL
pnpm --filter ./apps/customer build
pnpm --filter ./apps/business_web build
pnpm --filter ./apps/dispatch build
pnpm --filter ./apps/superadmin build

echo "PASS: pre-release compile/test gate completed. Runtime staging E2E is still required."
