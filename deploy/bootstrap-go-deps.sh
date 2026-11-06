#!/usr/bin/env bash
set -euo pipefail
ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT/backend-go"

echo "== Resolving Go modules =="
go mod tidy

echo "== Verifying dependency integrity =="
test -s go.sum || { echo "ERROR: go.sum was not generated" >&2; exit 1; }
go mod verify

echo "== Running Go quality gates =="
go test ./...
go vet ./...
go build -trimpath -o /tmp/savi-api ./cmd/api

echo "PASS: Go dependency lock and build gate completed. Commit backend-go/go.sum."
