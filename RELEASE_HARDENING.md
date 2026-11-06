# Savi Release Hardening Gate

## Current release decision

**NOT READY FOR PRODUCTION CUTOVER YET.** The application architecture and deployment foundation are prepared, but the complete Go build/test gate cannot be proven in this packaging environment because outbound DNS/network access to `proxy.golang.org` is unavailable and the repository does not yet contain a populated `backend-go/go.sum`.

## Verification performed here

Attempted from `backend-go`:

```bash
go mod tidy
go test ./...
go vet ./...
go build ./cmd/api
```

`go mod tidy` attempted to download chi, pgx, jwt and x/crypto but failed because the environment could not resolve/reach `proxy.golang.org`. The subsequent full test/vet/build commands therefore correctly failed on missing `go.sum` entries. This is an environment/dependency-resolution blocker, not a passing test result.

The dependency-light tests remain the only locally proven Go tests:

```bash
go test ./internal/money ./internal/orders
```

## Mandatory staging gate

Run on a network-enabled machine or GitHub Actions:

```bash
cd backend-go
go mod tidy
git diff -- go.mod go.sum
go test ./...
go vet ./...
go build -o /tmp/savi-api ./cmd/api
```

Commit `go.sum` after review. Do not use `GONOSUMDB=*`, `GOSUMDB=off`, vendored unknown modules, or other checksum bypasses merely to make CI green.

Then provision a disposable staging PostgreSQL database and apply the repository migrations in chronological order. Verify schema compatibility before any production database change.

## Required E2E flows

1. Customer register/login/refresh/logout.
2. Customer address, catalogue, order creation and order detail.
3. Flutterwave test checkout, webhook signature, server verification, idempotent reconciliation and outstanding balance.
4. Business order queue and laundry stage transitions.
5. Business assigns pickup rider; rider accepts/starts/completes with proof.
6. Return assignment, out-for-delivery, delivery proof, customer completion.
7. Notification list/read/preferences and event notifications.
8. Rider location update and customer/business tracking privacy rules.
9. Business services, branches, staff, riders, settlements and analytics.
10. Super Admin access and payment-provider controls.
11. Protected 48-hour auto-completion scheduler.

## Security gate

- Production secrets exist only in host secret stores.
- JWT secret and payment encryption key are strong and unique.
- Exact HTTPS CORS origins only.
- Flutterwave webhook secret validated.
- Scheduler secret is separate from JWT/payment secrets.
- Rate limiting/WAF rules tested without blocking legitimate payment webhooks.
- PostgreSQL TLS, backups and restore procedure verified.
- `govulncheck` passes in CI.

## Cutover rule

Keep `apps/api` deployed but frozen until the Go staging gate is green. Cut frontend API URLs to Go only after E2E approval. Keep the TypeScript source and rollback deployment for at least one release cycle. Do not delete it during the first Go production release.
