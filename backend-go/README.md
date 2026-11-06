# Savi Go Backend

This directory is the migration target for the Savi backend. The existing TypeScript API remains in the repository as a behavioral reference until parity is reached.

## Architecture
- Go 1.23+
- chi HTTP router
- pgx/PostgreSQL
- explicit SQL migrations / sqlc-ready query layer
- modular monolith

## Run
1. Copy `.env.example` values into your environment.
2. `go mod tidy`
3. `go test ./...`
4. `go run ./cmd/api`

Do not point the Go API at production until migration parity tests pass.
