# Savi Final Pre-Release Engineering Report

## Verdict

**NOT YET APPROVED FOR PRODUCTION CUTOVER.** The Go migration has broad feature parity and a staging/deployment foundation, but the release gate remains intentionally closed until dependency locking, full Go compilation/tests, database migration rehearsal, frontend/API integration, and Flutterwave test-mode E2E are green in a networked CI/staging environment.

## Completed engineering controls

- Go modular-monolith backend is the production target; legacy `apps/api` is retained only as rollback/reference until cutover.
- Customer, business, dispatch, laundry, payments, notifications, tracking, management/admin, customer-experience, AI, and system-job handlers exist in Go.
- Production CORS is allow-list based; an empty allow-list permits no cross-origin browser callers.
- JWT configuration rejects secrets shorter than 32 characters.
- Payment provider configuration supports a 32-byte AES key encoded as 64 hex characters.
- Cloudflare-first notifications contain no Firebase runtime dependency.
- CI requires Go dependency download, all Go tests, vet, binary build, and all four frontend builds.
- Security workflow is present for Go vulnerability scanning.
- Staging runbook, smoke checks, rollback path, and production deployment documentation are present.

## Blocking release gates

1. **Dependency lock:** run `go mod tidy` on a networked machine and commit the generated `backend-go/go.sum`. Never disable checksum verification.
2. **Go verification:** `go test ./...`, `go vet ./...`, and `go build ./cmd/api` must all pass from a clean checkout.
3. **Database ownership:** rehearse all checked-in SQL/Prisma migrations against a disposable PostgreSQL database, then against staging. Back up before production migration. Do not allow two migration systems to mutate production independently.
4. **Frontend/API contract:** all four web apps must build against the Go base URL. Customer API fallback now points to local Go port `8080`. Business/Dispatch/Super Admin currently remain primarily UI shells and require authenticated live-API smoke coverage before launch.
5. **Payment E2E:** Flutterwave test-mode initialize → redirect → webhook → server verification → idempotent reconciliation must pass, including duplicate webhook delivery and amount/currency mismatch rejection.
6. **Security/RBAC:** test cross-tenant access, role escalation, disabled accounts, refresh-token rotation/reuse, CORS rejection, cron-secret rejection, order ownership, dispatch ownership, and tracking privacy.
7. **Operational readiness:** verify managed PostgreSQL backups/restore, API logs, health monitoring, alerting, Cloudflare DNS/WAF, and rollback to the legacy API before cutover.

## Database migration ownership

For the migration window, the checked-in `prisma/migrations/*/migration.sql` history remains the schema source because it represents the existing database evolution. The Go runtime does **not** run Prisma. Production migration execution must be a deliberate CI/release step, not an application-startup side effect. After Go cutover stabilizes, future schema changes should move to a single Go-friendly SQL migration tool in a separate, reviewed migration-only change.

## Required clean-checkout gate

```bash
pnpm install --frozen-lockfile

cd backend-go
go mod tidy
git diff --exit-code go.mod go.sum
go test ./...
go vet ./...
go build -trimpath -o /tmp/savi-api ./cmd/api
cd ..

pnpm --filter ./apps/customer build
pnpm --filter ./apps/business_web build
pnpm --filter ./apps/dispatch build
pnpm --filter ./apps/superadmin build
```

If `go mod tidy` creates `go.sum`, commit it first and rerun this gate from a clean checkout; `git diff --exit-code` is intended to catch dependency drift after that commit.

## Staging acceptance flow

1. Register customer and authenticate.
2. Create/select address and services.
3. Create order and initialize Flutterwave test payment.
4. Deliver signed test webhook twice; confirm exactly-once reconciliation.
5. Business sees order and assigns pickup rider.
6. Rider accepts, starts pickup, sends valid GPS, and completes pickup with proof.
7. Business advances each laundry stage without skipping.
8. Business assigns return rider; rider completes delivery with proof.
9. Customer sees tracking/notifications and confirms completion.
10. Customer rates service and can open an order-linked support ticket.
11. Business metrics/reporting reflect the transaction.
12. Super Admin can inspect the business but cannot bypass tenant isolation accidentally.

## TypeScript API retirement criteria

Delete `apps/api` only after: staging has passed every gate above; the Go API has served the agreed soak period without critical errors; production database backup/restore has been verified; Flutterwave production webhook delivery is confirmed; and the rollback window has closed. Remove the old API in a separate commit so rollback history remains obvious.

## Release decision

Current decision: **HOLD**. The codebase is prepared for staging verification, not for an unverified production launch.
